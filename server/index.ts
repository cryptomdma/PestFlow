import "dotenv/config";
import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { seedDatabase } from "./seed";
import { bootstrapCanonicalAccounts } from "./account-bootstrap";
import { bootstrapAudit } from "./audit-bootstrap";
import { bootstrapCanonicalNotes, bootstrapCanonicalNoteTables } from "./note-bootstrap";
import { bootstrapAgreements } from "./agreement-bootstrap";
import { bootstrapServiceSchedulingFoundation } from "./service-scheduling-bootstrap";
import { bootstrapAuth } from "./auth-bootstrap";
import { bootstrapRoleProfiles } from "./role-profile-bootstrap";
import { bootstrapTechnicianUsers } from "./technician-users-bootstrap";
import { bootstrapUserLogins, printSetupLinks } from "./user-login-bootstrap";
import { setupAuth, registerAuthRoutes, requireAuth, attachOrgStorage } from "./auth";
import { bootstrapOrganizations } from "./org-bootstrap";
import { bootstrapTenancy } from "./tenancy-bootstrap";
import { bootstrapMoney } from "./money-bootstrap";
import { bootstrapOutbox } from "./outbox-bootstrap";
import { startOutboxWorker } from "./jobs/outbox-worker";
import { bootstrapBillingProfiles } from "./billing-profile-bootstrap";
import { bootstrapPaymentMethods } from "./payment-methods-bootstrap";
import { bootstrapAccessTokens } from "./access-tokens-bootstrap";
import { bootstrapEmail } from "./email-bootstrap";
import { backfillExpectedServiceCounts } from "./production-value-backfill";
import { bootstrapInvoices } from "./invoice-bootstrap";
import { bootstrapPayments } from "./payments-bootstrap";
import { bootstrapTax } from "./tax-bootstrap";
import { bootstrapBillingRun } from "./billing-run-bootstrap";
import { scheduleBillingRun } from "./jobs/billing-run";
import { loadOrgTimeZone } from "./org-time-zone";
import { requireProductionReady } from "./production-start";
import { bootstrapDocuments } from "./document-bootstrap";
import { bootstrapProductionValueLedger } from "./production-value-ledger-bootstrap";
import { bootstrapDisclosures } from "./disclosure-bootstrap";
import { bootstrapStoredFiles } from "./stored-files-bootstrap";

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

// Pass 41: the response log prints every /api JSON body, and two of them
// carry a provider client secret (the SetupIntent session of Pass 40; any
// payment session later). A secret is single-use and tied to one intent, but
// it has no business in stdout: any key whose name contains "secret" is
// printed as "[redacted]". Pass 44 (C6.2d): so is `payLinkUrl` - the one
// answer that carries a pay-link token (the token is the credential and is
// stored only hashed; the public routes it opens are outside /api and are
// logged by their own router with the token replaced). Pass 56 (C5.9): and
// `loginLinkUrl`, the invite / password-reset link, for the same reason.
function redactSecrets(key: string, value: unknown): unknown {
  return (/secret/i.test(key) || key === "payLinkUrl" || key === "loginLinkUrl") && typeof value === "string" ? "[redacted]" : value;
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      // Pass 60 (C5.11): the bodies are customers' names, addresses and balances. A dev log prints them; a real server's does not.
      if (capturedJsonResponse && process.env.NODE_ENV !== "production") {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse, redactSecrets)}`;
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  // Pass 60 (C5.11): a production server that is not ready says why and stops, before it writes anything.
  await requireProductionReady();
  await bootstrapOrganizations().catch((e) => console.error("Organization bootstrap error:", e));
  // Early tenancy pass: on a `db:push`-created database every table already
  // exists with org_id NOT NULL, and the org-unaware seed inserts below need
  // its Heritage default before they run. No-op on an established database.
  await bootstrapTenancy().catch((e) => console.error("Tenancy bootstrap (early) error:", e));
  // Pass 58 (C5.5): the organization's time zone, before anything asks what day it is.
  await loadOrgTimeZone().catch((e) => console.error("Time zone load error:", e));
  await bootstrapAuth().catch((e) => console.error("Auth bootstrap error:", e));
  // Pass 38 (C5.7): technicians are users - the one-time merge of the
  // technicians table into users (mint / remap, the five FKs re-pointed, the
  // table dropped). After auth (it owns users and its columns), before the
  // role profiles (the minted users hold the technician role).
  await bootstrapTechnicianUsers().catch((e) => console.error("Technician users bootstrap error:", e));
  // Pass 37 (C5.6): the role-profile tables, the per-org seed of the four
  // built-in profiles and the permission registry can() reads - before any
  // route is served (raw SQL only; the tables carry org_id from creation).
  await bootstrapRoleProfiles().catch((e) => console.error("Role profile bootstrap error:", e));
  // Pass 56 (C5.9): the invite and password-reset links - after the users
  // table is whole, before any route can make one.
  await bootstrapUserLogins().catch((e) => console.error("User login bootstrap error:", e));
  setupAuth(app);
  registerAuthRoutes(app);
  app.use("/api", requireAuth, attachOrgStorage);

  // The structure bootstraps (raw SQL, no query-builder use) run between the
  // two tenancy passes: the early one above gave every table that already
  // existed its org_id, the second one below covers the tables these create,
  // and everything after it may use the Drizzle query builder, whose schema
  // types already carry org_id. (Pass 39 corrected this note: tenancy runs
  // twice, not once "before" these.)
  await bootstrapAgreements().catch((e) => console.error("Agreement bootstrap error:", e));
  await bootstrapServiceSchedulingFoundation().catch((e) => console.error("Service scheduling bootstrap error:", e));
  await bootstrapCanonicalNoteTables().catch((e) => console.error("Note table bootstrap error:", e));
  await bootstrapOutbox().catch((e) => console.error("Outbox bootstrap error:", e));
  await bootstrapInvoices().catch((e) => console.error("Invoice bootstrap error:", e));
  // References invoices and agreements, so after both of their bootstraps.
  await bootstrapPayments().catch((e) => console.error("Payments bootstrap error:", e));
  await bootstrapStoredFiles().catch((e) => console.error("Stored files bootstrap error:", e));
  await bootstrapDocuments().catch((e) => console.error("Document bootstrap error:", e));
  await bootstrapDisclosures().catch((e) => console.error("Disclosure bootstrap error:", e));
  await bootstrapProductionValueLedger().catch((e) => console.error("Production value ledger bootstrap error:", e));
  await bootstrapTax().catch((e) => console.error("Tax bootstrap error:", e));
  await bootstrapBillingRun().catch((e) => console.error("Billing run bootstrap error:", e));
  await bootstrapTenancy().catch((e) => console.error("Tenancy bootstrap error:", e));
  // Pass 32 (C5.1a): the audit reads' index - after tenancy, which owns org_id.
  await bootstrapAudit().catch((e) => console.error("Audit bootstrap error:", e));
  await bootstrapMoney().catch((e) => console.error("Money bootstrap error:", e));
  await backfillExpectedServiceCounts().catch((e) => console.error("Production value backfill error:", e));

  await seedDatabase().catch((e) => console.error("Seed error:", e));
  await bootstrapCanonicalAccounts().catch((e) => console.error("Account bootstrap error:", e));
  // Needs accounts.legacy_customer_id populated for its account_id backfill,
  // so it must run after bootstrapCanonicalAccounts().
  await bootstrapBillingProfiles().catch((e) => console.error("Billing profile bootstrap error:", e));
  // Pass 40 (C6.1): the provider account, the provider customers and the
  // cards on file, plus billing_profiles.default_payment_method_id - after
  // the billing-profile bootstrap, which owns that table's shape.
  await bootstrapPaymentMethods().catch((e) => console.error("Payment methods bootstrap error:", e));
  // Pass 44 (C6.2d): access_tokens - the pay link's hashed tokens. After the
  // invoices it references; warns when APP_BASE_URL is missing.
  await bootstrapAccessTokens().catch((e) => console.error("Access tokens bootstrap error:", e));
  // Pass 46 (C6.3): the email provider account, the message log and the
  // vendor's message ids - after the invoices and documents they reference.
  await bootstrapEmail().catch((e) => console.error("Email bootstrap error:", e));
  await bootstrapCanonicalNotes().catch((e) => console.error("Note bootstrap error:", e));
  // Pass 56 (C5.9): a production server nobody can sign in to yet prints the
  // link that sets its first password.
  await printSetupLinks().catch((e) => console.error("Setup link error:", e));
  scheduleBillingRun();
  // Pass 42 (C6.2b): the outbox worker - drains outbox_events (the batch card
  // charge's jobs and, since Pass 46, each email message's send) every few
  // seconds; silent unless an event fails for good.
  startOutboxWorker();
  await registerRoutes(httpServer, app);

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    console.error("Internal Server Error:", err);
    
    if (res.headersSent) {
      return next(err);
    }

    return res.status(status).json({ message });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // Serve the API and the client on PORT (default 5000). No `reusePort`: it was a
  // Replit leftover, Windows has no SO_REUSEPORT, and Node 22.12+ throws ENOTSUP
  // for it there instead of ignoring it as Node 20 did.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
    },
    () => {
      log(`serving on port ${port}`);
    },
  );
})();
