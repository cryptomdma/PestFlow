import { getOrgTimeZone, orgToday } from "@shared/org-time";
import cron from "node-cron";
import { and, eq, isNotNull, lte, sql } from "drizzle-orm";
import { db } from "../db";
import { agreements, appSettings, billingPlans } from "@shared/schema";
import { AUTO_CHARGE_SETTING_KEYS } from "@shared/auto-charge";
import { NIGHTLY_INVOICE_EMAIL_SETTING_KEYS } from "@shared/email";
import { kickOutboxWorker } from "./outbox-worker";
import { isScheduleBilledPlan, resolveBillingPlanCharge } from "@shared/billing-plan";
import { advanceAgreementDate, createOrgScopedStorage } from "../storage";

export interface BillingRunResult {
  due: number;
  invoiced: number;
  skipped: number;
  errors: number;
}

// PLAN_BILLING_V1.md §1.6 path 2 - the primary path for agreement revenue.
// An agreement sells coverage; it's billed on the plan's schedule whether
// or not a technician showed up. Must be idempotent per (agreement x
// period) and safe to re-run after a failure - enforced by the permanent
// unique index on billing_events(agreementId, periodKey), not by anything
// in this function's own control flow, so a crash mid-run and a re-trigger
// both resolve correctly on the next pass.
export async function runBillingCycle(): Promise<BillingRunResult> {
  const today = orgToday();
  const dueAgreements = await db
    .select()
    .from(agreements)
    .where(and(eq(agreements.status, "ACTIVE"), isNotNull(agreements.nextBillingDate), lte(agreements.nextBillingDate, today)));

  const result: BillingRunResult = { due: dueAgreements.length, invoiced: 0, skipped: 0, errors: 0 };

  for (const agreement of dueAgreements) {
    try {
      if (!agreement.billingPlanId || agreement.priceCents == null || !agreement.nextBillingDate) {
        result.skipped += 1;
        continue;
      }

      const [plan] = await db.select().from(billingPlans).where(and(eq(billingPlans.orgId, agreement.orgId), eq(billingPlans.id, agreement.billingPlanId)));

      // Skipped here means "the visit invoice charges for this instead" -
      // PER_SERVICE is inherently service-driven (path 1, handled by
      // generateInvoiceFromServiceRecord), ON_AGREEMENT_START charges once up
      // front, and INSTALLMENT needs its own remaining-balance tracking,
      // deferred rather than approximated here. Both sides read this one
      // predicate so a plan can never be skipped by both of them.
      if (!isScheduleBilledPlan(plan)) {
        result.skipped += 1;
        continue;
      }

      const periodKey = agreement.nextBillingDate;

      // The amount is resolveBillingPlanCharge's (shared/billing-plan.ts):
      // the contract price REMAINING after the initial charge (D4, owner
      // review: a down payment counts toward the price - $400 with $100 down
      // leaves $300 for the schedule), spread over the term's billing periods,
      // one fewer when the plan's up-front money buys period 1. Shared with
      // the agreement card's pill (D6) so what the office sees is what this
      // run bills. PER_VISIT cannot occur past the predicate above and a null
      // amount cannot occur past the price check; both are kept as skips
      // rather than assumed away.
      const charge = resolveBillingPlanCharge(plan, agreement);
      if (charge.kind === "PER_VISIT" || charge.amountCents == null) {
        result.skipped += 1;
        continue;
      }
      const amountCents = charge.amountCents;
      let nextBillingDate: string | null;

      if (charge.kind === "ONCE") {
        nextBillingDate = null;
      } else {
        const termEndDate = advanceAgreementDate(agreement.startDate, agreement.termUnit, agreement.termInterval);
        const candidateNext = advanceAgreementDate(periodKey, charge.intervalUnit, charge.intervalCount);
        nextBillingDate = candidateNext < termEndDate ? candidateNext : null;
      }

      const storage = createOrgScopedStorage(agreement.orgId);
      await storage.generateScheduleDrivenInvoice({
        agreementId: agreement.id,
        periodKey,
        amountCents,
        nextBillingDate,
      });
      result.invoiced += 1;
    } catch (err) {
      result.errors += 1;
      console.error(`Billing run error for agreement ${agreement.id}:`, err);
    }
  }

  return result;
}

export interface AutoChargeNightResult {
  orgs: number;
  queued: number;
  held: number;
  errors: number;
}

// Pass 51 (PLAN_ROADMAP_V2.md C6.6): the charges nobody confirms - one run
// per organization whose switch is on (storage.runAutoCharge, which plans,
// writes the run log and enqueues the jobs; the outbox worker charges them).
// An organization's failure is logged and does not stop the others.
export async function runAutoChargeCycle(): Promise<AutoChargeNightResult> {
  const enabled = await db
    .select({ orgId: appSettings.orgId })
    .from(appSettings)
    .where(and(eq(appSettings.key, AUTO_CHARGE_SETTING_KEYS.enabled), eq(appSettings.value, "on")));
  const result: AutoChargeNightResult = { orgs: enabled.length, queued: 0, held: 0, errors: 0 };
  for (const { orgId } of enabled) {
    try {
      const run = await createOrgScopedStorage(orgId).runAutoCharge("schedule");
      if (run) {
        result.queued += run.queued;
        result.held += run.held;
      }
    } catch (err) {
      result.errors += 1;
      console.error(`Auto-charge run error for organization ${orgId}:`, err);
    }
  }
  if (result.queued > 0) kickOutboxWorker();
  return result;
}

export interface InvoiceEmailNightResult {
  orgs: number;
  queued: number;
  noAddress: number;
  errors: number;
}

// Pass 52 (PLAN_ROADMAP_V2.md C6.3d): the billing run's invoices are emailed
// by the night - one send per organization whose switch is on
// (storage.runNightlyInvoiceEmail writes the messages and their outbox jobs;
// the worker sends them). It runs BEFORE the charges are queued and the
// worker takes jobs oldest first, so an invoice's email leaves before its
// card is tried. An invoice with no address is counted, not guessed - it
// stays on "Email unsent invoices" - and it is still charged (decision 2c).
export async function runInvoiceEmailCycle(): Promise<InvoiceEmailNightResult> {
  const enabled = await db
    .select({ orgId: appSettings.orgId })
    .from(appSettings)
    .where(and(eq(appSettings.key, NIGHTLY_INVOICE_EMAIL_SETTING_KEYS.enabled), eq(appSettings.value, "on")));
  const result: InvoiceEmailNightResult = { orgs: enabled.length, queued: 0, noAddress: 0, errors: 0 };
  for (const { orgId } of enabled) {
    try {
      const sent = await createOrgScopedStorage(orgId).runNightlyInvoiceEmail();
      if (sent) {
        result.queued += sent.queued;
        result.noAddress += sent.noAddress;
      }
    } catch (err) {
      result.errors += 1;
      console.error(`Nightly invoice email error for organization ${orgId}:`, err);
    }
  }
  return result;
}

/** The advisory-lock key of the nightly job ("PestFlow nightly"), one per database. */
const NIGHTLY_JOB_LOCK_KEY = 5106602;

// The whole night's work under ONE database lock (decision 8a; Pass 42's 4c
// left the run unguarded because it charged nothing): the billing run writes
// its invoices, their emails are queued (Pass 52), then the auto-charge takes
// what is due - bill, email, charge. A second server, or a
// run still going when the next one fires, finds the lock held and does
// nothing. The lock is a transaction-level advisory lock on a connection that
// does no other work, so it is released when the job ends or the process dies.
export async function runNightlyJob(): Promise<{ billing: BillingRunResult; invoiceEmail: InvoiceEmailNightResult; autoCharge: AutoChargeNightResult } | null> {
  return db.transaction(async (tx) => {
    const locked = await tx.execute(sql`SELECT pg_try_advisory_xact_lock(${NIGHTLY_JOB_LOCK_KEY}) AS locked`);
    if (!(locked.rows[0] as { locked?: boolean } | undefined)?.locked) {
      return null;
    }
    const billing = await runBillingCycle();
    const invoiceEmail = await runInvoiceEmailCycle();
    const autoCharge = await runAutoChargeCycle();
    // The charges' own kick is skipped when nothing was charged.
    if (invoiceEmail.queued > 0 && autoCharge.queued === 0) kickOutboxWorker();
    return { billing, invoiceEmail, autoCharge };
  });
}

let nightlyTask: ReturnType<typeof cron.schedule> | null = null;

// Pass 58 (C5.5): 3 AM on the organization's clock, wherever the server runs - an hour that exists exactly once every
// night, also when the clocks change (2 AM does not). Called again when Settings changes the zone.
export function scheduleBillingRun(): void {
  void nightlyTask?.destroy();
  nightlyTask = cron.schedule("0 3 * * *", () => {
    runNightlyJob()
      .then((result) => {
        if (!result) {
          console.log("Nightly job skipped: another run holds the lock");
          return;
        }
        console.log(`Billing run complete: ${JSON.stringify(result.billing)}`);
        if (result.invoiceEmail.orgs > 0) console.log(`Nightly invoice email complete: ${JSON.stringify(result.invoiceEmail)}`);
        if (result.autoCharge.orgs > 0) console.log(`Auto-charge run complete: ${JSON.stringify(result.autoCharge)}`);
      })
      .catch((err) => console.error("Nightly job failed:", err));
  }, { timezone: getOrgTimeZone() });
}
