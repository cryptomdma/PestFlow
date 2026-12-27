import { sql } from "drizzle-orm";
import { APP_BASE_URL_ENV, getAppBaseUrl } from "./app-base-url";
import { db } from "./db";

// Pass 60 (PLAN_ROADMAP_V2.md C5.11): what a production server must have before it takes its first request. The session
// secret signs every sign-in, so one that is short, or printed in this repository, lets anybody make a session: the
// server does not start on it. A dev boot asks for nothing.

export const SESSION_SECRET_MIN_LENGTH = 32;
export const DEV_SESSION_SECRET = "dev-secret-change-me";
/** The values this repository prints: server/auth.ts's own and .env.example's. */
const PUBLISHED_SECRETS = new Set([DEV_SESSION_SECRET, "replace-me"]);

/** Why SESSION_SECRET cannot sign a production server's sessions, or null when it can. */
export function describeSessionSecretProblem(secret: string | undefined): string | null {
  const value = secret?.trim() ?? "";
  if (!value) return "is not set";
  if (PUBLISHED_SECRETS.has(value)) return "is the example value from the repository";
  if (value.length < SESSION_SECRET_MIN_LENGTH) return `is shorter than ${SESSION_SECRET_MIN_LENGTH} characters`;
  return null;
}

/** Everything that stops a production start, worded for whoever runs the server. Empty = start. */
export async function findProductionStartProblems(): Promise<string[]> {
  const problems: string[] = [];
  const secret = describeSessionSecretProblem(process.env.SESSION_SECRET);
  if (secret) {
    problems.push(`SESSION_SECRET ${secret}. Make one with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`);
  }
  if (!process.env.DATABASE_URL?.trim()) {
    problems.push("DATABASE_URL is not set.");
    return problems;
  }
  try {
    const result = await db.execute(sql`SELECT to_regclass('public.customers') AS customers`);
    if (!(result.rows[0] as { customers: string | null }).customers) {
      problems.push("The database has no tables yet. Run `npm run db:push` once, then start again.");
    }
  } catch (error) {
    problems.push(`The database does not answer: ${error instanceof Error ? error.message || (error as { code?: string }).code : String(error)}`);
  }
  return problems;
}

/** Exits before anything is written when a production server is not ready; warns about an address that sign-in will not work on. */
export async function requireProductionReady(): Promise<void> {
  if (process.env.NODE_ENV !== "production") return;
  const problems = await findProductionStartProblems();
  if (problems.length) {
    console.error("[production-start] PestFlow did not start:");
    for (const problem of problems) console.error(`[production-start] - ${problem}`);
    console.error("[production-start] GOING_LIVE.md lists everything a real server needs.");
    process.exit(1);
  }
  if (getAppBaseUrl()?.startsWith("http://")) {
    console.warn(`[production-start] ${APP_BASE_URL_ENV} starts with http://. Sign-in works only over https:// in production.`);
  }
}
