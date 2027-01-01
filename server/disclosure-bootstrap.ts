import { sql } from "drizzle-orm";
import { db } from "./db";

// Pass 66 (PLAN_ROADMAP_V2.md C3.11b): the termite disclosures - shared/termite-disclosure.ts. Runs after the documents table exists.
export async function bootstrapDisclosures(): Promise<void> {
  const existing = await db.execute(sql`SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'termite_disclosures'`);
  if (!existing.rows.length) {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS termite_disclosures (
        id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
        org_id varchar NOT NULL,
        customer_id varchar NOT NULL CONSTRAINT termite_disclosures_customer_id_customers_id_fk REFERENCES customers(id),
        location_id varchar NOT NULL CONSTRAINT termite_disclosures_location_id_locations_id_fk REFERENCES locations(id),
        work_kind text NOT NULL,
        content jsonb NOT NULL,
        prepared_by_user_id varchar,
        prepared_by_name text,
        prepared_by_license text,
        document_id varchar CONSTRAINT termite_disclosures_document_id_documents_id_fk REFERENCES documents(id),
        attached_file_ids jsonb,
        printed_at timestamp,
        printed_by_label text,
        discarded_at timestamp,
        created_by_label text,
        created_at timestamp NOT NULL DEFAULT now(),
        updated_at timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("[disclosure-bootstrap] created table termite_disclosures");
  }
  await db.execute(sql`CREATE INDEX IF NOT EXISTS termite_disclosures_location_id_idx ON termite_disclosures (location_id)`);
}
