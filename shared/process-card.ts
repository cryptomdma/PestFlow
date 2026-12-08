// Pass 43 (PLAN_ROADMAP_V2.md C6.2c): "Process card" - a card keyed in for
// ONE payment, from the Balance card of the location's Invoices tab. Shared
// because the server refuses with these codes, the routes answer these shapes
// and the dialog renders them.
//
// The flow (the owner's decisions of 2026-12-07, Part E): the office types the
// amount and the card into the provider's own form; only when "Charge" is
// clicked does the server create an ON-SESSION payment intent (POST
// .../card-payments/intent) - nothing is written to PestFlow at that point,
// so an abandoned dialog leaves no record. The browser confirms the intent
// with the provider, and the server then reads it BACK from the provider
// (POST .../card-payments/complete - the request body is never trusted) and
// writes the payment: approved = CARD, CAPTURED, counted at once; declined, or
// a 3-D Secure prompt that was not completed = FAILED, kept as the record of
// the attempt. The money always lands UNAPPLIED on the location's account
// (the office applies it with "Apply location balance"), optionally
// designated to an agreement as Record Payment designates cash or a check.
// Should the browser die after the bank approved, the provider's webhook
// records the same payment from the intent's metadata.
//
// As everywhere since Pass 41: the provider's payment id lives in
// payment_provider_charges; the intent id below is the one exception the
// browser needs to finish the payment (the card capture's SetupIntent id is
// the precedent) and is never stored on, or answered with, a payment row.

import type { PaymentMethodDisplay, PaymentProviderMode, PaymentProviderName } from "./payment-methods";

/** The metadata value that marks a provider payment intent as this flow's (the webhook's safety net keys on it). */
export const PROCESS_CARD_FLOW = "process_card";

/** The currency every charge names (shared/money.ts: all amounts are US cents; there is no org currency setting). */
export const PROCESS_CARD_CURRENCY = "usd";

/** The refusals (server/storage.ts PaymentChargeError), answered as { code, message } under the status. */
export const PROCESS_CARD_ERROR_CODES = {
  /** 404: the location is not the org's. */
  LOCATION_NOT_FOUND: "PROCESS_CARD_LOCATION_NOT_FOUND",
  /** 409: the location has no account, so there is no provider customer to charge under. */
  NO_ACCOUNT: "PROCESS_CARD_NO_ACCOUNT",
  /** 400: the amount is not a positive whole number of cents. */
  AMOUNT_INVALID: "PROCESS_CARD_AMOUNT_INVALID",
  /** 400: the designated agreement does not exist or belongs to another location. */
  AGREEMENT_INVALID: "PROCESS_CARD_AGREEMENT_INVALID",
  /** 403: "also save this card on file" needs Manage cards on file as well as Charge card on file. */
  SAVE_FORBIDDEN: "PROCESS_CARD_SAVE_FORBIDDEN",
  /** 400: the intent named is not a "Process card" intent of this organization and location. */
  INTENT_MISMATCH: "PROCESS_CARD_INTENT_MISMATCH",
} as const;
export type ProcessCardErrorCode = (typeof PROCESS_CARD_ERROR_CODES)[keyof typeof PROCESS_CARD_ERROR_CODES];

/** POST /api/locations/:locationId/card-payments/intent body. */
export interface ProcessCardIntentInput {
  amountCents: number;
  /** "Also save this card on file" - the card is stored only when the charge succeeds. Needs MANAGE_PAYMENT_METHODS. */
  saveCard?: boolean;
  /** D4 intent, as on Record Payment: the money is offered first to this agreement's invoices. */
  designatedAgreementId?: string | null;
}

/** What the browser needs to confirm the payment with the provider's form. */
export interface ProcessCardSession {
  paymentIntentId: string;
  clientSecret: string;
  provider: PaymentProviderName;
  mode: PaymentProviderMode;
  publishableKey: string | null;
  livemode: boolean;
  amountCents: number;
}

/** POST /api/locations/:locationId/card-payments/complete body. The two names are labels for a SAVED card only - nothing about the money is read from the body. */
export interface ProcessCardCompleteInput {
  paymentIntentId: string;
  nickname?: string | null;
  cardholderName?: string | null;
}

/**
 * captured = charged and counted; failed = declined or not authenticated,
 * recorded FAILED; pending = the provider has not settled it yet (a bank
 * debit - a webhook settles it); not_charged = the intent was never attempted
 * (nothing was recorded, and the intent was cancelled at the provider).
 */
export type ProcessCardOutcome = "captured" | "failed" | "pending" | "not_charged";

export interface ProcessCardResult {
  outcome: ProcessCardOutcome;
  /** True when the payment had already been recorded (by an earlier call or by the provider's webhook). */
  repeated: boolean;
  paymentId: string | null;
  paymentStatus: string | null;
  /** CARD, or ACH when a bank debit enabled in the provider's dashboard was used. */
  method: string | null;
  amountCents: number;
  /** The instrument as the office reads it - "Visa •••• 4242". */
  reference: string | null;
  failureCode: string | null;
  failureMessage: string | null;
  /** The card now on file, when "also save this card" was ticked and the charge succeeded. */
  savedCard: PaymentMethodDisplay | null;
}

export function describeProcessCardOutcome(result: Pick<ProcessCardResult, "outcome" | "failureMessage">): string {
  if (result.outcome === "captured") return "The card was charged.";
  if (result.outcome === "pending") return "The provider has not settled this payment yet; it will count once it does.";
  if (result.outcome === "not_charged") return "The card was not charged and nothing was recorded.";
  return result.failureMessage ?? "The card was not charged.";
}
