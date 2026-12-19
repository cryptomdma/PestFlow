// Pass 41 (PLAN_ROADMAP_V2.md C6.2a): charging an invoice to a card on file,
// and the "card on file" icon. Shared because the server refuses with these
// codes, the routes answer these shapes and the client renders them.
//
// The charge: POST /api/invoices/:id/charge asks the payment provider for the
// money on one of the account's stored cards. The provider's answer is
// authoritative (PLAN_BILLING_V1.md §1.4): approved = a CARD payment, status
// CAPTURED, counted at once and applied to the invoice; declined = the same
// row FAILED, holding nothing. The amount may be less than the balance (a
// partial payment) or MORE (owner, 2026-12-03: paid-in-advance customers) -
// what the invoice cannot take stays on the location's account as unapplied
// money, exactly as an overpayment by check does.
//
// No provider id appears in any shape here: the provider's payment and
// refund ids live in payment_provider_charges and never leave storage.

import type { ChargeCardSource } from "./auto-charge";
import type { PaymentMethodDisplay } from "./payment-methods";

/** The charge's refusals (server/storage.ts PaymentChargeError), answered as { code, message } under the status. */
export const PAYMENT_CHARGE_ERROR_CODES = {
  /** 404: the invoice is not the org's. */
  INVOICE_NOT_FOUND: "PAYMENT_CHARGE_INVOICE_NOT_FOUND",
  /** 409: a DRAFT or VOID invoice is not a receivable. */
  INVOICE_NOT_CHARGEABLE: "PAYMENT_CHARGE_INVOICE_NOT_CHARGEABLE",
  /** 409: nothing is left to pay on the invoice (pending applications included). */
  INVOICE_NO_BALANCE: "PAYMENT_CHARGE_INVOICE_NO_BALANCE",
  /** 409: the invoice has no location, or its location no account - there is no card to charge. */
  NO_ACCOUNT: "PAYMENT_CHARGE_NO_ACCOUNT",
  /** 409: the account has no active card on file (and the body named none). */
  NO_CARD: "PAYMENT_CHARGE_NO_CARD",
  /** 400: the card named is not an active card of the invoice's account. */
  CARD_UNKNOWN: "PAYMENT_CHARGE_CARD_UNKNOWN",
  /** 409: the card was captured under another provider or mode than the one connected now (a test card under live keys, or the reverse). */
  CARD_MODE_MISMATCH: "PAYMENT_CHARGE_CARD_MODE_MISMATCH",
  /** 400: the amount is not a positive whole number of cents. */
  AMOUNT_INVALID: "PAYMENT_CHARGE_AMOUNT_INVALID",
  /** 409: the same request key was already used for a different invoice, card or amount. */
  KEY_REUSED: "PAYMENT_CHARGE_KEY_REUSED",
  /** 409: a card payment is not voided or hand-confirmed - it is refunded. */
  PROVIDER_BACKED: "PAYMENT_CHARGE_PROVIDER_BACKED",
  /** 409: the refund cannot go to the provider (no provider reference on the payment, or another provider / mode is connected now). */
  REFUND_UNAVAILABLE: "PAYMENT_CHARGE_REFUND_UNAVAILABLE",
  /** 502: the provider did not complete the refund. */
  REFUND_FAILED: "PAYMENT_CHARGE_REFUND_FAILED",
  /** 409 (Pass 45): the refund is more than the payment's unapplied part and the request did not name invoices that cover the rest. */
  REFUND_NEEDS_RELEASE: "PAYMENT_CHARGE_REFUND_NEEDS_RELEASE",
  /** 409 (Pass 45): the same request key was already used for a different refund. */
  REFUND_KEY_REUSED: "PAYMENT_CHARGE_REFUND_KEY_REUSED",
} as const;
export type PaymentChargeErrorCode = (typeof PAYMENT_CHARGE_ERROR_CODES)[keyof typeof PAYMENT_CHARGE_ERROR_CODES];

/** The failure code stored when the bank would only approve with the cardholder present (3-D Secure) - the attempt is cancelled, never left open. */
export const CHARGE_FAILURE_AUTHENTICATION_REQUIRED = "authentication_required";
export const CHARGE_AUTHENTICATION_REQUIRED_MESSAGE =
  "The bank requires the cardholder to authenticate this charge, which cannot be done from the office. The card was not charged.";
/** The failure code stored when the provider could not be reached or refused the request itself (not a decline). */
export const CHARGE_FAILURE_PROVIDER_ERROR = "provider_error";

/** POST /api/invoices/:id/charge body. */
export interface ChargeInvoiceInput {
  /** What to charge, in cents. May exceed the invoice's balance: the excess stays unapplied on the location's account. */
  amountCents: number;
  /** One of the account's active cards; omitted = the card the invoice's location resolves to (the billing profile's, else the account default). */
  paymentMethodId?: string | null;
  /** The client's key for this attempt (one per dialog open). A repeat with the same key answers the first attempt and charges nothing. */
  idempotencyKey: string;
  /** Pass 51 (C6.6): set by the nightly job only (never by a route) - the run this attempt belongs to, kept on payment_provider_charges. */
  autoChargeRunId?: string | null;
}

/** captured = charged and counted; failed = declined (or authentication required), nothing charged; pending = the provider has not settled it yet. */
export type ChargeOutcome = "captured" | "failed" | "pending";

/** The charge route's answer - the ledger's own fields, never a provider id. */
export interface ChargeInvoiceResult {
  outcome: ChargeOutcome;
  /** True when this answer is a repeat of an earlier attempt with the same key (nothing was charged again). */
  repeated: boolean;
  paymentId: string;
  paymentStatus: string;
  amountCents: number;
  /** How much of the charge landed on this invoice. */
  appliedCents: number;
  /** How much stayed on the location's account, unapplied. */
  unappliedCents: number;
  card: PaymentMethodDisplay | null;
  failureCode: string | null;
  failureMessage: string | null;
  invoice: { id: string; invoiceNumber: string; status: string; balanceDueCents: number; amountPaidCents: number };
}

/** GET /api/invoices/:id/charge-options - what the Charge card dialog opens with (CHARGE_CARD). */
export interface InvoiceChargeOptions {
  invoiceId: string;
  /** Null when the invoice has no location or the location no account. */
  accountId: string | null;
  balanceDueCents: number;
  /** What the invoice can still take: its total less every unreleased application, pending ones included. */
  capacityCents: number;
  /** The account's active cards, oldest first. */
  cards: PaymentMethodDisplay[];
  /** The card preselected: the invoice's agreement's card (Pass 42, shared/auto-charge.ts), else the location's billing profile's card, else the account default. */
  defaultPaymentMethodId: string | null;
  /** Where the preselected card came from; null when none resolved. */
  defaultCardSource: ChargeCardSource | null;
  /** The agreement whose card is preselected (defaultCardSource "agreement"). */
  agreementName: string | null;
  providerConfigured: boolean;
  providerMode: "test" | "live" | null;
  /** Why the charge cannot run, in words; null when it can. */
  blockedReason: string | null;
}

/** GET /api/locations/:locationId/card-on-file - the icon, open to every role: whether a card resolves and its brand, nothing more. */
export interface LocationCardOnFile {
  locationId: string;
  hasCard: boolean;
  type: "card" | "ach" | null;
  brand: string | null;
}

/** GET /api/locations/:locationId/card-on-file/details - the card behind the icon (VIEW_CARD_ON_FILE). */
export interface LocationCardOnFileDetails {
  locationId: string;
  card: PaymentMethodDisplay | null;
}

/** "Charged" / "Declined" wording for a card payment row's status beside the generic label. */
export function describeChargeOutcome(result: Pick<ChargeInvoiceResult, "outcome" | "failureMessage">): string {
  if (result.outcome === "captured") return "The card was charged.";
  if (result.outcome === "pending") return "The provider has not settled this charge yet; it will count once it does.";
  return result.failureMessage ?? "The card was not charged.";
}
