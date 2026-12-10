// The smoke test's provider - Pass 40 (PLAN_ROADMAP_V2.md C6.1). An
// in-process double of the port with NO network: the verification boot on
// PORT=5001 cannot reach Stripe (no key is ever committed), so the smoke test
// connects this provider and exercises every server path behind the port -
// the customer mapping, the SetupIntent session, the confirm with its
// refusals, make-default, remove, the audit rows - exactly as the Stripe
// adapter would drive them. The route accepts `provider: "fake"` only when
// the server was started with PAYMENT_PROVIDER_FAKE_ALLOWED=1 and NODE_ENV is
// not production (integrations/payments/index.ts); the client offers Stripe
// alone and the Add card dialog says it has no form for this provider.
//
// Behaviour: `createCustomer` mints cus_fake_<n>; `createSetupIntent` mints
// seti_fake_<n> for that customer, succeeded at once with a Visa / Mastercard
// whose last four and expiry derive from n; `retrieveSetupIntent` answers
// the minted intent, or for an id that starts with seti_fake_pending /
// seti_fake_canceled a status of that name (the non-succeeded refusal), and
// throws the Stripe-shaped 502 for an unknown id; `detachPaymentMethod`
// throws for an unknown or already-detached method, as Stripe does. State is
// per process; a restart forgets it, which is what a test double should do.
//
// Pass 41 (C6.2a) added the money half: `charge` (decided by the amount's
// last two digits - see the method), `cancelCharge`, `refund` (re_fake_<n>
// for a charge this process approved) and `handleWebhook` (an HMAC-SHA256
// signature over the raw body, Stripe's event type names). Pass 43 (C6.2c)
// added the on-session intent of "Process card": `createPaymentIntent` /
// `retrievePaymentIntent` (see the method for how the amount picks the outcome).

import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { PAYMENT_PROVIDER_ERROR_CODES } from "@shared/payment-methods";
import {
  PaymentProviderError,
  type ChargeResult,
  type PaymentIntentRef,
  type PaymentIntentResult,
  type PaymentMethodRef,
  type PaymentProvider,
  type PaymentProviderCredentials,
  type RefundResult,
  type SetupIntentResult,
  type WebhookEvent,
} from "../types";

interface FakeIntent {
  customerId: string;
  method: PaymentMethodRef;
}

let counter = 0;
const intents = new Map<string, FakeIntent>();
const attachedMethods = new Set<string>();
const chargesByKey = new Map<string, ChargeResult>();
const succeededCharges = new Map<string, number>();
const cancelledCharges = new Set<string>();
const refundsByKey = new Map<string, RefundResult>();
// Pass 45: how much of each succeeded charge this process has refunded.
const refundedByCharge = new Map<string, number>();
// Pass 43: the "Process card" intents this process minted, and the tag that keeps their ids unique across restarts.
const RUN_TAG = randomBytes(3).toString("hex");
const processIntents = new Map<string, PaymentIntentResult>();
const processIntentsByKey = new Map<string, string>();

function requestFailed(message: string): PaymentProviderError {
  return new PaymentProviderError(502, PAYMENT_PROVIDER_ERROR_CODES.REQUEST_FAILED, `Fake provider: ${message}`, { providerCode: "resource_missing" });
}

export function createFakePaymentProvider(credentials: PaymentProviderCredentials): PaymentProvider {
  const livemode = credentials.mode === "live";
  return {
    name: "fake",
    mode: credentials.mode,

    async createCustomer() {
      counter += 1;
      return { externalCustomerId: `cus_fake_${counter}` };
    },

    async createSetupIntent(customer, input) {
      counter += 1;
      const n = counter;
      const type = input.types[0] ?? "card";
      const method: PaymentMethodRef = {
        externalPaymentMethodId: `pm_fake_${n}`,
        externalCustomerId: customer.externalCustomerId,
        type,
        brand: type === "card" ? (n % 2 ? "visa" : "mastercard") : "Fake Bank",
        last4: String(4000 + (n % 1000)).padStart(4, "0"),
        expMonth: type === "card" ? (n % 12) + 1 : null,
        expYear: type === "card" ? 2030 + (n % 5) : null,
        livemode,
      };
      const id = `seti_fake_${n}`;
      intents.set(id, { customerId: customer.externalCustomerId, method });
      attachedMethods.add(method.externalPaymentMethodId);
      return { setupIntentId: id, clientSecret: `${id}_secret_fake`, livemode };
    },

    async retrieveSetupIntent(setupIntentId): Promise<SetupIntentResult> {
      // The non-succeeded doubles name their customer after the prefix
      // (seti_fake_pending_cus_fake_3), as a real pending intent still
      // belongs to its customer - the ownership check runs before the
      // status check and must pass for the status refusal to be reached.
      if (setupIntentId.startsWith("seti_fake_pending_")) {
        return { setupIntentId, status: "requires_payment_method", livemode, externalCustomerId: setupIntentId.slice("seti_fake_pending_".length) || null, paymentMethod: null };
      }
      if (setupIntentId.startsWith("seti_fake_canceled_")) {
        return { setupIntentId, status: "canceled", livemode, externalCustomerId: setupIntentId.slice("seti_fake_canceled_".length) || null, paymentMethod: null };
      }
      const intent = intents.get(setupIntentId);
      if (!intent) {
        throw requestFailed(`No such setupintent: '${setupIntentId}'`);
      }
      return { setupIntentId, status: "succeeded", livemode, externalCustomerId: intent.customerId, paymentMethod: intent.method };
    },

    async detachPaymentMethod(externalPaymentMethodId) {
      if (!attachedMethods.has(externalPaymentMethodId)) {
        throw requestFailed(`The payment method '${externalPaymentMethodId}' is not attached to a customer`);
      }
      attachedMethods.delete(externalPaymentMethodId);
    },

    // Pass 41 (C6.2a). Deterministic by the amount's last two digits, so a
    // smoke test picks its outcome: ..05 the bank declines, ..55 the bank
    // wants the cardholder (requires_action), ..77 the provider is still
    // processing (pending - a webhook settles it), ..99 the request itself
    // fails (a thrown 502), anything else succeeds. The same idempotency key
    // answers the same charge, as a real provider does.
    async charge(_customer, input): Promise<ChargeResult> {
      const known = chargesByKey.get(input.idempotencyKey);
      if (known) return known;
      const cents = input.amountCents % 100;
      if (cents === 99) {
        throw requestFailed("the charge request failed");
      }
      counter += 1;
      const id = `pi_fake_${counter}`;
      let result: ChargeResult;
      if (cents === 5) {
        result = { externalChargeId: id, amountCents: input.amountCents, status: "failed", failureCode: "insufficient_funds", failureMessage: "Your card has insufficient funds." };
      } else if (cents === 55) {
        result = { externalChargeId: id, amountCents: input.amountCents, status: "requires_action", failureCode: "authentication_required", failureMessage: "The bank requires the cardholder to authenticate" };
      } else if (cents === 77) {
        result = { externalChargeId: id, amountCents: input.amountCents, status: "pending" };
      } else {
        result = { externalChargeId: id, amountCents: input.amountCents, status: "succeeded" };
        succeededCharges.set(id, input.amountCents);
      }
      chargesByKey.set(input.idempotencyKey, result);
      return result;
    },

    // Pass 43 (C6.2c, "Process card"). The double has no browser, so the
    // intent is "confirmed" the moment it is created, its outcome decided by
    // the amount's last two digits as `charge` decides its own: ..05 the bank
    // declined (requires_payment_method with the refusal), ..55 the bank's
    // 3-D Secure prompt is still open (requires_action), ..77 a bank debit
    // still settling (processing, a us_bank_account), ..33 never attempted
    // (requires_payment_method with no refusal - an abandoned dialog), ..99
    // the request itself fails, anything else a card that succeeded. The ids
    // carry a per-process tag, so a restart on the same database never mints
    // an id an earlier boot already recorded a payment under.
    async createPaymentIntent(customer, input): Promise<PaymentIntentRef> {
      const known = processIntentsByKey.get(input.idempotencyKey);
      if (known) return { paymentIntentId: known, clientSecret: `${known}_secret_fake`, livemode };
      const cents = input.amountCents % 100;
      if (cents === 99) {
        throw requestFailed("the payment intent request failed");
      }
      // Pass 44 (C6.2d): the double knows no configuration but its own
      // "pmc_fake_..." ids - any other id is refused as the provider refuses
      // an unknown one, which is how the smoke test sees that the id saved in
      // Settings reached the port for each form.
      if (input.paymentMethodConfigurationId && !input.paymentMethodConfigurationId.startsWith("pmc_fake_")) {
        throw requestFailed(`No such payment_method_configuration: '${input.paymentMethodConfigurationId}'`);
      }
      counter += 1;
      const n = counter;
      const id = `pi_fake_${RUN_TAG}_${n}`;
      const bank = cents === 77;
      const method: PaymentMethodRef = {
        externalPaymentMethodId: `pm_fake_${RUN_TAG}_${n}`,
        externalCustomerId: customer.externalCustomerId,
        type: bank ? "ach" : "card",
        brand: bank ? "Fake Bank" : n % 2 ? "visa" : "mastercard",
        last4: String(4000 + (n % 1000)).padStart(4, "0"),
        expMonth: bank ? null : (n % 12) + 1,
        expYear: bank ? null : 2030 + (n % 5),
        livemode,
        cardholderName: null,
      };
      const base = {
        paymentIntentId: id,
        livemode,
        amountCents: input.amountCents,
        externalCustomerId: customer.externalCustomerId,
        // The two Pass 44 inputs are echoed beside the caller's metadata so a
        // test can read what the port was asked for; no caller reads them.
        metadata: {
          ...(input.metadata ?? {}),
          fakeAllowRedirects: input.allowRedirects ? "1" : "0",
          fakePaymentMethodConfiguration: input.paymentMethodConfigurationId ?? "",
        },
      };
      let intent: PaymentIntentResult;
      if (cents === 5) {
        intent = { ...base, status: "requires_payment_method", methodType: "card", paymentMethod: method, savedForFutureUse: false, failureCode: "insufficient_funds", failureMessage: "Your card has insufficient funds." };
      } else if (cents === 55) {
        intent = { ...base, status: "requires_action", methodType: "card", paymentMethod: method, savedForFutureUse: false, failureCode: null, failureMessage: null };
      } else if (cents === 33) {
        intent = { ...base, status: "requires_payment_method", methodType: null, paymentMethod: null, savedForFutureUse: false, failureCode: null, failureMessage: null };
      } else if (bank) {
        intent = { ...base, status: "processing", methodType: "us_bank_account", paymentMethod: method, savedForFutureUse: false, failureCode: null, failureMessage: null };
      } else {
        intent = { ...base, status: "succeeded", methodType: "card", paymentMethod: method, savedForFutureUse: input.saveForFutureUse, failureCode: null, failureMessage: null };
        succeededCharges.set(id, input.amountCents);
        if (input.saveForFutureUse) attachedMethods.add(method.externalPaymentMethodId);
      }
      processIntents.set(id, intent);
      processIntentsByKey.set(input.idempotencyKey, id);
      return { paymentIntentId: id, clientSecret: `${id}_secret_fake`, livemode };
    },

    async retrievePaymentIntent(paymentIntentId): Promise<PaymentIntentResult> {
      const intent = processIntents.get(paymentIntentId);
      if (!intent) {
        throw requestFailed(`No such payment_intent: '${paymentIntentId}'`);
      }
      return { ...intent, metadata: { ...intent.metadata } };
    },

    async cancelCharge(externalChargeId) {
      cancelledCharges.add(externalChargeId);
      // An open "Process card" intent closes, keeping its last refusal - as the real provider's does.
      const intent = processIntents.get(externalChargeId);
      if (intent && intent.status !== "succeeded" && intent.status !== "processing") {
        processIntents.set(externalChargeId, { ...intent, status: "canceled" });
      }
    },

    // Pass 45 (C6.2e): the double keeps a running refunded total per charge
    // and refuses a refund past what is left, as the real provider does (a
    // thrown request error). The refund's own amount picks the other
    // outcomes: ..05 the bank refuses it (failed, with a reason), ..77 the
    // provider is still processing it (pending - counted at once by the
    // ledger), ..99 the request itself fails. The same key answers the same
    // refund.
    async refund(externalChargeId, amountCents, idempotencyKey): Promise<RefundResult> {
      const known = refundsByKey.get(idempotencyKey);
      if (known) return known;
      const chargedCents = succeededCharges.get(externalChargeId);
      if (chargedCents === undefined) {
        throw requestFailed(`No such succeeded payment_intent: '${externalChargeId}'`);
      }
      const alreadyRefunded = refundedByCharge.get(externalChargeId) ?? 0;
      if (amountCents > chargedCents - alreadyRefunded) {
        throw requestFailed(`Refund amount (${amountCents}) is greater than unrefunded amount on charge (${chargedCents - alreadyRefunded})`);
      }
      const cents = amountCents % 100;
      if (cents === 99) {
        throw requestFailed("the refund request failed");
      }
      counter += 1;
      let result: RefundResult;
      if (cents === 5) {
        result = { externalRefundId: `re_fake_${counter}`, amountCents, status: "failed", failureMessage: "The card's bank refused the refund." };
      } else {
        result = { externalRefundId: `re_fake_${counter}`, amountCents, status: cents === 77 ? "pending" : "succeeded" };
        refundedByCharge.set(externalChargeId, alreadyRefunded + amountCents);
      }
      refundsByKey.set(idempotencyKey, result);
      return result;
    },

    // The signature is the hex HMAC-SHA256 of the raw body under the stored
    // signing secret - the shape of the real check without the vendor's
    // timestamp scheme. The body: { id, type, livemode, data: { object: {
    // paymentIntentId, amount, amountRefunded, refunded, failureCode,
    // failureMessage, metadata } } }, with Stripe's event type names.
    async handleWebhook(rawBody, signature): Promise<WebhookEvent> {
      if (!credentials.webhookSecret) {
        throw new PaymentProviderError(409, PAYMENT_PROVIDER_ERROR_CODES.WEBHOOK_SECRET_MISSING, "No webhook signing secret is stored for this provider account - paste it under Settings -> Payments");
      }
      const expected = createHmac("sha256", credentials.webhookSecret).update(rawBody).digest("hex");
      const given = Buffer.from(String(signature ?? ""), "utf8");
      const wanted = Buffer.from(expected, "utf8");
      if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
        throw new PaymentProviderError(400, PAYMENT_PROVIDER_ERROR_CODES.WEBHOOK_SIGNATURE_INVALID, "The webhook signature did not verify against the stored signing secret");
      }
      let event: { id?: unknown; type?: unknown; livemode?: unknown; data?: { object?: Record<string, unknown> } };
      try {
        event = JSON.parse(rawBody.toString("utf8"));
      } catch {
        throw new PaymentProviderError(400, PAYMENT_PROVIDER_ERROR_CODES.WEBHOOK_SIGNATURE_INVALID, "The webhook body is not JSON");
      }
      const object = event.data?.object ?? {};
      const type = String(event.type ?? "");
      const kind: WebhookEvent["kind"] =
        type === "payment_intent.succeeded" ? "charge_succeeded" : type === "payment_intent.payment_failed" ? "charge_failed" : type === "charge.refunded" ? "charge_refunded" : "other";
      const metadata: Record<string, string> = {};
      for (const [key, value] of Object.entries((object.metadata as Record<string, unknown> | undefined) ?? {})) {
        metadata[key] = String(value);
      }
      return {
        eventId: String(event.id ?? ""),
        eventType: type,
        livemode: event.livemode === true,
        kind,
        externalChargeId: typeof object.paymentIntentId === "string" ? object.paymentIntentId : null,
        amountCents: typeof object.amount === "number" ? object.amount : null,
        refundedCents: typeof object.amountRefunded === "number" ? object.amountRefunded : null,
        fullyRefunded: object.refunded === true,
        failureCode: typeof object.failureCode === "string" ? object.failureCode : null,
        failureMessage: typeof object.failureMessage === "string" ? object.failureMessage : null,
        metadata,
      };
    },
  };
}
