import { sql } from "drizzle-orm";
import { db } from "./db";

// outbox_events is a brand-new table with no legacy rows, so org_id can be
// NOT NULL from creation - no nullable-then-backfill step needed here,
// unlike the tenancy rollout in tenancy-bootstrap.ts.
export async function bootstrapOutbox(): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS outbox_events (
      id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
      org_id varchar NOT NULL,
      port text NOT NULL,
      event_type text NOT NULL,
      payload jsonb NOT NULL,
      status text NOT NULL DEFAULT 'PENDING',
      attempts integer NOT NULL DEFAULT 0,
      last_error text,
      created_at timestamp NOT NULL DEFAULT now(),
      processed_at timestamp
    )
  `);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS outbox_events_status_idx ON outbox_events (status)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS outbox_events_org_id_idx ON outbox_events (org_id)`);

  // Pass 42 (PLAN_ROADMAP_V2.md C6.2b): what the worker
  // (server/jobs/outbox-worker.ts) needs - when an event may next be tried,
  // who holds it, the producer's idempotency key (unique per org), the batch
  // a confirmation enqueued it under, and the handler's answer. Each column
  // prints once and is silent after; the table had no rows before this pass.
  const added: Array<[string, ReturnType<typeof sql>]> = [
    ["available_at", sql`ALTER TABLE outbox_events ADD COLUMN IF NOT EXISTS available_at timestamp NOT NULL DEFAULT now()`],
    ["locked_at", sql`ALTER TABLE outbox_events ADD COLUMN IF NOT EXISTS locked_at timestamp`],
    ["idempotency_key", sql`ALTER TABLE outbox_events ADD COLUMN IF NOT EXISTS idempotency_key text`],
    ["batch_key", sql`ALTER TABLE outbox_events ADD COLUMN IF NOT EXISTS batch_key text`],
    ["result", sql`ALTER TABLE outbox_events ADD COLUMN IF NOT EXISTS result jsonb`],
  ];
  for (const [column, statement] of added) {
    const exists = await db.execute(sql`SELECT 1 FROM information_schema.columns WHERE table_name = 'outbox_events' AND column_name = ${column}`);
    if (!exists.rows.length) {
      await db.execute(statement);
      console.log(`[outbox-bootstrap] added column outbox_events.${column}`);
    }
  }
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS outbox_events_idempotency_uidx ON outbox_events (org_id, idempotency_key)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS outbox_events_batch_key_idx ON outbox_events (org_id, batch_key)`);
}
