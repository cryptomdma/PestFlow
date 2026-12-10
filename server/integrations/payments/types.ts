// PaymentProvider port - PLAN_BILLING_V1.md §0.4, reshaped by Pass 40
// (PLAN_ROADMAP_V2.md C6.1) for SetupIntent capture. Stripe is the first real
// implementation, under integrations/payments/providers/stripe.ts; nothing
// outside that providers/ directory may import a vendor SDK, and the domain
// layer (server/storage.ts) imports only this file and the factory
// (integrations/payments/index.ts). Credentials are modeled per-org from day
// one: an adapter is built from the org's payment_provider_accounts row
// (provider, mode, the decrypted keys, a nullable connected account for
// Stripe Connect), never from a process-wide key.
//
// Card data never crosses this port: the client mounts the provider's own
// form against a SetupIntent's client secret, and what comes back through
// `retrieveSetupIntent` is a token plus display fields (PaymentMethodRef).

import type { PaymentProviderErrorCode, PaymentProviderMode, PaymentProviderName, StoredPaymentMethodType } from "@shared/payment-methods";

export type { PaymentProviderMode, PaymentProviderName };

/** The decrypted row the factory builds an adapter from. */
export interface PaymentProviderCredentials {
  provider: PaymentProviderName;
  mode: PaymentProviderMode;
  secretKey: string;
  publishableKey: string | null;
  webhookSecret: string | null;
  /** Stripe Connect: act as this connected account (the Stripe-Account header); null = the org's own account. */
  connectedAccountId: string | null;
}

export interface PaymentCustomerRef {
  externalCustomerId: string;
}

/** The instrument a succeeded SetupIntent attached: the token and the display fields the payment_methods row stores. */
export interface PaymentMethodRef {
  externalPaymentMethodId: string;
  externalCustomerId: string | null;
  type: StoredPaymentMethodType;
  brand: string | null;
  last4: string;
  expMonth: number | null;
  expYear: number | null;
  livemode: boolean;
  /** Pass 40c (FB-028): the billing name the provider holds for the instrument; null / absent when it has none. */
  cardholderName?: string | null;
}

export interface SetupIntentRef {
  setupIntentId: string;
  /** Handed to the client's card form; it is single-use and tied to this intent. */
  clientSecret: string;
  livemode: boolean;
}

/** Stripe's SetupIntent statuses plus `unknown` for anything a newer API adds. */
export type SetupIntentStatus = "requires_payment_method" | "requires_confirmation" | "requires_action" | "processing" | "canceled" | "succeeded" | "unknown";

export interface SetupIntentResult {
  setupIntentId: string;
  status: SetupIntentStatus;
  livemode: boolean;
  /** The provider customer the intent was created for - checked against the account's mapping before a card is stored. */
  externalCustomerId: string | null;
  /** Set once the intent succeeded. */
  paymentMethod: PaymentMethodRef | null;
}

/**
 * What the provider said about one charge of a stored card (Pass 41, C6.2a).
 * succeeded = the money moved; failed = the bank declined (failureCode /
 * failureMessage say why); requires_action = the bank will only approve with
 * the cardholder present (3-D Secure) - nothing moved; pending = the provider
 * is still processing and will report through a webhook. A DECLINE is an
 * answer, not an error: only a request the provider could not process at all
 * is thrown (PaymentProviderError 502).
 */
export interface ChargeResult {
  /** The provider's payment id (Stripe: the PaymentIntent). Null when the provider refused before creating one. */
  externalChargeId: string | null;
  amountCents: number;
  status: "succeeded" | "pending" | "requires_action" | "failed";
  failureCode?: string | null;
  failureMessage?: string | null;
}

export interface RefundResult {
  externalRefundId: string;
  amountCents: number;
  status: "succeeded" | "pending" | "failed";
  failureMessage?: string | null;
}

/**
 * A verified webhook delivery, normalized so storage never reads a vendor
 * payload. `kind` is what the ledger acts on; `other` is every event type the
 * adapter does not map (recorded as ignored).
 */
export interface WebhookEvent {
  eventId: string;
  eventType: string;
  livemode: boolean;
  kind: "charge_succeeded" | "charge_failed" | "charge_refunded" | "other";
  /** The provider's payment id the event is about (Stripe: the PaymentIntent), when it names one. */
  externalChargeId: string | null;
  amountCents: number | null;
  /** charge_refunded: how much of the charge has been refunded in total, and whether that is all of it. */
  refundedCents: number | null;
  fullyRefunded: boolean;
  failureCode: string | null;
  failureMessage: string | null;
  /** The metadata the charge was created with (pestflowOrgId / pestflowInvoiceId / pestflowPaymentId). */
  metadata: Record<string, string>;
}

/** An on-session payment intent the browser's card form confirms (Pass 43, C6.2c - "Process card"). */
export interface PaymentIntentRef {
  paymentIntentId: string;
  /** Handed to the client's card form; tied to this intent. */
  clientSecret: string;
  livemode: boolean;
}

/**
 * The intent as the provider holds it now. `succeeded` = the money moved;
 * `processing` = the provider is still settling it (a bank debit);
 * `requires_action` = the bank's 3-D Secure prompt is still open;
 * `requires_payment_method` = not attempted yet, or the last attempt was
 * declined (then failureCode / failureMessage say why); `canceled` = closed.
 */
export type PaymentIntentStatus = "succeeded" | "processing" | "requires_action" | "requires_payment_method" | "requires_confirmation" | "canceled" | "unknown";

export interface PaymentIntentResult {
  paymentIntentId: string;
  status: PaymentIntentStatus;
  livemode: boolean;
  /** What the intent asked for; once succeeded, what was received. */
  amountCents: number;
  externalCustomerId: string | null;
  /** The provider's own name for the kind of instrument used ("card", "us_bank_account", "link" ...); null before one was attached. */
  methodType: string | null;
  /** The instrument's display fields when it is a card or a bank account; null otherwise. */
  paymentMethod: PaymentMethodRef | null;
  /** The instrument was kept on the provider customer for later off-session charges ("also save this card"). */
  savedForFutureUse: boolean;
  /** The last attempt's refusal, when there was one. */
  failureCode: string | null;
  failureMessage: string | null;
  metadata: Record<string, string>;
}

/** A provider-side refusal or a configuration gap, answered by the route as { code, message } under `status`. The message never carries a key. */
export class PaymentProviderError extends Error {
  constructor(
    readonly status: 400 | 409 | 501 | 502 | 503,
    readonly code: PaymentProviderErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "PaymentProviderError";
  }
}

export interface PaymentProvider {
  readonly name: PaymentProviderName;
  readonly mode: PaymentProviderMode;
  /** One provider customer per PestFlow account (storage keeps the mapping in payment_provider_customers). */
  createCustomer(input: { name: string; email: string | null; description?: string | null; metadata?: Record<string, string> }): Promise<PaymentCustomerRef>;
  /** A SetupIntent for off-session use (a saved card the office charges later - C6.2). C6.1 asks for `card` only. */
  createSetupIntent(customer: PaymentCustomerRef, input: { types: ReadonlyArray<StoredPaymentMethodType>; metadata?: Record<string, string> }): Promise<SetupIntentRef>;
  /** The intent as the provider holds it now, with the attached instrument expanded when it succeeded. */
  retrieveSetupIntent(setupIntentId: string): Promise<SetupIntentResult>;
  /** Detach a stored instrument from its customer - the provider side of "Remove"; the row stays, status `removed`. */
  detachPaymentMethod(externalPaymentMethodId: string): Promise<void>;
  // Pass 41 (PLAN_ROADMAP_V2.md C6.2a): charge a stored card with the
  // cardholder absent (off-session, confirmed at once), cancel an attempt
  // the bank would not approve without them, refund a charge, and verify +
  // normalize a webhook delivery.
  /** `idempotencyKey` makes a retried request the same charge at the provider, never a second one. */
  charge(
    customer: PaymentCustomerRef,
    input: { amountCents: number; externalPaymentMethodId: string; idempotencyKey: string; description?: string | null; metadata?: Record<string, string> },
  ): Promise<ChargeResult>;
  // Pass 43 (C6.2c, "Process card"): a card keyed in for one payment. The
  // intent is created ON-SESSION and unconfirmed - the browser's card form
  // confirms it with the provider - and read back afterwards; nothing about
  // the outcome is taken from the browser. No payment method is named or
  // excluded: which methods the form offers is the provider dashboard's
  // (owner, 2026-12-03), except that methods needing a redirect to another
  // site are not allowed on it (owner, 2026-12-07, decision 3d).
  //
  // Pass 44 (C6.2d, the pay-link page): two optional inputs. The
  // `paymentMethodConfigurationId` names the provider-dashboard configuration
  // whose methods the form offers (null / absent = the account's default) -
  // still the dashboard's decision, never a method list in code.
  // `allowRedirects` true leaves redirect-based methods to the provider's
  // default (the customer's own browser may leave and come back - decision 6);
  // absent or false keeps them off, as "Process card" asks.
  createPaymentIntent(
    customer: PaymentCustomerRef,
    input: {
      amountCents: number;
      saveForFutureUse: boolean;
      idempotencyKey: string;
      description?: string | null;
      metadata?: Record<string, string>;
      paymentMethodConfigurationId?: string | null;
      allowRedirects?: boolean;
    },
  ): Promise<PaymentIntentRef>;
  retrievePaymentIntent(paymentIntentId: string): Promise<PaymentIntentResult>;
  /** Cancel a charge that did not complete (requires_action). Best effort: a charge the provider no longer holds open is not an error. */
  cancelCharge(externalChargeId: string): Promise<void>;
  refund(externalChargeId: string, amountCents: number, idempotencyKey: string): Promise<RefundResult>;
  /** Verify the signature against the account's signing secret (400 WEBHOOK_SIGNATURE_INVALID, 409 WEBHOOK_SECRET_MISSING) and normalize the event. */
  handleWebhook(rawBody: Buffer, signature: string): Promise<WebhookEvent>;
}
