// Pass 46 (PLAN_ROADMAP_V2.md C6.3): the email port. The domain (storage)
// speaks only this interface; a vendor's HTTP API or SDK is touched by its
// adapter under providers/ and nowhere else - the rule the payments port set
// (integrations/payments/types.ts). Resend is the first adapter; SES,
// Postmark or SMTP later is one more file here and one more case in index.ts.
//
// The adapter is built per org from its email_provider_accounts row (never a
// process env key). `send` has three outcomes, and the difference is what the
// outbox worker acts on:
//   accepted  the vendor took the message - it answers its own id
//   refused   a FINAL answer: this message will never be sent as it is (a bad
//             address, an unverified sender domain, a rejected key, a quota)
//   (throws)  worth trying again: the network, a timeout, the vendor's own
//             fault, a rate limit - the worker retries the job
// `idempotencyKey` must make a retried send one message at the vendor.

import type { EmailErrorCode } from "@shared/email";

export interface EmailProviderCredentials {
  provider: string;
  apiKey: string;
  webhookSecret: string | null;
}

export interface EmailAttachment {
  filename: string;
  contentBase64: string;
  contentType: string;
}

export interface OutgoingEmail {
  /** "Name <address>" or a bare address. */
  from: string;
  replyTo: string | null;
  to: string[];
  cc: string[];
  /** Pass 55 (C6.3i part 2): the office's copy - recipients the others do not see. Empty = the field is not sent to the vendor at all. */
  bcc: string[];
  subject: string;
  text: string;
  html: string;
  attachments: EmailAttachment[];
  idempotencyKey: string;
}

export type EmailSendResult =
  | { outcome: "accepted"; externalMessageId: string }
  | { outcome: "refused"; reason: string };

export interface EmailWebhookEvent {
  /** The vendor's id of this delivery ("" when it sends none). */
  eventId: string;
  /** The vendor's own event name, for the log. */
  eventType: string;
  kind: "delivered" | "bounced" | "complained" | "failed" | "other";
  externalMessageId: string | null;
  /** Pass 55: the addresses the vendor says this delivery is about, lower-cased; empty when it names none. Storage uses it to tell the office's copy bouncing from the customer's message bouncing. */
  recipients: string[];
  /** The vendor's words for a bounce or a failure. */
  reason: string | null;
}

export type EmailWebhookHeaders = Record<string, string | string[] | undefined>;

export interface EmailProvider {
  readonly name: string;
  send(message: OutgoingEmail): Promise<EmailSendResult>;
  /** Verifies the delivery against the stored signing secret (the raw body, never the parsed one) and reads it. */
  handleWebhook(rawBody: Buffer, headers: EmailWebhookHeaders): Promise<EmailWebhookEvent>;
}

/** A configuration gap, a rule refusal or a vendor request that failed - a status and a code the routes answer with. */
export class EmailProviderError extends Error {
  constructor(readonly status: 400 | 404 | 409 | 502 | 503, readonly code: EmailErrorCode, message: string) {
    super(message);
    this.name = "EmailProviderError";
  }
}
