import { sql } from "drizzle-orm";
import { db } from "./db";

async function columnExists(table: string, column: string): Promise<boolean> {
  const result = await db.execute(
    sql`SELECT 1 FROM information_schema.columns WHERE table_name = ${table} AND column_name = ${column}`,
  );
  return result.rows.length > 0;
}

export async function bootstrapDocuments(): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS documents (
      id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
      org_id varchar NOT NULL,
      kind text NOT NULL,
      invoice_id varchar REFERENCES invoices(id),
      content_hash text NOT NULL,
      content_base64 text NOT NULL,
      mime_type text NOT NULL DEFAULT 'application/pdf',
      created_at timestamp NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS documents_org_id_idx ON documents (org_id)`);
  // Pass 50 (PLAN_ROADMAP_V2.md C6.3h): an INVOICE document is a copy that
  // went to a customer, kept once per invoice AND checksum
  // (keepInvoiceDocumentCopy in storage.ts) - the invoice's PDF itself is
  // rendered at every request and stored nowhere. The index of Pass 10, one
  // row per invoice (documents_invoice_id_uidx), gives way to this one. The
  // rows stored before this pass are untouched: one per invoice, so they
  // satisfy the new index as they are. Guarded on the old index so the effect
  // prints once; a second boot is a no-op.
  const oldInvoiceIndex = await db.execute(sql`SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'documents_invoice_id_uidx'`);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS documents_invoice_hash_uidx ON documents (invoice_id, content_hash) WHERE invoice_id IS NOT NULL AND kind = 'INVOICE'`);
  if (oldInvoiceIndex.rows.length > 0) {
    await db.execute(sql`DROP INDEX IF EXISTS documents_invoice_id_uidx`);
    const kept = await db.execute(sql`SELECT count(*)::int AS count FROM documents WHERE kind = 'INVOICE'`);
    console.log(
      `[document-bootstrap] Pass 50: the unique index documents_invoice_id_uidx (one stored PDF per invoice) was replaced by documents_invoice_hash_uidx (one stored copy per invoice and checksum). ${(kept.rows[0] as { count: number }).count} INVOICE document(s) stored before this pass were left as they are; an invoice's PDF is now rendered at each request.`,
    );
  }

  // Pass 15 (PLAN_ROADMAP_V2.md C2.5): a STATEMENT document's identity. The
  // STATEMENT kind has been reserved since Pass 10 with no writer and no
  // identity column of its own - invoice_id is the INVOICE kind's - so the
  // statement's identity lives in a small nullable column set beside it
  // rather than in a second table: the same org_id / content_hash /
  // content_base64 / created_at columns serve both kinds, the list reads are
  // one query, and the columns are null on an INVOICE row exactly as
  // invoice_id is null on a STATEMENT row. No unique index: one row per
  // generation, on request only, never re-rendered in place. Guarded on the
  // first column so the effect prints once; every ALTER is IF NOT EXISTS,
  // so a second boot is a no-op that prints nothing.
  const hadStatementColumns = await columnExists("documents", "statement_variant");
  await db.execute(sql`ALTER TABLE documents ADD COLUMN IF NOT EXISTS statement_variant text`);
  await db.execute(sql`ALTER TABLE documents ADD COLUMN IF NOT EXISTS customer_id varchar REFERENCES customers(id)`);
  await db.execute(sql`ALTER TABLE documents ADD COLUMN IF NOT EXISTS location_id varchar REFERENCES locations(id)`);
  await db.execute(sql`ALTER TABLE documents ADD COLUMN IF NOT EXISTS period_from date`);
  await db.execute(sql`ALTER TABLE documents ADD COLUMN IF NOT EXISTS period_to date`);
  await db.execute(sql`ALTER TABLE documents ADD COLUMN IF NOT EXISTS generated_by_user_id varchar`);
  await db.execute(sql`ALTER TABLE documents ADD COLUMN IF NOT EXISTS generated_by_label text`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS documents_customer_id_idx ON documents (customer_id) WHERE customer_id IS NOT NULL`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS documents_location_id_idx ON documents (location_id) WHERE location_id IS NOT NULL`);
  if (!hadStatementColumns) {
    const counts = await db.execute(sql`SELECT kind, count(*)::int AS count FROM documents GROUP BY kind ORDER BY kind`);
    const existing = (counts.rows as Array<{ kind: string; count: number }>).map((row) => `${row.count} ${row.kind}`).join(", ") || "0";
    console.log(
      `[document-bootstrap] Pass 15: documents gained the statement identity columns (statement_variant, customer_id, location_id, period_from, period_to, generated_by_user_id, generated_by_label) and partial indexes on customer_id and location_id. Existing rows: ${existing} document(s), all untouched - an INVOICE document keeps invoice_id as its identity and no STATEMENT row existed before this pass, so nothing was backfilled.`,
    );
  }

  // Pass 22 (PLAN_ROADMAP_V2.md C3.5): a SERVICE_REPORT document's identity -
  // the ticket it reports, in a nullable column beside invoice_id, with the
  // INVOICE kind's rule: one stored report per ticket, enforced by a partial
  // unique index so getOrCreateServiceReportDocument stays idempotent (and a
  // concurrent first request loses the race cleanly instead of storing a
  // twin). The row is deleted when the ticket's content is written again, so
  // the index is what lets the next request re-render without a second row.
  // Guarded on the column so the effect prints once; a second boot is a no-op.
  const hadServiceRecordColumn = await columnExists("documents", "service_record_id");
  await db.execute(sql`ALTER TABLE documents ADD COLUMN IF NOT EXISTS service_record_id varchar REFERENCES service_records(id)`);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS documents_service_record_id_uidx ON documents (service_record_id) WHERE service_record_id IS NOT NULL AND kind = 'SERVICE_REPORT'`);
  if (!hadServiceRecordColumn) {
    const counts = await db.execute(sql`SELECT kind, count(*)::int AS count FROM documents GROUP BY kind ORDER BY kind`);
    const existing = (counts.rows as Array<{ kind: string; count: number }>).map((row) => `${row.count} ${row.kind}`).join(", ") || "0";
    console.log(
      `[document-bootstrap] Pass 22: documents gained service_record_id (a SERVICE_REPORT document's identity) and the partial unique index documents_service_record_id_uidx (one stored report per ticket). Existing rows: ${existing} document(s), all untouched - no SERVICE_REPORT row existed before this pass and every report is rendered on its first request, so nothing was backfilled.`,
    );
  }

  // Pass 47 (PLAN_ROADMAP_V2.md C6.3b): the closing balance a statement
  // printed, so its email states the same figure. Nullable, no backfill - a
  // statement stored earlier keeps null and its email leaves the line out.
  if (!(await columnExists("documents", "statement_balance_cents"))) {
    await db.execute(sql`ALTER TABLE documents ADD COLUMN IF NOT EXISTS statement_balance_cents integer`);
    console.log("[document-bootstrap] added column documents.statement_balance_cents");
  }
}
