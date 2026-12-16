import type { Express, Request, Response, NextFunction } from "express";
import { ZodError, z } from "zod";
import {
  PAY_LINK_ERROR_CODES,
  PAY_LINK_GENERIC_MESSAGE,
  PAY_LINK_PAGE_PREFIX,
  PAY_LINK_PUBLIC_PREFIX,
  PAY_LINK_RATE_LIMITS,
  PAY_LINK_TOKEN_PATTERN,
} from "@shared/pay-link";
import { PaymentProviderError } from "./integrations/payments/types";
import { hashPayLinkToken } from "./pay-link-token";
import { createRateLimiter } from "./rate-limit";
import { PaymentChargeError, PaymentMethodError, createOrgScopedStorage, findAccessTokenOrgId, type IStorage } from "./storage";

// Pass 44 (PLAN_ROADMAP_V2.md C6.2d): the pay link's public routes - with
// the provider's webhook, the only routes outside /api. They cannot sit
// under /api (every /api route is behind requireAuth, and the payer has no
// login); they are registered before the SPA catch-all. The credential is
// the token in the path: its hash finds the organization (the one unscoped
// read) and that organization's storage decides whether the link opens
// anything. A logged-in office user is treated exactly like a stranger -
// nothing here reads the session.
//
//   GET  /public/pay/:token            the page's data (PublicPayView)
//   GET  /public/pay/:token/document   the stored invoice PDF
//   POST /public/pay/:token/intent     create the on-session intent (writes nothing)
//   POST /public/pay/:token/complete   read the intent back and record the payment
//
// Every dead link - unknown, malformed, expired, revoked, a voided invoice -
// gets ONE answer: 404 PAY_LINK_NOT_FOUND with a message that names nothing.
// Rate limits (in-process, shared/pay-link.ts): every request per IP; dead
// links per IP (a guesser is shut out of all four routes for the window);
// payment attempts per link. Over a limit: 429.
//
// The token never reaches stdout: the /api response logger does not see
// these paths, and the line written here prints "[token]" in its place and
// no body. The answers are no-store / no-referrer / noindex, as is the page
// itself, so the address is not cached, indexed or sent to the provider's
// script as a referrer.

const perIpLimiter = createRateLimiter(PAY_LINK_RATE_LIMITS.perIp);
const unknownPerIpLimiter = createRateLimiter(PAY_LINK_RATE_LIMITS.unknownPerIp);
const attemptsPerLinkLimiter = createRateLimiter(PAY_LINK_RATE_LIMITS.attemptsPerLink);

const intentSchema = z
  .object({ amountCents: z.number().int().positive(), payerName: z.string().max(400), receiptEmail: z.string().max(400).nullable().optional() })
  .strict();
const completeSchema = z.object({ paymentIntentId: z.string().trim().min(3).max(255) }).strict();

function setPrivateHeaders(res: Response): void {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
}

function logPublicRequest(req: Request, res: Response, suffix: string, startedAt: number): void {
  const time = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true });
  console.log(`${time} [express] ${req.method} ${PAY_LINK_PUBLIC_PREFIX}[token]${suffix} ${res.statusCode} in ${Date.now() - startedAt}ms`);
}

const notFound = (res: Response) => res.status(404).json({ code: PAY_LINK_ERROR_CODES.NOT_FOUND, message: PAY_LINK_GENERIC_MESSAGE });
const rateLimited = (res: Response) =>
  res.status(429).json({ code: PAY_LINK_ERROR_CODES.RATE_LIMITED, message: "Too many requests. Please wait a few minutes and try again." });

type PublicAction = (context: { storage: IStorage; tokenHash: string; req: Request; res: Response }) => Promise<"not_found" | "rate_limited" | void>;

function publicPayRoute(suffix: string, action: PublicAction) {
  return async (req: Request, res: Response) => {
    const startedAt = Date.now();
    res.on("finish", () => logPublicRequest(req, res, suffix, startedAt));
    setPrivateHeaders(res);
    const ip = req.ip || "unknown";
    try {
      if (unknownPerIpLimiter.isExhausted(ip) || !perIpLimiter.consume(ip)) {
        return rateLimited(res);
      }
      const token = String(req.params.token ?? "");
      const tokenHash = PAY_LINK_TOKEN_PATTERN.test(token) ? hashPayLinkToken(token) : null;
      const orgId = tokenHash ? await findAccessTokenOrgId(tokenHash) : null;
      if (!tokenHash || !orgId) {
        unknownPerIpLimiter.consume(ip);
        return notFound(res);
      }
      const outcome = await action({ storage: createOrgScopedStorage(orgId), tokenHash, req, res });
      if (outcome === "not_found") {
        unknownPerIpLimiter.consume(ip);
        return notFound(res);
      }
      if (outcome === "rate_limited") {
        return rateLimited(res);
      }
    } catch (e: unknown) {
      if (res.headersSent) return;
      if (e instanceof ZodError) {
        return res.status(400).json({ message: "The request was not understood." });
      }
      if (e instanceof PaymentChargeError) {
        if (e.code === PAY_LINK_ERROR_CODES.NOT_FOUND) {
          unknownPerIpLimiter.consume(ip);
          return notFound(res);
        }
        return res.status(e.status).json({ code: e.code, message: e.message });
      }
      // A provider or configuration failure: the office's wording ("connect
      // one under Settings") is not the customer's. Logged without the token.
      if (e instanceof PaymentProviderError || e instanceof PaymentMethodError) {
        console.error(`Pay link ${suffix || "/"}: ${e.code} - ${e.message}`);
        return res.status(e.status === 409 ? 409 : 502).json({
          code: PAY_LINK_ERROR_CODES.UNAVAILABLE,
          message: "Online payment is not available right now. Please try again later or contact the company that sent this link.",
        });
      }
      console.error(`Pay link ${suffix || "/"} error:`, e instanceof Error ? e.message : e);
      return res.status(500).json({ message: "Something went wrong. Please try again." });
    }
  };
}

export function registerPublicPayRoutes(app: Express): void {
  // The page itself is the SPA shell served by the catch-all; these headers ride on it.
  app.use(PAY_LINK_PAGE_PREFIX.replace(/\/$/, ""), (_req: Request, res: Response, next: NextFunction) => {
    setPrivateHeaders(res);
    next();
  });

  app.get(
    `${PAY_LINK_PUBLIC_PREFIX}:token`,
    publicPayRoute("", async ({ storage, tokenHash, res }) => {
      const view = await storage.getPublicPayView(tokenHash);
      if (!view) return "not_found";
      res.json(view);
    }),
  );

  app.get(
    `${PAY_LINK_PUBLIC_PREFIX}:token/document`,
    publicPayRoute("/document", async ({ storage, tokenHash, res }) => {
      const found = await storage.getPublicPayDocument(tokenHash);
      if (!found) return "not_found";
      res.setHeader("Content-Type", found.document.mimeType);
      res.setHeader("Content-Disposition", `inline; filename="invoice-${found.invoiceNumber}.pdf"`);
      res.send(Buffer.from(found.document.contentBase64, "base64"));
    }),
  );

  app.post(
    `${PAY_LINK_PUBLIC_PREFIX}:token/intent`,
    publicPayRoute("/intent", async ({ storage, tokenHash, req, res }) => {
      const validated = intentSchema.parse(req.body ?? {});
      // A dead link is answered as one before an attempt is counted against it.
      if (!(await storage.getPublicPayView(tokenHash))) return "not_found";
      if (!attemptsPerLinkLimiter.consume(tokenHash)) return "rate_limited";
      res.status(201).json(await storage.createPayLinkIntent(tokenHash, validated));
    }),
  );

  app.post(
    `${PAY_LINK_PUBLIC_PREFIX}:token/complete`,
    publicPayRoute("/complete", async ({ storage, tokenHash, req, res }) => {
      const validated = completeSchema.parse(req.body ?? {});
      res.json(await storage.completePayLinkPayment(tokenHash, validated));
    }),
  );
}
