import { createHash, randomBytes } from "crypto";

// Pass 44 (PLAN_ROADMAP_V2.md C6.2d): the pay link's token. 32 random bytes
// from the OS, base64url (43 characters) - far past guessing, so the stored
// form is a plain SHA-256 (no salt or slow hash is needed for a secret with
// 256 bits of entropy, and the lookup must be by equality on an index). The
// token exists in three places only: the answer that hands the link to the
// office, the customer's address bar, and the request path of the public
// routes - never in the database, an audit row or a log line.

export function mintPayLinkToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashPayLinkToken(token) };
}

export function hashPayLinkToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}
