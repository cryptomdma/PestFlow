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

  // Pass 47 (C6.3b): what a statement or service report message is about -
  // the ticket (a report's document row is deleted when the ticket is
  // written again, so the message cannot point at it) and whose it was.
  // Nullable, no backfill: every earlier message is an invoice's.
  const emailMessageColumns: Array<[string, string, string]> = [
    ["service_record_id", "service_records", "email_messages_service_record_id_service_records_id_fk"],
    ["customer_id", "customers", "email_messages_customer_id_customers_id_fk"],
    ["location_id", "locations", "email_messages_location_id_locations_id_fk"],
    // Pass 48 (C6.3c): a receipt's or a refund notice's payment, and the
    // notice's refund. Nullable, no backfill: no earlier message has one.
    ["payment_id", "payments", "email_messages_payment_id_payments_id_fk"],
    ["payment_refund_id", "payment_refunds", "email_messages_payment_refund_id_payment_refunds_id_fk"],
    // Pass 56 (C5.9): the PestFlow user an invite or a password reset is for.
    ["user_id", "users", "email_messages_user_id_users_id_fk"],
  ];
  for (const [column, target, constraint] of emailMessageColumns) {
    const existing = await db.execute(sql`SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'email_messages' AND column_name = ${column}`);
    if (existing.rows.length === 0) {
      await db.execute(sql.raw(`ALTER TABLE email_messages ADD COLUMN IF NOT EXISTS ${column} varchar CONSTRAINT ${constraint} REFERENCES ${target}(id)`));
      console.log(`[email-bootstrap] added column email_messages.${column}`);
    }
  }
  // Pass 49 (C6.5): a returned payment's notice can go without the invoices' PDFs.
  const hasAttachmentsColumn = await db.execute(sql`SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'email_messages' AND column_name = 'include_attachments'`);
  if (hasAttachmentsColumn.rows.length === 0) {
    await db.execute(sql`ALTER TABLE email_messages ADD COLUMN IF NOT EXISTS include_attachments boolean NOT NULL DEFAULT true`);
    console.log("[email-bootstrap] added column email_messages.include_attachments");
  }
  // Pass 55 (C6.3i part 2): the office's copy a message carried. Nullable, no
  // default and no backfill: null = "not decided yet" on a queued message and
  // "none" on every earlier one.
  const hasBccColumn = await db.execute(sql`SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'email_messages' AND column_name = 'bcc_addresses'`);
  if (hasBccColumn.rows.length === 0) {
    await db.execute(sql`ALTER TABLE email_messages ADD COLUMN IF NOT EXISTS bcc_addresses jsonb`);
    console.log("[email-bootstrap] added column email_messages.bcc_addresses");
  }
  await db.execute(sql`CREATE INDEX IF NOT EXISTS email_messages_document_id_idx ON email_messages (document_id)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS email_messages_service_record_id_idx ON email_messages (service_record_id)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS email_messages_payment_id_idx ON email_messages (payment_id)`);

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

  // Pass 50 (C6.3h): the kept invoice copies a message carried when it carried
  // more than one - a returned payment's notice attaches a PDF per reopened
  // invoice. (An INVOICE message's one copy stays on email_messages.document_id.)
  if (!(await tableExists("email_message_documents"))) {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS email_message_documents (
        id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
        org_id varchar NOT NULL,
        message_id varchar NOT NULL CONSTRAINT email_message_documents_message_id_email_messages_id_fk REFERENCES email_messages(id),
        document_id varchar NOT NULL CONSTRAINT email_message_documents_document_id_documents_id_fk REFERENCES documents(id),
        created_at timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("[email-bootstrap] created table email_message_documents");
  }
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS email_message_documents_message_document_uidx ON email_message_documents (message_id, document_id)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS email_message_documents_document_id_idx ON email_message_documents (document_id)`);
}
