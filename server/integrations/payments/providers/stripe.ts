// The Stripe adapter - Pass 40 (PLAN_ROADMAP_V2.md C6.1). The ONLY file that
// imports the stripe SDK (PLAN_BILLING_V1.md §0.4: no vendor SDK outside
// providers/). One instance per request, built from the org's decrypted
// credentials by integrations/payments/index.ts; a connected account id (Stripe
// Connect) becomes the Stripe-Account header, so the platform model later is a
// data change on the provider-account row, not a refactor here.
//
// C6.1 implements the capture half of the port: a Customer per PestFlow
// account, a SetupIntent (usage off_session, card only) whose client secret
// the browser's Payment Element consumes, the intent read back with its
// PaymentMethod expanded, and detach. Pass 41 (C6.2a) adds the money half:
// charge (an off-session PaymentIntent on the stored card), cancelCharge,
// refund and handleWebhook (signature check + normalization). Every Stripe
// failure that is not a card decline is re-thrown as a 502
// PAYMENT_PROVIDER_REQUEST_FAILED carrying Stripe's own message - never a
// key.

import Stripe from "stripe";
import { PAYMENT_PROVIDER_ERROR_CODES } from "@shared/payment-methods";
import {
  PaymentProviderError,
  type ChargeResult,
  type RefundResult,
  type WebhookEvent,
  type PaymentCustomerRef,
  type PaymentIntentRef,
  type PaymentIntentResult,
  type PaymentIntentStatus,
  type PaymentMethodRef,
  type PaymentProvider,
  type PaymentProviderCredentials,
  type SetupIntentResult,
  type SetupIntentStatus,
} from "../types";

const SETUP_INTENT_STATUSES: ReadonlyArray<SetupIntentStatus> = ["requires_payment_method", "requires_confirmation", "requires_action", "processing", "canceled", "succeeded"];

function toSetupIntentStatus(status: string): SetupIntentStatus {
  return (SETUP_INTENT_STATUSES as readonly string[]).includes(status) ? (status as SetupIntentStatus) : "unknown";
}

const PAYMENT_INTENT_STATUSES: ReadonlyArray<PaymentIntentStatus> = ["succeeded", "processing", "requires_action", "requires_payment_method", "requires_confirmation", "canceled"];

function toPaymentIntentStatus(status: string): PaymentIntentStatus {
  return (PAYMENT_INTENT_STATUSES as readonly string[]).includes(status) ? (status as PaymentIntentStatus) : "unknown";
}

function idOf(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

function toPaymentMethodRef(method: Stripe.PaymentMethod, livemode: boolean): PaymentMethodRef | null {
  if (method.type === "card" && method.card) {
    return {
      externalPaymentMethodId: method.id,
      externalCustomerId: idOf(method.customer),
      type: "card",
      brand: method.card.brand ?? null,
      last4: method.card.last4 ?? "",
      expMonth: method.card.exp_month ?? null,
      expYear: method.card.exp_year ?? null,
      livemode,
      cardholderName: method.billing_details?.name ?? null,
    };
  }
  if (method.type === "us_bank_account" && method.us_bank_account) {
    return {
      externalPaymentMethodId: method.id,
      externalCustomerId: idOf(method.customer),
      type: "ach",
      brand: method.us_bank_account.bank_name ?? null,
      last4: method.us_bank_account.last4 ?? "",
      expMonth: null,
      expYear: null,
      livemode,
    };
  }
  return null;
}

function toProviderError(error: unknown): PaymentProviderError {
  if (error instanceof PaymentProviderError) return error;
  const stripeError = error as { message?: string; code?: string; type?: string; statusCode?: number } | null;
  const message = stripeError?.message ?? "the request failed";
  return new PaymentProviderError(502, PAYMENT_PROVIDER_ERROR_CODES.REQUEST_FAILED, `Stripe: ${message}`, {
    providerCode: stripeError?.code ?? null,
    providerType: stripeError?.type ?? null,
    providerStatus: stripeError?.statusCode ?? null,
  });
}

// Every amount in PestFlow is US cents (shared/money.ts); there is no org
// currency setting, so the charge names USD.
const CHARGE_CURRENCY = "usd";

function toChargeResult(intent: Stripe.PaymentIntent, requestedCents: number): ChargeResult {
  if (intent.status === "succeeded") {
    return { externalChargeId: intent.id, amountCents: intent.amount_received || intent.amount, status: "succeeded" };
  }
  if (intent.status === "processing") {
    return { externalChargeId: intent.id, amountCents: requestedCents, status: "pending" };
  }
  if (intent.status === "requires_action") {
    return { externalChargeId: intent.id, amountCents: requestedCents, status: "requires_action", failureCode: "authentication_required", failureMessage: "The bank requires the cardholder to authenticate" };
  }
  return {
    externalChargeId: intent.id,
    amountCents: requestedCents,
    status: "failed",
    failureCode: intent.last_payment_error?.decline_code ?? intent.last_payment_error?.code ?? intent.status,
    failureMessage: intent.last_payment_error?.message ?? `The charge did not complete (${intent.status})`,
  };
}

export function createStripeProvider(credentials: PaymentProviderCredentials): PaymentProvider {
  const stripe = new Stripe(credentials.secretKey, credentials.connectedAccountId ? { stripeAccount: credentials.connectedAccountId } : {});

  return {
    name: "stripe",
    mode: credentials.mode,

    async createCustomer(input): Promise<PaymentCustomerRef> {
      try {
        const customer = await stripe.customers.create({
          name: input.name,
          ...(input.email ? { email: input.email } : {}),
          ...(input.description ? { description: input.description } : {}),
          ...(input.metadata ? { metadata: input.metadata } : {}),
        });
        return { externalCustomerId: customer.id };
      } catch (error) {
        throw toProviderError(error);
      }
    },

    async createSetupIntent(customer, input) {
      try {
        const intent = await stripe.setupIntents.create({
          customer: customer.externalCustomerId,
          usage: "off_session",
          payment_method_types: input.types.map((type) => (type === "ach" ? "us_bank_account" : "card")),
          ...(input.metadata ? { metadata: input.metadata } : {}),
        });
        if (!intent.client_secret) {
          throw new PaymentProviderError(502, PAYMENT_PROVIDER_ERROR_CODES.REQUEST_FAILED, "Stripe: the SetupIntent came back without a client secret");
        }
        return { setupIntentId: intent.id, clientSecret: intent.client_secret, livemode: intent.livemode };
      } catch (error) {
        throw toProviderError(error);
      }
    },

    async retrieveSetupIntent(setupIntentId): Promise<SetupIntentResult> {
      try {
        const intent = await stripe.setupIntents.retrieve(setupIntentId, { expand: ["payment_method"] });
        const method = intent.payment_method && typeof intent.payment_method !== "string" ? intent.payment_method : null;
        return {
          setupIntentId: intent.id,
          status: toSetupIntentStatus(intent.status),
          livemode: intent.livemode,
          externalCustomerId: idOf(intent.customer),
          paymentMethod: method ? toPaymentMethodRef(method, intent.livemode) : null,
        };
      } catch (error) {
        throw toProviderError(error);
      }
    },

    async detachPaymentMethod(externalPaymentMethodId) {
      try {
        await stripe.paymentMethods.detach(externalPaymentMethodId);
      } catch (error) {
        throw toProviderError(error);
      }
    },

    // Pass 41 (C6.2a): one PaymentIntent on the stored card, the cardholder
    // absent (off_session) and confirmed in the same call. The card to
    // charge is named, so nothing here selects or hides a payment method -
    // which methods the account offers stays the Stripe dashboard's (owner,
    // 2026-12-03). `allow_redirects: "never"` is not a method choice: a
    // server-side charge has no browser to redirect, and without it Stripe
    // demands a return_url. A decline is an ANSWER (status failed with the
    // bank's code and message), as is "the bank wants the cardholder"
    // (requires_action); only a request Stripe could not process is thrown.
    async charge(customer, input): Promise<ChargeResult> {
      try {
        const intent = await stripe.paymentIntents.create(
          {
            amount: input.amountCents,
            currency: CHARGE_CURRENCY,
            customer: customer.externalCustomerId,
            payment_method: input.externalPaymentMethodId,
            off_session: true,
            confirm: true,
            automatic_payment_methods: { enabled: true, allow_redirects: "never" },
            ...(input.description ? { description: input.description } : {}),
            ...(input.metadata ? { metadata: input.metadata } : {}),
          },
          { idempotencyKey: input.idempotencyKey },
        );
        return toChargeResult(intent, input.amountCents);
      } catch (error) {
        const cardError = error as { type?: string; code?: string; decline_code?: string; message?: string; payment_intent?: Stripe.PaymentIntent } | null;
        if (cardError?.type === "StripeCardError") {
          const authentication = cardError.code === "authentication_required" || cardError.payment_intent?.status === "requires_action";
          return {
            externalChargeId: cardError.payment_intent?.id ?? null,
            amountCents: input.amountCents,
            status: authentication ? "requires_action" : "failed",
            failureCode: cardError.decline_code ?? cardError.code ?? "card_declined",
            failureMessage: cardError.message ?? "The card was declined",
          };
        }
        throw toProviderError(error);
      }
    },

    // Pass 43 (C6.2c, "Process card"): an UNCONFIRMED on-session
    // PaymentIntent for the browser's Payment Element to confirm. Nothing
    // names or excludes a payment method (no payment_method_types - the
    // Stripe dashboard decides, owner 2026-12-03); `allow_redirects: "never"`
    // keeps methods that would take the office browser to another site off
    // this form (owner, 2026-12-07, decision 3d). `setup_future_usage` is set
    // only for "also save this card on file": Stripe then keeps the card on
    // the customer once - and only if - the payment succeeds.
    async createPaymentIntent(customer, input): Promise<PaymentIntentRef> {
      try {
        const intent = await stripe.paymentIntents.create(
          {
            amount: input.amountCents,
            currency: CHARGE_CURRENCY,
            customer: customer.externalCustomerId,
            // Pass 44 (C6.2d): the pay-link page leaves redirects to Stripe's
            // default (the customer's own browser); every other caller keeps
            // them off. The configuration id is the dashboard's own switch.
            automatic_payment_methods: input.allowRedirects ? { enabled: true } : { enabled: true, allow_redirects: "never" },
            ...(input.paymentMethodConfigurationId ? { payment_method_configuration: input.paymentMethodConfigurationId } : {}),
            ...(input.saveForFutureUse ? { setup_future_usage: "off_session" as const } : {}),
            ...(input.description ? { description: input.description } : {}),
            ...(input.metadata ? { metadata: input.metadata } : {}),
          },
          { idempotencyKey: input.idempotencyKey },
        );
        if (!intent.client_secret) {
          throw new PaymentProviderError(502, PAYMENT_PROVIDER_ERROR_CODES.REQUEST_FAILED, "Stripe: the PaymentIntent came back without a client secret");
        }
        return { paymentIntentId: intent.id, clientSecret: intent.client_secret, livemode: intent.livemode };
      } catch (error) {
        throw toProviderError(error);
      }
    },

    async retrievePaymentIntent(paymentIntentId): Promise<PaymentIntentResult> {
      try {
        const intent = await stripe.paymentIntents.retrieve(paymentIntentId, { expand: ["payment_method"] });
        // A declined attempt leaves the intent without a payment method; the
        // one that was refused is on last_payment_error.
        const attached = intent.payment_method && typeof intent.payment_method !== "string" ? intent.payment_method : null;
        const method = attached ?? intent.last_payment_error?.payment_method ?? null;
        const lastError = intent.last_payment_error ?? null;
        return {
          paymentIntentId: intent.id,
          status: toPaymentIntentStatus(intent.status),
          livemode: intent.livemode,
          amountCents: intent.status === "succeeded" ? intent.amount_received || intent.amount : intent.amount,
          externalCustomerId: idOf(intent.customer),
          methodType: method?.type ?? null,
          paymentMethod: method ? toPaymentMethodRef(method, intent.livemode) : null,
          savedForFutureUse: intent.status === "succeeded" && intent.setup_future_usage === "off_session",
          failureCode: lastError ? lastError.decline_code ?? lastError.code ?? "card_declined" : null,
          failureMessage: lastError ? lastError.message ?? "The card was declined" : null,
          metadata: intent.metadata ?? {},
        };
      } catch (error) {
        throw toProviderError(error);
      }
    },

    async cancelCharge(externalChargeId) {
      try {
        await stripe.paymentIntents.cancel(externalChargeId);
      } catch {
        // An intent Stripe already closed (a declined one is left
        // requires_payment_method and cancels; a succeeded or cancelled one
        // refuses) - either way there is nothing left open to cancel.
      }
    },

    async refund(externalChargeId, amountCents, idempotencyKey): Promise<RefundResult> {
      try {
        const refund = await stripe.refunds.create({ payment_intent: externalChargeId, amount: amountCents }, { idempotencyKey });
        const status = refund.status === "succeeded" ? "succeeded" : refund.status === "failed" || refund.status === "canceled" ? "failed" : "pending";
        return { externalRefundId: refund.id, amountCents: refund.amount, status, failureMessage: refund.failure_reason ?? null };
      } catch (error) {
        throw toProviderError(error);
      }
    },

    async handleWebhook(rawBody, signature): Promise<WebhookEvent> {
      if (!credentials.webhookSecret) {
        throw new PaymentProviderError(409, PAYMENT_PROVIDER_ERROR_CODES.WEBHOOK_SECRET_MISSING, "No webhook signing secret is stored for this provider account - paste it under Settings -> Payments");
      }
      let event: Stripe.Event;
      try {
        event = stripe.webhooks.constructEvent(rawBody, signature, credentials.webhookSecret);
      } catch {
        throw new PaymentProviderError(400, PAYMENT_PROVIDER_ERROR_CODES.WEBHOOK_SIGNATURE_INVALID, "The webhook signature did not verify against the stored signing secret");
      }
      const base = { eventId: event.id, eventType: event.type, livemode: event.livemode };
      if (event.type === "payment_intent.succeeded" || event.type === "payment_intent.payment_failed") {
        const intent = event.data.object;
        const failed = event.type === "payment_intent.payment_failed";
        return {
          ...base,
          kind: failed ? "charge_failed" : "charge_succeeded",
          externalChargeId: intent.id,
          amountCents: intent.amount,
          refundedCents: null,
          fullyRefunded: false,
          failureCode: failed ? intent.last_payment_error?.decline_code ?? intent.last_payment_error?.code ?? "card_declined" : null,
          failureMessage: failed ? intent.last_payment_error?.message ?? "The card was declined" : null,
          metadata: intent.metadata ?? {},
        };
      }
      if (event.type === "charge.refunded") {
        const charge = event.data.object;
        return {
          ...base,
          kind: "charge_refunded",
          externalChargeId: idOf(charge.payment_intent),
          amountCents: charge.amount,
          refundedCents: charge.amount_refunded,
          fullyRefunded: charge.refunded === true,
          failureCode: null,
          failureMessage: null,
          metadata: charge.metadata ?? {},
        };
      }
      return { ...base, kind: "other", externalChargeId: null, amountCents: null, refundedCents: null, fullyRefunded: false, failureCode: null, failureMessage: null, metadata: {} };
    },
  };
}
