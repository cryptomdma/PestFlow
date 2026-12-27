// Pass 44 (PLAN_ROADMAP_V2.md C6.2d): the "pay this invoice" link - the first
// page outside the login gate. Shared because the server refuses with these
// codes, the routes answer these shapes, and the invoice modal and the public
// page render them.
//
// The flow (the owner's decisions of 2026-12-08, Part E). The office opens an
// issued invoice and uses "Pay link" in the modal's header (SEND_INVOICE):
// each Copy mints a NEW link, good for 30 days from its own creation; earlier
// links keep working until they expire; Revoke withdraws every live link of
// the invoice. A copied link is the office's to paste wherever it likes;
// since Pass 46 (C6.3) the invoice's Send dialog emails the invoice with a
// link of its own (minted the same way, one per message).
//
// The link is `<APP_BASE_URL>/pay/<token>`. The token is 32 random bytes; only
// its SHA-256 is stored (access_tokens), so a link can be shown once, when it
// is made. The page and its four data routes (`/public/pay/<token>...`) have
// no session: the token finds the organization and the invoice, as the
// webhook's provider-account id finds its organization.
//
// The page shows the company, the invoice's number / dates / Bill To name /
// total / paid / balance and the PDF as it stands (Pass 50) - no lines and no address of its
// own (the PDF prints them). It takes the provider's own form for exactly
// what the invoice can still take (total less every unreleased application,
// pending ones included) - the amount is the server's, never the browser's.
// Nothing is written until Pay is clicked, and then only at the provider
// (Pass 43's on-session intent); the server reads the intent BACK and writes
// the payment, CAPTURED and applied to the invoice at once, collected by
// "Customer (pay link)". A decline is a FAILED payment row. If the browser
// never reports back, the provider's webhook records the same payment.
// Whatever the invoice can no longer take (it was paid another way while the
// page was open) stays unapplied on the location's account.
//
// Pass 48 (C6.3c): while an email provider is connected the form also offers
// "Email me a receipt". The address travels in the intent's metadata, so the
// receipt goes out whoever records the payment - the browser or the webhook -
// and only for money that arrived. It is kept on the message, never on the
// customer.
//
// An unknown, expired or revoked link and a link to a voided invoice all get
// ONE answer (404, PAY_LINK_GENERIC_MESSAGE) that names nothing. A paid
// invoice's link keeps showing "paid" until it expires.

import type { PaymentProviderMode } from "./payment-methods";

/** access_tokens.purpose for these links. */
export const PAY_LINK_PURPOSE = "PAY_INVOICE";

/** The metadata value that marks a provider payment intent as this flow's (the webhook's safety net keys on it). */
export const PAY_LINK_FLOW = "pay_link";

/** A link is good for this long from its own creation (decision 8c). */
export const PAY_LINK_TTL_DAYS = 30;

export const PAY_LINK_CURRENCY = "usd";

/** Who a pay-link payment is collected and signed by - there is no user (decisions 4b / 9b). */
export const PAY_LINK_COLLECTOR_LABEL = "Customer (pay link)";

/** The page's path; the token follows. */
export const PAY_LINK_PAGE_PREFIX = "/pay/";
/** The page's data routes - outside /api, no session. */
export const PAY_LINK_PUBLIC_PREFIX = "/public/pay/";

/** 32 random bytes, base64url: 43 characters. Anything else is not a token and is answered like an unknown one. */
export const PAY_LINK_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const PAY_LINK_PAYER_NAME_MAX = 100;

/** The intent metadata key that carries the address typed under "Email me a receipt" (Pass 48). */
export const PAY_LINK_RECEIPT_EMAIL_KEY = "pestflowReceiptEmail";

/** The one answer for an unknown / expired / revoked link and a voided invoice (decision 2e) - it names nothing. */
export const PAY_LINK_GENERIC_MESSAGE = "This payment link is no longer active. Please contact the company that sent it.";

/** The in-process limits on the public routes (decision 8e). Per process: they reset on a restart. */
export const PAY_LINK_RATE_LIMITS = {
  /** Every public request, per IP. */
  perIp: { max: 60, windowMs: 5 * 60 * 1000 },
  /** Requests naming a token that is not live, per IP - a guesser is shut out of every public route for the window. */
  unknownPerIp: { max: 20, windowMs: 15 * 60 * 1000 },
  /** Payment attempts (intents), per link. */
  attemptsPerLink: { max: 10, windowMs: 60 * 60 * 1000 },
} as const;

export const PAY_LINK_ERROR_CODES = {
  /** 404: unknown, expired, revoked, or the invoice is voided - never told apart. */
  NOT_FOUND: "PAY_LINK_NOT_FOUND",
  /** 429: too many requests from this address, or too many attempts on this link. */
  RATE_LIMITED: "PAY_LINK_RATE_LIMITED",
  /** 409: nothing is left to pay (paid, or a pending payment covers it). */
  NOTHING_DUE: "PAY_LINK_NOTHING_DUE",
  /** 409: the amount the page showed is no longer what the invoice can take - the page reloads. */
  AMOUNT_CHANGED: "PAY_LINK_AMOUNT_CHANGED",
  /** 409: no payment provider is connected, so the page cannot take a card. */
  UNAVAILABLE: "PAY_LINK_UNAVAILABLE",
  /** 400: the name on the card is missing. */
  PAYER_NAME_REQUIRED: "PAY_LINK_PAYER_NAME_REQUIRED",
  /** 400: what was typed under "Email me a receipt" is not an email address. */
  RECEIPT_EMAIL_INVALID: "PAY_LINK_RECEIPT_EMAIL_INVALID",
  /** 400: the intent named was not started from this link. */
  INTENT_MISMATCH: "PAY_LINK_INTENT_MISMATCH",
  // The office side (the invoice modal).
  /** 404: the invoice is not the org's. */
  INVOICE_NOT_FOUND: "PAY_LINK_INVOICE_NOT_FOUND",
  /** 409: a draft or voided invoice has no pay link. */
  INVOICE_NOT_ISSUED: "PAY_LINK_INVOICE_NOT_ISSUED",
  /** 409: the invoice has no balance. */
  INVOICE_PAID: "PAY_LINK_INVOICE_PAID",
  /** 409: the invoice has no location with an account, so a payment could not be recorded for it. */
  INVOICE_NO_ACCOUNT: "PAY_LINK_INVOICE_NO_ACCOUNT",
  /** 409: APP_BASE_URL is not set on the server, so a link cannot be built. */
  BASE_URL_MISSING: "PAY_LINK_BASE_URL_MISSING",
} as const;
export type PayLinkErrorCode = (typeof PAY_LINK_ERROR_CODES)[keyof typeof PAY_LINK_ERROR_CODES];

// ---------------------------------------------------------------------------
// The office side.

/** GET /api/invoices/:id/pay-links - what the modal's "Pay link" control shows. Never a token. */
export interface InvoicePayLinkStatus {
  invoiceId: string;
  /** Links that are neither revoked nor expired. */
  liveCount: number;
  /** The furthest expiry among the live links. */
  latestExpiresAt: string | Date | null;
  /** Why a new link cannot be made right now (a draft, paid, no provider, no APP_BASE_URL ...); null = it can. */
  blockedReason: string | null;
}

/** POST /api/invoices/:id/pay-links - the ONE answer that carries the link. */
export interface InvoicePayLinkCreated extends InvoicePayLinkStatus {
  /** `<APP_BASE_URL>/pay/<token>`. Shown once; the response log prints it as [redacted]. */
  payLinkUrl: string;
  expiresAt: string | Date;
}

/** POST /api/invoices/:id/pay-links/revoke. */
export interface InvoicePayLinkRevoked extends InvoicePayLinkStatus {
  revokedCount: number;
}

// ---------------------------------------------------------------------------
// The public page.

/**
 * payable = the form is offered; paid = nothing is owed; processing = a
 * payment not yet confirmed covers what is owed; unavailable = money is owed
 * but no payment provider is connected.
 */
export type PublicPayState = "payable" | "paid" | "processing" | "unavailable";

/** GET /public/pay/:token. Everything a stranger holding the link may read - no id of anything. */
export interface PublicPayView {
  state: PublicPayState;
  company: {
    name: string;
    logoUrl: string | null;
    primaryColorHex: string | null;
    phone: string | null;
    email: string | null;
  };
  invoice: {
    invoiceNumber: string;
    issuedAt: string | Date | null;
    dueDate: string | Date | null;
    billToName: string | null;
    totalCents: number;
    paidCents: number;
    /** Total less confirmed money. */
    balanceCents: number;
    /** What the form charges: total less every unreleased application, pending included. */
    payableCents: number;
  };
  /** Null unless `payable`. */
  payment: {
    provider: string;
    mode: PaymentProviderMode;
    publishableKey: string | null;
    /** The provider's Payment Method Configuration for this page (Settings -> Payments); null = the account's default. */
    paymentMethodConfigurationId: string | null;
    currency: string;
  } | null;
  /** Pass 48: an email provider is connected, so the form may offer "Email me a receipt". */
  receiptEmailOffered: boolean;
  /** Pass 53 (C6.3g): the organization may send a refund's notice to the address typed here, so the field says so. */
  receiptEmailUsedForRefund: boolean;
  expiresAt: string | Date;
  /** Pass 58 (C5.5): the company's time zone - the page prints its days, not the reader's. */
  timeZone: string;
}

/** POST /public/pay/:token/intent body. The amount is what the page showed - the server charges its own figure and refuses a mismatch. */
export interface PublicPayIntentInput {
  amountCents: number;
  payerName: string;
  /** Pass 48: optional - where the customer wants a receipt. */
  receiptEmail?: string | null;
}

/** What the browser needs to confirm the payment with the provider's form. */
export interface PublicPaySession {
  paymentIntentId: string;
  clientSecret: string;
  amountCents: number;
}

/** POST /public/pay/:token/complete body - nothing about the money. */
export interface PublicPayCompleteInput {
  paymentIntentId: string;
}

export type PublicPayOutcome = "captured" | "failed" | "pending" | "not_charged";

/** The on-page receipt, and the page as it now stands. */
export interface PublicPayResult {
  outcome: PublicPayOutcome;
  amountCents: number;
  /** "Visa •••• 4242". */
  reference: string | null;
  receivedAt: string | Date | null;
  failureMessage: string | null;
  /** Pass 48: the receipt the customer asked for on this page is on its way. */
  receiptEmailed: boolean;
  view: PublicPayView;
}

export function describePublicPayOutcome(result: Pick<PublicPayResult, "outcome" | "failureMessage">): string {
  if (result.outcome === "captured") return "Payment received. Thank you.";
  if (result.outcome === "pending") return "Your payment is being processed. It will show as paid once your bank confirms it.";
  if (result.outcome === "not_charged") return "The payment was not completed and nothing was charged.";
  return result.failureMessage ?? "The payment did not go through and nothing was charged.";
}
