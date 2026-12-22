// Pass 46 (PLAN_ROADMAP_V2.md C6.3): the Resend adapter - the only file that
// knows Resend's API. Plain HTTPS through Node's fetch (no SDK, no new
// dependency):
//
//   POST https://api.resend.com/emails     Authorization: Bearer <key>
//        Idempotency-Key: <ours>           (kept 24 hours by Resend)
//        { from, to[], cc[], reply_to, subject, text, html,
//          attachments: [{ filename, content (base64), content_type }] }
//        -> 200 { id }
//
// What a non-200 means for the port (types.ts):
//   retry    (thrown) 5xx, 429 rate_limit_exceeded, 409
//            concurrent_idempotent_requests (our own earlier attempt is still
//            in flight), a timeout or a network fault
//   refused  (final) every other 4xx - a field Resend rejects, an address it
//            will not send to, a sender domain that is not verified, a key it
//            does not accept, a daily / monthly quota - with Resend's message,
//            which is what the office reads
//
// Webhooks are signed the Svix way: headers svix-id / svix-timestamp /
// svix-signature; the secret is "whsec_<base64 key>"; the signature is
// base64(HMAC-SHA256(key, "<id>.<timestamp>.<raw body>")), the header a
// space-separated list of "v1,<signature>"; a timestamp more than five
// minutes off is refused (a replayed delivery).

import { createHmac, timingSafeEqual } from "node:crypto";
import { EMAIL_ERROR_CODES } from "@shared/email";
import { EmailProviderError, type EmailProvider, type EmailProviderCredentials, type EmailSendResult, type EmailWebhookEvent, type EmailWebhookHeaders, type OutgoingEmail } from "../types";

const RESEND_API_URL = "https://api.resend.com/emails";
const REQUEST_TIMEOUT_MS = 20_000;
const WEBHOOK_TOLERANCE_SECONDS = 5 * 60;

/** A Resend API key: "re_" and the rest. */
export function isResendApiKey(value: string): boolean {
  return /^re_[A-Za-z0-9_-]{8,}$/.test(value);
}

function header(headers: EmailWebhookHeaders, name: string): string {
  const value = headers[name];
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function readErrorBody(body: unknown): { name: string; message: string } {
  const object = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  return {
    name: typeof object.name === "string" ? object.name : "",
    message: typeof object.message === "string" ? object.message : "",
  };
}

/** A webhook's `data.to` (a string or a list) as lower-cased addresses; anything else is "names nobody". */
export function readWebhookRecipients(value: unknown): string[] {
  const list = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
  return list.filter((entry): entry is string => typeof entry === "string" && !!entry.trim()).map((entry) => entry.trim().toLowerCase());
}

export function createResendProvider(credentials: EmailProviderCredentials): EmailProvider {
  return {
    name: "resend",

    async send(message: OutgoingEmail): Promise<EmailSendResult> {
      let response: Response;
      try {
        response = await fetch(RESEND_API_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${credentials.apiKey}`,
            "Content-Type": "application/json",
            "Idempotency-Key": message.idempotencyKey,
          },
          body: JSON.stringify({
            from: message.from,
            to: message.to,
            ...(message.cc.length ? { cc: message.cc } : {}),
            // Pass 55: the office's copy. Resend counts every recipient - To, CC or BCC - as one email.
            ...(message.bcc.length ? { bcc: message.bcc } : {}),
            ...(message.replyTo ? { reply_to: message.replyTo } : {}),
            subject: message.subject,
            text: message.text,
            html: message.html,
            // Pass 48: a receipt and a refund notice attach nothing - the field is then left out.
            ...(message.attachments.length
              ? {
                  attachments: message.attachments.map((attachment) => ({
                    filename: attachment.filename,
                    content: attachment.contentBase64,
                    content_type: attachment.contentType,
                  })),
                }
              : {}),
          }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
      } catch (error) {
        throw new EmailProviderError(502, EMAIL_ERROR_CODES.REQUEST_FAILED, `The email provider could not be reached: ${error instanceof Error ? error.message : String(error)}`);
      }

      let body: unknown = null;
      try {
        body = await response.json();
      } catch {
        body = null;
      }

      if (response.ok) {
        const id = body && typeof body === "object" ? (body as Record<string, unknown>).id : null;
        if (typeof id !== "string" || !id) {
          throw new EmailProviderError(502, EMAIL_ERROR_CODES.REQUEST_FAILED, "The email provider accepted the message but answered no id");
        }
        return { outcome: "accepted", externalMessageId: id };
      }

      const failure = readErrorBody(body);
      const described = failure.message || `The email provider answered ${response.status}`;
      const retryable =
        response.status >= 500 ||
        (response.status === 429 && failure.name !== "daily_quota_exceeded" && failure.name !== "monthly_quota_exceeded") ||
        (response.status === 409 && failure.name === "concurrent_idempotent_requests");
      if (retryable) {
        throw new EmailProviderError(502, EMAIL_ERROR_CODES.REQUEST_FAILED, `The email provider did not take the message (${response.status}): ${described}`);
      }
      return { outcome: "refused", reason: described };
    },

    async handleWebhook(rawBody: Buffer, headers: EmailWebhookHeaders): Promise<EmailWebhookEvent> {
      if (!credentials.webhookSecret) {
        throw new EmailProviderError(409, EMAIL_ERROR_CODES.WEBHOOK_SECRET_MISSING, "No webhook signing secret is stored for this email provider account - paste it under Settings -> Email");
      }
      const invalid = (why: string) => new EmailProviderError(400, EMAIL_ERROR_CODES.WEBHOOK_SIGNATURE_INVALID, why);
      const id = header(headers, "svix-id");
      const timestamp = header(headers, "svix-timestamp");
      const signatures = header(headers, "svix-signature");
      if (!id || !timestamp || !signatures) {
        throw invalid("The webhook signature headers are missing");
      }
      const seconds = Number(timestamp);
      if (!Number.isFinite(seconds) || Math.abs(Date.now() / 1000 - seconds) > WEBHOOK_TOLERANCE_SECONDS) {
        throw invalid("The webhook timestamp is outside the accepted window");
      }
      const secret = credentials.webhookSecret.startsWith("whsec_") ? credentials.webhookSecret.slice("whsec_".length) : credentials.webhookSecret;
      const expected = createHmac("sha256", Buffer.from(secret, "base64"))
        .update(`${id}.${timestamp}.`)
        .update(rawBody)
        .digest();
      const verified = signatures.split(" ").some((entry) => {
        const [version, value] = entry.split(",");
        if (version !== "v1" || !value) return false;
        const given = Buffer.from(value, "base64");
        return given.length === expected.length && timingSafeEqual(given, expected);
      });
      if (!verified) {
        throw invalid("The webhook signature did not verify against the stored signing secret");
      }

      let event: { type?: unknown; data?: Record<string, unknown> };
      try {
        event = JSON.parse(rawBody.toString("utf8"));
      } catch {
        throw invalid("The webhook body is not JSON");
      }
      const type = String(event.type ?? "");
      const data = event.data ?? {};
      const kind: EmailWebhookEvent["kind"] =
        type === "email.delivered" ? "delivered" : type === "email.bounced" ? "bounced" : type === "email.complained" ? "complained" : type === "email.failed" ? "failed" : "other";
      const detail = (kind === "bounced" ? data.bounce : kind === "failed" ? data.failed : null) as Record<string, unknown> | null | undefined;
      const reason = detail && typeof detail === "object" ? (typeof detail.message === "string" ? detail.message : typeof detail.reason === "string" ? detail.reason : null) : null;
      return {
        eventId: id,
        eventType: type,
        kind,
        externalMessageId: typeof data.email_id === "string" ? data.email_id : null,
        // Pass 55: `data.to` - "the impacted recipient addresses" in Resend's words.
        recipients: readWebhookRecipients(data.to),
        reason,
      };
    },
  };
}
