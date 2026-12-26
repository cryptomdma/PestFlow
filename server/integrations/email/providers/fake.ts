// Pass 46 (PLAN_ROADMAP_V2.md C6.3): the smoke test's email provider - an
// in-process double of the port with NO network, as providers/fake.ts is for
// payments. The verification boot cannot reach a mail vendor (no key is ever
// committed), so the smoke test connects this provider and drives every
// server path behind the port. Accepted only when the server was started
// with EMAIL_PROVIDER_FAKE_ALLOWED=1 and NODE_ENV is not production
// (integrations/email/index.ts); the Settings card offers it only then.
//
// `send` is decided by the FIRST recipient's mailbox name, so a test picks
// its outcome with the address it types:
//   refuse...@   a final refusal, worded as a vendor words one
//   throw...@    the request fails every time (a retry, then FAILED when the
//                attempts run out)
//   flaky...@    the request fails the first time it is asked with a given
//                request key and is accepted the second
//   anything else is accepted: em_fake_<run tag>_<n>
// The same request key answers the same message (and refuses a different
// body, as the vendor does). When EMAIL_FAKE_OUTBOX_DIR names a directory,
// each accepted message is written there as <id>.json - who, what, the body
// and each attachment's name, size and SHA-256 - which is how the smoke test
// reads what would have been mailed. State is per process.
//
// `handleWebhook`: header x-pestflow-signature = the hex HMAC-SHA256 of the
// raw body under the stored signing secret (the shape of the real check
// without the vendor's timestamp scheme). The body is the vendor's:
// { type: "email.delivered" | "email.bounced" | "email.complained" |
// "email.failed", data: { email_id, bounce?: { message } } }.

import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { EMAIL_ERROR_CODES } from "@shared/email";
import { readWebhookRecipients } from "./resend";
import { EmailProviderError, type EmailProvider, type EmailProviderCredentials, type EmailSendResult, type EmailWebhookEvent, type EmailWebhookHeaders, type OutgoingEmail } from "../types";

export const EMAIL_FAKE_OUTBOX_DIR_ENV = "EMAIL_FAKE_OUTBOX_DIR";

const RUN_TAG = randomBytes(3).toString("hex");
let counter = 0;
const acceptedByKey = new Map<string, { fingerprint: string; result: EmailSendResult }>();
const flakySeen = new Set<string>();

function fingerprint(message: OutgoingEmail): string {
  return createHash("sha256")
    .update(JSON.stringify([message.from, message.replyTo, message.to, message.cc, message.subject, message.text, message.attachments.map((attachment) => attachment.contentBase64.length), ...(message.bcc.length ? [message.bcc] : [])]))
    .digest("hex");
}

function writeToOutbox(id: string, message: OutgoingEmail): void {
  const dir = process.env[EMAIL_FAKE_OUTBOX_DIR_ENV]?.trim();
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    path.join(dir, `${id}.json`),
    JSON.stringify(
      {
        id,
        from: message.from,
        replyTo: message.replyTo,
        to: message.to,
        cc: message.cc,
        // Pass 55: the key exists only on a message that was copied to the office, so every other file is what it was.
        ...(message.bcc.length ? { bcc: message.bcc } : {}),
        subject: message.subject,
        text: message.text,
        html: message.html,
        idempotencyKey: message.idempotencyKey,
        attachments: message.attachments.map((attachment) => {
          const bytes = Buffer.from(attachment.contentBase64, "base64");
          return {
            filename: attachment.filename,
            contentType: attachment.contentType,
            bytes: bytes.length,
            sha256: createHash("sha256").update(bytes).digest("hex"),
            startsWithPdfHeader: bytes.subarray(0, 5).toString("latin1") === "%PDF-",
          };
        }),
      },
      null,
      2,
    ),
  );
}

export function createFakeEmailProvider(credentials: EmailProviderCredentials): EmailProvider {
  return {
    name: "fake",

    async send(message: OutgoingEmail): Promise<EmailSendResult> {
      const print = fingerprint(message);
      const known = acceptedByKey.get(message.idempotencyKey);
      if (known) {
        if (known.fingerprint !== print) {
          return { outcome: "refused", reason: "Fake provider: this idempotency key was used with a different request body" };
        }
        return known.result;
      }
      const mailbox = (message.to[0] ?? "").split("@")[0].toLowerCase();
      if (mailbox.startsWith("refuse")) {
        return { outcome: "refused", reason: `Fake provider: the address ${message.to[0]} cannot receive mail` };
      }
      if (mailbox.startsWith("throw")) {
        throw new EmailProviderError(502, EMAIL_ERROR_CODES.REQUEST_FAILED, "Fake provider: the send request failed");
      }
      if (mailbox.startsWith("flaky") && !flakySeen.has(message.idempotencyKey)) {
        flakySeen.add(message.idempotencyKey);
        throw new EmailProviderError(502, EMAIL_ERROR_CODES.REQUEST_FAILED, "Fake provider: the send request failed once");
      }
      counter += 1;
      const id = `em_fake_${RUN_TAG}_${counter}`;
      const result: EmailSendResult = { outcome: "accepted", externalMessageId: id };
      acceptedByKey.set(message.idempotencyKey, { fingerprint: print, result });
      writeToOutbox(id, message);
      return result;
    },

    async handleWebhook(rawBody: Buffer, headers: EmailWebhookHeaders): Promise<EmailWebhookEvent> {
      if (!credentials.webhookSecret) {
        throw new EmailProviderError(409, EMAIL_ERROR_CODES.WEBHOOK_SECRET_MISSING, "No webhook signing secret is stored for this email provider account - paste it under Settings -> Email");
      }
      const raw = headers["x-pestflow-signature"];
      const signature = (Array.isArray(raw) ? raw[0] : raw) ?? "";
      const expected = createHmac("sha256", credentials.webhookSecret).update(rawBody).digest("hex");
      const given = Buffer.from(signature, "utf8");
      const wanted = Buffer.from(expected, "utf8");
      if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
        throw new EmailProviderError(400, EMAIL_ERROR_CODES.WEBHOOK_SIGNATURE_INVALID, "The webhook signature did not verify against the stored signing secret");
      }
      let event: { id?: unknown; type?: unknown; data?: Record<string, unknown> };
      try {
        event = JSON.parse(rawBody.toString("utf8"));
      } catch {
        throw new EmailProviderError(400, EMAIL_ERROR_CODES.WEBHOOK_SIGNATURE_INVALID, "The webhook body is not JSON");
      }
      const type = String(event.type ?? "");
      const data = event.data ?? {};
      const kind: EmailWebhookEvent["kind"] =
        type === "email.delivered" ? "delivered" : type === "email.bounced" ? "bounced" : type === "email.complained" ? "complained" : type === "email.failed" ? "failed" : "other";
      const bounce = data.bounce as Record<string, unknown> | undefined;
      return {
        eventId: String(event.id ?? ""),
        eventType: type,
        kind,
        externalMessageId: typeof data.email_id === "string" ? data.email_id : null,
        recipients: readWebhookRecipients(data.to),
        reason: bounce && typeof bounce.message === "string" ? bounce.message : null,
      };
    },
  };
}
