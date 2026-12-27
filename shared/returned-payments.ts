// Returned payments - PLAN_ROADMAP_V2.md C6.5 (Pass 49; Part E, "Owner's
// decisions of 2026-12-17 for Pass 49"): a check, money order or cashier's
// check the bank sent back. Not a void ("recorded in error") and not a refund
// (money the office returned): the payment was real and the money never came.
//
//   1  its own status, RETURNED, for CHECK and OTHER only - cash is released
//      and voided, a card is refunded. A payment still awaiting confirmation
//      is marked returned only when the org's setting allows it.
//   2  one act: every invoice it is applied to is released and reopened, the
//      rest leaves the location's account. Final - a mistake is corrected by
//      recording the payment again.
//   4  an optional returned-check fee is its OWN untaxed invoice; the default
//      amount is a setting, blank until the office sets it.
//   5  the office's alert is an OPPORTUNITY (source PAYMENT_RETURNED, category
//      BILLING, priority HIGH), so the assignment rules route it to whoever
//      handles receivables. It closes by itself once every reopened invoice
//      and the fee is paid or void, or by hand.
//   6  the customer's notice is offered, never automatic (shared/email.ts
//      buildReturnedPaymentNoticeEmail).
//
// Pure vocabulary, shared so the dialog and the server refuse the same things.
import { orgDayKey } from "./org-time";
import { type PaymentRefundInfo } from "./payments";

export const PAYMENT_RETURN_REASONS = ["INSUFFICIENT_FUNDS", "ACCOUNT_CLOSED", "STOP_PAYMENT", "REFUSED_BY_BANK", "OTHER"] as const;
export type PaymentReturnReason = (typeof PAYMENT_RETURN_REASONS)[number];

export const PAYMENT_RETURN_REASON_LABELS: Record<PaymentReturnReason, string> = {
  INSUFFICIENT_FUNDS: "Insufficient funds",
  ACCOUNT_CLOSED: "Account closed",
  STOP_PAYMENT: "Stop payment",
  REFUSED_BY_BANK: "Refused by the bank",
  OTHER: "Other",
};

export function describePaymentReturnReason(reason: string | null | undefined): string {
  if (!reason) return "";
  return PAYMENT_RETURN_REASON_LABELS[reason as PaymentReturnReason] ?? reason;
}

/** "Insufficient funds", "Other: torn check", "Account closed: called the bank". */
export function describePaymentReturn(payment: { returnReason?: string | null; returnNote?: string | null }): string {
  const reason = describePaymentReturnReason(payment.returnReason);
  return [reason, payment.returnNote?.trim()].filter(Boolean).join(": ");
}

export const PAYMENT_RETURN_NOTE_MAX = 500;
/** A guard against a typo (dollars typed as cents), not a legal cap - what a state allows is the office's to know. */
export const RETURNED_CHECK_FEE_MAX_CENTS = 100_000;

/** app_settings keys. A missing row = no default fee / pending payments not returnable. */
export const RETURNED_PAYMENT_SETTING_KEYS = {
  feeCents: "returned_check_fee_cents",
  allowPending: "returned_payment_allow_pending",
} as const;

/** GET / PATCH /api/settings/returned-payments. */
export interface ReturnedPaymentSettings {
  /** What the fee box in the dialog is filled with; null = nothing. */
  feeCents: number | null;
  /** Whether a payment the office has not confirmed yet can be marked returned. */
  allowPending: boolean;
}

export function normalizeReturnedPaymentSettings(raw: { feeCents: string | null; allowPending: string | null }): ReturnedPaymentSettings {
  const fee = raw.feeCents && /^\d+$/.test(raw.feeCents) ? Number(raw.feeCents) : 0;
  return { feeCents: fee > 0 && fee <= RETURNED_CHECK_FEE_MAX_CENTS ? fee : null, allowPending: raw.allowPending === "on" };
}

export const PAYMENT_RETURN_ERROR_CODES = {
  /** 409: the payment's method or status does not allow it (describeReturnBlock). */
  NOT_RETURNABLE: "PAYMENT_NOT_RETURNABLE",
  /** 400: the reason, the note, the date or the fee. */
  INVALID: "PAYMENT_RETURN_INVALID",
  /** 409: the follow-up is already closed, or this act is not how it closes. */
  ALERT_STATE: "PAYMENT_RETURN_ALERT_STATE",
  /** 404. */
  ALERT_NOT_FOUND: "PAYMENT_RETURN_ALERT_NOT_FOUND",
} as const;
export type PaymentReturnErrorCode = (typeof PAYMENT_RETURN_ERROR_CODES)[keyof typeof PAYMENT_RETURN_ERROR_CODES];

/** Only a paper instrument can come back from the bank this way (decisions 1b, 1d). */
export function isReturnablePaymentMethod(method: string): boolean {
  return method === "CHECK" || method === "OTHER";
}

/** Why this payment cannot be marked returned, in words; null = it can. */
export function describeReturnBlock(payment: { status: string; method: string }, settings: Pick<ReturnedPaymentSettings, "allowPending">): string | null {
  if (payment.method === "CASH") return "Cash is not returned by a bank - release it from its invoices and void it instead";
  if (!isReturnablePaymentMethod(payment.method)) return "Only a check, money order or cashier's check can be marked returned here - a card payment is refunded";
  switch (payment.status) {
    case "CONFIRMED":
      return null;
    case "PENDING":
      return settings.allowPending
        ? null
        : "This payment has not been confirmed yet - confirm it first, or allow unconfirmed payments to be marked returned under Settings -> Billing Defaults";
    case "RETURNED":
      return "This payment has already been marked returned";
    case "REFUNDED":
      return "This payment was refunded in full, so it covers no invoice - bill what was lost with Add fee / adjustment";
    default:
      return `A ${payment.status.toLowerCase()} payment cannot be marked returned`;
  }
}

/** Why a return date is refused; null = fine. calendar days, like every date-only value here. */
export function describeReturnDateProblem(returnedOn: string, receivedAt: string | Date, now: Date = new Date()): string | null {
  if (returnedOn > orgDayKey(now)) return "The return date is in the future";
  if (returnedOn < orgDayKey(receivedAt)) return "The return date is before the payment was received";
  return null;
}

/** POST /api/payments/:id/return (VOID_PAYMENT; a fee also needs GENERATE_INVOICE). */
export interface ReturnPaymentInput {
  reason: PaymentReturnReason;
  /** Required when the reason is OTHER. */
  note?: string | null;
  /** YYYY-MM-DD - the day the bank returned it. */
  returnedOn: string;
  /** Null / omitted = no fee. */
  feeCents?: number | null;
}

/** An invoice a return reopened, or the fee's own invoice, as it stands now. */
export interface ReturnedPaymentInvoice {
  invoiceId: string;
  invoiceNumber: string;
  status: string;
  totalAmountCents: number;
  balanceDueCents: number;
  /** What the returned payment had covered; 0 on the fee's invoice. */
  reopenedCents: number;
  isFee: boolean;
}

/** An invoice no longer needs following up. Money awaiting confirmation does not count (decision 5c). */
export function returnedInvoiceIsSettled(invoice: { status: string }): boolean {
  return invoice.status === "PAID" || invoice.status === "VOID";
}

/** opportunities.dismissedReason of an alert the ledger closed. A later void or return of the replacement money reopens exactly these. */
export const RETURNED_ALERT_SETTLED_REASON = "Settled - every invoice is paid or void";

/** GET /api/payments/:id/details - what the payment modal shows, with why each act is or is not possible. */
export interface PaymentDetails {
  id: string;
  customerId: string;
  customerLabel: string;
  locationId: string;
  locationName: string;
  method: string;
  status: string;
  amountCents: number;
  refundedCents: number;
  unappliedCents: number;
  checkNumber: string | null;
  referenceNumber: string | null;
  memo: string | null;
  receivedAt: string;
  collectedByLabel: string | null;
  confirmedByLabel: string | null;
  confirmedAt: string | null;
  failureMessage: string | null;
  voidReason: string | null;
  applications: Array<{ applicationId: string; invoiceId: string; invoiceNumber: string; amountCents: number }>;
  refunds: PaymentRefundInfo[];
  /** Null = it can be refunded. */
  refundBlockedReason: string | null;
  /** Null = it can be marked returned. */
  returnBlockedReason: string | null;
  defaultFeeCents: number | null;
  /** Set on a RETURNED payment only. */
  returned: {
    on: string | null;
    label: string;
    byLabel: string | null;
    at: string | null;
    invoices: ReturnedPaymentInvoice[];
    /** True while the office's follow-up is open; closedReason says how it closed. */
    alertOpen: boolean;
    closedReason: string | null;
  } | null;
  /** Pass 51b: set on the declined automatic charge an office follow-up is tied to. Resolved through the same route as a returned payment's. */
  declineFollowUp: { open: boolean; closedReason: string | null; invoiceNumber: string | null } | null;
}

/** One returned payment still needing follow-up - GET /api/payments/returned[?customerId=]. */
export interface ReturnedPaymentAlert {
  opportunityId: string;
  opportunityStatus: string;
  nextActionDate: string | null;
  assignedToLabel: string | null;
  paymentId: string;
  customerId: string;
  customerLabel: string;
  locationId: string;
  locationName: string;
  method: string;
  checkNumber: string | null;
  referenceNumber: string | null;
  amountCents: number;
  returnedOn: string | null;
  returnLabel: string;
  invoices: ReturnedPaymentInvoice[];
}
