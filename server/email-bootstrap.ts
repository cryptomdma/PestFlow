import { sql } from "drizzle-orm";
import { db } from "./db";

// Pass 46 (PLAN_ROADMAP_V2.md C6.3): the three tables of email delivery -
// the org's provider account, the message log and the vendor's message ids.
// Idempotent, run on every boot after the invoice and document bootstraps
// (email_messages references both). org_id is NOT NULL from the CREATE (the
// payment tables' precedent), so none joins TABLES_REQUIRING_ORG_ID; keys and
// indexes carry the names db:push gives them. Prints each table once, silent
// after. billing_profiles.billing_email is added by the billing-profile
// bootstrap, which owns that table.
async function tableExists(name: string): Promise<boolean> {
  const result = await db.execute(sql`SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ${name}`);
  return result.rows.length > 0;
}

export async function bootstrapEmail(): Promise<void> {
  if (!(await tableExists("email_provider_accounts"))) {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS email_provider_accounts (
        id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
        org_id varchar NOT NULL,
        provider text NOT NULL DEFAULT 'resend',
        api_key_encrypted text,
        api_key_fingerprint text,
        webhook_secret_encrypted text,
        webhook_secret_fingerprint text,
        from_name text,
        from_address text,
        reply_to text,
        redirect_to text,
        status text NOT NULL DEFAULT 'active',
        created_at timestamp NOT NULL DEFAULT now(),
        updated_at timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("[email-bootstrap] created table email_provider_accounts");
  }
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS email_provider_accounts_org_provider_uidx ON email_provider_accounts (org_id, provider)`);

  if (!(await tableExists("email_messages"))) {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS email_messages (
        id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
        org_id varchar NOT NULL,
        kind text NOT NULL DEFAULT 'INVOICE',
        invoice_id varchar CONSTRAINT email_messages_invoice_id_invoices_id_fk REFERENCES invoices(id),
        document_id varchar CONSTRAINT email_messages_document_id_documents_id_fk REFERENCES documents(id),
        to_addresses jsonb NOT NULL,
        cc_addresses jsonb NOT NULL DEFAULT '[]'::jsonb,
        subject text NOT NULL,
        note text,
        include_pay_link boolean NOT NULL DEFAULT true,
        pay_link_included boolean NOT NULL DEFAULT false,
        pay_link_encrypted text,
        status text NOT NULL DEFAULT 'QUEUED',
        failure_message text,
        redirected_to text,
        batch_key text,
        idempotency_key text,
        sent_by_user_id varchar,
        sent_by_label text,
        created_at timestamp NOT NULL DEFAULT now(),
        sent_at timestamp,
        status_at timestamp
      )
    `);
    console.log("[email-bootstrap] created table email_messages");
  }
  await db.execute(sql`CREATE INDEX IF NOT EXISTS email_messages_invoice_id_idx ON email_messages (invoice_id)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS email_messages_org_created_idx ON email_messages (org_id, created_at)`);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS email_messages_idempotency_uidx ON email_messages (org_id, idempotency_key)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS email_messages_batch_key_idx ON email_messages (org_id, batch_key)`);

  if (!(await tableExists("email_provider_messages"))) {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS email_provider_messages (
        id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
        org_id varchar NOT NULL,
        message_id varchar NOT NULL CONSTRAINT email_provider_messages_message_id_email_messages_id_fk REFERENCES email_messages(id),
        provider text NOT NULL,
        provider_message_id text NOT NULL,
        created_at timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("[email-bootstrap] created table email_provider_messages");
  }
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS email_provider_messages_message_id_uidx ON email_provider_messages (message_id)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS email_provider_messages_provider_message_idx ON email_provider_messages (provider, provider_message_id)`);
}
