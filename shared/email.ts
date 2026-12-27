import { getOrgTimeZone } from "./org-time";
import { describeLoginLinkTtl, type LoginLinkPurpose } from "./user-login";

// Pass 46 (PLAN_ROADMAP_V2.md C6.3): email delivery - the vocabulary the
// server, the port (server/integrations/email/) and the client share.
//
// The flow, decision by decision (Part E, "Owner's decisions of 2026-12-11
// for Pass 46"):
//   1  one email port, Resend first; the org's account row
//      (email_provider_accounts) holds the API key and the webhook signing
//      secret ENCRYPTED (the same master key as the payment provider's) and
//      the sender - From name / address, Reply-To, and the test redirect.
//   3  the recipient of an invoice follows the Bill To rule: the billing
//      profile's own billing email, else the primary contact of the location
//      whose profile it is (the location's own when it has an override, else
//      the account's primary location), else the customer's email. Never the
//      service location's contact when the account pays.
//   4  an invoice email carries the PDF as it stands when sent - a copy kept
//      once per checksum since Pass 50 (C6.3h) - and, when the invoice can take
//      one, a NEW pay link, in a fixed template (buildInvoiceEmail below)
//      with an optional note above it.
//   5  an email stamps the invoice Sent when the vendor ACCEPTS it; the stamp
//      never moves afterwards.
//   8  every message is an email_messages row written QUEUED with one
//      outbox_events job; the worker sends it. A vendor refusal is final;
//      a network fault or the vendor's own error is retried.
//
// No vendor id appears here: the vendor's message id lives in
// email_provider_messages and reaches no answer, audit row or log.
//
// Pass 47 (C6.3b) - statements and service reports by email, on the same
// row, job and port (Part E, "Owner's decisions of 2026-12-15 for Pass 47"):
//   2  a statement - all three variants - goes to the Bill To's address by
//      the invoice's rule above; an account statement resolves it from the
//      primary location.
//   3  a service report goes to the SERVICE location's primary contact, else
//      the customer's email - never the billing email: it is about the visit,
//      not the bill. The payer's address is offered as an unchecked CC.
//   4  a fixed template each (buildStatementEmail, buildServiceReportEmail),
//      the stored PDF attached under its download name; a statement email
//      carries nothing payable.
//   5  neither document is stamped: the message log is the record.
//   6  email_messages.kind says which; a statement message points at its
//      document, a report message at its ticket (a report's stored document
//      is deleted whenever the ticket is written again).
//
// Pass 48 (C6.3c) - payment receipts and refund notices, same row, job and
// port (Part E, "Owner's decisions of 2026-12-16 for Pass 48"):
//   1  a receipt exists from the moment a payment is taken (shared/payments.ts
//      describeReceiptBlock); no decline notice (since Pass 51 one exists,
//      for the nightly auto-charge only - buildChargeDeclineNoticeEmail).
//   2  two org switches, both off by default (PAYMENT_EMAIL_SETTING_KEYS),
//      send one automatically; a button sends one by hand either way. Money
//      put straight on the account never sends one by itself.
//   3  the Bill To rule; a payer on the pay page may type an address of
//      their own, which then gets the one receipt.
//   4  words only - no attachment. 5  a refund notice names neither the
//      reason staff typed nor any invoice.
//   11 an automatic message is signed "System"; one per payment or refund
//      (its request key); an address missing is a FAILED row, not silence.
//
// Pass 49 (C6.5) - the notice of a payment the bank returned, decision 6: one
// message per returned payment, sent by hand only, to the Bill To address.
// It lists every invoice the return reopened and the fee, with their
// balances; their PDFs and one pay link each are boxes, both on by default.
// It never names the bank's reason.

export const EMAIL_PROVIDERS = ["resend"] as const;
export type EmailProviderName = (typeof EMAIL_PROVIDERS)[number] | "fake";

/** The dev double - accepted only on a boot started with EMAIL_PROVIDER_FAKE_ALLOWED=1, never in production. */
export const FAKE_EMAIL_PROVIDER = "fake";

export function describeEmailProvider(provider: string | null | undefined): string {
  if (provider === "resend") return "Resend";
  if (provider === FAKE_EMAIL_PROVIDER) return "Fake provider (dev)";
  return provider || "none";
}

/** The outbox job of one message: port "email", this event type, payload { messageId }. */
export const EMAIL_OUTBOX_PORT = "email";
export const EMAIL_SEND_EVENT_TYPE = "send_message";
export interface SendEmailJobPayload {
  messageId: string;
}
export interface SendEmailJobResult {
  state: "sent" | "failed" | "skipped";
  message: string | null;
}

/** What a message carries (email_messages.kind). */
export const EMAIL_MESSAGE_KINDS = ["INVOICE", "STATEMENT", "SERVICE_REPORT", "PAYMENT_RECEIPT", "REFUND_NOTICE", "PAYMENT_RETURN_NOTICE", "CHARGE_DECLINE_NOTICE", "USER_INVITE", "PASSWORD_RESET"] as const;
export type EmailMessageKind = (typeof EMAIL_MESSAGE_KINDS)[number];

/** app_settings keys of the automatic messages (Pass 48, decisions 2a / 5b; Pass 51, decision 6c - the decline notice of an AUTOMATIC charge). "on" | "off"; no row = off. */
export const PAYMENT_EMAIL_SETTING_KEYS = { receipts: "email_payment_receipts", refundNotices: "email_refund_notices", declineNotices: "email_charge_decline_notices" } as const;

/** Pass 52 (C6.3d): the nightly send of the billing run's invoices - the switch ("on" | "off"; no row = off) and its floor date (YYYY-MM-DD). */
export const NIGHTLY_INVOICE_EMAIL_SETTING_KEYS = { enabled: "email_nightly_invoices", startDate: "email_nightly_invoices_start_date" } as const;

/** Who signs a message the nightly job queued - on the message, and on the invoice's History. */
export const NIGHTLY_BILLING_ACTOR_LABEL = "System (nightly billing)";

/** GET / PATCH /api/settings/payment-emails. */
export interface PaymentEmailSettings {
  receipts: boolean;
  refundNotices: boolean;
  /** Pass 51 (C6.6): a notice to the customer when the nightly job's charge is declined. Never sent for a charge the office made. */
  declineNotices: boolean;
  /** Pass 52 (C6.3d): the nightly job emails the invoices its billing run issued, before it charges anything. */
  nightlyInvoices: boolean;
  /** Only invoices issued on or after this day are emailed by the night (YYYY-MM-DD); set to today when the switch is turned on. Null until then. */
  nightlyInvoicesStartDate: string | null;
  /** Pass 53 (C6.3g): which kinds of payment send the automatic receipt while `receipts` is on. */
  receiptKinds: Record<ReceiptPaymentKind, boolean>;
  /** Pass 53 (C6.3g): who a refund's automatic notice goes to when the payer typed an address on the pay page. */
  refundNoticeRecipient: RefundNoticeRecipient;
}

/** PATCH /api/settings/payment-emails - any of the switches, the floor date of the nightly send and, since Pass 53, any of the receipt ticks and the refund notice's recipient. */
export type PaymentEmailSettingsPatch = Partial<Omit<PaymentEmailSettings, "nightlyInvoicesStartDate" | "receiptKinds">> & {
  nightlyInvoicesStartDate?: string;
  receiptKinds?: Partial<Record<ReceiptPaymentKind, boolean>>;
};

// ---------------------------------------------------------------------------
// Pass 53 (PLAN_ROADMAP_V2.md C6.3g; FB-029, FB-030): which payments send the
// automatic receipt, and who a refund's automatic notice goes to.
//
// A payment is of ONE kind, by how the money came; each kind has a tick under
// the receipts switch. The defaults are Pass 48's fixed rule, so an
// organization that never opens the list behaves as before: no row = the
// default. The switch still decides whether anything is automatic at all, and
// a receipt the payer asked for on the pay page is sent whatever either says.
// ---------------------------------------------------------------------------

export const RECEIPT_PAYMENT_KINDS = ["CARD_ON_FILE", "AUTO_CHARGE", "PAY_LINK", "PROCESS_CARD", "OFFICE_INVOICE", "VISIT", "ON_ACCOUNT"] as const;
export type ReceiptPaymentKind = (typeof RECEIPT_PAYMENT_KINDS)[number];

/** Each kind's app_settings key ("on" | "off"; no row = `defaultOn`) and how Settings -> Email names it. A bank debit follows the kind of the way it came (decision 1i). */
export const RECEIPT_KIND_SETTINGS: Record<ReceiptPaymentKind, { key: string; defaultOn: boolean; label: string }> = {
  CARD_ON_FILE: { key: "email_receipt_card_on_file", defaultOn: true, label: "A card on file charged by the office" },
  AUTO_CHARGE: { key: "email_receipt_auto_charge", defaultOn: true, label: "The nightly auto-charge" },
  PAY_LINK: { key: "email_receipt_pay_link", defaultOn: true, label: "A pay link payment" },
  PROCESS_CARD: { key: "email_receipt_process_card", defaultOn: true, label: "Process card (keyed in at the office)" },
  OFFICE_INVOICE: { key: "email_receipt_office_invoice", defaultOn: true, label: "Cash, check or other recorded against an invoice" },
  VISIT: { key: "email_receipt_visit", defaultOn: true, label: "Cash, check or other collected at a visit" },
  ON_ACCOUNT: { key: "email_receipt_on_account", defaultOn: false, label: "Cash, check or other put straight on the account" },
};

export function normalizeReceiptKindSetting(kind: ReceiptPaymentKind, value: string | null | undefined): boolean {
  return value === "on" ? true : value === "off" ? false : RECEIPT_KIND_SETTINGS[kind].defaultOn;
}

/** Who a refund's automatic notice goes to when the payer typed an address on the pay page (app_settings `email_refund_notice_recipient`; no row = bill_to). */
export const REFUND_NOTICE_RECIPIENTS = ["bill_to", "typed", "both"] as const;
export type RefundNoticeRecipient = (typeof REFUND_NOTICE_RECIPIENTS)[number];
export const REFUND_NOTICE_RECIPIENT_SETTING_KEY = "email_refund_notice_recipient";

export const REFUND_NOTICE_RECIPIENT_LABELS: Record<RefundNoticeRecipient, string> = {
  bill_to: "The Bill To address",
  typed: "The address the payer typed on the pay page",
  both: "Both, in one message",
};

export function normalizeRefundNoticeRecipient(value: string | null | undefined): RefundNoticeRecipient {
  return (REFUND_NOTICE_RECIPIENTS as readonly string[]).includes(value ?? "") ? (value as RefundNoticeRecipient) : "bill_to";
}

/**
 * The addresses of a refund's automatic notice - one message, whatever the
 * choice. `typed` falls back to the Bill To address when nothing was typed;
 * `both` lists the Bill To address first and never the same address twice
 * (compared without case). Empty = nobody to write to.
 */
export function resolveRefundNoticeAddresses(mode: RefundNoticeRecipient, billTo: string | null, typed: string | null): string[] {
  const out: string[] = [];
  const add = (address: string | null) => {
    if (address && !out.some((have) => have.toLowerCase() === address.toLowerCase())) out.push(address);
  };
  if (mode === "typed") {
    add(typed ?? billTo);
  } else {
    add(billTo);
    if (mode === "both") add(typed);
  }
  return out;
}

/** "a@x.com, b@y.com (address typed on the pay page)" - a message's recipients as a list prints them (decision 5a). */
export function describeEmailRecipients(message: { to: string[]; payPageAddress?: string | null }): string {
  return message.to.map((address) => (message.payPageAddress && address === message.payPageAddress ? `${address} (address typed on the pay page)` : address)).join(", ");
}

// ---------------------------------------------------------------------------
// Pass 55 (PLAN_ROADMAP_V2.md C6.3i part 2; Pass 46's 3d): a copy to the
// office on the emails that leave. The organization names up to three
// addresses and ticks which kinds of message are copied; a copied message
// carries them as a BCC on the customer's OWN message - one message, one log
// row, and the customer never sees the address. An invoice has two ticks:
// one sent by itself, and one sent with others (a batch of two or more, and
// everything the night sends). No address = nothing is ever copied, whatever
// the ticks say. The copy is decided when the message LEAVES and is then
// kept on the message (email_messages.bcc_addresses), so a retry sends the
// same message and a later change of the setting rewrites nothing.
// ---------------------------------------------------------------------------

export const OFFICE_COPY_KINDS = ["invoice", "invoiceBulk", "statement", "serviceReport", "receipt", "refundNotice", "returnNotice", "declineNotice"] as const;
export type OfficeCopyKind = (typeof OFFICE_COPY_KINDS)[number];

/** Each kind's app_settings key ("on" | "off"; no row = `defaultOn`) and how Settings -> Email names it. */
export const OFFICE_COPY_KIND_SETTINGS: Record<OfficeCopyKind, { key: string; defaultOn: boolean; label: string }> = {
  invoice: { key: "email_office_copy_invoice", defaultOn: false, label: "An invoice sent by itself (Send, Generate & Send)" },
  invoiceBulk: { key: "email_office_copy_invoice_bulk", defaultOn: false, label: "Invoices sent together (Email all, Email unsent invoices, the nightly send)" },
  statement: { key: "email_office_copy_statement", defaultOn: false, label: "A statement" },
  serviceReport: { key: "email_office_copy_service_report", defaultOn: false, label: "A service report" },
  receipt: { key: "email_office_copy_receipt", defaultOn: false, label: "A payment receipt" },
  refundNotice: { key: "email_office_copy_refund_notice", defaultOn: true, label: "A refund notice" },
  returnNotice: { key: "email_office_copy_return_notice", defaultOn: true, label: "A returned-payment notice" },
  declineNotice: { key: "email_office_copy_decline_notice", defaultOn: false, label: "A decline notice (the nightly auto-charge)" },
};

/** app_settings key of the office's addresses - a JSON array of strings; no row = no copy. */
export const OFFICE_COPY_ADDRESSES_SETTING_KEY = "email_office_copy_addresses";
/** Each address is one more billed email on every copied message. */
export const OFFICE_COPY_MAX_ADDRESSES = 3;
/** What a batch key of the nightly send starts with (runNightlyInvoiceEmail). */
export const NIGHTLY_EMAIL_BATCH_PREFIX = "nightly-email:";

/** GET / PATCH /api/settings/email-office-copy. */
export interface OfficeCopySettings {
  /** Lower-cased, never the same one twice; empty = no copy. */
  addresses: string[];
  kinds: Record<OfficeCopyKind, boolean>;
}

/** PATCH /api/settings/email-office-copy - the addresses (the whole list; empty removes them) and / or any of the ticks. */
export interface OfficeCopySettingsPatch {
  addresses?: string[];
  kinds?: Partial<Record<OfficeCopyKind, boolean>>;
}

export function normalizeOfficeCopyKindSetting(kind: OfficeCopyKind, value: string | null | undefined): boolean {
  return value === "on" ? true : value === "off" ? false : OFFICE_COPY_KIND_SETTINGS[kind].defaultOn;
}

/** The stored list as addresses - anything that is not one is dropped (the row is only ever written validated). */
export function normalizeOfficeCopyAddresses(value: string | null | undefined): string[] {
  if (!value) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return [];
  }
  const out: string[] = [];
  for (const entry of Array.isArray(parsed) ? parsed : []) {
    const address = normalizeEmailAddress(entry);
    if (address && !out.includes(address)) out.push(address);
  }
  return out.slice(0, OFFICE_COPY_MAX_ADDRESSES);
}

/** Why a typed list cannot be saved, or null. Addresses are compared lower-cased; a repeat is folded, not refused. */
export function validateOfficeCopyAddresses(typed: string[]): { addresses: string[]; problem: string | null } {
  const addresses: string[] = [];
  const invalid: string[] = [];
  for (const entry of typed) {
    if (typeof entry === "string" && !entry.trim()) continue;
    const address = normalizeEmailAddress(entry);
    if (!address) invalid.push(String(entry).trim());
    else if (!addresses.includes(address)) addresses.push(address);
  }
  if (invalid.length) return { addresses, problem: `Not an email address: ${invalid.join(", ")}` };
  if (addresses.length > OFFICE_COPY_MAX_ADDRESSES) {
    return { addresses, problem: `The office copy takes at most ${OFFICE_COPY_MAX_ADDRESSES} addresses - each one is another email on every copied message.` };
  }
  return { addresses, problem: null };
}

/**
 * Which tick decides a message. An invoice is "sent together" when the night
 * sent it or when its batch holds two or more messages; a batch of one
 * (Generate & Send, or one invoice picked from a list) is an invoice sent by
 * itself.
 */
export function officeCopyKindOf(message: { kind: string; batchKey?: string | null }, batchSize = 1): OfficeCopyKind | null {
  switch (message.kind) {
    case "INVOICE":
      return message.batchKey && (message.batchKey.startsWith(NIGHTLY_EMAIL_BATCH_PREFIX) || batchSize > 1) ? "invoiceBulk" : "invoice";
    case "STATEMENT":
      return "statement";
    case "SERVICE_REPORT":
      return "serviceReport";
    case "PAYMENT_RECEIPT":
      return "receipt";
    case "REFUND_NOTICE":
      return "refundNotice";
    case "PAYMENT_RETURN_NOTICE":
      return "returnNotice";
    case "CHARGE_DECLINE_NOTICE":
      return "declineNotice";
    default:
      return null;
  }
}

/** The office's addresses a message is copied to: none when its kind is not ticked, and never one that is already a To or a CC of it (compared without case) - an address gets a message once. */
export function resolveOfficeCopy(settings: OfficeCopySettings, kind: OfficeCopyKind | null, recipients: string[]): string[] {
  if (!kind || !settings.kinds[kind]) return [];
  const taken = new Set(recipients.map((address) => address.toLowerCase()));
  return settings.addresses.filter((address) => !taken.has(address.toLowerCase()));
}

/** "invoices sent by themselves, statements" - the ticked kinds as the card's one line prints them. */
export function describeOfficeCopyKinds(kinds: Record<OfficeCopyKind, boolean>): string {
  const short: Record<OfficeCopyKind, string> = {
    invoice: "single invoices",
    invoiceBulk: "invoices sent together",
    statement: "statements",
    serviceReport: "service reports",
    receipt: "receipts",
    refundNotice: "refund notices",
    returnNotice: "returned-payment notices",
    declineNotice: "decline notices",
  };
  return OFFICE_COPY_KINDS.filter((kind) => kinds[kind]).map((kind) => short[kind]).join(", ");
}

// ---------------------------------------------------------------------------
// Pass 52 (C6.3d): "Email unsent invoices" - every issued invoice that still
// has a balance and no Sent stamp. The billing run's own invoices (issued
// with nobody at the keyboard) are the ones the list checks by default and
// the only ones the night sends; a visit's and a fee's are listed unchecked,
// because their door ("Generate & Send", "Email all", Send) was there and not
// using it was someone's choice.
// ---------------------------------------------------------------------------

export type UnsentInvoiceSource = "BILLING_RUN" | "VISIT" | "OTHER";

export const UNSENT_INVOICE_SOURCE_LABELS: Record<UnsentInvoiceSource, string> = {
  BILLING_RUN: "Billing run",
  VISIT: "Visit",
  OTHER: "Other",
};

/** ready = it has an address; no_address = nobody to write to (never guessed); sending = a message is queued for it. */
export type UnsentInvoiceState = "ready" | "no_address" | "sending";

export interface UnsentInvoiceItem {
  invoiceId: string;
  invoiceNumber: string;
  customerName: string;
  locationName: string | null;
  /** The day it was issued (YYYY-MM-DD). */
  issuedOn: string;
  balanceDueCents: number;
  source: UnsentInvoiceSource;
  /** The default (Bill To) address; null = none on file. */
  to: string | null;
  state: UnsentInvoiceState;
  /** Why its last message never left, when the last one failed; null otherwise. */
  lastFailure: string | null;
}

/** GET /api/invoices/unsent. */
export interface UnsentInvoiceList {
  providerConfigured: boolean;
  /** The test redirect, when it is on. */
  redirectTo: string | null;
  items: UnsentInvoiceItem[];
}

/** GET /api/invoices/unsent/count - the number on the button. */
export interface UnsentInvoiceCount {
  count: number;
}

export function normalizePaymentEmailSetting(value: string | null | undefined): boolean {
  return value === "on";
}

/** What an automatic message records when nobody can be written to (decision 11b). */
export const EMAIL_NO_ADDRESS_MESSAGE = "No email address is on file - add a billing email, a primary contact's email or the customer's email, or send it by hand.";

// QUEUED     written, waiting for the worker (or being retried)
// SENT       the vendor accepted it - the invoice is stamped Sent here
// DELIVERED  the vendor's webhook: the recipient's server took it
// BOUNCED    the vendor's webhook: the recipient's server refused it
// COMPLAINED the vendor's webhook: the recipient marked it as spam
// FAILED     never left: the vendor refused it, or the retries ran out
export const EMAIL_MESSAGE_STATUSES = ["QUEUED", "SENT", "DELIVERED", "BOUNCED", "COMPLAINED", "FAILED"] as const;
export type EmailMessageStatus = (typeof EMAIL_MESSAGE_STATUSES)[number];

export function describeEmailMessageStatus(status: string): string {
  switch (status) {
    case "QUEUED":
      return "Queued";
    case "SENT":
      return "Sent";
    case "DELIVERED":
      return "Delivered";
    case "BOUNCED":
      return "Bounced";
    case "COMPLAINED":
      return "Marked as spam";
    case "FAILED":
      return "Failed";
    default:
      return status;
  }
}

/** A message that did not reach its reader - what the invoice's header and the Settings filter call out. */
export function emailMessageHasProblem(status: string): boolean {
  return status === "BOUNCED" || status === "COMPLAINED" || status === "FAILED";
}

/** The vendor's webhook events the Settings card asks the office to subscribe to (Resend's names). */
export const EMAIL_WEBHOOK_EVENT_TYPES = ["email.delivered", "email.bounced", "email.complained", "email.failed"] as const;

export const EMAIL_MAX_RECIPIENTS = 10;
export const EMAIL_NOTE_MAX = 2000;
export const EMAIL_ADDRESS_MAX = 254;
export const BATCH_EMAIL_MAX_INVOICES = 500;
export const EMAIL_LOG_DEFAULT_LIMIT = 50;
export const EMAIL_LOG_MAX_LIMIT = 200;

export const EMAIL_ERROR_CODES = {
  NOT_CONFIGURED: "EMAIL_PROVIDER_NOT_CONFIGURED",
  UNSUPPORTED: "EMAIL_PROVIDER_UNSUPPORTED",
  KEY_INVALID: "EMAIL_PROVIDER_KEY_INVALID",
  KEY_REQUIRED: "EMAIL_PROVIDER_KEY_REQUIRED",
  FROM_INVALID: "EMAIL_PROVIDER_FROM_INVALID",
  ADDRESS_INVALID: "EMAIL_ADDRESS_INVALID",
  NO_RECIPIENT: "EMAIL_NO_RECIPIENT",
  TOO_MANY_RECIPIENTS: "EMAIL_TOO_MANY_RECIPIENTS",
  INVOICE_NOT_FOUND: "EMAIL_INVOICE_NOT_FOUND",
  INVOICE_NOT_ISSUED: "EMAIL_INVOICE_NOT_ISSUED",
  STATEMENT_NOT_FOUND: "EMAIL_STATEMENT_NOT_FOUND",
  SERVICE_RECORD_NOT_FOUND: "EMAIL_SERVICE_RECORD_NOT_FOUND",
  PAYMENT_NOT_FOUND: "EMAIL_PAYMENT_NOT_FOUND",
  PAYMENT_HAS_NO_RECEIPT: "EMAIL_PAYMENT_HAS_NO_RECEIPT",
  REFUND_NOT_FOUND: "EMAIL_REFUND_NOT_FOUND",
  PAYMENT_NOT_RETURNED: "EMAIL_PAYMENT_NOT_RETURNED",
  KEY_REUSED: "EMAIL_REQUEST_KEY_REUSED",
  REQUEST_FAILED: "EMAIL_PROVIDER_REQUEST_FAILED",
  WEBHOOK_SECRET_MISSING: "EMAIL_WEBHOOK_SECRET_MISSING",
  WEBHOOK_SIGNATURE_INVALID: "EMAIL_WEBHOOK_SIGNATURE_INVALID",
  WORDING_INVALID: "EMAIL_WORDING_INVALID",
  OFFICE_COPY_INVALID: "EMAIL_OFFICE_COPY_INVALID",
} as const;
export type EmailErrorCode = (typeof EMAIL_ERROR_CODES)[keyof typeof EMAIL_ERROR_CODES];

// One mailbox, no display name: local@domain.tld. Deliberately plain - the
// vendor is the judge of deliverability; this only stops a typo that could
// never be an address (a space, two @, no dot in the domain).
const EMAIL_ADDRESS_PATTERN = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]{2,}$/;

/** The address trimmed and lower-cased, or null when it is not one. */
export function normalizeEmailAddress(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > EMAIL_ADDRESS_MAX || !EMAIL_ADDRESS_PATTERN.test(trimmed)) return null;
  return trimmed.toLowerCase();
}

/** A typed list ("a@b.com, c@d.com" - commas, semicolons, spaces or new lines) as addresses, de-duplicated, with what could not be read. */
export function parseEmailAddressList(text: string): { addresses: string[]; invalid: string[] } {
  const addresses: string[] = [];
  const invalid: string[] = [];
  for (const part of text.split(/[\s,;]+/)) {
    if (!part) continue;
    const address = normalizeEmailAddress(part);
    if (!address) {
      invalid.push(part);
    } else if (!addresses.includes(address)) {
      addresses.push(address);
    }
  }
  return { addresses, invalid };
}

/** What GET /api/email-provider answers - never a secret. */
export interface EmailProviderAccountSummary {
  configured: boolean;
  provider: string | null;
  status: "active" | "inactive" | null;
  fromName: string | null;
  fromAddress: string | null;
  replyTo: string | null;
  /** The Reply-To a message actually carries: the override, else the org's Remit To email. */
  effectiveReplyTo: string | null;
  /** Decision 11c: every message goes to this address instead of its recipients while set. */
  redirectTo: string | null;
  hasWebhookSecret: boolean;
  /** `/webhooks/email/<account id>` while connected. */
  webhookPath: string | null;
  encryptionReady: boolean;
  /** True on a dev boot that accepts the test double. */
  fakeAllowed: boolean;
  updatedAt: string | Date | null;
}

/** PUT /api/email-provider. A blank / absent apiKey keeps the stored one; webhookSecret absent keeps, null clears. */
export interface EmailProviderAccountInput {
  provider: string;
  apiKey?: string;
  webhookSecret?: string | null;
  fromName?: string | null;
  fromAddress: string;
  replyTo?: string | null;
  redirectTo?: string | null;
}

export type InvoiceEmailRecipientSource = "BILLING_PROFILE" | "PRIMARY_CONTACT" | "CUSTOMER";

/** Who an invoice's email goes to by default, and where that address came from. */
export interface InvoiceEmailRecipient {
  address: string | null;
  source: InvoiceEmailRecipientSource | null;
  /** "Billing email of the billing profile", "Primary contact (Jane Doe) of 12 Oak St", "The customer's email". */
  sourceLabel: string | null;
}

/** Pass 50 (C6.3h): a kept copy of an invoice's PDF - opened at GET /api/invoices/:invoiceId/copies/:documentId. */
export interface EmailMessageCopy {
  documentId: string;
  invoiceId: string;
  invoiceNumber: string;
}

/** A message that left: the vendor took it. Only such a message shows the copies it carried. */
export function emailMessageLeft(status: string): boolean {
  return status === "SENT" || status === "DELIVERED" || status === "BOUNCED" || status === "COMPLAINED";
}

/** One message as the office reads it - no vendor id, no body. */
export interface EmailMessageInfo {
  id: string;
  kind: string;
  invoiceId: string | null;
  invoiceNumber: string | null;
  /** Pass 47: a STATEMENT message's statement (its document id). */
  statementId: string | null;
  /** Pass 47: a SERVICE_REPORT message's ticket. */
  serviceRecordId: string | null;
  /** Pass 48: a PAYMENT_RECEIPT or REFUND_NOTICE message's payment; Pass 49: a PAYMENT_RETURN_NOTICE's. */
  paymentId: string | null;
  /** Pass 48: a REFUND_NOTICE message's refund. */
  paymentRefundId: string | null;
  /** What it was about, as the org-wide list prints it: "INV-000101", "Account statement 2026-12-01 to 2026-12-15 - Golden Gate Foods", "Service report 2026-12-10 - Main Office", "Receipt $120.00 - Main Office". */
  aboutLabel: string | null;
  to: string[];
  cc: string[];
  subject: string;
  status: EmailMessageStatus;
  failureMessage: string | null;
  payLinkIncluded: boolean;
  /** Set when the test redirect was on: where the message really went. */
  redirectedTo: string | null;
  /** Pass 55: the office's addresses this message was copied to (a BCC), once it has left; empty while queued, when it failed, and when nothing was copied. Under the test redirect: who would have been copied. */
  officeCopy: string[];
  sentByLabel: string | null;
  /** Pass 53 (C6.3g): on a REFUND_NOTICE, the recipient that is the address the payer typed on the pay page for this payment's receipt; null otherwise. */
  payPageAddress: string | null;
  createdAt: string | Date;
  sentAt: string | Date | null;
  statusAt: string | Date | null;
  /** Pass 50: the invoice PDF copies this message carried, once it has left - one for an invoice's message, one per attached invoice for a returned payment's notice, none otherwise. */
  copies: EmailMessageCopy[];
}

/** GET /api/invoices/:id/email-options - what the Send dialog opens with. */
export interface InvoiceEmailOptions {
  invoiceId: string;
  invoiceNumber: string;
  sentAt: string | Date | null;
  /** Pass 54: the subject as the organization's wording reads for this invoice right now; the message's own is written when it leaves. */
  subject: string;
  /** Why this invoice cannot be emailed at all right now (a draft, a void, no provider connected); null = it can. */
  blockedReason: string | null;
  providerConfigured: boolean;
  /** "Heritage <billing@mail.example.com>" - what the customer sees as the sender. */
  fromLabel: string | null;
  replyTo: string | null;
  redirectTo: string | null;
  defaultTo: InvoiceEmailRecipient;
  /** Why the message would carry no pay link (paid, no payment provider, no APP_BASE_URL); null = it can carry one. */
  payLinkBlockedReason: string | null;
  /** Pass 55: the office's addresses a message sent from this dialog is copied to as things stand (the invoice-by-itself tick); empty = no copy. One that is typed as To or CC is left out when the message leaves. */
  officeCopy: string[];
  /** This invoice's messages, newest first. */
  messages: EmailMessageInfo[];
  /** Pass 50: the manual stamp ("Mark as sent without emailing") and the copy kept with it; null when the invoice was never stamped by hand. A stamp from before Pass 50 has no copy. */
  markedSent: { at: string | Date; byLabel: string | null; copy: EmailMessageCopy | null } | null;
}

/** POST /api/invoices/:id/email. */
export interface SendInvoiceEmailInput {
  to: string[];
  cc?: string[];
  note?: string | null;
  includePayLink?: boolean;
  /** One per dialog open, so a double click is one message. */
  idempotencyKey: string;
}

// ---------------------------------------------------------------------------
// Pass 47 (C6.3b): a statement or a service report by email. One options
// shape and one input for both - the dialog is the invoice's without the pay
// link and without a manual stamp (neither document has a sent stamp).
// ---------------------------------------------------------------------------

/**
 * GET /api/statements/:id/email-options, /api/service-records/:id/report-email-options
 * and, since Pass 48, /api/payments/:id/receipt-email-options and
 * /api/payment-refunds/:id/notice-email-options.
 */
export interface DocumentEmailOptions {
  kind: "STATEMENT" | "SERVICE_REPORT" | "PAYMENT_RECEIPT" | "REFUND_NOTICE" | "PAYMENT_RETURN_NOTICE";
  /** "Account statement 2026-12-01 to 2026-12-15", "Service report 2026-12-10" - the dialog's title. */
  documentLabel: string;
  /** Why it cannot be emailed right now (no provider connected; a payment with no receipt to send); null = it can. */
  blockedReason: string | null;
  providerConfigured: boolean;
  fromLabel: string | null;
  replyTo: string | null;
  redirectTo: string | null;
  /** A statement: the Bill To rule. A service report: the service location's primary contact, else the customer's email. */
  defaultTo: InvoiceEmailRecipient;
  /** A service report only: the payer's address by the Bill To rule when it differs from defaultTo - offered as an unchecked CC. Null otherwise. */
  payer: InvoiceEmailRecipient | null;
  /** The attached PDF's name - the one Download uses. Null = words only (a receipt, a refund notice). */
  attachmentName: string | null;
  /** Pass 49: a PAYMENT_RETURN_NOTICE only - the invoices it will list, and why no pay link can go with it (null = it can). */
  returnNotice?: {
    invoices: Array<{ invoiceNumber: string; balanceDueCents: number; isFee: boolean }>;
    payLinkBlockedReason: string | null;
  } | null;
  /** Pass 55: the office's addresses a message of this kind is copied to as things stand; empty = no copy. */
  officeCopy: string[];
  /** This document's messages, newest first. */
  messages: EmailMessageInfo[];
}

/** POST /api/statements/:id/email, /api/service-records/:id/report-email, /api/payments/:id/receipt-email and /api/payment-refunds/:id/notice-email. */
export interface SendDocumentEmailInput {
  to: string[];
  cc?: string[];
  note?: string | null;
  /** One per dialog open, so a double click is one message. */
  idempotencyKey: string;
}

/** Pass 49: POST /api/payments/:id/return-notice-email. Both boxes are on when omitted. */
export interface SendReturnNoticeEmailInput extends SendDocumentEmailInput {
  attachInvoices?: boolean;
  includePayLinks?: boolean;
}

/** POST /api/invoices/batch-email - invoice ids only; the server resolves each one's address. */
export interface BatchEmailInput {
  batchKey: string;
  invoiceIds: string[];
}

export interface BatchEmailSkipped {
  invoiceId: string;
  invoiceNumber: string | null;
  customerName: string | null;
  reason: string;
}

export interface BatchEmailEnqueueResult {
  batchKey: string;
  queued: number;
  skipped: BatchEmailSkipped[];
}

export type BatchEmailItemState = "queued" | "sent" | "failed";

export interface BatchEmailItem {
  messageId: string;
  invoiceId: string | null;
  invoiceNumber: string | null;
  to: string[];
  state: BatchEmailItemState;
  message: string | null;
}

/** GET /api/invoices/batch-email/:batchKey - polled by the dialog. */
export interface BatchEmailProgress {
  batchKey: string;
  total: number;
  done: number;
  sent: number;
  failed: number;
  finished: boolean;
  items: BatchEmailItem[];
}

export function batchEmailItemState(status: string): BatchEmailItemState {
  if (status === "QUEUED") return "queued";
  return status === "FAILED" ? "failed" : "sent";
}

// ---------------------------------------------------------------------------
// Pass 54 (PLAN_ROADMAP_V2.md C6.3i part 1; FB-031): the invoice email's
// wording, editable per organization. Four parts can be reworded - the
// subject, the greeting, the opening paragraph and an optional closing
// paragraph (none unless typed). The balance line, the auto-charge sentence,
// the pay button, the "Questions?" line and the sign-off state facts or carry
// the link and stay fixed. Each part is one app_settings row; no row = the
// built-in wording, which is written here with the same placeholders, so a
// message from an organization that changed nothing is the message of Pass
// 46 to the character. Plain text only: whatever is typed is escaped in the
// HTML like every other paragraph.
// ---------------------------------------------------------------------------

export const INVOICE_EMAIL_WORDING_PARTS = ["subject", "greeting", "opening", "closing"] as const;
export type InvoiceEmailWordingPart = (typeof INVOICE_EMAIL_WORDING_PARTS)[number];

/** Each part as stored; null = the built-in wording (for the closing: no closing). */
export type InvoiceEmailWording = Record<InvoiceEmailWordingPart, string | null>;

/** PATCH /api/settings/invoice-email-wording - any of the parts; null or blank puts a part back to the built-in wording. */
export type InvoiceEmailWordingPatch = Partial<InvoiceEmailWording>;

export const INVOICE_EMAIL_PLACEHOLDERS = ["customer_name", "invoice_number", "invoice_total", "balance_due", "due_date", "company_name"] as const;
export type InvoiceEmailPlaceholder = (typeof INVOICE_EMAIL_PLACEHOLDERS)[number];

export const INVOICE_EMAIL_PLACEHOLDER_LABELS: Record<InvoiceEmailPlaceholder, string> = {
  customer_name: "Customer name",
  invoice_number: "Invoice number",
  invoice_total: "Invoice total",
  balance_due: "Balance due",
  due_date: "Due date",
  company_name: "Company name",
};

/** "{{invoice_number}}" - how a placeholder is written in a part. */
export function invoiceEmailPlaceholderToken(name: InvoiceEmailPlaceholder): string {
  return `{{${name}}}`;
}

/** Each part's app_settings key, its name on Settings -> Email, its limit, and the built-in wording. */
export const INVOICE_EMAIL_WORDING_SETTINGS: Record<InvoiceEmailWordingPart, { key: string; label: string; max: number; multiline: boolean; builtIn: string }> = {
  subject: { key: "email_invoice_wording_subject", label: "Subject", max: 150, multiline: false, builtIn: "Invoice {{invoice_number}} from {{company_name}}" },
  greeting: { key: "email_invoice_wording_greeting", label: "Greeting", max: 100, multiline: false, builtIn: "Hello {{customer_name}}," },
  opening: { key: "email_invoice_wording_opening", label: "Opening paragraph", max: 1000, multiline: true, builtIn: "Your invoice {{invoice_number}} for {{invoice_total}} is attached." },
  closing: { key: "email_invoice_wording_closing", label: "Closing paragraph", max: 1000, multiline: true, builtIn: "" },
};

/** GET /api/settings/invoice-email-wording. The company name and the phone are what the preview prints. */
export interface InvoiceEmailWordingSettings {
  wording: InvoiceEmailWording;
  /** True when any part differs from the built-in wording. */
  customized: boolean;
  companyName: string;
  remitToPhone: string | null;
}

const WORDING_PLACEHOLDER_PATTERN = /\{\{([^{}]*)\}\}/g;

/** A part as it is stored: line ends as \n, trimmed; null when blank or when it is the built-in wording itself. */
export function normalizeInvoiceEmailWordingPart(part: InvoiceEmailWordingPart, value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const text = value.replace(/\r\n?/g, "\n").trim();
  return !text || text === INVOICE_EMAIL_WORDING_SETTINGS[part].builtIn ? null : text;
}

/** Why a part cannot be saved, or null. An unknown placeholder is refused by name; so is a brace pair left open. */
export function validateInvoiceEmailWordingPart(part: InvoiceEmailWordingPart, value: string): string | null {
  const { label, max, multiline } = INVOICE_EMAIL_WORDING_SETTINGS[part];
  if (value.length > max) return `${label}: ${value.length} characters - ${max} at most.`;
  if (!multiline && /[\r\n]/.test(value)) return `${label}: one line only.`;
  const known = INVOICE_EMAIL_PLACEHOLDERS.map(invoiceEmailPlaceholderToken).join(", ");
  const matches = Array.from(value.matchAll(WORDING_PLACEHOLDER_PATTERN));
  for (const match of matches) {
    const name = match[1].trim();
    if (!(INVOICE_EMAIL_PLACEHOLDERS as readonly string[]).includes(name)) {
      return `${label}: {{${name}}} is not a placeholder. The placeholders are ${known}.`;
    }
  }
  const rest = value.replace(WORDING_PLACEHOLDER_PATTERN, "");
  if (rest.includes("{{") || rest.includes("}}")) {
    return `${label}: a "{{" or "}}" stands without its pair. A placeholder is written like {{invoice_number}}; the placeholders are ${known}.`;
  }
  return null;
}

const WORDING_EMPTY_MARK = "\u0000";

/**
 * A part with its placeholders filled, in one pass (a value that itself
 * contains braces is never read again). An empty value prints nothing and
 * the gap it leaves is closed: the space before a comma, a period or a line
 * end goes, two spaces become one - "Hello {{customer_name}}," with no name
 * is "Hello,".
 */
export function fillInvoiceEmailWording(template: string, values: Record<InvoiceEmailPlaceholder, string>): string {
  const filled = template.replace(WORDING_PLACEHOLDER_PATTERN, (whole, raw: string) => {
    const name = raw.trim();
    if (!(INVOICE_EMAIL_PLACEHOLDERS as readonly string[]).includes(name)) return whole;
    const value = values[name as InvoiceEmailPlaceholder].split(WORDING_EMPTY_MARK).join("");
    return value.trim() ? value : WORDING_EMPTY_MARK;
  });
  if (!filled.includes(WORDING_EMPTY_MARK)) return filled;
  return filled
    .replace(/\u0000(?:[ \t]*\u0000)+/g, WORDING_EMPTY_MARK)
    .replace(/([ \t]*)\u0000([ \t]*)/g, (whole: string, before: string, after: string, offset: number, full: string) => {
      if (!before && !after) return "";
      const previous = offset === 0 ? "\n" : full[offset - 1];
      const next = offset + whole.length >= full.length ? "\n" : full[offset + whole.length];
      return previous === "\n" || next === "\n" || ",.!?:;".includes(next) ? "" : " ";
    });
}

/** The figures a part's placeholders stand for. */
export interface InvoiceEmailPlaceholderInput {
  orgName: string;
  billToName: string | null;
  invoiceNumber: string;
  totalCents: number;
  balanceDueCents: number;
  /** YYYY-MM-DD or a Date; null = no due date. */
  dueDate: string | Date | null;
}

export function invoiceEmailPlaceholderValues(input: InvoiceEmailPlaceholderInput): Record<InvoiceEmailPlaceholder, string> {
  return {
    customer_name: input.billToName?.trim() ?? "",
    invoice_number: input.invoiceNumber,
    invoice_total: money(input.totalCents),
    balance_due: money(input.balanceDueCents),
    due_date: day(input.dueDate) ?? "",
    company_name: input.orgName,
  };
}

/** The subject in the organization's wording. One that fills to nothing (only empty placeholders) falls back to the built-in subject - a message needs one. */
export function buildInvoiceEmailSubject(input: InvoiceEmailPlaceholderInput, wording?: InvoiceEmailWording | null): string {
  const values = invoiceEmailPlaceholderValues(input);
  const builtIn = INVOICE_EMAIL_WORDING_SETTINGS.subject.builtIn;
  const own = wording?.subject ? fillInvoiceEmailWording(wording.subject, values).replace(/\s*[\r\n]+\s*/g, " ").trim() : "";
  return own || fillInvoiceEmailWording(builtIn, values);
}

// ---------------------------------------------------------------------------
// The invoice email (decision 4c of Pass 46): plain text and a simple HTML of
// the same words - no logo image, no tracking. The office's note, when there
// is one, is the first paragraph after the greeting. Since Pass 54 the
// subject, the greeting, the opening and a closing paragraph are the
// organization's own when it has reworded them (above).
// ---------------------------------------------------------------------------

export interface InvoiceEmailTemplateInput {
  orgName: string;
  billToName: string | null;
  invoiceNumber: string;
  totalCents: number;
  balanceDueCents: number;
  /** YYYY-MM-DD or a Date; null = no due date. */
  dueDate: string | Date | null;
  payLinkUrl: string | null;
  payLinkExpiresAt: string | Date | null;
  remitToPhone: string | null;
  note: string | null;
  /** Pass 52 (decision 5b): the nightly auto-charge will take this invoice - the message says so and carries no pay link. `on` is the day (YYYY-MM-DD), null when a charge is already under way. */
  autoCharge?: { cardLabel: string; on: string | null } | null;
  /** Pass 54: the organization's wording; absent or null = the built-in wording. */
  wording?: InvoiceEmailWording | null;
}

export interface BuiltEmail {
  subject: string;
  text: string;
  html: string;
}

function money(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100).toLocaleString("en-US");
  return `${sign}$${dollars}.${String(abs % 100).padStart(2, "0")}`;
}

// A day (YYYY-MM-DD) is printed as it is; a timestamp (a link's expiry, a
// payment's arrival) as the organization's day (Pass 58), so the same message
// reads the same from any server.
function day(value: string | Date | null): string | null {
  if (!value) return null;
  const isDay = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(isDay ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: isDay ? "UTC" : getOrgTimeZone() });
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function invoiceEmailSubject(orgName: string, invoiceNumber: string): string {
  return `Invoice ${invoiceNumber} from ${orgName}`;
}

export function buildInvoiceEmail(input: InvoiceEmailTemplateInput): BuiltEmail {
  const wording = input.wording ?? null;
  const values = invoiceEmailPlaceholderValues(input);
  const subject = buildInvoiceEmailSubject(input, wording);
  const greeting = fillInvoiceEmailWording(wording?.greeting ?? INVOICE_EMAIL_WORDING_SETTINGS.greeting.builtIn, values).trim();
  const opening = fillInvoiceEmailWording(wording?.opening ?? INVOICE_EMAIL_WORDING_SETTINGS.opening.builtIn, values).trim();
  const closing = wording?.closing ? fillInvoiceEmailWording(wording.closing, values).trim() : "";
  const paid = input.balanceDueCents <= 0;
  const due = day(input.dueDate);
  const paragraphs: string[] = [];
  if (greeting) {
    paragraphs.push(greeting);
  }
  if (input.note?.trim()) {
    paragraphs.push(input.note.trim());
  }
  if (opening) {
    paragraphs.push(opening);
  }
  if (paid) {
    paragraphs.push("It is paid in full, thank you.");
  } else {
    paragraphs.push(`Balance due: ${money(input.balanceDueCents)}${due ? `, due ${due}` : ""}.`);
    if (input.autoCharge) {
      const chargeDay = day(input.autoCharge.on);
      paragraphs.push(`Your card on file (${input.autoCharge.cardLabel}) will be charged automatically${chargeDay ? ` on ${chargeDay}` : ""}. There is nothing you need to do.`);
    }
  }
  const expires = day(input.payLinkExpiresAt);
  const questions = `Questions? Reply to this email${input.remitToPhone?.trim() ? ` or call ${input.remitToPhone.trim()}` : ""}.`;

  const textParts = [...paragraphs];
  if (!paid && input.payLinkUrl) {
    textParts.push(`Pay online: ${input.payLinkUrl}${expires ? ` (good until ${expires})` : ""}`);
  }
  if (closing) {
    textParts.push(closing);
  }
  textParts.push(questions, input.orgName);
  const text = textParts.join("\n\n");

  const htmlParagraph = (value: string) => `<p style="margin:0 0 14px 0;">${escapeHtml(value).replace(/\r?\n/g, "<br>")}</p>`;
  const htmlParts = paragraphs.map(htmlParagraph);
  if (!paid && input.payLinkUrl) {
    htmlParts.push(
      `<p style="margin:0 0 14px 0;"><a href="${escapeHtml(input.payLinkUrl)}" style="display:inline-block;padding:10px 18px;background:#1f2937;color:#ffffff;text-decoration:none;border-radius:6px;">Pay online</a>${expires ? ` <span style="color:#6b7280;">(good until ${escapeHtml(expires)})</span>` : ""}</p>`,
      `<p style="margin:0 0 14px 0;color:#6b7280;font-size:12px;">Or copy this address into your browser: ${escapeHtml(input.payLinkUrl)}</p>`,
    );
  }
  if (closing) {
    htmlParts.push(htmlParagraph(closing));
  }
  htmlParts.push(htmlParagraph(questions), htmlParagraph(input.orgName));
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#111827;">${htmlParts.join("")}</div>`;
  return { subject, text, html };
}

// ---------------------------------------------------------------------------
// Pass 47 (C6.3b): the statement and the service report emails (decision 4) -
// a fixed template each, the same plain text and simple HTML, no logo. The
// office's note, when there is one, is the first paragraph after the
// greeting. Neither carries a link: a statement email has nothing payable in
// it (decision 4d) - the balance and the phone number are.
// ---------------------------------------------------------------------------

function plainEmail(subject: string, paragraphs: string[]): BuiltEmail {
  const htmlParagraph = (value: string) => `<p style="margin:0 0 14px 0;">${escapeHtml(value).replace(/\r?\n/g, "<br>")}</p>`;
  return {
    subject,
    text: paragraphs.join("\n\n"),
    html: `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#111827;">${paragraphs.map(htmlParagraph).join("")}</div>`,
  };
}

function questionsLine(about: string, phone: string | null): string {
  return `If you have questions about this ${about}, reply to this email${phone?.trim() ? ` or call ${phone.trim()}` : ""}.`;
}

/** The statement's period as the subject and the log print it: "2026-12-01 to 2026-12-15", "as of 2026-12-15". */
function statementPeriodText(periodFrom: string | null, periodTo: string): string {
  return periodFrom ? `${periodFrom} to ${periodTo}` : `as of ${periodTo}`;
}

export type StatementEmailVariant = "LOCATION" | "ACCOUNT" | "ZERO_BALANCE_LETTER";

export function statementEmailSubject(orgName: string, variant: StatementEmailVariant, periodFrom: string | null, periodTo: string): string {
  if (variant === "ZERO_BALANCE_LETTER") return `Paid-in-full letter from ${orgName}`;
  return `Statement from ${orgName} - ${statementPeriodText(periodFrom, periodTo)}`;
}

export interface StatementEmailTemplateInput {
  orgName: string;
  variant: StatementEmailVariant;
  /** YYYY-MM-DD; null on a letter. */
  periodFrom: string | null;
  /** YYYY-MM-DD - the period's last day, or the letter's as-of day. */
  periodTo: string;
  /** The closing balance the statement printed; null = not on record (the line is left out). */
  balanceCents: number | null;
  /** An ACCOUNT statement: how many locations the customer has. */
  locationCount: number | null;
  /** A letter: the address it speaks for. */
  locationAddress: string | null;
  remitToPhone: string | null;
  note: string | null;
}

export function buildStatementEmail(input: StatementEmailTemplateInput): BuiltEmail {
  const subject = statementEmailSubject(input.orgName, input.variant, input.periodFrom, input.periodTo);
  const to = day(input.periodTo) ?? input.periodTo;
  const from = day(input.periodFrom);
  const paragraphs: string[] = ["Hello,"];
  if (input.note?.trim()) paragraphs.push(input.note.trim());
  if (input.variant === "ZERO_BALANCE_LETTER") {
    paragraphs.push(
      `Attached is a letter confirming that ${input.locationAddress?.trim() || "your location"} has no outstanding balance with ${input.orgName} as of ${to}.`,
      questionsLine("letter", input.remitToPhone),
    );
  } else {
    const scope = input.variant === "ACCOUNT" && input.locationCount && input.locationCount > 1 ? ` for your ${input.locationCount} locations,` : " for";
    paragraphs.push(`Attached is your statement from ${input.orgName}${scope} ${from ? `${from} to ${to}` : `the period ending ${to}`}.`);
    if (input.balanceCents != null) paragraphs.push(`Balance as of ${to}: ${money(input.balanceCents)}.`);
    paragraphs.push(questionsLine("statement", input.remitToPhone));
  }
  paragraphs.push(`Thank you,\n${input.orgName}`);
  return plainEmail(subject, paragraphs);
}

export function serviceReportEmailSubject(orgName: string, serviceDay: string): string {
  return `Service report from ${orgName} - ${serviceDay}`;
}

export interface ServiceReportEmailTemplateInput {
  orgName: string;
  /** YYYY-MM-DD, the ticket's service date as the report prints it. */
  serviceDay: string;
  locationAddress: string | null;
  remitToPhone: string | null;
  note: string | null;
}

export function buildServiceReportEmail(input: ServiceReportEmailTemplateInput): BuiltEmail {
  const paragraphs: string[] = ["Hello,"];
  if (input.note?.trim()) paragraphs.push(input.note.trim());
  paragraphs.push(
    `Attached is the report for the service ${input.orgName} performed${input.locationAddress?.trim() ? ` at ${input.locationAddress.trim()}` : ""} on ${day(input.serviceDay) ?? input.serviceDay}.`,
    questionsLine("visit", input.remitToPhone),
    `Thank you,\n${input.orgName}`,
  );
  return plainEmail(serviceReportEmailSubject(input.orgName, input.serviceDay), paragraphs);
}

// ---------------------------------------------------------------------------
// Pass 48 (C6.3c): the receipt and the refund notice (decisions 4 and 5) -
// words only, no attachment, no link. Both state the payment as it stands
// when the message is sent. Never in them: the payment's memo, the reason
// staff typed for a refund, and - in a refund notice - any invoice.
// ---------------------------------------------------------------------------

/** How the customer paid, as a receipt says it: "Visa •••• 4242", "check #1042", "cash", "reference 8841". Null = nothing worth saying. */
export function describePaymentInstrument(payment: { method: string; checkNumber: string | null; referenceNumber: string | null }): string | null {
  const reference = payment.referenceNumber?.trim() || null;
  switch (payment.method) {
    case "CASH":
      return "cash";
    case "CHECK":
      return payment.checkNumber?.trim() ? `check #${payment.checkNumber.trim()}` : "check";
    case "CARD":
      return reference ?? "card";
    case "ACH":
      return reference ?? "bank debit";
    default:
      return reference ? `reference ${reference}` : null;
  }
}

export function paymentReceiptEmailSubject(orgName: string, amountCents: number): string {
  return `Receipt from ${orgName} - ${money(amountCents)}`;
}

export interface PaymentReceiptEmailTemplateInput {
  orgName: string;
  amountCents: number;
  receivedAt: string | Date;
  instrument: string | null;
  /** Where the money sits now, one entry per invoice. `remainingCents` is what that invoice still needs, payments awaiting confirmation counted. */
  applied: Array<{ invoiceNumber: string; amountCents: number; remainingCents: number }>;
  /** False while the office has not confirmed the payment: an invoice it covers is then not called "paid in full". */
  counted: boolean;
  onAccountCents: number;
  refundedCents: number;
  remitToPhone: string | null;
  note: string | null;
}

export function buildPaymentReceiptEmail(input: PaymentReceiptEmailTemplateInput): BuiltEmail {
  const paragraphs: string[] = ["Hello,"];
  if (input.note?.trim()) paragraphs.push(input.note.trim());
  const received = day(input.receivedAt);
  const sentences = [`We received your payment of ${money(input.amountCents)}${received ? ` on ${received}` : ""}${input.instrument ? ` (${input.instrument})` : ""}.`];
  for (const row of input.applied) {
    sentences.push(
      `${money(row.amountCents)} was applied to invoice ${row.invoiceNumber}, ${row.remainingCents <= 0 && input.counted ? "which is now paid in full" : `leaving a balance of ${money(Math.max(row.remainingCents, 0))}`}.`,
    );
  }
  if (input.refundedCents > 0) sentences.push(`${money(input.refundedCents)} of it has been refunded.`);
  if (input.onAccountCents > 0) {
    sentences.push(input.applied.length || input.refundedCents > 0 ? `${money(input.onAccountCents)} remains on your account.` : "It is on your account.");
  }
  paragraphs.push(sentences.join(" "), questionsLine("payment", input.remitToPhone), `Thank you,\n${input.orgName}`);
  return plainEmail(paymentReceiptEmailSubject(input.orgName, input.amountCents), paragraphs);
}

export function refundNoticeEmailSubject(orgName: string, amountCents: number): string {
  return `Refund notice from ${orgName} - ${money(amountCents)}`;
}

export interface RefundNoticeEmailTemplateInput {
  orgName: string;
  refundCents: number;
  refundedAt: string | Date;
  paymentCents: number;
  receivedAt: string | Date;
  method: string;
  instrument: string | null;
  remitToPhone: string | null;
  note: string | null;
}

export function buildRefundNoticeEmail(input: RefundNoticeEmailTemplateInput): BuiltEmail {
  const paragraphs: string[] = ["Hello,"];
  if (input.note?.trim()) paragraphs.push(input.note.trim());
  const refunded = day(input.refundedAt);
  const received = day(input.receivedAt);
  const what = input.refundCents >= input.paymentCents ? `your payment of ${money(input.paymentCents)}` : `${money(input.refundCents)} of your payment of ${money(input.paymentCents)}`;
  const sentences = [`We refunded ${what}${received ? ` made on ${received}` : ""}${input.instrument ? ` (${input.instrument})` : ""}${refunded ? `. The refund was made on ${refunded}` : ""}.`];
  if (input.method === "CARD" || input.method === "ACH") {
    sentences.push(`It goes back to the same ${input.method === "CARD" ? "card" : "bank account"} and usually appears within 5 to 10 business days.`);
  }
  paragraphs.push(sentences.join(" "), questionsLine("refund", input.remitToPhone), `Thank you,\n${input.orgName}`);
  return plainEmail(refundNoticeEmailSubject(input.orgName, input.refundCents), paragraphs);
}

// ---------------------------------------------------------------------------
// Pass 49 (C6.5, decision 6): the bank returned a payment. One message for
// the payment however many invoices it had covered. Never in it: why the bank
// returned it - the office can say so in the note.
// ---------------------------------------------------------------------------

export function returnedPaymentNoticeSubject(orgName: string, method: string): string {
  return `Your ${method === "CHECK" ? "check" : "payment"} was returned - ${orgName}`;
}

export interface ReturnedPaymentNoticeTemplateInput {
  orgName: string;
  method: string;
  checkNumber: string | null;
  amountCents: number;
  receivedAt: string | Date;
  /** The invoices still owing something, as they stand when the message is sent. */
  invoices: Array<{ invoiceNumber: string; balanceDueCents: number; isFee: boolean; payLinkUrl: string | null; payLinkExpiresAt: string | Date | null }>;
  attached: boolean;
  remitToPhone: string | null;
  note: string | null;
}

export function buildReturnedPaymentNoticeEmail(input: ReturnedPaymentNoticeTemplateInput): BuiltEmail {
  const subject = returnedPaymentNoticeSubject(input.orgName, input.method);
  const received = day(input.receivedAt);
  const what = input.method === "CHECK" ? `check${input.checkNumber?.trim() ? ` #${input.checkNumber.trim()}` : ""}` : "payment";
  const before: string[] = ["Hello,"];
  if (input.note?.trim()) before.push(input.note.trim());
  before.push(
    `Your ${what} for ${money(input.amountCents)}${received ? `, received ${received},` : ""} was returned by your bank. The payment no longer counts toward your balance, and any receipt for it no longer applies.`,
  );
  const reopened = input.invoices.filter((invoice) => !invoice.isFee);
  const fees = input.invoices.filter((invoice) => invoice.isFee);
  const attachedText = input.attached && input.invoices.length ? (input.invoices.length === 1 ? " (attached)" : " (all attached)") : "";
  const intro = reopened.length
    ? `${reopened.length === 1 ? "This invoice is" : "These invoices are"} open again${fees.length ? ", and a returned payment fee was added" : ""}${attachedText}:`
    : fees.length
      ? `A returned payment fee was added${attachedText}:`
      : null;
  const label = (invoice: ReturnedPaymentNoticeTemplateInput["invoices"][number]) =>
    `${invoice.invoiceNumber}${invoice.isFee ? " (returned payment fee)" : ""} - ${money(invoice.balanceDueCents)} due`;
  const after: string[] = [];
  if (input.invoices.length > 1) after.push(`Total due: ${money(input.invoices.reduce((sum, invoice) => sum + invoice.balanceDueCents, 0))}.`);
  after.push(questionsLine("payment", input.remitToPhone), `Thank you,\n${input.orgName}`);

  const head = plainEmail(subject, intro ? [...before, intro] : before);
  const tail = plainEmail(subject, after);
  const textRows = input.invoices.map((invoice) => {
    const expires = day(invoice.payLinkExpiresAt);
    return `${label(invoice)}${invoice.payLinkUrl ? `\nPay online: ${invoice.payLinkUrl}${expires ? ` (good until ${expires})` : ""}` : ""}`;
  });
  const htmlRows = input.invoices.map((invoice) => {
    const expires = day(invoice.payLinkExpiresAt);
    return `<p style="margin:0 0 10px 12px;">${escapeHtml(label(invoice))}${invoice.payLinkUrl ? `<br><a href="${escapeHtml(invoice.payLinkUrl)}">Pay ${escapeHtml(invoice.invoiceNumber)} online</a>${expires ? ` <span style="color:#6b7280;">(good until ${escapeHtml(expires)})</span>` : ""}` : ""}</p>`;
  });
  return { subject, text: [head.text, ...textRows, tail.text].join("\n\n"), html: `${head.html}${htmlRows.join("")}${tail.html}` };
}

// ---------------------------------------------------------------------------
// Pass 51 (C6.6, decision 6): the nightly job's charge was declined. One
// message per declined automatic attempt, never for a charge the office made.
// It says what was tried, whether the card will be tried again and when, and
// how to pay now. Never in it: the bank's reason (6g), a PDF (6f - the pay
// page offers it).
// ---------------------------------------------------------------------------

export function chargeDeclineNoticeSubject(orgName: string): string {
  return `Your card payment was declined - ${orgName}`;
}

export interface ChargeDeclineNoticeTemplateInput {
  orgName: string;
  /** "Visa ending 4242". */
  cardLabel: string;
  amountCents: number;
  attemptedAt: string | Date;
  invoiceNumber: string;
  balanceDueCents: number;
  /** YYYY-MM-DD of the next automatic try; null = the card will not be tried again. */
  nextAttemptOn: string | null;
  payLinkUrl: string | null;
  payLinkExpiresAt: string | Date | null;
  remitToPhone: string | null;
  remitToEmail: string | null;
}

export function buildChargeDeclineNoticeEmail(input: ChargeDeclineNoticeTemplateInput): BuiltEmail {
  const subject = chargeDeclineNoticeSubject(input.orgName);
  const tried = day(input.attemptedAt);
  const next = day(input.nextAttemptOn);
  const expires = day(input.payLinkExpiresAt);
  const before = [
    "Hello,",
    `We tried to charge your ${input.cardLabel} ${money(input.amountCents)} for invoice ${input.invoiceNumber}${tried ? ` on ${tried}` : ""}, and the charge was declined.`,
    next ? `We will try the card again on ${next}.` : "We will not try this card again automatically.",
    `Balance due on invoice ${input.invoiceNumber}: ${money(input.balanceDueCents)}.`,
  ];
  const contact = [input.remitToPhone?.trim() ? `call ${input.remitToPhone.trim()}` : null, input.remitToEmail?.trim() ? `write to ${input.remitToEmail.trim()}` : null].filter(Boolean).join(" or ");
  const after = [`To use a different card, reply to this email${contact ? ` or ${contact}` : ""}.`, `Thank you,\n${input.orgName}`];
  const head = plainEmail(subject, before);
  const tail = plainEmail(subject, after);
  if (!input.payLinkUrl) {
    return { subject, text: [head.text, tail.text].join("\n\n"), html: `${head.html}${tail.html}` };
  }
  const linkText = `Pay online: ${input.payLinkUrl}${expires ? ` (good until ${expires})` : ""}`;
  const linkHtml = `<p style="margin:0 0 14px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;"><a href="${escapeHtml(input.payLinkUrl)}" style="display:inline-block;padding:10px 18px;background:#1f2937;color:#ffffff;text-decoration:none;border-radius:6px;">Pay online</a>${expires ? ` <span style="color:#6b7280;">(good until ${escapeHtml(expires)})</span>` : ""}</p>`;
  return { subject, text: [head.text, linkText, tail.text].join("\n\n"), html: `${head.html}${linkHtml}${tail.html}` };
}

// ---------------------------------------------------------------------------
// Pass 56 (C5.9): a sign-in invite and a password reset - the only messages to
// the organization's own people. One link, no attachment, never a password.
// They carry no office copy (officeCopyKindOf answers null): the link is the
// person's own.
// ---------------------------------------------------------------------------

export function isLoginEmailKind(kind: string): boolean {
  return kind === "USER_INVITE" || kind === "PASSWORD_RESET";
}

export function loginLinkEmailSubject(orgName: string, purpose: LoginLinkPurpose): string {
  return purpose === "INVITE" ? `Set up your ${orgName} login` : `Set a new password for ${orgName}`;
}

export interface LoginLinkEmailTemplateInput {
  orgName: string;
  firstName: string;
  purpose: LoginLinkPurpose;
  /** The address they sign in with. */
  email: string;
  url: string;
}

export function buildLoginLinkEmail(input: LoginLinkEmailTemplateInput): BuiltEmail {
  const invite = input.purpose === "INVITE";
  const label = invite ? "Set your password" : "Set a new password";
  const good = `The link works once and is good for ${describeLoginLinkTtl(input.purpose)}.`;
  const before = [
    input.firstName.trim() ? `Hello ${input.firstName.trim()},` : "Hello,",
    invite
      ? `${input.orgName} has set up a PestFlow login for you. You will sign in with this address, ${input.email}.`
      : `Someone asked for a new password for your ${input.orgName} login, ${input.email}.`,
  ];
  const after = invite
    ? [good, `If you were not expecting this, you can ignore it.`, `Thank you,\n${input.orgName}`]
    : [good, "If you did not ask for this, you can ignore it. Your password stays as it is.", `Thank you,\n${input.orgName}`];
  const subject = loginLinkEmailSubject(input.orgName, input.purpose);
  const top = plainEmail(subject, before);
  const bottom = plainEmail(subject, after);
  const button =
    `<p style="margin:0 0 14px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;"><a href="${escapeHtml(input.url)}" style="display:inline-block;padding:10px 18px;background:#1f2937;color:#ffffff;text-decoration:none;border-radius:6px;">${label}</a></p>` +
    `<p style="margin:0 0 14px 0;color:#6b7280;font-family:Arial,Helvetica,sans-serif;font-size:12px;">Or copy this address into your browser: ${escapeHtml(input.url)}</p>`;
  return { subject, text: `${top.text}\n\n${label}: ${input.url}\n\n${bottom.text}`, html: `${top.html}${button}${bottom.html}` };
}
