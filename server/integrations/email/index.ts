// Pass 46 (PLAN_ROADMAP_V2.md C6.3): the email port's one factory - the
// adapter for an org's email_provider_accounts row. Storage calls this and
// nothing else imports a file under providers/.

import { EMAIL_ERROR_CODES, FAKE_EMAIL_PROVIDER } from "@shared/email";
import { createFakeEmailProvider } from "./providers/fake";
import { createResendProvider } from "./providers/resend";
import { EmailProviderError, type EmailProvider, type EmailProviderCredentials } from "./types";

export const EMAIL_PROVIDER_FAKE_ALLOWED_ENV = "EMAIL_PROVIDER_FAKE_ALLOWED";

/** The test double is a dev-boot choice: never in production, and only when the boot asked for it. */
export function fakeEmailProviderAllowed(): boolean {
  return process.env.NODE_ENV !== "production" && process.env[EMAIL_PROVIDER_FAKE_ALLOWED_ENV] === "1";
}

export function isSupportedEmailProvider(provider: string): boolean {
  if (provider === "resend") return true;
  if (provider === FAKE_EMAIL_PROVIDER) return fakeEmailProviderAllowed();
  return false;
}

export function createEmailProvider(credentials: EmailProviderCredentials): EmailProvider {
  switch (credentials.provider) {
    case "resend":
      return createResendProvider(credentials);
    case FAKE_EMAIL_PROVIDER:
      if (!fakeEmailProviderAllowed()) {
        throw new EmailProviderError(400, EMAIL_ERROR_CODES.UNSUPPORTED, `The fake email provider is only available on a dev boot started with ${EMAIL_PROVIDER_FAKE_ALLOWED_ENV}=1`);
      }
      return createFakeEmailProvider(credentials);
    default:
      throw new EmailProviderError(400, EMAIL_ERROR_CODES.UNSUPPORTED, `No email provider adapter exists for "${credentials.provider}"`);
  }
}

export { isResendApiKey } from "./providers/resend";
export { EmailProviderError } from "./types";
export type { EmailProvider, EmailProviderCredentials, EmailSendResult, EmailWebhookEvent, EmailWebhookHeaders, OutgoingEmail } from "./types";
