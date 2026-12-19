// PLAN_ROADMAP_V2.md C6.1 (Pass 40): the card on file and the payment
// provider account - the vocabulary both sides share. PLAN_BILLING_V1.md
// §0.4 (the provider port, org-level credentials) and §1.2 (`payment_methods`
// - the tokenized instrument), B18 ("the last four digits must be visible").
//
// PCI (V1 §1.2, a hard rule): PestFlow never sees, transmits or stores a card
// number, CVV or full bank credentials. The client mounts the provider's own
// card form (Stripe's Payment Element, loaded from js.stripe.com), the
// provider returns a token, and the row here carries DISPLAY fields only -
// brand, last four, expiry, the test flag. The provider ids
// (`providerCustomerId`, `providerPaymentMethodId`) stay in storage: no API
// read, no projection and no audit snapshot carries them, which is why the
// summaries below are typed separately from the row.
//
// Naming: shared/payments.ts already exports `PaymentMethod` for the ledger's
// CASH | CHECK | OTHER | CARD | ACH instrument enum, so the row here is a
// "stored payment method" everywhere (StoredPaymentMethod in schema.ts).

/** The providers a provider-account row may name. `stripe` is the one real adapter; `fake` is the smoke test's in-process double, refused by the route unless PAYMENT_PROVIDER_FAKE_ALLOWED=1 (never in production). */
export const PAYMENT_PROVIDERS = ["stripe"] as const;
export const FAKE_PAYMENT_PROVIDER = "fake";
export type PaymentProviderName = (typeof PAYMENT_PROVIDERS)[number] | typeof FAKE_PAYMENT_PROVIDER;

/** The org's explicit mode. A test-mode account holds test keys and stores test cards; the dev DB is test only. */
export const PAYMENT_PROVIDER_MODES = ["test", "live"] as const;
export type PaymentProviderMode = (typeof PAYMENT_PROVIDER_MODES)[number];

/** payment_provider_accounts.status: `inactive` once disconnected (the secrets are cleared, the row kept for its history). */
export const PAYMENT_PROVIDER_ACCOUNT_STATUSES = ["active", "inactive"] as const;
export type PaymentProviderAccountStatus = (typeof PAYMENT_PROVIDER_ACCOUNT_STATUSES)[number];

/** payment_methods.type. C6.1 captures `card` only; `ach` is named so the column vocabulary is complete (a bank account needs a mandate and verification - a later pass). */
export const STORED_PAYMENT_METHOD_TYPES = ["card", "ach"] as const;
export type StoredPaymentMethodType = (typeof STORED_PAYMENT_METHOD_TYPES)[number];

/** payment_methods.status. A card is `removed` (detached at the provider, the row kept), never deleted. */
export const STORED_PAYMENT_METHOD_STATUSES = ["active", "removed"] as const;
export type StoredPaymentMethodStatus = (typeof STORED_PAYMENT_METHOD_STATUSES)[number];

/** The provider-account refusals (server/integrations/payments/types.ts PaymentProviderError). */
export const PAYMENT_PROVIDER_ERROR_CODES = {
  /** 409: no active provider account with a secret key - Settings -> Payments. */
  NOT_CONFIGURED: "PAYMENT_PROVIDER_NOT_CONFIGURED",
  /** 400: a provider name the server has no adapter for (or `fake` outside a dev boot that allows it). */
  UNSUPPORTED: "PAYMENT_PROVIDER_UNSUPPORTED",
  /** 400: a key that is not the shape the provider issues (Stripe: sk_ / rk_ for the secret, pk_ for the publishable). */
  KEY_INVALID: "PAYMENT_PROVIDER_KEY_INVALID",
  /** 400: a live key saved under test mode or the reverse, or the two keys disagreeing. */
  MODE_MISMATCH: "PAYMENT_PROVIDER_MODE_MISMATCH",
  /** 400: a first save, a save after a disconnect, or a mode change without that mode's secret key. */
  SECRET_REQUIRED: "PAYMENT_PROVIDER_SECRET_REQUIRED",
  /** 503: the server has no PAYMENT_CREDENTIALS_KEY (or a malformed one), so nothing can be encrypted at rest. */
  ENCRYPTION_KEY_MISSING: "PAYMENT_CREDENTIALS_KEY_MISSING",
  /** 502: the provider refused or failed the request; the message carries the provider's own text, never a key. */
  REQUEST_FAILED: "PAYMENT_PROVIDER_REQUEST_FAILED",
  /** 501: a port operation an adapter does not implement. */
  NOT_IMPLEMENTED: "PAYMENT_PROVIDER_NOT_IMPLEMENTED",
  /** 400: a webhook whose signature does not verify against the account's signing secret (Pass 41). */
  WEBHOOK_SIGNATURE_INVALID: "PAYMENT_PROVIDER_WEBHOOK_SIGNATURE_INVALID",
  /** 409: a webhook for an account with no signing secret stored - Settings -> Payments (Pass 41). */
  WEBHOOK_SECRET_MISSING: "PAYMENT_PROVIDER_WEBHOOK_SECRET_MISSING",
} as const;
export type PaymentProviderErrorCode = (typeof PAYMENT_PROVIDER_ERROR_CODES)[keyof typeof PAYMENT_PROVIDER_ERROR_CODES];

/** The card-on-file refusals (server/storage.ts PaymentMethodError). */
export const PAYMENT_METHOD_ERROR_CODES = {
  /** 404: the account is not the org's. */
  ACCOUNT_NOT_FOUND: "PAYMENT_METHOD_ACCOUNT_NOT_FOUND",
  /** 404: the card row is not the org's. */
  NOT_FOUND: "PAYMENT_METHOD_NOT_FOUND",
  /** 400: the SetupIntent has not succeeded (the client never confirmed it, the bank refused, it was cancelled) - `details.status` says which. */
  SETUP_INCOMPLETE: "PAYMENT_METHOD_SETUP_INCOMPLETE",
  /** 400: the SetupIntent belongs to another account's provider customer, or the account has no provider customer yet. */
  INTENT_MISMATCH: "PAYMENT_METHOD_INTENT_MISMATCH",
  /** 400: the instrument the intent captured is not a card (ACH is a later pass). */
  TYPE_UNSUPPORTED: "PAYMENT_METHOD_TYPE_UNSUPPORTED",
  /** 400: the `locationId` given is not one of the account's locations. */
  LOCATION_MISMATCH: "PAYMENT_METHOD_LOCATION_MISMATCH",
  /** 409: a removed card cannot be made the default. */
  REMOVED: "PAYMENT_METHOD_REMOVED",
  /** 400: an auto-charge authorization the rules refuse (Pass 51; describeAutoChargeAuthorizationProblem). */
  AUTHORIZATION_INVALID: "PAYMENT_METHOD_AUTHORIZATION_INVALID",
} as const;
export type PaymentMethodErrorCode = (typeof PAYMENT_METHOD_ERROR_CODES)[keyof typeof PAYMENT_METHOD_ERROR_CODES];

export function isPaymentProviderMode(value: unknown): value is PaymentProviderMode {
  return typeof value === "string" && (PAYMENT_PROVIDER_MODES as readonly string[]).includes(value);
}

export function isStoredPaymentMethodType(value: unknown): value is StoredPaymentMethodType {
  return typeof value === "string" && (STORED_PAYMENT_METHOD_TYPES as readonly string[]).includes(value);
}

// ---------------------------------------------------------------------------
// The provider account as the Settings card reads it - never the secret.

/** The provider events the webhook acts on (Pass 41) - the ones to select when adding the endpoint in the provider's dashboard. */
export const PAYMENT_WEBHOOK_EVENT_TYPES = ["payment_intent.succeeded", "payment_intent.payment_failed", "charge.refunded"] as const;

export interface PaymentProviderAccountSummary {
  /** An active row with a secret key: cards can be captured. */
  configured: boolean;
  provider: string | null;
  mode: PaymentProviderMode | null;
  /** Public by design (it is embedded in every checkout page); the card form needs it. */
  publishableKey: string | null;
  /** Stripe Connect: the connected account the requests act as; null = the org's own account. */
  connectedAccountId: string | null;
  hasWebhookSecret: boolean;
  /** Pass 41: the path of this account's webhook endpoint ("/webhooks/payments/<id>") - appended to the site's address and pasted into the provider's dashboard. Null until a provider is connected. Not a secret: the signature is the credential. */
  webhookPath: string | null;
  status: PaymentProviderAccountStatus | null;
  /** The server has a usable PAYMENT_CREDENTIALS_KEY; false means no key can be saved. */
  encryptionReady: boolean;
  /**
   * Pass 44 (C6.2d): the provider's Payment Method Configuration id for the
   * public pay-link page and for "Process card" - the dashboard's own switch
   * for which methods each form offers. Null = the account's default
   * configuration. Not a secret: the browser's form is mounted with it.
   */
  payLinkConfigurationId: string | null;
  processCardConfigurationId: string | null;
  updatedAt: string | Date | null;
}

/** Stripe's Payment Method Configuration ids start "pmc_"; the dev double's "pmc_fake_". */
export const PAYMENT_METHOD_CONFIGURATION_ID_PATTERN = /^pmc_[A-Za-z0-9_]{1,120}$/;

/** The PUT /api/payment-provider body. `secretKey` is write-only: absent keeps the stored one (a rotation sends a new one); `webhookSecret` null clears it. */
export interface PaymentProviderAccountInput {
  provider: string;
  mode: PaymentProviderMode;
  publishableKey?: string | null;
  secretKey?: string;
  webhookSecret?: string | null;
  connectedAccountId?: string | null;
  /** Pass 44: absent keeps the stored id; null or "" clears it (the account's default configuration). */
  payLinkConfigurationId?: string | null;
  processCardConfigurationId?: string | null;
}

/** "Stripe" / "Fake provider (test double)" / the name itself. */
export function describePaymentProvider(provider: string | null | undefined): string {
  switch (provider) {
    case "stripe":
      return "Stripe";
    case FAKE_PAYMENT_PROVIDER:
      return "Fake provider (test double)";
    default:
      return provider ?? "No provider";
  }
}

/** "Test mode" / "Live". */
export function describePaymentProviderMode(mode: string | null | undefined): string {
  return mode === "live" ? "Live" : "Test mode";
}

/** The mode a Stripe secret (sk_) or restricted (rk_) key was issued for; null for anything else. */
export function stripeSecretKeyMode(key: string): PaymentProviderMode | null {
  const match = /^(?:sk|rk)_(test|live)_[A-Za-z0-9]+$/.exec(key.trim());
  return match ? (match[1] as PaymentProviderMode) : null;
}

/** The mode a Stripe publishable (pk_) key was issued for; null for anything else. */
export function stripePublishableKeyMode(key: string): PaymentProviderMode | null {
  const match = /^pk_(test|live)_[A-Za-z0-9]+$/.exec(key.trim());
  return match ? (match[1] as PaymentProviderMode) : null;
}

// ---------------------------------------------------------------------------
// The card on file as every read answers it - display fields, no provider id.

/** What a projection carries about a card: brand, last four, expiry, the test flag. */
export interface PaymentMethodDisplay {
  id: string;
  type: StoredPaymentMethodType;
  brand: string | null;
  last4: string;
  expMonth: number | null;
  expYear: number | null;
  isDefault: boolean;
  status: StoredPaymentMethodStatus;
  livemode: boolean;
  /** Pass 40b (FB-025): the office's own name for the card ("Tenant", "Office card"); null = none. Display only. */
  nickname: string | null;
  /** Pass 40c (FB-028): the name on the card as typed at capture (also the provider's billing name); null on a card captured before it. Display only. */
  cardholderName: string | null;
}

/** Pass 40b (FB-025): the longest nickname a card on file takes. */
export const PAYMENT_METHOD_NICKNAME_MAX = 40;

/** Pass 40c (FB-028): the longest cardholder name a card on file takes. */
export const PAYMENT_METHOD_CARDHOLDER_NAME_MAX = 100;

/** A typed cardholder name as stored: trimmed, inner whitespace collapsed, blank = null. */
export function normalizeCardholderName(value: string | null | undefined): string | null {
  const trimmed = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  return trimmed ? trimmed.slice(0, PAYMENT_METHOD_CARDHOLDER_NAME_MAX) : null;
}

/** A typed nickname as stored: trimmed, blank = null. */
export function normalizePaymentMethodNickname(value: string | null | undefined): string | null {
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed ? trimmed.slice(0, PAYMENT_METHOD_NICKNAME_MAX) : null;
}

// Pass 51 (PLAN_ROADMAP_V2.md C6.6, decision 4): the cardholder's agreement
// to be charged with nobody confirming, recorded ON THE CARD - when, by whom
// in the office, and how it was given. The nightly job charges no card
// without it; the office's own charges never need it.
export const AUTO_CHARGE_AUTHORIZATION_METHODS = ["SIGNED_AGREEMENT", "PHONE", "EMAIL", "IN_PERSON", "OTHER"] as const;
export type AutoChargeAuthorizationMethod = (typeof AUTO_CHARGE_AUTHORIZATION_METHODS)[number];

export const AUTO_CHARGE_AUTHORIZATION_METHOD_LABELS: Record<AutoChargeAuthorizationMethod, string> = {
  SIGNED_AGREEMENT: "Signed agreement",
  PHONE: "By phone",
  EMAIL: "By email",
  IN_PERSON: "In person",
  OTHER: "Other",
};

export const AUTO_CHARGE_AUTHORIZATION_NOTE_MAX = 300;

export function describeAutoChargeAuthorizationMethod(method: string | null | undefined): string {
  if (!method) return "";
  return AUTO_CHARGE_AUTHORIZATION_METHOD_LABELS[method as AutoChargeAuthorizationMethod] ?? method;
}

/** POST /api/payment-methods/:id/auto-charge-authorization (MANAGE_PAYMENT_METHODS), and the same object in the Add card body. */
export interface AutoChargeAuthorizationInput {
  method: AutoChargeAuthorizationMethod;
  /** Required when the method is OTHER. */
  note?: string | null;
}

/** Why an authorization is refused, in words; null = fine. */
export function describeAutoChargeAuthorizationProblem(input: { method: string; note?: string | null }): string | null {
  if (!(AUTO_CHARGE_AUTHORIZATION_METHODS as readonly string[]).includes(input.method)) return "Choose how the cardholder gave the authorization";
  if (input.method === "OTHER" && !input.note?.trim()) return "Say how the authorization was given";
  if ((input.note?.trim().length ?? 0) > AUTO_CHARGE_AUTHORIZATION_NOTE_MAX) return `The note takes at most ${AUTO_CHARGE_AUTHORIZATION_NOTE_MAX} characters`;
  return null;
}

/** The authorization on record for a card. */
export interface AutoChargeAuthorization {
  at: string | Date;
  byLabel: string | null;
  method: string;
  note: string | null;
}

/** One row of GET /api/accounts/:accountId/payment-methods. */
export interface StoredPaymentMethodSummary extends PaymentMethodDisplay {
  accountId: string;
  locationId: string | null;
  addedByLabel: string | null;
  createdAt: string | Date;
  removedAt: string | Date | null;
  /** Pass 51 (C6.6): null = the nightly job may not charge this card. */
  autoChargeAuthorization: AutoChargeAuthorization | null;
}

/** What POST /api/accounts/:accountId/setup-intents answers: the client mounts the provider's card form with it. */
export interface SetupIntentSession {
  setupIntentId: string;
  clientSecret: string;
  provider: string;
  mode: PaymentProviderMode;
  publishableKey: string | null;
  livemode: boolean;
}

/** The POST /api/accounts/:accountId/payment-methods body - the confirmed SetupIntent and what to do with the card. */
export interface ConfirmPaymentMethodInput {
  setupIntentId: string;
  /** Make this the account's default card (the first active card is the default regardless). */
  makeDefault?: boolean;
  /** Point this billing profile's `defaultPaymentMethodId` at the new card. */
  billingProfileId?: string | null;
  /** A location of the account the card is noted against (display only; the card belongs to the account). */
  locationId?: string | null;
  /** Pass 40b (FB-025): the office's name for the card; blank or absent = none. */
  nickname?: string | null;
  /** Pass 40c (FB-028): the name on the card as the office typed it; the provider's own billing name wins when it reports one. */
  cardholderName?: string | null;
  /** Pass 51 (C6.6): record the cardholder's authorization for automatic charges with the card; absent = none. */
  autoChargeAuthorization?: AutoChargeAuthorizationInput | null;
}

const CARD_BRAND_LABELS: Record<string, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
  discover: "Discover",
  diners: "Diners Club",
  jcb: "JCB",
  unionpay: "UnionPay",
  eftpos_au: "eftpos",
};

/** "Visa", "Mastercard", "American Express"; "Card" when the brand is unknown; a bank's name for an ACH row. */
export function describeCardBrand(brand: string | null | undefined, type: StoredPaymentMethodType = "card"): string {
  if (!brand) return type === "ach" ? "Bank account" : "Card";
  return CARD_BRAND_LABELS[brand.toLowerCase()] ?? brand.charAt(0).toUpperCase() + brand.slice(1);
}

/** "04/28"; null when either part is missing. */
export function formatCardExpiry(expMonth: number | null | undefined, expYear: number | null | undefined): string | null {
  if (!expMonth || !expYear) return null;
  return `${String(expMonth).padStart(2, "0")}/${String(expYear % 100).padStart(2, "0")}`;
}

/** A card is expired from the first day after its expiry month (a card good through 04/28 works on 2028-04-30). */
export function isPaymentMethodExpired(method: { expMonth: number | null; expYear: number | null }, now: Date = new Date()): boolean {
  if (!method.expMonth || !method.expYear) return false;
  const firstDayAfter = new Date(method.expYear, method.expMonth, 1);
  return now.getTime() >= firstDayAfter.getTime();
}

/** "Visa •••• 4242" - the customer screen's billing chip (Pass 40b, FB-027: no expiry, no nickname). */
export function describeStoredPaymentMethodShort(method: PaymentMethodDisplay | null | undefined): string {
  if (!method) return "No card on file";
  return `${describeCardBrand(method.brand, method.type)} •••• ${method.last4}`;
}

/** "Visa •••• 4242 · exp 04/28", "Tenant · Visa •••• 4242 · exp 04/28" with a nickname (Pass 40b) - the dialog rows, the selects, the location line. */
export function describeStoredPaymentMethod(method: PaymentMethodDisplay | null | undefined): string {
  if (!method) return "No card on file";
  const expiry = formatCardExpiry(method.expMonth, method.expYear);
  return `${method.nickname ? `${method.nickname} · ` : ""}${describeStoredPaymentMethodShort(method)}${expiry ? ` · exp ${expiry}` : ""}`;
}

/** The account's default card: the active row flagged default, else the first active row (the oldest), else null. */
export function pickDefaultPaymentMethod<T extends PaymentMethodDisplay>(methods: ReadonlyArray<T> | null | undefined): T | null {
  const active = (methods ?? []).filter((method) => method.status === "active");
  return active.find((method) => method.isDefault) ?? active[0] ?? null;
}

/**
 * The card a billing profile charges (C6.2) and shows (this pass): its own
 * pointer when that card is still active, else the account's default card,
 * else none. Cards belong to the ACCOUNT; a profile only picks one.
 */
export function resolveProfilePaymentMethod<T extends PaymentMethodDisplay>(
  profile: { defaultPaymentMethodId: string | null } | null | undefined,
  methods: ReadonlyArray<T> | null | undefined,
): T | null {
  if (!profile) return null;
  if (profile.defaultPaymentMethodId) {
    const chosen = (methods ?? []).find((method) => method.id === profile.defaultPaymentMethodId && method.status === "active");
    if (chosen) return chosen;
  }
  return pickDefaultPaymentMethod(methods);
}
