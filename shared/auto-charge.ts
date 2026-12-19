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
