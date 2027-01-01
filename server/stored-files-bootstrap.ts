import { sql } from "drizzle-orm";
import { db } from "./db";

// Pass 65 (PLAN_ROADMAP_V2.md C3.11a): the files the business keeps - shared/stored-files.ts. Runs after the material products exist.
// The content sits in the row, as a PDF's does in `documents`; no list reads it. A removed file is archived, never deleted.
export async function bootstrapStoredFiles(): Promise<void> {
  const existing = await db.execute(sql`SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'stored_files'`);
  if (!existing.rows.length) {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS stored_files (
        id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
        org_id varchar NOT NULL,
        kind text NOT NULL,
        location_id varchar CONSTRAINT stored_files_location_id_locations_id_fk REFERENCES locations(id),
        material_product_id varchar CONSTRAINT stored_files_material_product_id_material_products_id_fk REFERENCES material_products(id),
        file_name text NOT NULL,
        mime_type text NOT NULL,
        size_bytes integer NOT NULL,
        page_count integer,
        content_hash text NOT NULL,
        content_base64 text NOT NULL,
        uploaded_by_user_id varchar,
        uploaded_by_label text,
        created_at timestamp NOT NULL DEFAULT now(),
        archived_at timestamp,
        archived_by_label text
      )
    `);
    console.log("[stored-files-bootstrap] created table stored_files");
  }
  await db.execute(sql`CREATE INDEX IF NOT EXISTS stored_files_location_id_idx ON stored_files (location_id)`);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS stored_files_product_label_uidx ON stored_files (org_id, material_product_id) WHERE kind = 'PRODUCT_LABEL' AND archived_at IS NULL`);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS stored_files_organization_kind_uidx ON stored_files (org_id, kind) WHERE kind IN ('CONSUMER_INFORMATION_SHEET', 'BUILDERS_GUIDE') AND archived_at IS NULL`);
}
