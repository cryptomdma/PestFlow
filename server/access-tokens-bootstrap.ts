import { sql } from "drizzle-orm";
import { db } from "./db";
import { APP_BASE_URL_ENV, describeAppBaseUrlProblem } from "./app-base-url";

// Pass 44 (PLAN_ROADMAP_V2.md C6.2d; PLAN_BILLING_V1.md §1.8): the
// `access_tokens` table behind the "pay this invoice" link - the first
// credential that is not a staff login. Idempotent, run on every boot after
// bootstrapPaymentMethods (the table references invoices, which exists by
// then). org_id is NOT NULL from the CREATE (the payment tables' precedent),
// so it does not join TABLES_REQUIRING_ORG_ID; the key and the indexes carry
// the names db:push gives them. Prints once, silent after.
//
// APP_BASE_URL is what a link is built from. It is needed only when a link
// is created (the route refuses with its name), so a boot without it warns
// every time rather than failing - a configuration gap, like
// PAYMENT_CREDENTIALS_KEY, not a migration.
export async function bootstrapAccessTokens(): Promise<void> {
  const existing = await db.execute(sql`SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'access_tokens'`);
  if (!existing.rows.length) {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS access_tokens (
        id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
        org_id varchar NOT NULL,
        purpose text NOT NULL,
        invoice_id varchar NOT NULL CONSTRAINT access_tokens_invoice_id_invoices_id_fk REFERENCES invoices(id),
        token_hash text NOT NULL,
        expires_at timestamp NOT NULL,
        created_by_user_id varchar,
        created_by_label text,
        revoked_at timestamp,
        revoked_by_user_id varchar,
        revoked_by_label text,
        created_at timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("[access-tokens-bootstrap] created table access_tokens");
  }
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS access_tokens_token_hash_uidx ON access_tokens (token_hash)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS access_tokens_invoice_id_idx ON access_tokens (invoice_id)`);

  const problem = describeAppBaseUrlProblem();
  if (problem) {
    console.warn(`[access-tokens-bootstrap] ${APP_BASE_URL_ENV} is ${problem}: "Copy pay link" on an invoice is refused until it is set in .env (PROJECT_MAP.md) and the server restarted`);
  }
}
