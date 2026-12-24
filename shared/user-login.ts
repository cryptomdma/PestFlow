// Pass 56 (PLAN_ROADMAP_V2.md C5.9): signing in - invites, password resets
// and changing one's own password. Shared because the server refuses with
// these codes, the routes answer these shapes, and the Users card, the
// sign-in page and the public "set your password" page render them.
//
// A password is only ever typed by the person it belongs to. The office never
// types or sees one: it sends a LINK, by email or copied, and the person
// picks their password on a page outside the login gate. There are two kinds:
//   INVITE          for a user who has never had a password. Setting it turns
//                   their login on - sending the invite is the office's yes.
//   PASSWORD_RESET  for a user whose login is on and who already has one -
//                   sent by the office, or by the person from "Forgot
//                   password?" on the sign-in page.
// A link works ONCE, for a limited time, and the newest one is the only one:
// making a link, setting a password, changing the user's email and turning
// the login off all withdraw what was live. Only the token's SHA-256 is
// stored (user_login_links), like a pay link's.

export const LOGIN_LINK_PURPOSES = ["INVITE", "PASSWORD_RESET"] as const;
export type LoginLinkPurpose = (typeof LOGIN_LINK_PURPOSES)[number];

/** How long a link is good for, in hours: a new hire gets a week, a reset one day. */
export const LOGIN_LINK_TTL_HOURS: Record<LoginLinkPurpose, number> = { INVITE: 7 * 24, PASSWORD_RESET: 24 };

export const LOGIN_LINK_LABELS: Record<LoginLinkPurpose, string> = { INVITE: "Sign-in invite", PASSWORD_RESET: "Password reset" };

/** "7 days", "24 hours" - as the message, the page and the office's dialog say it. */
export function describeLoginLinkTtl(purpose: LoginLinkPurpose): string {
  const hours = LOGIN_LINK_TTL_HOURS[purpose];
  return hours > 24 && hours % 24 === 0 ? `${hours / 24} days` : `${hours} hours`;
}

/** The page's path; the token follows. */
export const SET_PASSWORD_PAGE_PREFIX = "/set-password/";
/** The page's data route - outside /api, no session needed. */
export const LOGIN_LINK_PUBLIC_PREFIX = "/public/login-link/";
/** 32 random bytes, base64url: 43 characters. Anything else is answered like an unknown link. */
export const LOGIN_LINK_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** The one answer for an unknown, used, expired or withdrawn link - it names nobody. */
export const LOGIN_LINK_GENERIC_MESSAGE = "This link has expired or was already used. Ask your office for a new one, or use \"Forgot password?\" on the sign-in page.";

/** The one answer of "Forgot password?" whether or not the address belongs to anyone. */
export const FORGOT_PASSWORD_ANSWER = "If that address has a login here, a link to set a new password is on its way. If nothing arrives in a few minutes, ask your office for one.";

/** Who signs a reset asked for on the sign-in page - on the message and in the audit log. */
export const FORGOT_PASSWORD_ACTOR_LABEL = "Forgot password (sign-in page)";
/** Who signs the link a production boot prints when nobody could sign in to manage Settings. */
export const SETUP_LINK_ACTOR_LABEL = "System (server setup)";

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 200;

/** Why a password cannot be used, or null. Length and "not your email" only - no symbol or capital rules. The server also refuses the setup password. */
export function describePasswordProblem(password: string, email?: string | null): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  if (password.length > PASSWORD_MAX_LENGTH) return `Use at most ${PASSWORD_MAX_LENGTH} characters.`;
  if (!password.trim()) return "A password cannot be only spaces.";
  if (email && password.trim().toLowerCase() === email.trim().toLowerCase()) return "Your password cannot be your email address.";
  return null;
}

/** In-process limits (server/rate-limit.ts); they reset on a restart. */
export const LOGIN_RATE_LIMITS = {
  /** Wrong passwords for one email address. */
  failuresPerEmail: { max: 10, windowMs: 15 * 60 * 1000 },
  /** Wrong passwords from one IP, whatever the address. */
  failuresPerIp: { max: 50, windowMs: 15 * 60 * 1000 },
  /** "Forgot password?" for one address, and from one IP. */
  forgotPerEmail: { max: 3, windowMs: 60 * 60 * 1000 },
  forgotPerIp: { max: 20, windowMs: 60 * 60 * 1000 },
  /** The set-password page, per IP; and links that open nothing, per IP. */
  linkPerIp: { max: 60, windowMs: 5 * 60 * 1000 },
  unknownLinkPerIp: { max: 20, windowMs: 15 * 60 * 1000 },
} as const;

export const LOGIN_ERROR_CODES = {
  RATE_LIMITED: "LOGIN_RATE_LIMITED",
} as const;

/** A live link as the office reads it - never the token. */
export interface UserLoginLinkInfo {
  userId: string;
  purpose: LoginLinkPurpose;
  expiresAt: string | Date;
  createdAt: string | Date;
  createdByLabel: string | null;
}

/** POST /api/users/:id/login-link - the only answer that ever carries the address. The response log prints it as "[redacted]". */
export interface UserLoginLinkCreated extends UserLoginLinkInfo {
  loginLinkUrl: string;
}

/** GET /api/users/:id/login-link - what the office's dialog opens with. */
export interface UserLoginLinkOptions {
  userId: string;
  email: string;
  /** Which kind of link this user would get now. */
  purpose: LoginLinkPurpose;
  /** Why no link can be made at all (their login is off, APP_BASE_URL is missing); null = one can. */
  blockedReason: string | null;
  /** Why it cannot be EMAILED (no email provider is connected); null = it can. A link can still be copied. */
  emailBlockedReason: string | null;
  fromLabel: string | null;
  /** The email test redirect, when it is on: where an emailed link would really go. */
  redirectTo: string | null;
  /** The live link, if one is out. */
  live: UserLoginLinkInfo | null;
}

/** GET /public/login-link/:token. */
export interface PublicLoginLinkView {
  purpose: LoginLinkPurpose;
  orgName: string;
  firstName: string;
  email: string;
}

export type UserLoginState = "ON" | "OFF" | "INVITED" | "NONE";

/**
 * Where a person's login stands, for the Users card. NONE = no password was
 * ever set, whatever the login flag says: they cannot sign in until they
 * accept an invite. A login from before Pass 56 whose password was never
 * recorded reads NONE until its next sign-in records it.
 */
export function describeUserLogin(
  user: { status: string; passwordSetAt: string | Date | null },
  live: Pick<UserLoginLinkInfo, "purpose"> | null | undefined,
): { state: UserLoginState; label: string } {
  if (!user.passwordSetAt) {
    return live?.purpose === "INVITE" ? { state: "INVITED", label: "Invited" } : { state: "NONE", label: "No login yet" };
  }
  return user.status === "active" ? { state: "ON", label: "Login on" } : { state: "OFF", label: "Login off" };
}
