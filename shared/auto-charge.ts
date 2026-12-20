// Pass 42 (PLAN_ROADMAP_V2.md C6.2b; B19; OWNER_FEEDBACK FB-023): which card
// an invoice is charged to automatically, which invoices the batch charge
// prompt offers, and the shapes its three routes answer. Shared because the
// server resolves with these rules, the routes answer these shapes and the
// client renders them.
//
// The owner's decisions of 2026-12-07 (PLAN_ROADMAP_V2.md Part E):
//   1a  the card: the agreement's, then the billing profile's, then the
//       account's default, then none.
//   1b  the agreement's card applies to an invoice when every line with an
//       amount traces to that ONE agreement - a schedule-driven or
//       initial-charge invoice through its billing event, a visit invoice
//       through each line's service. Mixed visits, non-agreement work and
//       fee / adjustment invoices use the profile's card.
//   2a  `billing_profiles.autoChargeOnFile`, frozen into the invoice's
//       snapshot at issue.
//   2b  an agreement that names its own card IS the auto-charge instruction
//       for its invoices - no second flag.
//   2c  the prompt offers only invoices with auto-charge on (2a or 2b), a
//       resolved card and something left to pay.
//   3   nothing is charged without the confirmation; each invoice is its own
//       payment; the amount is what the invoice can still take, never more.
//   4   the confirmation enqueues one outbox job per invoice; the worker
//       charges them. A decline is a final answer, never retried.
//
// No provider id appears in any shape here.

import type { PaymentMethodDisplay } from "./payment-methods";

/** Where the card an invoice resolves to came from. */
export type ChargeCardSource = "agreement" | "profile" | "account_default";

export const CHARGE_CARD_SOURCE_LABELS: Record<ChargeCardSource, string> = {
  agreement: "Agreement card",
  profile: "Billing profile card",
  account_default: "Account default card",
};

/** 400: `agreements.paymentMethodId` names no ACTIVE card of the agreement location's account. */
export const AGREEMENT_PAYMENT_METHOD_UNKNOWN = "AGREEMENT_PAYMENT_METHOD_UNKNOWN";

/** The outbox event the batch charge enqueues (port `payments`). */
export const CHARGE_INVOICE_EVENT_TYPE = "charge_invoice";

/** The most invoices one confirmation may enqueue. */
export const BATCH_CHARGE_MAX_INVOICES = 500;

/**
 * Decision 1b as a pure rule. `lines` are the invoice's lines with an amount
 * (amountCents !== 0), each with the agreement its service belongs to (null
 * for non-agreement work or a line with no service); `eventAgreementIds` are
 * the agreements of the invoice's billing events (the nightly run's charge,
 * an initial charge issued up front, a down payment riding a visit invoice).
 * A line with no service is attributed to the events' agreement when the
 * events name exactly one. Answers the one agreement, or null.
 */
export function resolveInvoiceAgreementId(
  lines: ReadonlyArray<{ serviceId: string | null; agreementId: string | null }>,
  eventAgreementIds: ReadonlyArray<string>,
): string | null {
  const eventIds = Array.from(new Set(eventAgreementIds));
  const found = new Set<string>(eventIds);
  for (const line of lines) {
    if (line.serviceId) {
      if (!line.agreementId) return null;
      found.add(line.agreementId);
    } else if (eventIds.length !== 1) {
      // A fee / adjustment line, or a line no single billing event explains.
      return null;
    }
  }
  if (!lines.length && !eventIds.length) return null;
  return found.size === 1 ? Array.from(found)[0] : null;
}

/** The last time this invoice's card charge did not go through. */
export interface AutoChargeLastDecline {
  at: string | Date;
  message: string | null;
}

/** Pass 49 (C6.5): a check for this invoice came back from the bank. */
export interface AutoChargeLastReturn {
  /** YYYY-MM-DD. */
  returnedOn: string | null;
}

/** One invoice the prompt offers. */
export interface AutoChargeCandidate {
  invoiceId: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  locationId: string | null;
  locationName: string | null;
  /** What will be charged: what the invoice can still take (its total less every unreleased application, pending ones included). */
  amountCents: number;
  card: PaymentMethodDisplay;
  cardSource: ChargeCardSource;
  /** The agreement whose card this is (cardSource "agreement"). */
  agreementName: string | null;
  /** Set when an earlier card charge for this invoice failed - listed, unchecked by default. */
  lastDecline: AutoChargeLastDecline | null;
  /** Set when a returned payment reopened this invoice - listed, unchecked by default. */
  lastReturn: AutoChargeLastReturn | null;
  /** Pass 51 (C6.6, decision 5d): the UTC day the nightly job will try this declined invoice again; null when it will not (or the switch is off). */
  nextAutoChargeOn: string | null;
}

/** GET /api/invoices/auto-charge-candidates (CHARGE_CARD). */
export interface AutoChargeCandidates {
  providerConfigured: boolean;
  providerMode: "test" | "live" | null;
  /** Why nothing can be charged at all, in words; null when it can. */
  blockedReason: string | null;
  candidates: AutoChargeCandidate[];
  /** Invoices that would be offered but already have a charge queued or in flight. */
  inFlight: number;
  totalCents: number;
}

/** POST /api/invoices/batch-charge body. The server re-resolves every invoice; the body carries no amount and no card. */
export interface BatchChargeInput {
  /** The client's key for this confirmation (a uuid): a repeated submit enqueues nothing twice. */
  batchKey: string;
  invoiceIds: string[];
}

export interface BatchChargeEnqueueResult {
  batchKey: string;
  queued: number;
  /** Invoices named that were not queued, and why (paid meanwhile, no card, already queued...). */
  skipped: Array<{ invoiceId: string; invoiceNumber: string | null; reason: string }>;
}

/** queued / processing = not answered yet; captured = charged; failed = declined; pending = the provider has not settled it; skipped = not charged, by rule; error = the job gave up. */
export type BatchChargeItemState = "queued" | "processing" | "captured" | "failed" | "pending" | "skipped" | "error";

export interface BatchChargeItem {
  invoiceId: string;
  invoiceNumber: string;
  customerName: string;
  amountCents: number;
  cardLabel: string;
  state: BatchChargeItemState;
  /** The bank's reason, the rule that skipped it, or the error. */
  message: string | null;
  paymentId: string | null;
}

/** GET /api/invoices/batch-charge/:batchKey (CHARGE_CARD) - polled by the dialog. */
export interface BatchChargeProgress {
  batchKey: string;
  total: number;
  /** Items with an answer (everything but queued / processing). */
  done: number;
  captured: number;
  failed: number;
  capturedCents: number;
  finished: boolean;
  items: BatchChargeItem[];
}

/** What the charge_invoice job stores as its result. */
export interface ChargeInvoiceJobResult {
  state: Exclude<BatchChargeItemState, "queued" | "processing" | "error">;
  message: string | null;
  paymentId: string | null;
  amountCents: number;
}

/** The charge_invoice job's payload - what the confirmation resolved, PestFlow's ids only. */
export interface ChargeInvoiceJobPayload {
  invoiceId: string;
  invoiceNumber: string;
  customerName: string;
  paymentMethodId: string;
  cardLabel: string;
  /** The amount the office confirmed; the job charges no more than this and no more than the invoice can take when it runs. */
  amountCents: number;
  actorUserId: string | null;
  actorLabel: string | null;
  /** Pass 51 (C6.6): set on the nightly job's own charges - the run they belong to. */
  autoChargeRunId?: string | null;
}

export function isBatchChargeItemSettled(state: BatchChargeItemState): boolean {
  return state !== "queued" && state !== "processing";
}

export const BATCH_CHARGE_STATE_LABELS: Record<BatchChargeItemState, string> = {
  queued: "Queued",
  processing: "Charging",
  captured: "Charged",
  failed: "Declined",
  pending: "Not settled yet",
  skipped: "Not charged",
  error: "Error",
};

// =============================================================================
// Pass 51 (PLAN_ROADMAP_V2.md C6.6; Part E, "Owner's decisions of 2026-12-19
// for Pass 51"): the nightly auto-charge. The office's confirmed batch above
// is unchanged; this is the same charge job with nobody confirming.
//
//   1  an organization switch, off by default (MANAGE_SETTINGS); a preview of
//      what tonight's run would charge and what it holds back.
//   2  every open invoice with the standing instruction, issued on or after a
//      floor date; one reopened after money was released, or one whose card
//      the office tried by hand and that declined, is left to the office.
//   3  the first night on or after the due date (the issue date without one).
//   4  the card must carry the cardholder's authorization (payment_methods).
//   5  three automatic attempts: the first night, 3 and 7 days after it; a
//      decline the bank marks final, or a 3-D Secure demand, ends it at once.
//   7  what the invoice can still take; an optional cap holds larger ones.
//   8  each charge is keyed on invoice + UTC day - a night run twice charges once.
//   9  the run log (auto_charge_runs); payments signed "System (auto-charge)".
//
// Pass 51b (the owner's review of 2026-12-20): the office's alert opens when
// the automatic tries are over, not at the first decline (B6); it is worked
// like a returned payment's - follow-ups keep it open, money or "Mark
// resolved" closes it, never two open for one invoice (B5); and a card saved
// through Process card can carry the authorization, behind a setting (B14).
// =============================================================================

/** Who an automatic charge's payment, audit rows and run are signed by. */
export const AUTO_CHARGE_ACTOR_LABEL = "System (auto-charge)";

/** app_settings keys. No row = off / no floor date / no cap. */
export const AUTO_CHARGE_SETTING_KEYS = {
  enabled: "auto_charge_nightly",
  startDate: "auto_charge_start_date",
  maxChargeCents: "auto_charge_max_cents",
  /** Pass 51b (B14): "on" = a card saved through Process card is recorded as authorized for automatic charges. */
  processCardAuthorizes: "auto_charge_process_card_authorizes",
} as const;

/** payment_methods.autoChargeAuthorizationNote of an authorization the Process card dialog recorded (method PHONE). */
export const PROCESS_CARD_AUTHORIZATION_NOTE = "Recorded with Process card";

/** A guard against a typo, not a business rule. */
export const AUTO_CHARGE_CAP_MAX_CENTS = 100_000_000;

/** GET /api/auto-charge (in the overview) and PATCH /api/auto-charge/settings (MANAGE_SETTINGS). */
export interface AutoChargeSettings {
  enabled: boolean;
  /** YYYY-MM-DD: only invoices issued on or after this UTC day are charged by the job. */
  startDate: string | null;
  /** The largest automatic charge; null = no cap. */
  maxChargeCents: number | null;
  /** Pass 51b (B14): a card saved through Process card's "also save this card" is authorized for automatic charges, by the user who took it. Off by default. */
  processCardAuthorizes: boolean;
}

export function normalizeAutoChargeSettings(raw: { enabled: string | null; startDate: string | null; maxChargeCents: string | null; processCardAuthorizes?: string | null }): AutoChargeSettings {
  const cap = raw.maxChargeCents && /^\d+$/.test(raw.maxChargeCents) ? Number(raw.maxChargeCents) : 0;
  return {
    enabled: raw.enabled === "on",
    startDate: raw.startDate && /^\d{4}-\d{2}-\d{2}$/.test(raw.startDate) ? raw.startDate : null,
    maxChargeCents: cap > 0 && cap <= AUTO_CHARGE_CAP_MAX_CENTS ? cap : null,
    processCardAuthorizes: raw.processCardAuthorizes === "on",
  };
}

export const AUTO_CHARGE_ERROR_CODES = {
  /** 409: "Run now" while the switch is off. */
  OFF: "AUTO_CHARGE_OFF",
  /** 400: a settings value or an authorization the rules refuse. */
  INVALID: "AUTO_CHARGE_INVALID",
  /** 404: no run of this org with that id. */
  RUN_NOT_FOUND: "AUTO_CHARGE_RUN_NOT_FOUND",
} as const;

/** Decision 5a: the days after the FIRST automatic attempt on which each attempt is made. Its length is the most attempts an invoice gets. */
export const AUTO_CHARGE_ATTEMPT_OFFSET_DAYS = [0, 3, 7] as const;

/**
 * Decision 5b: failure codes after which the job never tries the card again.
 * The provider's own decline codes for a card that cannot work (lost, stolen,
 * expired, closed, a wrong number, the bank saying not to retry), plus the
 * 3-D Secure demand - nobody is there to answer it.
 */
export const AUTO_CHARGE_FINAL_FAILURE_CODES: ReadonlyArray<string> = [
  "authentication_required",
  "lost_card",
  "stolen_card",
  "pickup_card",
  "expired_card",
  "incorrect_number",
  "invalid_number",
  "invalid_account",
  "invalid_expiry_month",
  "invalid_expiry_year",
  "card_not_supported",
  "restricted_card",
  "do_not_try_again",
  "revocation_of_authorization",
  "revocation_of_all_authorizations",
  "stop_payment_order",
  "fraudulent",
];

export function isFinalAutoChargeFailure(code: string | null | undefined): boolean {
  return !!code && AUTO_CHARGE_FINAL_FAILURE_CODES.includes(code);
}

/** One card attempt made for an invoice, oldest first in a list. */
export interface AutoChargeAttempt {
  /** The UTC day it was made. */
  on: string;
  /** payments.status. */
  status: string;
  failureCode: string | null;
  /** Made by the nightly job (false = the office's dialog or batch). */
  automatic: boolean;
}

function addUtcDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * Where an invoice stands in the automatic schedule, from its card attempts
 * (oldest first). Pure - the plan, the office's list and the decline notice
 * all read this one rule.
 *
 *   first    no automatic attempt yet: due on the invoice's own date.
 *   retry    declined `failed` time(s); the next try is on `nextOn` (which may
 *            already have come).
 *   stopped  a final decline, or every attempt used.
 *   office   the latest attempt is the office's own and it failed (decision 2d).
 */
export type AutoChargeSchedule =
  | { state: "first" }
  | { state: "retry"; failed: number; nextOn: string }
  | { state: "stopped"; failed: number; final: boolean }
  | { state: "office" };

/** Pass 51b (B6): the automatic tries for an invoice are over - nothing more will be tried without the office. This is when its alert opens. */
export function autoChargeTriesAreOver(attempts: ReadonlyArray<AutoChargeAttempt>): boolean {
  return resolveAutoChargeSchedule(attempts).state !== "retry";
}

export function resolveAutoChargeSchedule(attempts: ReadonlyArray<AutoChargeAttempt>): AutoChargeSchedule {
  const failed = attempts.filter((attempt) => attempt.status === "FAILED");
  const latest = failed[failed.length - 1];
  if (latest && !latest.automatic) return { state: "office" };
  const automatic = failed.filter((attempt) => attempt.automatic);
  if (!automatic.length) return { state: "first" };
  if (automatic.some((attempt) => isFinalAutoChargeFailure(attempt.failureCode))) return { state: "stopped", failed: automatic.length, final: true };
  if (automatic.length >= AUTO_CHARGE_ATTEMPT_OFFSET_DAYS.length) return { state: "stopped", failed: automatic.length, final: false };
  return { state: "retry", failed: automatic.length, nextOn: addUtcDays(automatic[0].on, AUTO_CHARGE_ATTEMPT_OFFSET_DAYS[automatic.length]) };
}

/** Why the job does not charge an invoice that carries the standing instruction tonight. */
export const AUTO_CHARGE_HOLD_CODES = [
  "NO_AUTHORIZATION",
  "OVER_LIMIT",
  "BEFORE_START_DATE",
  "NOT_DUE",
  "RETRY_LATER",
  "STOPPED",
  "OFFICE_DECLINE",
  "REOPENED",
  "NO_CARD",
  "CARD_MODE",
  "IN_FLIGHT",
  "ALREADY_TODAY",
] as const;
export type AutoChargeHoldCode = (typeof AUTO_CHARGE_HOLD_CODES)[number];

export const AUTO_CHARGE_HOLD_LABELS: Record<AutoChargeHoldCode, string> = {
  NO_AUTHORIZATION: "No authorization on record for the card",
  OVER_LIMIT: "Over the largest automatic charge",
  BEFORE_START_DATE: "Issued before the start date",
  NOT_DUE: "Not due yet",
  RETRY_LATER: "Declined - waiting for the next automatic try",
  STOPPED: "Declined - no automatic try left",
  OFFICE_DECLINE: "Declined when the office charged it",
  REOPENED: "Reopened after a payment was released",
  NO_CARD: "No card on file",
  CARD_MODE: "Card saved in the other mode or under another provider",
  IN_FLIGHT: "A charge is already queued or in flight",
  ALREADY_TODAY: "Already tried today",
};

/** One invoice the job holds back, and why. */
export interface AutoChargeHeldItem {
  invoiceId: string;
  invoiceNumber: string;
  customerName: string;
  amountCents: number;
  code: AutoChargeHoldCode;
  /** The label, with the date or the limit where there is one. */
  reason: string;
  /** NOT_DUE / RETRY_LATER: the UTC day the job will take it. */
  nextOn: string | null;
}

/** What a run would do, in totals - the switch's confirmation and the card's standing line. */
export interface AutoChargePreview {
  /** The UTC day the plan was made for. */
  asOf: string;
  chargeCount: number;
  chargeCents: number;
  held: Array<{ code: AutoChargeHoldCode; label: string; count: number; cents: number }>;
}

export type AutoChargeRunTrigger = "schedule" | "manual";

/** One run of the job: GET /api/auto-charge/runs (CHARGE_CARD). */
export interface AutoChargeRunSummary {
  id: string;
  trigger: AutoChargeRunTrigger;
  /** The UTC day it ran for. */
  runDate: string;
  mode: "test" | "live" | null;
  startedAt: string | Date;
  /** Who pressed "Run now"; null for the schedule. */
  startedByLabel: string | null;
  /** Why it charged nothing at all (no provider connected), else null. */
  note: string | null;
  queued: number;
  charged: number;
  declined: number;
  /** Not settled yet, skipped by a rule when the job ran, or given up after errors. */
  other: number;
  chargedCents: number;
  held: number;
  finished: boolean;
}

/** GET /api/auto-charge/runs/:id. */
export interface AutoChargeRunDetail extends AutoChargeRunSummary {
  items: BatchChargeItem[];
  heldItems: AutoChargeHeldItem[];
}

/** GET /api/auto-charge (CHARGE_CARD or MANAGE_SETTINGS). */
export interface AutoChargeOverview {
  settings: AutoChargeSettings;
  providerConfigured: boolean;
  providerMode: "test" | "live" | null;
  /** What tonight's run would do under the stored settings (computed with the switch off too). Null without a provider. */
  preview: AutoChargePreview | null;
  lastRun: AutoChargeRunSummary | null;
}

/** "Auto-charge: last run 2026-12-19 - 4 charged, 1 declined, 2 held". */
export function describeAutoChargeRun(run: Pick<AutoChargeRunSummary, "runDate" | "charged" | "declined" | "held" | "other" | "note" | "finished" | "queued">): string {
  if (run.note) return `${run.runDate} - ${run.note}`;
  const parts = [`${run.charged} charged`, `${run.declined} declined`];
  if (run.other) parts.push(`${run.other} not charged`);
  if (run.held) parts.push(`${run.held} held`);
  return `${run.runDate} - ${parts.join(", ")}${run.finished ? "" : " (still running)"}`;
}