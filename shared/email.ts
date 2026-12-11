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
//   4  an invoice email carries the stored PDF and, when the invoice can take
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
  KEY_REUSED: "EMAIL_REQUEST_KEY_REUSED",
  REQUEST_FAILED: "EMAIL_PROVIDER_REQUEST_FAILED",
  WEBHOOK_SECRET_MISSING: "EMAIL_WEBHOOK_SECRET_MISSING",
  WEBHOOK_SIGNATURE_INVALID: "EMAIL_WEBHOOK_SIGNATURE_INVALID",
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

/** One message as the office reads it - no vendor id, no body. */
export interface EmailMessageInfo {
  id: string;
  kind: string;
  invoiceId: string | null;
  invoiceNumber: string | null;
  to: string[];
  cc: string[];
  subject: string;
  status: EmailMessageStatus;
  failureMessage: string | null;
  payLinkIncluded: boolean;
  /** Set when the test redirect was on: where the message really went. */
  redirectedTo: string | null;
  sentByLabel: string | null;
  createdAt: string | Date;
  sentAt: string | Date | null;
  statusAt: string | Date | null;
}

/** GET /api/invoices/:id/email-options - what the Send dialog opens with. */
export interface InvoiceEmailOptions {
  invoiceId: string;
  invoiceNumber: string;
  sentAt: string | Date | null;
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
  /** This invoice's messages, newest first. */
  messages: EmailMessageInfo[];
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
// The invoice email (decision 4c): a fixed template, plain text and a simple
// HTML of the same words - no logo image, no tracking. The office's note,
// when there is one, is the first paragraph.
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

// Date-only values are UTC everywhere in PestFlow; a timestamp (a link's
// expiry) is printed as its UTC day too, so the same message reads the same
// from any server.
function day(value: string | Date | null): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function invoiceEmailSubject(orgName: string, invoiceNumber: string): string {
  return `Invoice ${invoiceNumber} from ${orgName}`;
}

export function buildInvoiceEmail(input: InvoiceEmailTemplateInput): BuiltEmail {
  const subject = invoiceEmailSubject(input.orgName, input.invoiceNumber);
  const greeting = `Hello${input.billToName?.trim() ? ` ${input.billToName.trim()}` : ""},`;
  const paid = input.balanceDueCents <= 0;
  const due = day(input.dueDate);
  const paragraphs: string[] = [];
  if (input.note?.trim()) {
    paragraphs.push(input.note.trim());
  }
  paragraphs.push(`Your invoice ${input.invoiceNumber} for ${money(input.totalCents)} is attached.`);
  if (paid) {
    paragraphs.push("It is paid in full, thank you.");
  } else {
    paragraphs.push(`Balance due: ${money(input.balanceDueCents)}${due ? `, due ${due}` : ""}.`);
  }
  const expires = day(input.payLinkExpiresAt);
  const questions = `Questions? Reply to this email${input.remitToPhone?.trim() ? ` or call ${input.remitToPhone.trim()}` : ""}.`;

  const textParts = [greeting, ...paragraphs];
  if (!paid && input.payLinkUrl) {
    textParts.push(`Pay online: ${input.payLinkUrl}${expires ? ` (good until ${expires})` : ""}`);
  }
  textParts.push(questions, input.orgName);
  const text = textParts.join("\n\n");

  const htmlParagraph = (value: string) => `<p style="margin:0 0 14px 0;">${escapeHtml(value).replace(/\r?\n/g, "<br>")}</p>`;
  const htmlParts = [htmlParagraph(greeting), ...paragraphs.map(htmlParagraph)];
  if (!paid && input.payLinkUrl) {
    htmlParts.push(
      `<p style="margin:0 0 14px 0;"><a href="${escapeHtml(input.payLinkUrl)}" style="display:inline-block;padding:10px 18px;background:#1f2937;color:#ffffff;text-decoration:none;border-radius:6px;">Pay online</a>${expires ? ` <span style="color:#6b7280;">(good until ${escapeHtml(expires)})</span>` : ""}</p>`,
      `<p style="margin:0 0 14px 0;color:#6b7280;font-size:12px;">Or copy this address into your browser: ${escapeHtml(input.payLinkUrl)}</p>`,
    );
  }
  htmlParts.push(htmlParagraph(questions), htmlParagraph(input.orgName));
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#111827;">${htmlParts.join("")}</div>`;
  return { subject, text, html };
}
