// The vocabulary for the payments ledger - PLAN_BILLING_V1_1.md D5 (payments-
// lite) and D4 (unapplied balances live at the LOCATION). Shared because the
// server validates and transitions it, the routes enum-check it, and the
// client renders it; one file so a label and a state can never disagree.
//
// The ledger is append-only. A payment, an application, and a credit memo
// are events; a mistake is corrected by a new event (release, void, re-entry),
// never by editing the amount on the row that was wrong. The status columns
// below are lifecycle stamps (who/when/why), not edits of what was recorded.

/** CASH | CHECK | OTHER are the manual instruments the office and the field
 *  record by hand. CARD is written only by the charge through the provider
 *  (Pass 41, PLAN_ROADMAP_V2.md C6.2a: POST /api/invoices/:id/charge) - the
 *  Record Payment route still refuses it, since a card payment is a fact the
 *  provider reports, never one a user types. ACH is named and not captured. */
export const PAYMENT_METHODS = ["CASH", "CHECK", "OTHER", "CARD", "ACH"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const MANUAL_PAYMENT_METHODS = ["CASH", "CHECK", "OTHER"] as const;

/**
 * PENDING: recorded, not yet counted toward the invoice (a cash or check
 *   payment posts here and shows on the invoice without marking it paid).
 * CONFIRMED: the office confirmed it cleared / was banked; it now counts.
 * VOIDED: recorded in error; carries no value and can hold no applications.
 * REFUNDED: money returned to the customer; likewise holds no applications.
 * CAPTURED: a card charge the provider approved (Pass 41, C6.2a). The
 *   provider's word is authoritative, so it counts AT ONCE with no office
 *   confirmation (PLAN_BILLING_V1.md §1.4) and is reversed only by a refund -
 *   never voided, never hand-confirmed.
 * FAILED: a card charge the provider declined, or one the bank would only
 *   approve with the cardholder present. Kept as the record of the attempt;
 *   it carries no value and is never applied.
 * RETURNED: a check, money order or cashier's check the bank sent back (Pass
 *   49, C6.5; shared/returned-payments.ts). Every invoice it covered was
 *   released and reopened in the act that marked it; it carries no value and
 *   never changes again. Not a void - it was not recorded in error.
 * AUTHORIZED is named for an authorize-then-capture flow nothing uses.
 * A card charge is PENDING only between the row being written and the
 *   provider answering (or while the provider reports it as processing).
 */
export const PAYMENT_STATUSES = ["PENDING", "CONFIRMED", "VOIDED", "REFUNDED", "AUTHORIZED", "CAPTURED", "FAILED", "RETURNED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** A payment in one of these states has value: it can be applied, and (once
 *  CONFIRMED or CAPTURED) it counts toward an invoice's amount paid. */
export function paymentHoldsValue(status: string): boolean {
  return status === "PENDING" || status === "CONFIRMED" || status === "CAPTURED";
}

/** Whether applications of this payment count toward amountPaidCents (D5:
 *  PENDING shows on the invoice but does not mark it paid). A CAPTURED card
 *  charge counts exactly as a CONFIRMED cash or check payment does. */
export function paymentCountsAsPaid(status: string): boolean {
  return status === "CONFIRMED" || status === "CAPTURED";
}

/** CARD and ACH money moves through the payment provider: it is charged and
 *  refunded there, and the ledger records what the provider reports. */
export function isProviderBackedPaymentMethod(method: string): boolean {
  return method === "CARD" || method === "ACH";
}

// ---------------------------------------------------------------------------
// Pass 45 (PLAN_ROADMAP_V2.md C6.2e): partial refunds. A payment's amount
// never changes; each refund is its own payment_refunds row, and the payment
// carries their total (`refundedCents`). What the payment is still worth -
// what can be applied, what sits on the location's account, what a report
// counts - is amount less refunds, and EVERY reader takes it from here.
// ---------------------------------------------------------------------------

/** What a payment is still worth: its amount less everything refunded from it. */
export function paymentNetCents(payment: { amountCents: number; refundedCents?: number | null }): number {
  return Math.max(payment.amountCents - (payment.refundedCents ?? 0), 0);
}

/** A payment that counted, was refunded in part, and still holds the rest - a label on the row, not a status. */
export function isPartiallyRefunded(payment: { status: string; amountCents: number; refundedCents?: number | null }): boolean {
  return paymentHoldsValue(payment.status) && (payment.refundedCents ?? 0) > 0;
}

/** Only money that counted can be refunded: a CONFIRMED cash / check / other payment (a record of a refund made outside the app) or a CAPTURED card charge (through the provider). */
export function paymentIsRefundable(payment: { status: string; amountCents: number; refundedCents?: number | null }): boolean {
  return paymentCountsAsPaid(payment.status) && paymentNetCents(payment) > 0;
}

/**
 * Pass 48 (C6.3c): why a payment has no receipt to send; null = it has one.
 * A cash / check / other payment has one from the moment it is RECORDED - the
 * customer's proof of paying at the time of service - not only once the
 * office confirms it (owner, 2026-12-16). Card and bank money has one once
 * the provider says it moved.
 */
export function describeReceiptBlock(payment: { status: string; method: string; amountCents: number; refundedCents?: number | null }): string | null {
  if (payment.status === "VOIDED") return "The payment was voided, so it has no receipt.";
  if (payment.status === "RETURNED") return "The payment was returned by the bank, so it has no receipt.";
  if (payment.status === "FAILED") return "The payment did not go through, so it has no receipt.";
  if (payment.status === "REFUNDED" || paymentNetCents(payment) <= 0) return "The payment was refunded in full, so it has no receipt.";
  if (paymentCountsAsPaid(payment.status)) return null;
  if (payment.status === "PENDING" && !isProviderBackedPaymentMethod(payment.method)) return null;
  return "The payment has not settled yet, so it has no receipt.";
}

export const PAYMENT_REFUND_STATUSES = ["PENDING", "COMPLETED", "FAILED"] as const;
export type PaymentRefundStatus = (typeof PAYMENT_REFUND_STATUSES)[number];

/** Whether a refund row holds its amount: a PENDING one reserves it while the provider is asked, a COMPLETED one returned it, a FAILED one never did. */
export function refundHoldsAmount(status: string): boolean {
  return status === "PENDING" || status === "COMPLETED";
}

/** POST /api/payments/:id/refund body. */
export interface RefundPaymentInput {
  reason: string;
  /** Omitted = everything still refundable. */
  amountCents?: number | null;
  /**
   * The invoices the office agreed to take the money from, in order, when the
   * refund is more than the payment's unapplied part. Each named application
   * is released whole and what the refund does not need is applied back to
   * the same invoice. The request is refused when these do not cover it.
   */
  releaseFromInvoiceIds?: string[];
  /** The client's key for this request (one per dialog open); a repeat answers the first and refunds nothing. */
  idempotencyKey?: string | null;
}

/** One completed refund as the ledger panel lists it under its payment. Dates are ISO strings. */
export interface PaymentRefundInfo {
  id: string;
  paymentId: string;
  amountCents: number;
  reason: string;
  refundedByLabel: string | null;
  refundedAt: string;
}

/** GET /api/payments/:id/refund-options - what the Refund dialog opens with (REFUND_PAYMENT). */
export interface PaymentRefundOptions {
  paymentId: string;
  method: string;
  status: string;
  amountCents: number;
  refundedCents: number;
  /** amount - refunded: the most this dialog can refund. 0 when the payment is not refundable. */
  refundableCents: number;
  /** The part of that not applied to any invoice - refundable without touching one. */
  unappliedCents: number;
  /** True for a card payment: the money goes back to the card through the provider. */
  throughProvider: boolean;
  /** Why nothing can be refunded, in words; null when something can. */
  blockedReason: string | null;
  /** The payment's live applications, newest first - what a larger refund is taken from. */
  applications: Array<{ applicationId: string; invoiceId: string; invoiceNumber: string; amountCents: number; appliedAt: string }>;
}

/** One step of a refund's plan: an application released whole, and what goes back on the same invoice. */
export interface RefundReleaseStep {
  invoiceId: string;
  releasedCents: number;
  reappliedCents: number;
}

/**
 * What a refund of `amountCents` does to the payment's applications. Pure, so
 * the dialog shows exactly what the server will do. The refund takes the
 * unapplied part first; the rest comes from `applications` in the order
 * given - each released whole, the last one's surplus applied back.
 * `shortCents` > 0 means the applications given do not cover it.
 */
export function planRefundRelease(input: {
  amountCents: number;
  unappliedCents: number;
  applications: Array<{ invoiceId: string; amountCents: number }>;
}): { steps: RefundReleaseStep[]; shortCents: number } {
  let needed = Math.max(input.amountCents - Math.max(input.unappliedCents, 0), 0);
  const steps: RefundReleaseStep[] = [];
  for (const application of input.applications) {
    if (needed <= 0) break;
    const taken = Math.min(application.amountCents, needed);
    steps.push({ invoiceId: application.invoiceId, releasedCents: application.amountCents, reappliedCents: application.amountCents - taken });
    needed -= taken;
  }
  return { steps, shortCents: needed };
}

export const CREDIT_MEMO_STATUSES = ["ISSUED", "VOIDED"] as const;
export type CreditMemoStatus = (typeof CREDIT_MEMO_STATUSES)[number];

/** Why a credit memo was issued - the ledger's only correction mechanism
 *  (PLAN_BILLING_V1.md §1.4), so the reason is structured, not free text. */
export const CREDIT_MEMO_REASON_CODES = ["BILLING_ERROR", "SERVICE_ISSUE", "GOODWILL", "CANCELLATION", "OTHER"] as const;
export type CreditMemoReasonCode = (typeof CREDIT_MEMO_REASON_CODES)[number];

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return typeof value === "string" && (PAYMENT_METHODS as readonly string[]).includes(value);
}

export function isManualPaymentMethod(value: unknown): value is (typeof MANUAL_PAYMENT_METHODS)[number] {
  return typeof value === "string" && (MANUAL_PAYMENT_METHODS as readonly string[]).includes(value);
}

export function isCreditMemoReasonCode(value: unknown): value is CreditMemoReasonCode {
  return typeof value === "string" && (CREDIT_MEMO_REASON_CODES as readonly string[]).includes(value);
}

const METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Cash",
  CHECK: "Check",
  OTHER: "Other",
  CARD: "Card",
  ACH: "ACH",
};

const STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: "Pending confirmation",
  CONFIRMED: "Confirmed",
  VOIDED: "Voided",
  REFUNDED: "Refunded",
  AUTHORIZED: "Authorized",
  CAPTURED: "Captured",
  FAILED: "Failed",
  RETURNED: "Returned",
};

const CREDIT_MEMO_REASON_LABELS: Record<CreditMemoReasonCode, string> = {
  BILLING_ERROR: "Billing error",
  SERVICE_ISSUE: "Service issue",
  GOODWILL: "Goodwill",
  CANCELLATION: "Cancellation",
  OTHER: "Other",
};

export function formatPaymentMethod(method: string): string {
  return METHOD_LABELS[method as PaymentMethod] ?? method;
}

export function formatPaymentStatus(status: string): string {
  return STATUS_LABELS[status as PaymentStatus] ?? status;
}

export function formatCreditMemoReason(reasonCode: string): string {
  return CREDIT_MEMO_REASON_LABELS[reasonCode as CreditMemoReasonCode] ?? reasonCode;
}

// ---------------------------------------------------------------------------
// Who may confirm (D5). One expression, read by the location ledger panel, the
// Service Ticket Review modal, the Payments screen's queue and the server's
// batch confirmation, so the four can never gate differently: CONFIRM_PAYMENT
// for a check or "other"; cash additionally CONFIRM_CASH_PAYMENT (manager+).
// ---------------------------------------------------------------------------

export interface ConfirmAuthority {
  /** can(role, CONFIRM_PAYMENT) */
  canConfirm: boolean;
  /** can(role, CONFIRM_CASH_PAYMENT) */
  canConfirmCash: boolean;
}

export function mayConfirmPayment(payment: { status: string; method: string }, authority: ConfirmAuthority): boolean {
  // A card charge is settled by the provider, never by a user (Pass 41).
  if (isProviderBackedPaymentMethod(payment.method)) return false;
  return payment.status === "PENDING" && authority.canConfirm && (payment.method !== "CASH" || authority.canConfirmCash);
}

/** A pending cash payment in front of a user who confirms checks but not cash - the row says who can. */
export function needsCashAuthority(payment: { status: string; method: string }, authority: ConfirmAuthority): boolean {
  return payment.status === "PENDING" && payment.method === "CASH" && authority.canConfirm && !authority.canConfirmCash;
}

/** The row's note for the case above. */
export const CASH_CONFIRM_NOTE = "Cash is confirmed by a manager or admin.";
/** The refusal - the single confirm route's 403 and a batch's per-payment skip reason. */
export const CASH_CONFIRM_AUTHORITY_MESSAGE = "Confirming a cash payment requires cash-handling authority (manager or admin)";

// ---------------------------------------------------------------------------
// The Payments screen (D5, owner review of Pass 7.5, item 4): an org-wide
// list with server-side filters, batch confirmation, and a collections
// report. Read-only and derived - nothing here is stored.
// ---------------------------------------------------------------------------

/** GET /api/payments query. Dates are YYYY-MM-DD, inclusive, UTC calendar days - the same clock every other date-only value in this repo keeps. */
export interface PaymentListFilters {
  status?: PaymentStatus[];
  method?: PaymentMethod[];
  receivedFrom?: string;
  receivedTo?: string;
  collectedByUserId?: string;
  /** Matches customer name / company, location name / address / city, check number, reference, memo. */
  search?: string;
  limit?: number;
}

export const PAYMENT_LIST_DEFAULT_LIMIT = 200;
export const PAYMENT_LIST_MAX_LIMIT = 1000;
export const PAYMENT_BATCH_CONFIRM_MAX = 200;

/** The query string for the filters (no leading "?"); empty when nothing is set. Key names ARE the filter names, so the server's schema and this stay one vocabulary. */
export function paymentListSearchParams(filters: PaymentListFilters): string {
  const params = new URLSearchParams();
  if (filters.status?.length) params.set("status", filters.status.join(","));
  if (filters.method?.length) params.set("method", filters.method.join(","));
  if (filters.receivedFrom) params.set("receivedFrom", filters.receivedFrom);
  if (filters.receivedTo) params.set("receivedTo", filters.receivedTo);
  if (filters.collectedByUserId) params.set("collectedByUserId", filters.collectedByUserId);
  const search = filters.search?.trim();
  if (search) params.set("search", search);
  if (filters.limit) params.set("limit", String(filters.limit));
  return params.toString();
}

/** One payment as the org-wide list shows it: the ledger row plus the labels the office reads it by. Dates are ISO strings. */
export interface PaymentListRow {
  id: string;
  customerId: string;
  locationId: string;
  appointmentId: string | null;
  designatedAgreementId: string | null;
  method: string;
  status: string;
  amountCents: number;
  /** Pass 45: refunded so far; amount - refunded is what the payment is still worth. */
  refundedCents: number;
  /** Unreleased applications to invoices; amount - refunded - applied is what sits on the location balance. */
  appliedCents: number;
  checkNumber: string | null;
  referenceNumber: string | null;
  memo: string | null;
  receivedAt: string;
  createdAt: string;
  collectedByUserId: string | null;
  collectedByLabel: string | null;
  confirmedByLabel: string | null;
  confirmedAt: string | null;
  voidReason: string | null;
  refundReason: string | null;
  /** Pass 49: the day the bank returned it and why (a RETURNED row). */
  returnedOn: string | null;
  returnReason: string | null;
  returnNote: string | null;
  /** Pass 41: why a card charge did not go through (a FAILED row). */
  failureMessage: string | null;
  customerLabel: string;
  locationName: string;
  /** "street, city" */
  locationAddress: string;
  /** The visit's scheduled start when the payment named one (payments.appointmentId). */
  appointmentScheduledAt: string | null;
}

/** Over the whole filtered set (not just the returned page), with the STATUS filter ignored: the tiles say what is pending and what is confirmed for the range / collector / method / search in view, whichever status the list is showing. */
export interface PaymentListSummary {
  pendingCents: number;
  pendingCount: number;
  /** The part of pending that only a manager or admin can confirm. */
  pendingCashCents: number;
  pendingCashCount: number;
  confirmedCents: number;
  confirmedCount: number;
}

export interface PaymentCollectorOption {
  userId: string;
  label: string;
}

export interface PaymentListResult {
  payments: PaymentListRow[];
  /** Rows matching the filters, which may exceed payments.length when the limit cut the page. */
  total: number;
  limit: number;
  summary: PaymentListSummary;
  /** Everyone who has ever recorded a payment in the org, for the collector filter - independent of the filters. */
  collectors: PaymentCollectorOption[];
}

/** POST /api/payments/confirm-batch. Each payment is its own transaction and its own audit row; a refused one is reported, never fatal to the rest. */
export interface BatchConfirmResult {
  confirmed: Array<{ id: string; method: string; amountCents: number; status: string }>;
  skipped: Array<{ id: string; reason: string }>;
}

// ---------------------------------------------------------------------------
// The collections report - the deposit-slip view. Pure: the server fetches the
// range and hands the rows here; a scratchpad script can drive the same
// function, since the repo has no test runner.
// ---------------------------------------------------------------------------

export interface CollectionsInput {
  id: string;
  status: string;
  method: string;
  amountCents: number;
  /** Pass 45: refunded so far (0 when omitted). */
  refundedCents?: number;
  /** ISO instant. */
  receivedAt: string;
  collectedByUserId: string | null;
  collectedByLabel: string | null;
}

export interface CollectionsBucket {
  /** The day (YYYY-MM-DD, UTC), the collector's user id ("" when none was recorded), or the method. */
  key: string;
  label: string;
  pendingCents: number;
  pendingCount: number;
  confirmedCents: number;
  confirmedCount: number;
  /** pending + confirmed */
  totalCents: number;
}

export interface CollectionsTotals {
  pendingCents: number;
  pendingCount: number;
  confirmedCents: number;
  confirmedCount: number;
  totalCents: number;
  /** Voided / refunded / returned payments in the range: listed so the count is honest, never summed - they hold no value. Since Pass 45 the cents also carry the refunded PART of a payment that still holds the rest (which is not counted here: it is counted above, for what is left of it). */
  excludedCount: number;
  excludedCents: number;
}

export interface CollectionsReport {
  receivedFrom: string;
  receivedTo: string;
  totals: CollectionsTotals;
  /** Pass 49 (C6.5, decision 8b): payments the bank RETURNED in the range, by the day they came back - whatever day they were received. Beside the totals, never netted: it is what the bank's own debit for the period says. */
  returned: { count: number; cents: number };
  /** Ascending by day. */
  byDay: CollectionsBucket[];
  /** Largest total first; money with no recorded collector last. */
  byCollector: CollectionsBucket[];
  /** In PAYMENT_METHODS order, only the methods present. */
  byMethod: CollectionsBucket[];
}

export const UNATTRIBUTED_COLLECTOR_LABEL = "No collector recorded";

/** The UTC calendar day an instant falls on - the report's day key and the day filter's unit. */
export function utcDayKey(instant: string | Date): string {
  return new Date(instant).toISOString().slice(0, 10);
}

/** [start, endExclusive) for an inclusive range of UTC calendar days. */
export function utcDayRange(receivedFrom: string, receivedTo: string): { start: Date; endExclusive: Date } {
  const start = new Date(`${receivedFrom}T00:00:00.000Z`);
  const endExclusive = new Date(`${receivedTo}T00:00:00.000Z`);
  endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
  return { start, endExclusive };
}

function emptyBucket(key: string, label: string): CollectionsBucket {
  return { key, label, pendingCents: 0, pendingCount: 0, confirmedCents: 0, confirmedCount: 0, totalCents: 0 };
}

function addToBucket(bucket: CollectionsBucket, row: CollectionsInput): void {
  const netCents = paymentNetCents(row);
  if (row.status === "PENDING") {
    bucket.pendingCents += netCents;
    bucket.pendingCount += 1;
  } else {
    bucket.confirmedCents += netCents;
    bucket.confirmedCount += 1;
  }
  bucket.totalCents = bucket.pendingCents + bucket.confirmedCents;
}

/**
 * Group what was collected in a range by day, collector and method, pending
 * against confirmed. Only PENDING and CONFIRMED rows carry value; VOIDED and
 * REFUNDED ones are counted in `excluded` and nowhere else. A payment refunded
 * in PART (Pass 45) counts for what is left of it, on the day it was received,
 * and the refunded part joins the excluded cents. The caller supplies
 * rows already limited to the range - this function does not re-filter, so the
 * range on the result is a label, not a fence. A RETURNED payment (Pass 49) is
 * excluded on the day it was received like a voided one; `returned` is the
 * caller's own figure by the day it came back.
 */
export function summarizeCollections(
  rows: CollectionsInput[],
  range: { receivedFrom: string; receivedTo: string },
  returned: { count: number; cents: number } = { count: 0, cents: 0 },
): CollectionsReport {
  const totals: CollectionsTotals = { pendingCents: 0, pendingCount: 0, confirmedCents: 0, confirmedCount: 0, totalCents: 0, excludedCount: 0, excludedCents: 0 };
  const byDay = new Map<string, CollectionsBucket>();
  const byCollector = new Map<string, CollectionsBucket>();
  const byMethod = new Map<string, CollectionsBucket>();

  for (const row of rows) {
    if (!paymentHoldsValue(row.status)) {
      totals.excludedCount += 1;
      totals.excludedCents += row.amountCents;
      continue;
    }
    const netCents = paymentNetCents(row);
    totals.excludedCents += row.amountCents - netCents;
    if (row.status === "PENDING") {
      totals.pendingCents += netCents;
      totals.pendingCount += 1;
    } else {
      totals.confirmedCents += netCents;
      totals.confirmedCount += 1;
    }

    const day = utcDayKey(row.receivedAt);
    if (!byDay.has(day)) byDay.set(day, emptyBucket(day, day));
    addToBucket(byDay.get(day)!, row);

    const collectorKey = row.collectedByUserId ?? "";
    if (!byCollector.has(collectorKey)) {
      byCollector.set(collectorKey, emptyBucket(collectorKey, row.collectedByUserId ? row.collectedByLabel || row.collectedByUserId : UNATTRIBUTED_COLLECTOR_LABEL));
    }
    addToBucket(byCollector.get(collectorKey)!, row);

    if (!byMethod.has(row.method)) byMethod.set(row.method, emptyBucket(row.method, formatPaymentMethod(row.method)));
    addToBucket(byMethod.get(row.method)!, row);
  }
  totals.totalCents = totals.pendingCents + totals.confirmedCents;

  const methodOrder = (method: string) => {
    const index = (PAYMENT_METHODS as readonly string[]).indexOf(method);
    return index < 0 ? PAYMENT_METHODS.length : index;
  };

  return {
    receivedFrom: range.receivedFrom,
    receivedTo: range.receivedTo,
    totals,
    returned,
    byDay: Array.from(byDay.values()).sort((a, b) => a.key.localeCompare(b.key)),
    byCollector: Array.from(byCollector.values()).sort((a, b) => {
      if (!a.key !== !b.key) return a.key ? -1 : 1;
      return b.totalCents - a.totalCents || a.label.localeCompare(b.label);
    }),
    byMethod: Array.from(byMethod.values()).sort((a, b) => methodOrder(a.key) - methodOrder(b.key)),
  };
}

/**
 * What the location's unapplied balance is made of, as the server reports it.
 * A source is one payment or one credit memo with value left to apply.
 * `designatedAgreementId` is intent recorded at collection ("this is for the
 * Quarterly agreement"); application is the fact, and the office decides.
 */
export interface UnappliedSource {
  kind: "payment" | "credit_memo";
  id: string;
  /** Payment status for a payment source; "ISSUED" for a credit memo. */
  status: string;
  /** Payment method for a payment source; the reason code for a credit memo. */
  label: string;
  amountCents: number;
  /** Pass 45: for a payment, amount less refunds less unreleased applications. */
  unappliedCents: number;
  designatedAgreementId: string | null;
  /** The visit a payment was collected at, when the field recorded it (D5 owner review). Null for office-recorded money and credit memos. */
  appointmentId: string | null;
  recordedAt: string;
}

export interface LocationLedgerSummary {
  locationId: string;
  /** Sum of balanceDueCents across the location's issued invoices. */
  openBalanceCents: number;
  /** Confirmed payments and issued credit memos with value left to apply. Counts toward AR. */
  unappliedConfirmedCents: number;
  /** Recorded but unconfirmed payments with value left to apply. Can be applied; does not mark an invoice paid. */
  unappliedPendingCents: number;
  sources: UnappliedSource[];
}

/**
 * The D4 prompt's numbers for one invoice: how much of the location's
 * unapplied balance could go on it right now. `suggestedCents` is what one
 * "Apply" would do - capped by what the invoice can still take, which counts
 * every unreleased application (pending included) so two pending payments
 * cannot jointly overpay it.
 */
export interface InvoiceLocationBalance {
  invoiceId: string;
  locationId: string | null;
  balanceDueCents: number;
  /** Unreleased applications from PENDING payments - shown on the invoice, not yet counted. */
  pendingAppliedCents: number;
  /** balanceDue less pending applications: the most the invoice can still take. */
  applicableCents: number;
  unappliedConfirmedCents: number;
  unappliedPendingCents: number;
  suggestedCents: number;
  /** Unapplied money designated to an agreement this invoice is NOT for. Never suggested here; listed so the office knows it exists. */
  designatedElsewhereCents: number;
  /** The sources one "Apply" would draw on, in the order it would draw on them. */
  sources: UnappliedSource[];
}
