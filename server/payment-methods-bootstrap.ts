import { sql } from "drizzle-orm";
import { db } from "./db";
import { PAYMENT_CREDENTIALS_KEY_ENV, describeCredentialsKeyProblem } from "./integrations/payments/credentials";

async function tableExists(table: string): Promise<boolean> {
  const result = await db.execute(sql`SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ${table}`);
  return result.rows.length > 0;
}

async function columnExists(table: string, column: string): Promise<boolean> {
  const result = await db.execute(sql`SELECT 1 FROM information_schema.columns WHERE table_name = ${table} AND column_name = ${column}`);
  return result.rows.length > 0;
}

// Pass 39's guard: "any foreign key on this column", by the catalog's column
// list rather than a constraint name, so a fresh db:push database (which has
// the key under the name shared/schema.ts declares) and a migrated one agree.
async function foreignKeyExists(table: string, column: string): Promise<boolean> {
  const result = await db.execute(sql`
    SELECT 1
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
    WHERE c.contype = 'f' AND c.conrelid = ${table}::regclass AND a.attname = ${column}
  `);
  return result.rows.length > 0;
}

// Pass 40 (PLAN_ROADMAP_V2.md C6.1): the payment provider account, the
// provider customer mapping and the cards on file - PLAN_BILLING_V1.md §0.4
// (org-level credentials) and §1.2 (`payment_methods`, display fields plus
// tokens, never a card number). Idempotent, run on every boot AFTER
// bootstrapBillingProfiles (the pointer below lands on billing_profiles,
// whose shape that bootstrap owns) - the tables reference accounts and
// locations, which exist from db:push. org_id is NOT NULL from the first
// CREATE, the payments-bootstrap precedent, so none of the three joins
// TABLES_REQUIRING_ORG_ID; the foreign keys and indexes carry the names
// db:push gives them. Each CREATE / ADD prints once and is silent after.
//
// The secret key and the webhook signing secret are stored encrypted
// (server/integrations/payments/credentials.ts, env PAYMENT_CREDENTIALS_KEY);
// a boot without that variable warns every time, since the Settings card
// cannot save a provider until it is set - a configuration gap, not a
// migration, so the second boot's quiet is unaffected on a configured box.
export async function bootstrapPaymentMethods(): Promise<void> {
  if (!(await tableExists("payment_provider_accounts"))) {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS payment_provider_accounts (
        id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
        org_id varchar NOT NULL,
        provider text NOT NULL DEFAULT 'stripe',
        mode text NOT NULL DEFAULT 'test',
        publishable_key text,
        secret_key_encrypted text,
        secret_key_fingerprint text,
        webhook_secret_encrypted text,
        webhook_secret_fingerprint text,
        connected_account_id text,
        status text NOT NULL DEFAULT 'active',
        created_at timestamp NOT NULL DEFAULT now(),
        updated_at timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("[payment-methods-bootstrap] created table payment_provider_accounts");
  }
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS payment_provider_accounts_org_provider_uidx ON payment_provider_accounts (org_id, provider)`);
  // Pass 44 (C6.2d; decision 3c of Pass 43): the provider's Payment Method
  // Configuration id per card form - nullable, no backfill (null = the
  // provider account's default configuration).
  for (const column of ["pay_link_configuration_id", "process_card_configuration_id"]) {
    if (!(await columnExists("payment_provider_accounts", column))) {
      await db.execute(sql.raw(`ALTER TABLE payment_provider_accounts ADD COLUMN IF NOT EXISTS ${column} text`));
      console.log(`[payment-methods-bootstrap] added column payment_provider_accounts.${column}`);
    }
  }

  if (!(await tableExists("payment_provider_customers"))) {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS payment_provider_customers (
        id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
        org_id varchar NOT NULL,
        account_id varchar NOT NULL CONSTRAINT payment_provider_customers_account_id_accounts_id_fk REFERENCES accounts(id),
        provider text NOT NULL,
        mode text NOT NULL,
        provider_customer_id text NOT NULL,
        created_at timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("[payment-methods-bootstrap] created table payment_provider_customers");
  }
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS payment_provider_customers_account_provider_mode_uidx ON payment_provider_customers (org_id, account_id, provider, mode)`);

  if (!(await tableExists("payment_methods"))) {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS payment_methods (
        id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
        org_id varchar NOT NULL,
        account_id varchar NOT NULL CONSTRAINT payment_methods_account_id_accounts_id_fk REFERENCES accounts(id),
        location_id varchar CONSTRAINT payment_methods_location_id_locations_id_fk REFERENCES locations(id),
        provider text NOT NULL,
        provider_customer_id text NOT NULL,
        provider_payment_method_id text NOT NULL,
        type text NOT NULL DEFAULT 'card',
        brand text,
        last4 text NOT NULL,
        exp_month integer,
        exp_year integer,
        is_default boolean NOT NULL DEFAULT false,
        status text NOT NULL DEFAULT 'active',
        livemode boolean NOT NULL DEFAULT false,
        added_by_user_id varchar,
        added_by_label text,
        removed_at timestamp,
        removed_by_user_id varchar,
        removed_by_label text,
        created_at timestamp NOT NULL DEFAULT now(),
        updated_at timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("[payment-methods-bootstrap] created table payment_methods");
  }
  // Pass 40b (FB-025): the office's own name for a card ("Tenant") - display
  // only, nullable, no backfill. A database created by the CREATE above
  // before Pass 40b gains it here.
  if (!(await columnExists("payment_methods", "nickname"))) {
    await db.execute(sql`ALTER TABLE payment_methods ADD COLUMN IF NOT EXISTS nickname text`);
    console.log("[payment-methods-bootstrap] added column payment_methods.nickname");
  }
  // Pass 40c (FB-028): the name on the card, typed in the Add card dialog -
  // display only, nullable, no backfill (a card captured earlier has none).
  if (!(await columnExists("payment_methods", "cardholder_name"))) {
    await db.execute(sql`ALTER TABLE payment_methods ADD COLUMN IF NOT EXISTS cardholder_name text`);
    console.log("[payment-methods-bootstrap] added column payment_methods.cardholder_name");
  }
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS payment_methods_provider_method_uidx ON payment_methods (org_id, provider_payment_method_id)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS payment_methods_account_id_idx ON payment_methods (account_id)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS payment_methods_location_id_idx ON payment_methods (location_id)`);

  // The profile's pointer at one of its account's cards (V1 §1.2
  // defaultPaymentMethodId): null = the account's default card. The key is
  // named explicitly (shared/schema.ts foreignKey()) because db:push's
  // derived name would exceed Postgres's 63-character limit.
  if (!(await columnExists("billing_profiles", "default_payment_method_id"))) {
    await db.execute(sql`ALTER TABLE billing_profiles ADD COLUMN IF NOT EXISTS default_payment_method_id varchar`);
    console.log("[payment-methods-bootstrap] added column billing_profiles.default_payment_method_id");
  }
  if (!(await foreignKeyExists("billing_profiles", "default_payment_method_id"))) {
    const orphans = await db.execute(sql`
      SELECT count(*)::int AS n FROM billing_profiles bp
      WHERE bp.default_payment_method_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM payment_methods pm WHERE pm.id = bp.default_payment_method_id)
    `);
    const n = Number((orphans.rows[0] as { n: number } | undefined)?.n ?? 0);
    if (n > 0) {
      console.warn(`[payment-methods-bootstrap] NOT adding billing_profiles_default_payment_method_fk: ${n} billing_profiles row(s) name a payment_methods row that does not exist - fix them by hand and restart`);
    } else {
      await db.execute(sql`ALTER TABLE billing_profiles ADD CONSTRAINT billing_profiles_default_payment_method_fk FOREIGN KEY (default_payment_method_id) REFERENCES payment_methods (id)`);
      console.log("[payment-methods-bootstrap] added foreign key billing_profiles_default_payment_method_fk (billing_profiles.default_payment_method_id -> payment_methods.id)");
    }
  }
  await db.execute(sql`CREATE INDEX IF NOT EXISTS billing_profiles_default_payment_method_id_idx ON billing_profiles (default_payment_method_id)`);

  // Pass 41 (PLAN_ROADMAP_V2.md C6.2a): charging a card on file. Here rather
  // than in payments-bootstrap (which owns the payments table and runs
  // earlier) because the new column references payment_methods, created
  // above. Three nullable columns on payments - the card charged and why a
  // charge failed - and two tables: payment_provider_charges (the provider's
  // payment / refund ids, kept out of the payments row every ledger read and
  // audit snapshot returns whole) and payment_provider_events (the webhook
  // deliveries, deduplicated on the provider's event id).
  if (!(await columnExists("payments", "payment_method_id"))) {
    await db.execute(sql`ALTER TABLE payments ADD COLUMN IF NOT EXISTS payment_method_id varchar CONSTRAINT payments_payment_method_id_payment_methods_id_fk REFERENCES payment_methods(id)`);
    console.log("[payment-methods-bootstrap] added column payments.payment_method_id");
  }
  if (!(await columnExists("payments", "failure_code"))) {
    await db.execute(sql`ALTER TABLE payments ADD COLUMN IF NOT EXISTS failure_code text`);
    console.log("[payment-methods-bootstrap] added column payments.failure_code");
  }
  if (!(await columnExists("payments", "failure_message"))) {
    await db.execute(sql`ALTER TABLE payments ADD COLUMN IF NOT EXISTS failure_message text`);
    console.log("[payment-methods-bootstrap] added column payments.failure_message");
  }

  if (!(await tableExists("payment_provider_charges"))) {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS payment_provider_charges (
        id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
        org_id varchar NOT NULL,
        payment_id varchar NOT NULL CONSTRAINT payment_provider_charges_payment_id_payments_id_fk REFERENCES payments(id),
        invoice_id varchar CONSTRAINT payment_provider_charges_invoice_id_invoices_id_fk REFERENCES invoices(id),
        provider text NOT NULL,
        livemode boolean NOT NULL DEFAULT false,
        provider_payment_id text,
        provider_refund_id text,
        idempotency_key text NOT NULL,
        created_at timestamp NOT NULL DEFAULT now(),
        updated_at timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("[payment-methods-bootstrap] created table payment_provider_charges");
  }
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS payment_provider_charges_payment_uidx ON payment_provider_charges (payment_id)`);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS payment_provider_charges_idempotency_uidx ON payment_provider_charges (org_id, idempotency_key)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS payment_provider_charges_provider_payment_idx ON payment_provider_charges (provider, provider_payment_id)`);

  if (!(await tableExists("payment_provider_events"))) {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS payment_provider_events (
        id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
        org_id varchar NOT NULL,
        provider text NOT NULL,
        event_id text NOT NULL,
        event_type text NOT NULL,
        livemode boolean NOT NULL DEFAULT false,
        outcome text NOT NULL,
        note text,
        payment_id varchar CONSTRAINT payment_provider_events_payment_id_payments_id_fk REFERENCES payments(id),
        received_at timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("[payment-methods-bootstrap] created table payment_provider_events");
  }
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS payment_provider_events_provider_event_uidx ON payment_provider_events (provider, event_id)`);

  // Pass 45 (PLAN_ROADMAP_V2.md C6.2e): the provider's refund id, one row
  // per payment_refunds row the office sent to the provider (the table that
  // row lives in is created by payments-bootstrap, which runs earlier).
  // payment_provider_charges.provider_refund_id held the ONE refund a payment
  // could have before this pass: each is carried over to the refund row the
  // payments bootstrap wrote for that payment, once, and the old column is
  // no longer written.
  if (!(await tableExists("payment_provider_refunds"))) {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS payment_provider_refunds (
        id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
        org_id varchar NOT NULL,
        refund_id varchar NOT NULL CONSTRAINT payment_provider_refunds_refund_id_payment_refunds_id_fk REFERENCES payment_refunds(id),
        provider text NOT NULL,
        livemode boolean NOT NULL DEFAULT false,
        provider_refund_id text NOT NULL,
        created_at timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("[payment-methods-bootstrap] created table payment_provider_refunds");
  }
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS payment_provider_refunds_refund_uidx ON payment_provider_refunds (refund_id)`);
  const carried = await db.execute(sql`
    INSERT INTO payment_provider_refunds (org_id, refund_id, provider, livemode, provider_refund_id)
    SELECT c.org_id, r.id, c.provider, c.livemode, c.provider_refund_id
    FROM payment_provider_charges c
    JOIN payment_refunds r ON r.payment_id = c.payment_id AND r.status = 'COMPLETED'
    WHERE c.provider_refund_id IS NOT NULL
      AND (SELECT count(*) FROM payment_refunds r2 WHERE r2.payment_id = c.payment_id) = 1
      AND NOT EXISTS (SELECT 1 FROM payment_provider_refunds pr WHERE pr.refund_id = r.id)
  `);
  if (carried.rowCount) {
    console.log(`[payment-methods-bootstrap] carried ${carried.rowCount} provider refund id(s) from payment_provider_charges to payment_provider_refunds`);
  }

  // Pass 42 (PLAN_ROADMAP_V2.md C6.2b; FB-023): the foreign key of the
  // agreement's own card. The COLUMN is added by agreement-bootstrap.ts (it
  // owns the table, and bootstraps that run before this one select every
  // agreements column); the key waits for payment_methods, created above -
  // "any key on the column" by the catalog, under the name db:push derives,
  // an orphan printed and the key skipped (Pass 39's guard).
  if ((await columnExists("agreements", "payment_method_id")) && !(await foreignKeyExists("agreements", "payment_method_id"))) {
    const orphans = await db.execute(sql`
      SELECT count(*)::int AS n FROM agreements a
      WHERE a.payment_method_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM payment_methods pm WHERE pm.id = a.payment_method_id)
    `);
    const n = Number((orphans.rows[0] as { n: number } | undefined)?.n ?? 0);
    if (n > 0) {
      console.warn(`[payment-methods-bootstrap] NOT adding agreements_payment_method_id_payment_methods_id_fk: ${n} agreements row(s) name a payment_methods row that does not exist - fix them by hand and restart`);
    } else {
      await db.execute(sql`ALTER TABLE agreements ADD CONSTRAINT agreements_payment_method_id_payment_methods_id_fk FOREIGN KEY (payment_method_id) REFERENCES payment_methods (id)`);
      console.log("[payment-methods-bootstrap] added foreign key agreements_payment_method_id_payment_methods_id_fk (agreements.payment_method_id -> payment_methods.id)");
    }
  }
  await db.execute(sql`CREATE INDEX IF NOT EXISTS agreements_payment_method_id_idx ON agreements (payment_method_id)`);

  // Pass 51 (PLAN_ROADMAP_V2.md C6.6): the nightly auto-charge. The
  // cardholder's authorization on the card (five nullable columns, no
  // backfill - a card saved before this pass has none and is not charged by
  // the job); the run log, auto_charge_runs (org_id NOT NULL from the first
  // CREATE); and the run an attempt belongs to on payment_provider_charges,
  // its key named explicitly (db:push's derived name is over 63 characters).
  for (const [column, type] of [
    ["auto_charge_authorized_at", "timestamp"],
    ["auto_charge_authorized_by_user_id", "varchar"],
    ["auto_charge_authorized_by_label", "text"],
    ["auto_charge_authorization_method", "text"],
    ["auto_charge_authorization_note", "text"],
  ]) {
    if (!(await columnExists("payment_methods", column))) {
      await db.execute(sql.raw(`ALTER TABLE payment_methods ADD COLUMN IF NOT EXISTS ${column} ${type}`));
      console.log(`[payment-methods-bootstrap] added column payment_methods.${column}`);
    }
  }
  if (!(await tableExists("auto_charge_runs"))) {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS auto_charge_runs (
        id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
        org_id varchar NOT NULL,
        trigger text NOT NULL DEFAULT 'schedule',
        run_date date NOT NULL,
        provider text,
        livemode boolean NOT NULL DEFAULT false,
        started_by_user_id varchar,
        started_by_label text,
        queued integer NOT NULL DEFAULT 0,
        held jsonb NOT NULL DEFAULT '[]'::jsonb,
        note text,
        created_at timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("[payment-methods-bootstrap] created table auto_charge_runs");
  }
  await db.execute(sql`CREATE INDEX IF NOT EXISTS auto_charge_runs_org_created_idx ON auto_charge_runs (org_id, created_at)`);
  if (!(await columnExists("payment_provider_charges", "auto_charge_run_id"))) {
    await db.execute(sql`ALTER TABLE payment_provider_charges ADD COLUMN IF NOT EXISTS auto_charge_run_id varchar CONSTRAINT payment_provider_charges_auto_charge_run_fk REFERENCES auto_charge_runs(id)`);
    console.log("[payment-methods-bootstrap] added column payment_provider_charges.auto_charge_run_id");
  }
  await db.execute(sql`CREATE INDEX IF NOT EXISTS payment_provider_charges_invoice_id_idx ON payment_provider_charges (invoice_id)`);

  const keyProblem = describeCredentialsKeyProblem();
  if (keyProblem) {
    console.warn(`[payment-methods-bootstrap] ${PAYMENT_CREDENTIALS_KEY_ENV} is ${keyProblem}: Settings -> Payments cannot store a provider key until it is set in .env (PROJECT_MAP.md) and the server restarted`);
  }
}
