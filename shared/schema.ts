import { sql } from "drizzle-orm";
import { CONSTRUCTION_TYPES } from "./construction-type";
import { pgTable, text, varchar, integer, boolean, timestamp, decimal, jsonb, date, primaryKey, uniqueIndex, index, foreignKey, type AnyPgColumn } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";
import type { TechnicianSummary } from "./technicians";

export const customers = pgTable("customers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  companyName: text("company_name"),
  email: text("email"),
  phone: text("phone"),
  customerType: text("customer_type").notNull().default("residential"),
  status: text("status").notNull().default("active"),
  // Transitional legacy note field. Canonical notes now live in customer_notes at account scope.
  notes: text("notes"),
  tags: text("tags").array(),
  // `defaultBillingProfileId` was dropped in Pass 39 (C5.8): read by nothing,
  // written only from a request body. The account default is the
  // billing_profiles row with no location (canon §4).
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Transitional canonical grouping table for Phase 1 bootstrap.
// TODO(Phase2): remove legacyCustomerId after all reads/writes migrate off legacy customers.
export const accounts = pgTable("accounts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  primaryLocationId: varchar("primary_location_id"),
  status: text("status").notNull().default("active"),
  // Transitional legacy mapping for compatibility reads.
  legacyCustomerId: varchar("legacy_customer_id").unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const contacts = pgTable("contacts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  customerId: varchar("customer_id").notNull().references(() => customers.id),
  locationId: varchar("location_id").references(() => locations.id),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email"),
  phone: text("phone"),
  phoneType: text("phone_type"),
  role: text("role"),
  isPrimary: boolean("is_primary").default(false),
});

export const locations = pgTable("locations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  customerId: varchar("customer_id").notNull().references(() => customers.id),
  // Transitional nullable field for additive rollout. Bootstrap + write paths backfill/populate this.
  // TODO(Phase2): make accountId non-null once data and writes are fully canonicalized.
  accountId: varchar("account_id").references(() => accounts.id),
  name: text("name").notNull(),
  address: text("address").notNull(),
  city: text("city").notNull(),
  state: text("state").notNull(),
  zip: text("zip").notNull(),
  isPrimary: boolean("is_primary").default(false),
  propertyType: text("property_type").default("residential"),
  squareFootage: integer("square_footage"),
  constructionType: text("construction_type"), // slab | pier_and_beam | partial; null = not recorded (Pass 59, FB-041)
  lotSize: text("lot_size"),
  gateCode: text("gate_code"),
  // Transitional legacy note field. Canonical notes now live in customer_notes at location scope.
  notes: text("notes"),
  // `billingProfileId` (the legacy reverse pointer onto billing_profiles) was
  // dropped in Pass 39 (C5.8); billing_profiles.location_id is the one pointer.
  source: text("source"),
});

// Pass 40 (PLAN_ROADMAP_V2.md C6.1; PLAN_BILLING_V1.md §0.4): the org's
// payment provider account - the credentials the provider adapter is built
// from, per org, never a process-wide key. One row per (org, provider); the
// secret key and the webhook signing secret are stored ENCRYPTED
// (server/integrations/payments/credentials.ts, env PAYMENT_CREDENTIALS_KEY)
// beside a short fingerprint so a rotation shows in the audit diff; the row
// is written only by Settings -> Payments (MANAGE_SETTINGS) and no read
// answers more than configured / mode / publishable key / connected account
// (shared/payment-methods.ts PaymentProviderAccountSummary). `mode` is the
// org's explicit test | live; `connectedAccountId` is the Stripe Connect
// account the requests act as (null = the org's own account) - the platform
// model later is a data change here, not a refactor. A disconnect clears
// the secrets and sets `inactive`; the row is never deleted. Created by
// server/payment-methods-bootstrap.ts with org_id NOT NULL from day one.
export const paymentProviderAccounts = pgTable("payment_provider_accounts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  provider: text("provider").notNull().default("stripe"), // stripe (fake on a dev boot that allows it)
  mode: text("mode").notNull().default("test"), // test | live
  publishableKey: text("publishable_key"),
  secretKeyEncrypted: text("secret_key_encrypted"),
  secretKeyFingerprint: text("secret_key_fingerprint"),
  webhookSecretEncrypted: text("webhook_secret_encrypted"),
  webhookSecretFingerprint: text("webhook_secret_fingerprint"),
  connectedAccountId: text("connected_account_id"),
  // Pass 44 (C6.2d; the owner's decision 3c of Pass 43): the provider's own
  // Payment Method Configuration per card form - which methods the form
  // offers is decided in the provider's dashboard under that id, nothing is
  // hidden or forced in code. Null = the account's default configuration.
  // Not a secret (the browser's form is mounted with it).
  payLinkConfigurationId: text("pay_link_configuration_id"),
  processCardConfigurationId: text("process_card_configuration_id"),
  status: text("status").notNull().default("active"), // active | inactive
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  orgProvider: uniqueIndex("payment_provider_accounts_org_provider_uidx").on(table.orgId, table.provider),
}));

// Pass 40 (C6.1): one provider Customer per PestFlow ACCOUNT, per provider
// and mode (a test-mode customer is not a live one), so a second card reuses
// it and every card of the account sits under one customer at the provider.
// Written once by the first SetupIntent; the provider id never reaches a
// read.
export const paymentProviderCustomers = pgTable("payment_provider_customers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  accountId: varchar("account_id").notNull().references(() => accounts.id),
  provider: text("provider").notNull(),
  mode: text("mode").notNull(), // test | live
  providerCustomerId: text("provider_customer_id").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  accountProviderMode: uniqueIndex("payment_provider_customers_account_provider_mode_uidx").on(table.orgId, table.accountId, table.provider, table.mode),
}));

// Pass 40 (C6.1; PLAN_BILLING_V1.md §1.2, B18): the card on file - the
// tokenized instrument. Belongs to the ACCOUNT (a profile picks one through
// billing_profiles.defaultPaymentMethodId; the account's `isDefault` card is
// what a profile with no pointer resolves to); `locationId` is a note of
// where it was added, never a scope. The row carries the provider's tokens
// (`providerCustomerId`, `providerPaymentMethodId`) and DISPLAY fields only
// (brand, last4, expiry): no card number, CVV or bank credential ever
// touches PestFlow - the client mounts the provider's own form (PCI SAQ-A).
// The tokens never leave storage: every read answers
// StoredPaymentMethodSummary (shared/payment-methods.ts) and the audit
// snapshot is the display fields. `status` removed = detached at the
// provider, the row kept (never deleted); `livemode` says which mode's card
// it is. The row type is StoredPaymentMethod, never PaymentMethod
// (shared/payments.ts owns that name for the ledger's instrument enum).
export const paymentMethods = pgTable("payment_methods", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  accountId: varchar("account_id").notNull().references(() => accounts.id),
  locationId: varchar("location_id").references(() => locations.id),
  provider: text("provider").notNull(),
  providerCustomerId: text("provider_customer_id").notNull(),
  providerPaymentMethodId: text("provider_payment_method_id").notNull(),
  type: text("type").notNull().default("card"), // card | ach (ach is a later pass)
  brand: text("brand"),
  last4: text("last4").notNull(),
  expMonth: integer("exp_month"),
  expYear: integer("exp_year"),
  isDefault: boolean("is_default").notNull().default(false),
  status: text("status").notNull().default("active"), // active | removed
  livemode: boolean("livemode").notNull().default(false),
  nickname: text("nickname"), // Pass 40b (FB-025): the office's name for the card; display only
  cardholderName: text("cardholder_name"), // Pass 40c (FB-028): the name on the card, as typed at capture and sent to the provider; display only
  // Pass 51 (C6.6, decision 4): the cardholder's authorization for charges
  // nobody confirms - when it was recorded, by whom, how it was given
  // (shared/payment-methods.ts AUTO_CHARGE_AUTHORIZATION_METHODS). All null =
  // none on record: the nightly job does not charge the card. Withdrawing
  // clears them (the audit trail keeps what was there).
  autoChargeAuthorizedAt: timestamp("auto_charge_authorized_at"),
  autoChargeAuthorizedByUserId: varchar("auto_charge_authorized_by_user_id"),
  autoChargeAuthorizedByLabel: text("auto_charge_authorized_by_label"),
  autoChargeAuthorizationMethod: text("auto_charge_authorization_method"),
  autoChargeAuthorizationNote: text("auto_charge_authorization_note"),
  addedByUserId: varchar("added_by_user_id"),
  addedByLabel: text("added_by_label"),
  removedAt: timestamp("removed_at"),
  removedByUserId: varchar("removed_by_user_id"),
  removedByLabel: text("removed_by_label"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  providerMethod: uniqueIndex("payment_methods_provider_method_uidx").on(table.orgId, table.providerPaymentMethodId),
  accountIdx: index("payment_methods_account_id_idx").on(table.accountId),
  locationIdx: index("payment_methods_location_id_idx").on(table.locationId),
}));

// Org-level reusable presets, Settings-configurable (same shape as
// ServiceType/TargetPest). A billing_profiles instance may optionally be
// created from one of these; the template itself never bills anything.
export const billingProfileTemplates = pgTable("billing_profile_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  billingType: text("billing_type").notNull().default("invoice_terms"), // card | ach | invoice_terms | cash | check
  defaultInvoiceTerms: text("default_invoice_terms"),
  sortOrder: integer("sort_order"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Billing information used by a Location, or inherited from the Account
// context when locationId is null. Per CANONICAL_DOMAIN_RULES_V1.md §4: the
// account provides the default billing behavior (its active row with
// locationId null, isDefault first), every location inherits it, and a
// location may override with its own row here (locationId = that location)
// - see resolveBillingProfileForLocation in storage.ts. `locationId` is the
// one pointer (Pass 34, C5.2); the two legacy pointers that shadowed it,
// `locations.billingProfileId` and `customers.defaultBillingProfileId`, were
// dropped in Pass 39 (C5.8). The three foreign keys declared here exist on a
// db:push database from creation and are added to an established one by
// server/billing-profile-bootstrap.ts under the same names (Pass 39).
// `cardOnFileToken` / `achToken` / `lastFour` are LEGACY and unread: Pass 40
// (C6.1) put the card on file in its own table (payment_methods above - an
// account can hold several, and this row is whole-row-snapshotted into
// audit_logs and returned by two open GETs), so no screen or route reads or
// writes them (the dev DB's one `lastFour` is seed data with no token behind
// it); a later hygiene pass drops them. `defaultPaymentMethodId` (Pass 40) is
// the profile's pointer at one of its account's ACTIVE cards - null = the
// account's default card - checked by assertBillingProfileRulesTx (400
// BILLING_PROFILE_PAYMENT_METHOD_UNKNOWN) and cleared when the card is
// removed; the key is named explicitly because db:push's derived name would
// exceed Postgres's 63 characters (the bootstrap uses the same name).
export const billingProfiles = pgTable("billing_profiles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  accountId: varchar("account_id").notNull().references(() => accounts.id),
  locationId: varchar("location_id").references(() => locations.id),
  templateId: varchar("template_id").references(() => billingProfileTemplates.id),
  label: text("label").notNull(),
  billingType: text("billing_type").notNull().default("invoice_terms"), // card | ach | invoice_terms | cash | check
  billingName: text("billing_name"),
  billingAddress: text("billing_address"),
  // Pass 46 (PLAN_ROADMAP_V2.md C6.3; PLAN_BILLING_V1.md's `billingEmail?`
  // override, built here): where this profile's invoices are emailed. Null =
  // the primary contact of the location the profile bills (shared/email.ts).
  billingEmail: text("billing_email"),
  cardOnFileToken: text("card_on_file_token"),
  achToken: text("ach_token"),
  invoiceTerms: text("invoice_terms"),
  lastFour: text("last_four"),
  defaultPaymentMethodId: varchar("default_payment_method_id"),
  // Pass 42 (PLAN_ROADMAP_V2.md C6.2b, B19): the office's standing instruction
  // to charge this profile's card for its invoices. Frozen into each invoice's
  // billingProfileSnapshot at issue; it only makes an invoice ELIGIBLE for the
  // batch charge prompt - nothing is charged without that confirmation.
  autoChargeOnFile: boolean("auto_charge_on_file").notNull().default(false),
  isDefault: boolean("is_default").notNull().default(false),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  defaultPaymentMethod: foreignKey({ name: "billing_profiles_default_payment_method_fk", columns: [table.defaultPaymentMethodId], foreignColumns: [paymentMethods.id] }),
  defaultPaymentMethodIdx: index("billing_profiles_default_payment_method_id_idx").on(table.defaultPaymentMethodId),
}));

export const customerNotes = pgTable("customer_notes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  accountId: varchar("account_id").references(() => accounts.id),
  // Transitional legacy ownership field kept only for migration safety.
  customerId: varchar("customer_id").references(() => customers.id),
  locationId: varchar("location_id").references(() => locations.id),
  scope: text("scope").notNull().default("ACCOUNT"),
  pinned: boolean("pinned").default(false),
  body: text("body").notNull(),
  // Legacy/freeform label snapshot retained for historical attribution compatibility.
  createdBy: text("created_by"),
  createdByUserId: varchar("created_by_user_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedByUserId: varchar("updated_by_user_id"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const noteRevisions = pgTable("note_revisions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  noteId: varchar("note_id").notNull().references(() => customerNotes.id),
  revisionNumber: integer("revision_number").notNull(),
  scope: text("scope").notNull(),
  accountId: varchar("account_id").references(() => accounts.id),
  locationId: varchar("location_id").references(() => locations.id),
  body: text("body").notNull(),
  changeType: text("change_type").notNull(),
  actorUserId: varchar("actor_user_id"),
  actorLabel: text("actor_label"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const serviceTypes = pgTable("service_types", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  defaultPriceCents: integer("default_price_cents"),
  estimatedDuration: integer("estimated_duration"),
  // Free text - the display grouping ("General / Termite / Rodent /
  // Commercial"), edited as a text input in Settings. NOT the canon §10
  // "category": that is workKind below (Pass 24), a new column so this one
  // keeps meaning what it always meant. Kept free text by decision (Pass 39,
  // C5.8): the Pass 35 agreement types name a PROGRAM (Pest control /
  // Termite / Mosquito / ...), this names a service offering's shelf (Rodent
  // and Commercial have no program) - Termite is the one overlap, and no
  // filter, grouping or report reads it.
  category: text("category"),
  opportunityLeadDays: integer("opportunity_lead_days"),
  opportunityLabel: text("opportunity_label"),
  // Pass 24 (PLAN_ROADMAP_V2.md C3.7; canon §10): the type's default WORK
  // KIND - SERVICE (billable) | PRODUCTION (an agreement's scheduled visit) |
  // CALLBACK (answers an earlier service; $0 unless priced, no production).
  // shared/service-kind.ts is the vocabulary. Every instance (services.workKind)
  // defaults from this and may be overridden per instance, the price's shape.
  // Existing rows were defaulted to SERVICE by the Pass 24 migration
  // (service-scheduling-bootstrap); the office sets the rest in Settings.
  workKind: text("work_kind").notNull().default("SERVICE"),
  // Pass 64 (owner, 2027-01-01): which measurement a ticket of this type is asked for (shared/pesticide-record.ts
  // TREATMENT_MEASUREMENTS). AUTO is linear feet on termite work and square feet on a pretreatment.
  treatmentMeasurement: text("treatment_measurement").notNull().default("AUTO"),
});

// Pass 38 (PLAN_ROADMAP_V2.md C5.7; Part E answer 2): the `technicians` table
// is GONE. A technician is a `users` row whose `technicianStatus` is set
// (shared/technicians.ts holds the vocabulary and the `TechnicianSummary`
// projection GET /api/technicians still answers); every column that named a
// technician - services / appointments / service_records / the preferences /
// the crew - references users(id) now, and the migration
// (server/technician-users-bootstrap.ts) minted a users row per unlinked
// technician under the SAME id, so none of those rows moved.

export const services = pgTable("services", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  customerId: varchar("customer_id").notNull().references(() => customers.id),
  locationId: varchar("location_id").notNull().references(() => locations.id),
  appointmentId: varchar("appointment_id").references(() => appointments.id),
  // Pass 27 (PLAN_ROADMAP_V2.md C4.2): the placement this service was last
  // taken off by a cancel / reschedule disposition, set on every service the
  // disposition touches and never cleared. appointmentId is nulled on a
  // requeue, and appointments.serviceId names only one representative
  // service, so without this a sibling on a multi-service visit could not
  // say which appointment it came back from. The location's Services tab
  // reads it to tell Rescheduling (a pending service whose last appointment
  // was CANCELED with rescheduleRequested) from Pending scheduling. Written
  // by the disposition only - insertServiceSchema omits it.
  lastAppointmentId: varchar("last_appointment_id").references(() => appointments.id),
  agreementId: varchar("agreement_id"),
  serviceTypeId: varchar("service_type_id").references(() => serviceTypes.id),
  dueDate: date("due_date"),
  generatedForDate: date("generated_for_date"),
  serviceWindowStart: date("service_window_start"),
  serviceWindowEnd: date("service_window_end"),
  timeWindow: text("time_window"),
  expectedDurationMinutes: integer("expected_duration_minutes"),
  priceCents: integer("price_cents"),
  status: text("status").notNull().default("PENDING_SCHEDULING"),
  // Pass 38 (C5.7): a users FK - a technician is a user (shared/technicians.ts).
  assignedTechnicianId: varchar("assigned_technician_id").references(() => users.id),
  source: text("source").notNull().default("MANUAL"),
  schedulingMode: text("scheduling_mode"),
  notes: text("notes"),
  // Pass 24 (PLAN_ROADMAP_V2.md C3.7; canon §10): what this WORK is -
  // SERVICE | PRODUCTION | CALLBACK (shared/service-kind.ts), defaulted from
  // the type on every creation path (the customer screen's form, the
  // dispatch board's prefill, agreement generation, an opportunity's
  // conversion, the seed) and overridable per instance under the price's
  // permissions (ADJUST_PRICE_NON_AGREEMENT / ADJUST_PRICE_AGREEMENT), frozen
  // once the ticket is finalized or the visit invoiced, every change audited
  // as `work_kind_changed`. The production ledger's basis and the visit
  // invoice's $0 decision read THIS, never a slot counter: a CALLBACK is
  // basis CALLBACK $0 and an AGREEMENT_COVERED "warranty callback - no charge"
  // line unless a price is stamped, whatever the agreement's plan. Rows from
  // before Pass 24 carry SERVICE (the migration copied each type's default).
  workKind: text("work_kind").notNull().default("SERVICE"),
  // The Service this callback ANSWERS - required when workKind is CALLBACK,
  // refused otherwise, at the same location, COMPLETED and not itself a
  // callback (so the callback rate per original service is one group-by).
  // Chosen where the callback is created; the queue, the dispatch sheet and
  // the Service Details show it as "Answers <type> on <date>".
  answersServiceId: varchar("answers_service_id").references((): AnyPgColumn => services.id),
  // Pass 29 (PLAN_ROADMAP_V2.md C4.3b; B13; Part E answer 7): a service a
  // technician adds to a visit from the field (POST /api/appointments/:id/
  // services with origin FIELD) is stamped with the SESSION USER who added it
  // - a users FK, never the technician picker - and stays "flagged for office
  // review" until the office marks it reviewed (POST /api/services/:id/
  // field-review, FINALIZE_TICKET). One column carries two facts: who may
  // edit its instructions in the field (that user, and nobody else with the
  // technician role) and that the office owes it a look. Never cleared. The
  // review stamp is the ticket's flaggedAt / flaggedByUserId / flaggedByLabel
  // shape. Server-written only - insertServiceSchema omits all four.
  addedInFieldByUserId: varchar("added_in_field_by_user_id").references(() => users.id),
  fieldReviewedAt: timestamp("field_reviewed_at"),
  fieldReviewedByUserId: varchar("field_reviewed_by_user_id").references(() => users.id),
  fieldReviewedByLabel: text("field_reviewed_by_label"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const appointments = pgTable("appointments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  customerId: varchar("customer_id").notNull().references(() => customers.id),
  locationId: varchar("location_id").references(() => locations.id),
  serviceId: varchar("service_id"),
  agreementId: varchar("agreement_id"),
  serviceTypeId: varchar("service_type_id").references(() => serviceTypes.id),
  // Pass 38 (C5.7): a users FK - a technician is a user (shared/technicians.ts).
  assignedTechnicianId: varchar("assigned_technician_id").references(() => users.id),
  source: text("source").notNull().default("MANUAL"),
  generatedForDate: date("generated_for_date"),
  scheduledDate: timestamp("scheduled_date").notNull(),
  scheduledEndDate: timestamp("scheduled_end_date"),
  timeInAt: timestamp("time_in_at"),
  timeOutAt: timestamp("time_out_at"),
  durationMinutes: integer("duration_minutes"),
  timeInLat: decimal("time_in_lat", { precision: 10, scale: 7 }),
  timeInLng: decimal("time_in_lng", { precision: 10, scale: 7 }),
  timeOutLat: decimal("time_out_lat", { precision: 10, scale: 7 }),
  timeOutLng: decimal("time_out_lng", { precision: 10, scale: 7 }),
  // SCHEDULED | IN_PROGRESS | COMPLETED | CANCELED - enforced by
  // appointmentStatusSchema in routes.ts. Note the single-L CANCELED here is
  // deliberate and does NOT match services.status's CANCELLED; the cross-table
  // sync sites in storage.ts translate between the two vocabularies.
  status: text("status").notNull().default("SCHEDULED"),
  cancelReason: text("cancel_reason"),
  cancelNotes: text("cancel_notes"),
  cancelRequestedAt: timestamp("cancel_requested_at"),
  cancelRequestedByLabel: text("cancel_requested_by_label"),
  rescheduleRequested: boolean("reschedule_requested").notNull().default(false),
  rescheduleRequestedAt: timestamp("reschedule_requested_at"),
  lockTime: boolean("lock_time").notNull().default(false),
  lockTechnician: boolean("lock_technician").notNull().default(false),
  assignedTo: text("assigned_to"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Org-level reusable charge-schedule presets, Settings-configurable - same
// shape as agreementCancellationPolicies: this table IS the referenced/
// snapshotted entity, there is no separate "instance" table. Per
// PLAN_BILLING_V1.md §1.2: Billing Plan = when/how much/what's due up
// front, attached to the thing being sold (Agreement / Service Type) - not
// to be confused with Billing Profile (who pays, how - attached to the
// payer/Account). The actual charge-emitting engine that reads this is
// Phase 1 unit 12 (nightly billing run); this table + the snapshot on
// agreements is only the foundation.
export const billingPlans = pgTable("billing_plans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),

  chargeTrigger: text("charge_trigger").notNull().default("ON_SCHEDULE"), // ON_SERVICE_COMPLETION | ON_SCHEDULE | ON_AGREEMENT_START
  billingMode: text("billing_mode").notNull().default("RECURRING_INTERVAL"), // PER_SERVICE | RECURRING_INTERVAL | PREPAID_TERM | INSTALLMENT
  intervalUnit: text("interval_unit"), // DAY | WEEK | MONTH | QUARTER | YEAR
  intervalCount: integer("interval_count"),
  installmentCount: integer("installment_count"),

  anchorMode: text("anchor_mode").notNull().default("SIGNUP_DATE"), // SIGNUP_DATE | CALENDAR_DAY | CUSTOM
  anchorDay: integer("anchor_day"),
  prorationRule: text("proration_rule").notNull().default("NONE"), // NONE | DAILY | FIRST_PERIOD_FULL

  // The initial charge itself (type, amount, who may collect) is NOT here -
  // it is a term of one sale and lives on agreements / agreement_templates
  // (PLAN_BILLING_V1_1.md D4, owner correction; shared/initial-charge.ts).
  // What stays is how that charge interacts with this plan's cadence: does
  // the up-front money buy period 1. The moved columns were dropped by
  // agreement-bootstrap.ts, as was `field_addable_surcharge` in Pass 23
  // (C3.6): whether the technician may add a surcharge in the field is the
  // agreement template's toggle (agreementTemplates.fieldSurchargeAllowed),
  // never a plan's - a plan is shared by every agreement on it and had no
  // reader for the flag. Snapshots written before Pass 23 keep the old key
  // as frozen history; nothing reads it.
  initialChargeCoversFirstPeriod: boolean("initial_charge_covers_first_period").notNull().default(false),

  sortOrder: integer("sort_order"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const agreementCancellationPolicies = pgTable("agreement_cancellation_policies", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  cancellationFeeType: text("cancellation_fee_type").notNull().default("NONE"),
  cancellationFeeAmountCents: integer("cancellation_fee_amount_cents"),
  noticeDays: integer("notice_days").notNull().default(0),
  effectiveDateMode: text("effective_date_mode").notNull().default("IMMEDIATE"),
  cancelPendingServicesDefault: boolean("cancel_pending_services_default").notNull().default(true),
  cancelScheduledAppointmentsDefault: boolean("cancel_scheduled_appointments_default").notNull().default(false),
  closeOpenOpportunitiesDefault: boolean("close_open_opportunities_default").notNull().default(false),
  createRetentionOpportunityDefault: boolean("create_retention_opportunity_default").notNull().default(false),
  defaultRetentionFollowUpDays: integer("default_retention_follow_up_days"),
  allowManagerOverride: boolean("allow_manager_override").notNull().default(false),
  requiresOverrideReason: boolean("requires_override_reason").notNull().default(false),
  termsSummary: text("terms_summary"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const agreements = pgTable("agreements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  customerId: varchar("customer_id").notNull().references(() => customers.id),
  locationId: varchar("location_id").notNull().references(() => locations.id),
  agreementTemplateId: varchar("agreement_template_id"),
  cancellationPolicyId: varchar("cancellation_policy_id").references(() => agreementCancellationPolicies.id),
  cancellationPolicySnapshot: jsonb("cancellation_policy_snapshot"),
  // Every Agreement carries a Billing Plan (PLAN_ROADMAP_V2.md C2.2, Pass
  // 12): NOT NULL, and the one mechanism deciding how and when the agreement
  // is charged (canon §13). The 11 plan-less rows that predated the
  // constraint were attached to "Monthly Recurring" by agreement-bootstrap.ts
  // on the owner's answer of 2026-09-19, each row's effect printed at boot.
  billingPlanId: varchar("billing_plan_id").notNull().references(() => billingPlans.id),
  billingPlanSnapshot: jsonb("billing_plan_snapshot"),
  initialAppointmentId: varchar("initial_appointment_id").references(() => appointments.id),
  startDateSource: text("start_date_source").notNull().default("MANUAL"),
  agreementName: text("agreement_name").notNull(),
  status: text("status").notNull().default("ACTIVE"),
  // Pass 35 (PLAN_ROADMAP_V2.md C5.3; B8 / D8): the KEY of one of the org's
  // agreement_types (shared/agreement-types.ts) - "what kind of program"
  // (pest control, termite, mosquito...), never the structure, which the
  // Billing Plan and expectedServiceCount express. Nullable: the dropdown
  // offers "None". Free text before Pass 35; the agreement bootstrap turned
  // each distinct value into an entry the office can rename or merge and
  // rewrote the rows to the key. Validated against the ACTIVE list by the
  // storage writers (assertActiveAgreementTypeTx), not by a fixed enum.
  agreementType: text("agreement_type"),
  startDate: date("start_date").notNull(),
  // The term and the service recurrence share one unit vocabulary, DAY |
  // WEEK | MONTH | QUARTER | YEAR (shared/agreement-types.ts AGREEMENT_UNITS;
  // the same five billingPlans.intervalUnit offers). CUSTOM, which had
  // always meant days, was rewritten to DAY with the same interval by the
  // Pass 35 bootstrap and is refused by the routes since.
  termUnit: text("term_unit").notNull().default("YEAR"),
  termInterval: integer("term_interval").notNull().default(1),
  renewalDate: date("renewal_date"),
  nextServiceDate: date("next_service_date").notNull(),
  // How and when this agreement is billed is its Billing Plan (billingPlanId
  // + billingPlanSnapshot) and nothing else. The free-text billing_frequency
  // column that predated plans was dropped by PLAN_BILLING_V1_1.md D9
  // (server/agreement-bootstrap.ts).
  priceCents: integer("price_cents"),
  // The initial charge owed at agreement start - a term of THIS sale, derived
  // from THIS contract price, so it belongs here and not on the shared Billing
  // Plan (PLAN_BILLING_V1_1.md D4, owner correction). Vocabulary, invariants
  // and the amount resolver are in shared/initial-charge.ts:
  //   type            null = no initial charge | DOWN_PAYMENT (CLEANOUT_SURCHARGE and
  //                   PREPAY_FULL left in Pass 23, C3.6: a cleanout surcharge is a
  //                   ticket line - serviceRecords.surchargeCents - and paid-in-full
  //                   is a PREPAID_TERM billing plan)
  //   amountMode      FLAT (initialChargeCents) | PERCENT_OF_PRICE (initialChargePercentBasisPoints of priceCents)
  //   collectedBy     who MAY collect - null = either role | OFFICE_AT_SIGNING | TECH_AT_FIRST_SERVICE.
  //                   A permission, not a record of who did, and since Pass 23 it
  //                   infers no credit: the SURCHARGE production credit keys off
  //                   the recorded ticket line.
  initialChargeType: text("initial_charge_type"),
  initialChargeAmountMode: text("initial_charge_amount_mode"),
  initialChargeCents: integer("initial_charge_cents"),
  initialChargePercentBasisPoints: integer("initial_charge_percent_basis_points"),
  initialChargeCollectedBy: text("initial_charge_collected_by"),
  // D4 owner review (2026-09-13): a down payment counts toward the contract
  // price by default ($400 agreement, $100 down, $300 remains); this is the
  // explicit exception. See resolveRemainingContractPriceCents().
  initialChargeInAdditionToPrice: boolean("initial_charge_in_addition_to_price").notNull().default(false),
  // Snapshotted once at creation from term x recurrence (see
  // computeExpectedServiceCount in storage.ts) and never recomputed on
  // update, so a later term/frequency edit can't retroactively change the
  // production value of services already performed. Production value is
  // computed at read time as priceCents / expectedServiceCount - see
  // shared/production-value.ts.
  expectedServiceCount: integer("expected_service_count"),
  // When the agreement's Billing Plan (chargeTrigger = ON_SCHEDULE) next owes
  // a charge - independent of nextServiceDate, since billing cadence and
  // service cadence are different concepts (PLAN_BILLING_V1.md §1.2: "a
  // quarterly pest agreement is billed monthly"). Null for agreements with
  // no billing plan, or one that isn't schedule-driven. Advanced by the
  // nightly billing run (server/jobs/billing-run.ts) after each charge; set
  // to null once the term is exhausted or a one-time PREPAID_TERM charge
  // has fired.
  nextBillingDate: date("next_billing_date"),
  recurrenceUnit: text("recurrence_unit").notNull().default("MONTH"),
  recurrenceInterval: integer("recurrence_interval").notNull().default(1),
  generationLeadDays: integer("generation_lead_days").notNull().default(14),
  serviceWindowDays: integer("service_window_days"),
  schedulingMode: text("scheduling_mode").notNull().default("MANUAL"),
  serviceTypeId: varchar("service_type_id").references(() => serviceTypes.id),
  serviceTemplateName: text("service_template_name"),
  defaultDurationMinutes: integer("default_duration_minutes"),
  serviceInstructions: text("service_instructions"),
  contractUrl: text("contract_url"),
  contractUploadedAt: timestamp("contract_uploaded_at"),
  contractSignedAt: timestamp("contract_signed_at"),
  notes: text("notes"),
  cancelledAt: timestamp("cancelled_at"),
  cancellationReason: text("cancellation_reason"),
  cancellationNotes: text("cancellation_notes"),
  cancellationEffectiveDate: date("cancellation_effective_date"),
  cancellationFeeType: text("cancellation_fee_type"),
  cancellationFeeAmountCents: integer("cancellation_fee_amount_cents"),
  cancellationOverrideApplied: boolean("cancellation_override_applied").notNull().default(false),
  cancellationOverrideReason: text("cancellation_override_reason"),
  cancellationOverrideByUserId: varchar("cancellation_override_by_user_id"),
  cancellationOverrideByLabel: text("cancellation_override_by_label"),
  cancellationOverrideAt: timestamp("cancellation_override_at"),
  // Sale attribution (PLAN_ROADMAP_V2.md C2.2, Pass 12; the compensation
  // entry in CURRENT_FOCUS.md): who SOLD this agreement - comp basis that
  // cannot be reconstructed later, and the payee COMMISSION_ON_NEW_AGREEMENT
  // will resolve (Phase 7). A users FK (owner: one identity table for
  // everyone - since Pass 38 / C5.7 a technician IS a users row, so sale and
  // production credit meet on one id). Defaults to the session user at creation; any other value, at
  // creation or later, needs ASSIGN_SALE_CREDIT (manager+) and a change is
  // recorded in audit_logs as an `update` on the agreement. Null on the
  // rows sold before this pass - "not recorded", never guessed from
  // createdByUserId. Template propagation never touches it.
  soldByUserId: varchar("sold_by_user_id").references(() => users.id),
  // Pass 42 (PLAN_ROADMAP_V2.md C6.2b; OWNER_FEEDBACK FB-023): the card THIS
  // agreement's invoices are charged to - one of the ACTIVE cards of the
  // agreement location's account (400 AGREEMENT_PAYMENT_METHOD_UNKNOWN
  // otherwise), ahead of the billing profile's card. A pointer only: the
  // invoice's Bill To still comes from the location's billing profile. Naming
  // a card is itself the auto-charge instruction for the agreement's invoices
  // (shared/auto-charge.ts). Null = the billing profile's card. Cleared when
  // the card is removed; never put back by a History revert; never from a
  // template.
  paymentMethodId: varchar("payment_method_id").references(() => paymentMethods.id),
  createdByUserId: varchar("created_by_user_id"),
  updatedByUserId: varchar("updated_by_user_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const agreementTemplates =pgTable("agreement_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  cancellationPolicyId: varchar("cancellation_policy_id").references(() => agreementCancellationPolicies.id),
  billingPlanId: varchar("billing_plan_id").references(() => billingPlans.id),
  // Pass 35 (C5.3): the key of an agreement_types row, nullable, copied onto
  // an agreement once at creation (buildAgreementInsertFromTemplate) - see
  // agreements.agreementType. The unit defaults below share agreements'
  // DAY | WEEK | MONTH | QUARTER | YEAR vocabulary.
  defaultAgreementType: text("default_agreement_type"),
  // The template's billing default is billingPlanId alone; the free-text
  // default_billing_frequency column was dropped by D9 (see agreements).
  defaultTermUnit: text("default_term_unit").notNull().default("YEAR"),
  defaultTermInterval: integer("default_term_interval").notNull().default(1),
  defaultRecurrenceUnit: text("default_recurrence_unit").notNull().default("MONTH"),
  defaultRecurrenceInterval: integer("default_recurrence_interval").notNull().default(1),
  defaultGenerationLeadDays: integer("default_generation_lead_days").notNull().default(14),
  defaultServiceWindowDays: integer("default_service_window_days"),
  defaultSchedulingMode: text("default_scheduling_mode").notNull().default("MANUAL"),
  defaultServiceTypeId: varchar("default_service_type_id").references(() => serviceTypes.id),
  defaultServiceTemplateName: text("default_service_template_name"),
  defaultDurationMinutes: integer("default_duration_minutes"),
  defaultPriceCents: integer("default_price_cents"),
  // Template default for the agreement's initial charge block - same
  // vocabulary as agreements.initialCharge* (shared/initial-charge.ts), same
  // defaultPriceCents -> priceCents propagation shape.
  defaultInitialChargeType: text("default_initial_charge_type"),
  defaultInitialChargeAmountMode: text("default_initial_charge_amount_mode"),
  defaultInitialChargeCents: integer("default_initial_charge_cents"),
  defaultInitialChargePercentBasisPoints: integer("default_initial_charge_percent_basis_points"),
  defaultInitialChargeCollectedBy: text("default_initial_charge_collected_by"),
  defaultInitialChargeInAdditionToPrice: boolean("default_initial_charge_in_addition_to_price").notNull().default(false),
  // Pass 23 (PLAN_ROADMAP_V2.md C3.6; owner, 2026-09-13): may the technician
  // add a surcharge on the ticket of a service under an agreement made from
  // this template? The template holds only this allow / reject toggle - the
  // surcharge itself is never a template default, it is charged at the visit
  // for what scheduling could not see (shared/field-surcharge.ts). Moved
  // here from billing_plans.field_addable_surcharge, which had no reader; an
  // agreement reads it through its template (agreements.agreementTemplateId),
  // so flipping it here applies to every agreement on the template at once.
  fieldSurchargeAllowed: boolean("field_surcharge_allowed").notNull().default(false),
  defaultInstructions: text("default_instructions"),
  sortOrder: integer("sort_order"),
  internalCode: text("internal_code"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const serviceRecords = pgTable("service_records", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  serviceId: varchar("service_id"),
  appointmentId: varchar("appointment_id").references(() => appointments.id),
  customerId: varchar("customer_id").notNull().references(() => customers.id),
  locationId: varchar("location_id").references(() => locations.id),
  serviceTypeId: varchar("service_type_id").references(() => serviceTypes.id),
  serviceDate: timestamp("service_date").notNull(),
  // Pass 38 (C5.7): a users FK; the name and license beside it stay the
  // compliance snapshot copied at post (canon §12), never re-read.
  technicianId: varchar("technician_id").references(() => users.id),
  technicianName: text("technician_name"),
  technicianLicenseNumber: text("technician_license_number"),
  // Pass 62 (C3.9; shared/pesticide-record.ts): the rest of the state record. The business's own license number as it
  // was at the post, and everybody else on the job - TicketPerson[]: name and license copied, applied / supervised /
  // in training. A first post takes the visit's support crew when the body names nobody.
  businessLicenseNumber: text("business_license_number"),
  otherPeople: jsonb("other_people"),
  notes: text("notes"),
  // The ticket-level target pests: the ticket's own picks plus - since
  // Pass 21 (C3.4b) - every product application row's pests, in the
  // target_pests list's spelling; derived by storage on every post and on
  // every office edit (shared/material-lists.ts deriveTicketTargetPests).
  targetPests: text("target_pests").array(),
  areasServiced: text("areas_serviced"),
  conditionsFound: text("conditions_found"),
  recommendations: text("recommendations"),
  followUpRequired: boolean("follow_up_required").notNull().default(false),
  followUpNotes: text("follow_up_notes"),
  customerSignature: boolean("customer_signature").default(false),
  // Pass 23 (PLAN_ROADMAP_V2.md C3.6): the field surcharge line - an amount
  // the technician (or the office's edit) records on the ticket for what
  // scheduling could not see, with a short label defaulting to "Cleanout
  // surcharge" (shared/field-surcharge.ts normalizes both: no amount means
  // no label). It is the ticket's CONTENT, not the Service's price (D6): the
  // visit invoice carries it as its own SURCHARGE line beside the service
  // line, taxed the same way, never counted toward the contract price and
  // never "covered"; finalization credits it to the posting technician as a
  // basis SURCHARGE production entry (transitional, SURCHARGE_CREDIT_RULE);
  // every post or edit that records, changes or removes it writes
  // `surcharge_recorded` (D7). Null on every ticket from before Pass 23.
  surchargeCents: integer("surcharge_cents"),
  surchargeLabel: text("surcharge_label"),
  confirmed: boolean("confirmed").default(false),
  // OFFICE_REVIEW_PENDING | FLAGGED_FOR_REVIEW | FINALIZED | REOPENED.
  // FLAGGED_FOR_REVIEW (PLAN_BILLING_V1_1.md D3) is "pending review, and the
  // visit's invoice was already issued before this ticket was finalized" - a
  // manager's ISSUE_INVOICE_PREFINALIZATION override, or a ticket posted onto
  // an already-invoiced visit. It is still an unfinalized ticket; the office
  // finalizes it the same way, knowing the invoice is out. The flagged* /
  // flagReason columns record who and why, mirroring the reopen columns. A
  // REOPENED ticket keeps REOPENED (the technician still owes an edit) and
  // carries only the flag columns; it becomes FLAGGED_FOR_REVIEW when re-posted.
  ticketStatus: text("ticket_status").notNull().default("OFFICE_REVIEW_PENDING"),
  flaggedAt: timestamp("flagged_at"),
  flaggedByUserId: varchar("flagged_by_user_id"),
  flaggedByLabel: text("flagged_by_label"),
  flagReason: text("flag_reason"),
  postedAt: timestamp("posted_at"),
  finalizedAt: timestamp("finalized_at"),
  finalizedByUserId: varchar("finalized_by_user_id"),
  finalizedByLabel: text("finalized_by_label"),
  reopenedAt: timestamp("reopened_at"),
  reopenedByUserId: varchar("reopened_by_user_id"),
  reopenedByLabel: text("reopened_by_label"),
  reopenReason: text("reopen_reason"),
  // Pass 17 (C3.2): the settings-list entry the reopen named, as written
  // there, or OTHER with the typed reason in reopenReason
  // (shared/ticket-reopen.ts). Null on rows reopened before the list existed
  // (their free text stands alone), and cleared with the other reopen stamps
  // when the technician re-posts.
  reopenReasonCode: text("reopen_reason_code"),
  readyForBilling: boolean("ready_for_billing").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const appSettings = pgTable("app_settings", {
  orgId: varchar("org_id").notNull(),
  key: text("key").notNull(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.orgId, table.key] }),
}));

export const opportunities = pgTable("opportunities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  locationId: varchar("location_id").notNull().references(() => locations.id),
  agreementId: varchar("agreement_id").references(() => agreements.id),
  sourceServiceId: varchar("source_service_id").references(() => services.id),
  sourceServiceRecordId: varchar("source_service_record_id").references(() => serviceRecords.id),
  serviceTypeId: varchar("service_type_id").references(() => serviceTypes.id),
  source: text("source").notNull().default("NON_CONTRACT_FOLLOW_UP"),
  opportunityType: text("opportunity_type"),
  dueDate: date("due_date").notNull(),
  nextActionDate: date("next_action_date"),
  status: text("status").notNull().default("OPEN"),
  notes: text("notes"),
  lastDispositionKey: text("last_disposition_key"),
  lastDispositionLabel: text("last_disposition_label"),
  lastDispositionAt: timestamp("last_disposition_at"),
  lastContactedAt: timestamp("last_contacted_at"),
  convertedServiceId: varchar("converted_service_id").references(() => services.id),
  contactedAt: timestamp("contacted_at"),
  dismissedAt: timestamp("dismissed_at"),
  dismissedReason: text("dismissed_reason"),
  // Pass 25 (PLAN_ROADMAP_V2.md C4.1; PLAN_BILLING_V1_1.md D8): the taxonomy's
  // two axes. category_key is the REASON - a key of opportunity_categories
  // (NEW_SALE | SERVICE_DUE | RESCHEDULE | WINBACK | RETENTION); work_type is
  // AGREEMENT | ONE_TIME. Both are stamped at creation from `source` by
  // shared/opportunities.ts taxonomyForSource() and required on every write
  // path. opportunity_type above stays the free-text display label it always
  // was - transitional, not an axis.
  categoryKey: text("category_key").notNull(),
  workType: text("work_type").notNull(),
  // The assignee (Pass 25): a users FK (owner: one identity table for
  // everyone), manual assign / reassign / unassign through the PATCH under
  // ASSIGN_OPPORTUNITY, assigned_at stamped on every change, each change an
  // audit `update` on the opportunity. The two columns predate the pass
  // (2026-04-26, commit 88674f5) with no reader; the bootstrap adds the
  // constraint. Since Pass 26 (C4.1b) the same two columns are also stamped
  // at creation by the org's assignment rules (opportunity_assignment_rules
  // below; shared/opportunity-assignment.ts; server/storage.ts
  // insertOpportunityTx) under the system actor with an
  // `opportunity_auto_assigned` audit row. assigned_by_rule_id names the
  // rule that did it and is nulled by a manual reassignment, so a row reads
  // as assigned by a rule or by a person, never both.
  assignedUserId: varchar("assigned_user_id").references(() => users.id),
  assignedAt: timestamp("assigned_at"),
  assignedByRuleId: varchar("assigned_by_rule_id").references((): AnyPgColumn => opportunityAssignmentRules.id),
  // Pass 49 (C6.5): NORMAL | HIGH (shared/opportunities.ts). HIGH is flagged
  // in the queue, the sidebar and the location's tab; only a returned payment
  // is HIGH, and nothing edits it. payment_id is that payment - one
  // opportunity per returned payment (partial unique index).
  priority: text("priority").notNull().default("NORMAL"),
  paymentId: varchar("payment_id").references((): AnyPgColumn => payments.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const opportunityDispositions = pgTable("opportunity_dispositions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  key: text("key").notNull().unique(),
  label: text("label").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  defaultCallbackDays: integer("default_callback_days"),
  resultingStatus: text("resulting_status").notNull().default("OPEN"),
  isTerminal: boolean("is_terminal").notNull().default(false),
  isDoNotContact: boolean("is_do_not_contact").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Pass 25 (C4.1): the settings-managed reason list behind
// opportunities.category_key, on the dispositions pattern (key, label,
// isActive, sortOrder) but org-scoped from the start - unique on (org_id,
// key), where dispositions carry a pre-tenancy global unique key. Seeded per
// org with the six keys in shared/opportunities.ts and no others (owner,
// second review of 2026-09-19; BILLING since Pass 49): Settings edits labels, order and the active
// flag; no route creates or deletes a key.
export const opportunityCategories = pgTable("opportunity_categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  key: text("key").notNull(),
  label: text("label").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  orgKey: uniqueIndex("opportunity_categories_org_key_uidx").on(table.orgId, table.key),
}));

// Pass 35 (PLAN_ROADMAP_V2.md C5.3; B8 / PLAN_BILLING_V1_1.md D8): agreement
// types - the settings-managed "what kind of program" list an agreement and
// an agreement template name by KEY (agreements.agreement_type,
// agreement_templates.default_agreement_type; shared/agreement-types.ts).
// On the opportunity_categories pattern (org-scoped, unique on (org_id,
// key), seeded per org by the agreement bootstrap with the five keys in
// AGREEMENT_TYPE_SEED), but unlike that fixed list the office ADDS types
// (the key derived from the label, upper snake), renames and reorders them,
// retires them, and MERGES one into another: every agreement and template
// on the source moves to the target and the source is retired, each moved
// row audited. A type in use cannot be retired without a merge, and nothing
// deletes a row (the route answers 405). The migration created one entry per
// distinct free-text value the rows carried ("Annual" -> ANNUAL "Annual").
export const agreementTypes = pgTable("agreement_types", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  key: text("key").notNull(),
  label: text("label").notNull(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  orgKey: uniqueIndex("agreement_types_org_key_uidx").on(table.orgId, table.key),
}));

// Pass 37 (PLAN_ROADMAP_V2.md C5.6; B16): role profiles - the org's roles
// as permission sets (shared/role-profiles.ts), kept in Settings -> Roles.
// `key` is what users.role holds (the assignment; there is no
// users.role_profile_id): the four built-in profiles keep the keys the
// users rows already carried ("admin" / "manager" / "support" /
// "technician"), the office's own derive upper snake keys from their names.
// One role_profile_permissions row per permission a profile holds (the
// value is one of shared/permissions.ts PERMISSIONS). A profile is never
// deleted (made inactive, once no user holds it); a built-in is never
// deleted either but may be renamed and edited. Created by
// server/role-profile-bootstrap.ts, which also seeds the four per org.
export const roleProfiles = pgTable("role_profiles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  key: text("key").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  isBuiltIn: boolean("is_built_in").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  orgKey: uniqueIndex("role_profiles_org_key_uidx").on(table.orgId, table.key),
}));

export const roleProfilePermissions = pgTable("role_profile_permissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  profileId: varchar("profile_id").notNull().references(() => roleProfiles.id, { onDelete: "cascade" }),
  permission: text("permission").notNull(),
}, (table) => ({
  profilePermission: uniqueIndex("role_profile_permissions_profile_permission_uidx").on(table.profileId, table.permission),
}));

// Pass 41 (owner, 2026-12-03): the record that a later-added permission was
// offered to a seeded built-in profile (server/role-profile-bootstrap.ts
// SEEDED_PROFILE_GRANTS). One row per (org, built-in key, permission), written
// the first boot the grant runs; a boot that finds the row grants nothing, so
// a permission the office removes from a built-in profile stays removed.
// Written by the bootstrap only - no route reads or writes it.
export const roleProfileSeededGrants = pgTable("role_profile_seeded_grants", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  profileKey: text("profile_key").notNull(),
  permission: text("permission").notNull(),
  grantedAt: timestamp("granted_at").defaultNow().notNull(),
}, (table) => ({
  orgKeyPermission: uniqueIndex("role_profile_seeded_grants_org_key_permission_uidx").on(table.orgId, table.profileKey, table.permission),
}));

// Pass 26 (PLAN_ROADMAP_V2.md C4.1b): zones - named zip-code lists the
// office keeps in Settings -> Zones (shared/zones.ts). zip_codes holds
// unique five-digit ZIPs, normalized and refused otherwise by storage. The
// assignment rules below are the first reader; dispatch and Smart Schedule
// (Phase 9) read the same table later, which is why it is its own table on
// the target_pests / opportunity_categories pattern and not an app_settings
// JSON list: a rule needs a stable id to reference. Unique on
// (org_id, lower(name)) - the index is created by the bootstrap, like
// target_pests'. No seed: the office names its own zones.
export const zones = pgTable("zones", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  name: text("name").notNull(),
  zipCodes: text("zip_codes").array().notNull().default(sql`'{}'::text[]`),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Pass 26 (C4.1b): the opportunity assignment rules - category / work type
// / zone / source -> user, evaluated in sort_order at every opportunity's
// creation, first match wins (shared/opportunity-assignment.ts
// resolveAssignmentRule, read by server/storage.ts insertOpportunityTx and
// by the Settings card). A null matcher matches anything. assigned_user_id
// is a users FK (owner, 2026-09-19: one users table for everyone) and must
// name an active user of the org at save; a rule whose user or zone later
// goes inactive is skipped at evaluation and reported on the card, never
// silently re-pointed. Rules are Settings (MANAGE_SETTINGS); the manual
// assign on the opportunity stays ASSIGN_OPPORTUNITY.
export const opportunityAssignmentRules = pgTable("opportunity_assignment_rules", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  categoryKey: text("category_key"),
  workType: text("work_type"),
  zoneId: varchar("zone_id").references(() => zones.id),
  source: text("source"),
  assignedUserId: varchar("assigned_user_id").notNull().references(() => users.id),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Pass 30 (PLAN_ROADMAP_V2.md C4.4; B14; PLAN_BILLING_V1_1.md D8): a
// customer's standing word about a technician - PREFERRED (a hint) or
// EXCLUDED (a hard block on placement, a manager's override with a reason).
// Canon §6 / §7's account | location scope shape: an ACCOUNT row (account_id
// set, "all locations", written from the primary location's editor) or a
// LOCATION row (location_id set). One row per technician per scope row
// (partial unique indexes in service-scheduling-bootstrap.ts); the location
// row wins over the account row for the same technician
// (shared/technician-preferences.ts resolveEffectivePreferences).
export const technicianPreferences = pgTable("technician_preferences", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  scopeType: text("scope_type").notNull(),
  accountId: varchar("account_id").references(() => accounts.id),
  locationId: varchar("location_id").references(() => locations.id),
  technicianId: varchar("technician_id").notNull().references(() => users.id),
  kind: text("kind").notNull(),
  note: text("note"),
  createdByUserId: varchar("created_by_user_id").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Pass 30 (C4.4; CURRENT_FOCUS.md "Compensation & attribution", gap 1): the
// visit's crew. Exactly one LEAD per appointment - always
// appointments.assignedTechnicianId, kept in step by createAppointment and
// updateAppointment - and any number of SUPPORT technicians, edited from the
// dispatch sheet (shared/appointment-crew.ts). Every older reader keeps
// reading assignedTechnicianId; production entries stay single-technician
// until Phase 7's split allocation reads this table.
export const appointmentTechnicians = pgTable("appointment_technicians", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  appointmentId: varchar("appointment_id").notNull().references(() => appointments.id),
  technicianId: varchar("technician_id").notNull().references(() => users.id),
  role: text("role").notNull(),
  createdByUserId: varchar("created_by_user_id").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const opportunityActivities = pgTable("opportunity_activities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  opportunityId: varchar("opportunity_id").notNull().references(() => opportunities.id),
  dispositionKey: text("disposition_key"),
  dispositionLabel: text("disposition_label"),
  notes: text("notes"),
  nextActionDate: date("next_action_date"),
  createdByUserId: varchar("created_by_user_id"),
  createdByLabel: text("created_by_label"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const productApplications = pgTable("product_applications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  serviceRecordId: varchar("service_record_id").notNull().references(() => serviceRecords.id),
  materialProductId: varchar("material_product_id"),
  productName: text("product_name").notNull(),
  epaRegNumber: text("epa_reg_number"),
  dilutionLabel: text("dilution_label"),
  dilutionRate: text("dilution_rate"),
  amountApplied: text("amount_applied"),
  unit: text("unit"),
  activeIngredientAmount: text("active_ingredient_amount"),
  applicationMethod: text("application_method"),
  device: text("device"),
  // Pass 20 (PLAN_ROADMAP_V2.md C3.4a): the areas a product went on, as a
  // list - the product's allowed areas, or the org's application_areas
  // settings list when the product names none (shared/material-lists.ts).
  // A value off the list is kept, never refused. service_records.areasServiced
  // derives from every row's list. The single application_location the rows
  // carried before Pass 20 was dropped in Pass 21 (C3.4b): every reader and
  // writer had moved to this list.
  applicationAreas: text("application_areas").array(),
  // Pass 21 (C3.4b): the pests this product was applied for - the compliance
  // record per row, from the org's target_pests list (below) in its spelling
  // where the match is case-insensitive, kept as sent otherwise (Pass 20's
  // rule). service_records.targetPests is the ticket's own picks plus every
  // row's pests, derived by storage whenever a ticket is posted or edited.
  targetPests: text("target_pests").array(),
  // Pass 62 (C3.9), Pass 64: how much this product was put on, in square feet and in linear feet. Which one a ticket is
  // asked for is the service type's treatmentMeasurement; never on bait.
  areaTreatedSqft: integer("area_treated_sqft"),
  areaTreatedLinearFt: integer("area_treated_linear_ft"),
  notes: text("notes"),
});

export const materialProducts = pgTable("material_products", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  name: text("name").notNull(),
  epaRegNumber: text("epa_reg_number"),
  manufacturer: text("manufacturer"),
  formulationType: text("formulation_type"),
  activeIngredientPercent: decimal("active_ingredient_percent", { precision: 10, scale: 4 }),
  restrictedUse: boolean("restricted_use").notNull().default(false),
  dilutionOptions: jsonb("dilution_options"),
  allowedApplicationMethods: text("allowed_application_methods").array(),
  allowedEquipment: text("allowed_equipment").array(),
  allowedApplicationAreas: text("allowed_application_areas").array(),
  defaultDilutionLabel: text("default_dilution_label"),
  defaultApplicationMethod: text("default_application_method"),
  defaultEquipment: text("default_equipment"),
  defaultUnit: text("default_unit"),
  defaultApplicationArea: text("default_application_area"),
  allowTechnicianOverride: boolean("allow_technician_override").notNull().default(false),
  // Pass 59 (FB-045): used up where it is applied. false = equipment expected back (live traps, snap traps, tin cats).
  isConsumable: boolean("is_consumable").notNull().default(true),
  isActive: boolean("is_active").notNull().default(true),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const targetPests = pgTable("target_pests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  label: text("label").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  isFavorite: boolean("is_favorite").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Per-org atomic invoice numbering. Incremented inside the creating
// transaction with a SELECT ... FOR UPDATE row lock (see
// getNextInvoiceNumber in storage.ts) rather than a global Postgres
// sequence, per PLAN_BILLING_V1.md §1.3.
export const invoiceCounters = pgTable("invoice_counters", {
  orgId: varchar("org_id").primaryKey(),
  nextNumber: integer("next_number").notNull().default(1),
});

// Org-scoped, Settings-configurable. Rate stored as basis points (1/100th
// of a percent - 825 = 8.25%) to keep tax math in integers, same reasoning
// as money-as-cents (shared/money.ts).
export const taxRates = pgTable("tax_rates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  name: text("name").notNull(),
  jurisdiction: text("jurisdiction"),
  rateBasisPoints: integer("rate_basis_points").notNull(),
  effectiveFrom: date("effective_from").notNull(),
  effectiveTo: date("effective_to"),
  isDefault: boolean("is_default").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Taxability decision matrix. Both serviceTypeId and locationType are
// optional match keys; resolveTaxDecision in storage.ts picks the most
// specific matching rule (both keys > serviceTypeId only > locationType
// only > org-wide default rule with neither key set).
export const taxRules = pgTable("tax_rules", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  serviceTypeId: varchar("service_type_id").references(() => serviceTypes.id),
  locationType: text("location_type"), // matches locations.propertyType - residential | commercial | ...
  taxable: boolean("taxable").notNull().default(true),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// documentUrl mirrors agreements.contractUrl - a link to an externally
// stored file, not a built-in upload/document feature.
export const taxExemptionCertificates = pgTable("tax_exemption_certificates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  accountId: varchar("account_id").notNull().references(() => accounts.id),
  certificateNumber: text("certificate_number").notNull(),
  expiresAt: date("expires_at"),
  documentUrl: text("document_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const invoices = pgTable("invoices", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  customerId: varchar("customer_id").notNull().references(() => customers.id),
  locationId: varchar("location_id").references(() => locations.id),
  // The billing anchor, per PLAN_BILLING_V1_1.md D1: the customer experienced
  // one visit, so one appointment gets one invoice with one line per finalized
  // Service Record on it. An invoice sets exactly ONE of these two columns and
  // never both - appointmentId for visit work, serviceRecordId as the fallback
  // for appointment-less one-offs. Manual and schedule-driven (agreement)
  // invoices set neither: they aren't anchored to a visit at all.
  appointmentId: varchar("appointment_id").references(() => appointments.id),
  // One non-void invoice per service record, enforced by a partial unique
  // index (see invoice-bootstrap.ts) rather than a plain unique constraint,
  // so a voided invoice frees the service record for a corrected one. A
  // matching index exists on appointmentId; the two are mutually exclusive.
  serviceRecordId: varchar("service_record_id").references(() => serviceRecords.id),
  invoiceNumber: text("invoice_number").notNull(),
  publicId: varchar("public_id").notNull().default(sql`gen_random_uuid()`),
  // jsonb snapshot (terms, delivery method, remit-to) resolved from
  // resolveBillingProfileForLocation at issue time - not a live join, so a
  // later billing profile edit never changes an already-created invoice.
  billingProfileSnapshot: jsonb("billing_profile_snapshot"),
  // jsonb snapshot of the resolveTaxDecision result (rate, jurisdiction,
  // taxability, which rule/exemption applied) at invoice creation. Tax is
  // calculated and frozen at issue, per PLAN_BILLING_V1.md §1.5 - never
  // recomputed, so a later tax rate edit never changes an issued invoice.
  taxSnapshot: jsonb("tax_snapshot"),
  amountCents: integer("amount_cents").notNull(),
  taxCents: integer("tax_cents").default(0),
  totalAmountCents: integer("total_amount_cents").notNull(),
  // DRAFT | OPEN | PARTIALLY_PAID | PAID | VOID. "Sent" is deliberately not
  // a status - see sentAt below. DRAFT (PLAN_BILLING_V1_1.md D3) is an
  // office-prep invoice that may exist before the visit's tickets are
  // finalized; it is not a receivable until issued, and issuing recomputes
  // its lines, tax, terms and due date from the visit as it stands then.
  status: text("status").notNull().default("OPEN"),
  // When the invoice became a receivable. Set at creation for every path that
  // issues directly, and at the DRAFT -> issued transition otherwise, so a
  // draft prepared on the 1st and issued on the 15th prints the 15th as its
  // issue date and dates its terms from there. Null only while DRAFT.
  issuedAt: timestamp("issued_at"),
  dueDate: timestamp("due_date"),
  sentAt: timestamp("sent_at"),
  // Stamped when the ledger rollup first derives PAID, cleared if a release
  // reopens the balance. Display only - status is derived, never read from
  // this.
  paidDate: timestamp("paid_date"),
  // D5's computed-and-stored rollups. amountPaidCents is the sum of unreleased
  // applications from CONFIRMED payments and issued credit memos (a PENDING
  // payment shows on the invoice but is not counted); balanceDueCents is
  // total - paid for an issued invoice and 0 for a DRAFT or VOID one. Both are
  // recomputed from the ledger inside the same transaction as every
  // application, release, confirmation and void (computeInvoiceRollup in
  // shared/invoice-status.ts) - never incremented, never hand-set. Status is
  // derived from them by the same call.
  amountPaidCents: integer("amount_paid_cents").notNull().default(0),
  balanceDueCents: integer("balance_due_cents").notNull().default(0),
  // The third rollup (D5 owner review of Pass 7.5, item 3): unreleased
  // applications from PENDING payments - money sitting on the invoice that
  // does not count yet. "Pending shows, confirmed counts" stands; this makes
  // the pending part visible on every invoice row instead of only behind the
  // ledger panel's Applications toggle. Recomputed with the other two in the
  // same transaction; 0 for a DRAFT or VOID invoice.
  pendingAppliedCents: integer("pending_applied_cents").notNull().default(0),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// PLAN_BILLING_V1_1.md D5 - the payments ledger, append-only. A payment is
// money received: an event, never edited. What was recorded (method, amount,
// who collected it, the check number) is immutable; the status columns are
// lifecycle stamps with who/when/why. A mistake is a VOIDED payment and a new
// one, never a changed amount. The unapplied balance lives at the LOCATION
// (D4): a payment lands here whether or not an invoice exists yet, and is
// applied to invoices explicitly through payment_applications.
export const payments = pgTable("payments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  customerId: varchar("customer_id").notNull().references(() => customers.id),
  locationId: varchar("location_id").notNull().references(() => locations.id),
  // CASH | CHECK | OTHER now; CARD | ACH named for Phase 2 (shared/payments.ts).
  method: text("method").notNull(),
  amountCents: integer("amount_cents").notNull(),
  // PENDING | CONFIRMED | VOIDED | REFUNDED (+ the Phase 2 card states).
  // Cash and check post PENDING and count toward an invoice only once
  // confirmed - a check on clearance, cash by a user with cash-handling
  // authority.
  status: text("status").notNull().default("PENDING"),
  // Designation is intent recorded at collection ("this is for the quarterly
  // agreement"); application is the fact. The D4 prompt suggests designated
  // balances first and the office decides.
  designatedAgreementId: varchar("designated_agreement_id").references(() => agreements.id),
  // The visit the money was collected at (D5 owner review of Pass 7.5, item
  // 2). The same kind of intent as designatedAgreementId: set once by the
  // field's collect dialog, never changed, never set by the office's Record
  // Payment dialog. It is what lets the Service Ticket Review modal show
  // "collected in the field for this ticket" honestly, and the D4 prompt
  // offers visit-collected money first. Application stays the office's act.
  appointmentId: varchar("appointment_id").references(() => appointments.id),
  checkNumber: text("check_number"),
  referenceNumber: text("reference_number"),
  memo: text("memo"),
  // When the money changed hands - a date the office enters, which may be
  // earlier than createdAt (a check in the mail, a tech's cash from
  // yesterday). createdAt is when it was recorded.
  receivedAt: timestamp("received_at").notNull(),
  // Who recorded the collection - the session actor, never client-supplied.
  // The recorded collection event of D4. (The SURCHARGE production credit
  // keys off the surcharge line recorded on the ticket since Pass 23, not
  // off who collected: production is earned by doing the work, whoever
  // banks the money - D4 item 3.)
  collectedByUserId: varchar("collected_by_user_id"),
  collectedByLabel: text("collected_by_label"),
  confirmedByUserId: varchar("confirmed_by_user_id"),
  confirmedByLabel: text("confirmed_by_label"),
  confirmedAt: timestamp("confirmed_at"),
  voidedByUserId: varchar("voided_by_user_id"),
  voidedByLabel: text("voided_by_label"),
  voidedAt: timestamp("voided_at"),
  voidReason: text("void_reason"),
  refundedByUserId: varchar("refunded_by_user_id"),
  refundedByLabel: text("refunded_by_label"),
  refundedAt: timestamp("refunded_at"),
  refundReason: text("refund_reason"),
  // Pass 45 (C6.2e): how much of this payment has been refunded - a stored
  // rollup of its payment_refunds rows (every row that is not FAILED),
  // recomputed in the transaction that writes one, the way an invoice's paid
  // and balance figures are kept. `amountCents` above never changes: the
  // payment's value is amountCents - refundedCents (shared/payments.ts
  // paymentNetCents), and its status turns REFUNDED - with the four stamps
  // above, the last refund's - only when nothing is left.
  refundedCents: integer("refunded_cents").notNull().default(0),
  // Pass 49 (C6.5): the bank returned it (status RETURNED; shared/
  // returned-payments.ts). returned_at is when the office recorded it,
  // returned_on the day the bank did it - what the reports and the statement
  // are dated by. return_fee_invoice_id is the fee's own invoice, when one
  // was issued with the return.
  returnedByUserId: varchar("returned_by_user_id"),
  returnedByLabel: text("returned_by_label"),
  returnedAt: timestamp("returned_at"),
  returnedOn: date("returned_on"),
  returnReason: text("return_reason"),
  returnNote: text("return_note"),
  returnFeeInvoiceId: varchar("return_fee_invoice_id").references((): AnyPgColumn => invoices.id),
  // Pass 41 (C6.2a): a CARD payment names the card on file it was charged to
  // (PestFlow's own id - display fields only behind it) and, when the charge
  // did not go through, why. The provider's payment and refund ids are NOT
  // here: this row is returned whole by the ledger reads and snapshotted
  // whole into the audit log, so they live in payment_provider_charges below.
  paymentMethodId: varchar("payment_method_id").references(() => paymentMethods.id),
  failureCode: text("failure_code"),
  failureMessage: text("failure_message"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Pass 41 (C6.2a): the provider side of a card payment - one row per charge
// attempt, 1:1 with its payments row. It holds what must never reach a read
// or an audit snapshot: the provider's payment id (Stripe's PaymentIntent)
// and refund id. `idempotencyKey` is the client's key for the attempt (a
// repeat answers the first and charges nothing); the key sent to the
// provider is the payment's own id. `invoiceId` is the invoice the charge was
// made for, which is where a charge the webhook settles later is applied.
// No route, projection or audit row selects from this table.
// Pass 51 (C6.6): `autoChargeRunId` marks an attempt the nightly job made
// (null = the office's dialog or batch) - what the retry schedule counts.

// Pass 51 (PLAN_ROADMAP_V2.md C6.6, decision 9a): one row per run of the
// nightly auto-charge - the run log. `trigger` schedule | manual ("Run now");
// `runDate` the day it ran for; `provider` / `livemode` the connected
// provider at that moment (null provider = none was connected, `note` says
// so). The invoices it charged are its outbox events (batch key
// `auto:<id>`), read live; the ones it held back are `held`, a snapshot
// (shared/auto-charge.ts AutoChargeHeldItem[]). Never updated. Created by
// server/payment-methods-bootstrap.ts.
export const autoChargeRuns = pgTable("auto_charge_runs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  trigger: text("trigger").notNull().default("schedule"), // schedule | manual
  runDate: date("run_date").notNull(),
  provider: text("provider"),
  livemode: boolean("livemode").notNull().default(false),
  startedByUserId: varchar("started_by_user_id"),
  startedByLabel: text("started_by_label"),
  queued: integer("queued").notNull().default(0),
  held: jsonb("held").notNull().default(sql`'[]'::jsonb`),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  orgCreatedIdx: index("auto_charge_runs_org_created_idx").on(table.orgId, table.createdAt),
}));

export const paymentProviderCharges = pgTable("payment_provider_charges", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  paymentId: varchar("payment_id").notNull().references(() => payments.id),
  invoiceId: varchar("invoice_id").references(() => invoices.id),
  provider: text("provider").notNull(),
  livemode: boolean("livemode").notNull().default(false),
  providerPaymentId: text("provider_payment_id"),
  providerRefundId: text("provider_refund_id"),
  idempotencyKey: text("idempotency_key").notNull(),
  autoChargeRunId: varchar("auto_charge_run_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  // Named explicitly: db:push's derived name would exceed Postgres's 63 characters.
  autoChargeRun: foreignKey({ name: "payment_provider_charges_auto_charge_run_fk", columns: [table.autoChargeRunId], foreignColumns: [autoChargeRuns.id] }),
  invoiceIdx: index("payment_provider_charges_invoice_id_idx").on(table.invoiceId),
  payment: uniqueIndex("payment_provider_charges_payment_uidx").on(table.paymentId),
  idempotency: uniqueIndex("payment_provider_charges_idempotency_uidx").on(table.orgId, table.idempotencyKey),
  providerPayment: index("payment_provider_charges_provider_payment_idx").on(table.provider, table.providerPaymentId),
}));

// Pass 45 (PLAN_ROADMAP_V2.md C6.2e): one row per refund of a payment -
// append-only like the rest of the ledger. A payment can be refunded in
// parts, each its own row with its own amount, reason, actor and date; the
// payment's `refundedCents` is the sum of the rows that are not FAILED.
//   PENDING   written BEFORE the provider is asked for a card refund - it
//             reserves the amount, so two requests cannot jointly refund
//             more than the payment holds; the provider call is keyed on
//             this row's id, so a retry is one refund.
//   COMPLETED the money went back (the provider accepted it - "pending" on
//             its side counts at once - or, for cash / check / other, the
//             office recorded a refund made outside the app; or the provider
//             reported a refund made in its dashboard, signed "System").
//   FAILED    the provider refused. Kept as the record of the attempt; it
//             holds nothing and the payment is untouched.
// No provider id is here - this row is returned and audited whole; the
// provider's refund id lives in payment_provider_refunds below.
// `idempotencyKey` is the client's key for the request (a repeat answers the
// first and refunds nothing). Created by server/payments-bootstrap.ts.
export const paymentRefunds = pgTable("payment_refunds", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  paymentId: varchar("payment_id").notNull().references(() => payments.id),
  amountCents: integer("amount_cents").notNull(),
  status: text("status").notNull().default("PENDING"),
  reason: text("reason").notNull(),
  refundedByUserId: varchar("refunded_by_user_id"),
  refundedByLabel: text("refunded_by_label"),
  failureMessage: text("failure_message"),
  idempotencyKey: text("idempotency_key"),
  // The invoices the office agreed to take the money from, in order, when
  // the refund is more than the payment's unapplied part (decision 2-B) -
  // on the row so whoever completes it (the request, or the provider's
  // webhook arriving first) releases exactly what the dialog said.
  releaseFromInvoiceIds: jsonb("release_from_invoice_ids").$type<string[]>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
}, (table) => ({
  payment: index("payment_refunds_payment_id_idx").on(table.paymentId),
  idempotency: uniqueIndex("payment_refunds_idempotency_uidx").on(table.orgId, table.idempotencyKey),
}));

// Pass 45 (C6.2e): the provider side of a card refund the office made - 1:1
// with its payment_refunds row, holding the provider's refund id, which must
// never reach a read or an audit snapshot. (payment_provider_charges'
// `providerRefundId` held the one refund a payment could have before this
// pass; it is no longer written.) A refund the provider REPORTS (made in its
// dashboard) has no row here: the event carries a running total, not an id.
// No route, projection or audit row selects from this table.
export const paymentProviderRefunds = pgTable("payment_provider_refunds", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  refundId: varchar("refund_id").notNull().references(() => paymentRefunds.id),
  provider: text("provider").notNull(),
  livemode: boolean("livemode").notNull().default(false),
  providerRefundId: text("provider_refund_id").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  refund: uniqueIndex("payment_provider_refunds_refund_uidx").on(table.refundId),
}));

// Pass 41 (C6.2a): the provider's webhook deliveries, deduplicated. One row
// per event id per provider, written in the SAME transaction as the ledger
// change the event causes, so a redelivery finds the row and does nothing.
// `outcome` says what the event did (settled / failed / refunded / ignored /
// unmatched) and `note` why; the provider's payload is not stored (it carries
// the cardholder's details and nothing the ledger does not already hold).
export const paymentProviderEvents = pgTable("payment_provider_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  provider: text("provider").notNull(),
  eventId: text("event_id").notNull(),
  eventType: text("event_type").notNull(),
  livemode: boolean("livemode").notNull().default(false),
  outcome: text("outcome").notNull(),
  note: text("note"),
  paymentId: varchar("payment_id").references(() => payments.id),
  receivedAt: timestamp("received_at").defaultNow().notNull(),
}, (table) => ({
  providerEvent: uniqueIndex("payment_provider_events_provider_event_uidx").on(table.provider, table.eventId),
}));

// Pass 44 (PLAN_ROADMAP_V2.md C6.2d; PLAN_BILLING_V1.md §1.8): a scoped,
// expiring, single-purpose link for someone with NO login - today only
// `PAY_INVOICE`, the "pay this invoice" page. The token itself is never
// stored: `tokenHash` is its SHA-256 (hex), so the link can be handed out
// once, at creation, and never shown again; a second copy is a second row.
// A link is live while `revokedAt` is null and `expiresAt` is ahead; the
// invoice's own state (paid, voided) is read at use, not stamped here.
// Created by server/access-tokens-bootstrap.ts with org_id NOT NULL.
export const accessTokens = pgTable("access_tokens", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  purpose: text("purpose").notNull(), // PAY_INVOICE
  invoiceId: varchar("invoice_id").notNull().references(() => invoices.id),
  tokenHash: text("token_hash").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdByUserId: varchar("created_by_user_id"),
  createdByLabel: text("created_by_label"),
  revokedAt: timestamp("revoked_at"),
  revokedByUserId: varchar("revoked_by_user_id"),
  revokedByLabel: text("revoked_by_label"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tokenHash: uniqueIndex("access_tokens_token_hash_uidx").on(table.tokenHash),
  invoice: index("access_tokens_invoice_id_idx").on(table.invoiceId),
}));

// payment -> invoice, many-to-many. Application and release are explicit,
// role-gated, audit-logged acts (D5). Release is not a delete: the row stays
// with `released` set and a required reason, and the rollup sum skips it
// (PLAN_BILLING_V1_1_EXECUTION.md §2.5).
export const paymentApplications = pgTable("payment_applications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  paymentId: varchar("payment_id").notNull().references(() => payments.id),
  invoiceId: varchar("invoice_id").notNull().references(() => invoices.id),
  amountCents: integer("amount_cents").notNull(),
  appliedByUserId: varchar("applied_by_user_id"),
  appliedByLabel: text("applied_by_label"),
  appliedAt: timestamp("applied_at").defaultNow().notNull(),
  released: boolean("released").notNull().default(false),
  releasedByUserId: varchar("released_by_user_id"),
  releasedByLabel: text("released_by_label"),
  releasedAt: timestamp("released_at"),
  releaseReason: text("release_reason"),
  // Pass 49 (C6.5): released because the bank returned the payment - which
  // invoices a return reopened, as opposed to one released by hand earlier.
  releasedByReturn: boolean("released_by_return").notNull().default(false),
});

// The ledger's ONLY correction mechanism (PLAN_BILLING_V1.md §1.4): a credit
// memo is issued against a location (optionally naming the invoice it
// corrects), sits in the same unapplied pool as a cash deposit (§5 Q2), and is
// applied to invoices through credit_applications. Price is never mutated by
// one (D6).
export const creditMemos = pgTable("credit_memos", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  customerId: varchar("customer_id").notNull().references(() => customers.id),
  locationId: varchar("location_id").notNull().references(() => locations.id),
  // The invoice this memo corrects, when there is one. Informational - the
  // memo's value is applied through credit_applications like any other.
  invoiceId: varchar("invoice_id").references(() => invoices.id),
  // BILLING_ERROR | SERVICE_ISSUE | GOODWILL | CANCELLATION | OTHER
  reasonCode: text("reason_code").notNull(),
  reason: text("reason").notNull(),
  amountCents: integer("amount_cents").notNull(),
  // ISSUED | VOIDED
  status: text("status").notNull().default("ISSUED"),
  issuedByUserId: varchar("issued_by_user_id"),
  issuedByLabel: text("issued_by_label"),
  issuedAt: timestamp("issued_at").defaultNow().notNull(),
  voidedByUserId: varchar("voided_by_user_id"),
  voidedByLabel: text("voided_by_label"),
  voidedAt: timestamp("voided_at"),
  voidReason: text("void_reason"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// credit memo -> invoice. Same shape and same rules as payment_applications;
// the two are summed together in the invoice rollup (§5 Q2, one pool).
export const creditApplications = pgTable("credit_applications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  creditMemoId: varchar("credit_memo_id").notNull().references(() => creditMemos.id),
  invoiceId: varchar("invoice_id").notNull().references(() => invoices.id),
  amountCents: integer("amount_cents").notNull(),
  appliedByUserId: varchar("applied_by_user_id"),
  appliedByLabel: text("applied_by_label"),
  appliedAt: timestamp("applied_at").defaultNow().notNull(),
  released: boolean("released").notNull().default(false),
  releasedByUserId: varchar("released_by_user_id"),
  releasedByLabel: text("released_by_label"),
  releasedAt: timestamp("released_at"),
  releaseReason: text("release_reason"),
});

// One line per finalized Service Record on the invoice's appointment (D1),
// or a single ADJUSTMENT line for the manual/ad-hoc path - description/price
// are a snapshot taken at creation, never a live join to the service or price
// book.
export const invoiceLineItems = pgTable("invoice_line_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  invoiceId: varchar("invoice_id").notNull().references(() => invoices.id),
  serviceId: varchar("service_id").references(() => services.id),
  serviceRecordId: varchar("service_record_id").references(() => serviceRecords.id),
  // SERVICE | AGREEMENT_COVERED | INITIAL_CHARGE | ADDON | SURCHARGE | FEE |
  // DISCOUNT | ADJUSTMENT.
  // AGREEMENT_COVERED (PLAN_BILLING_V1_1_EXECUTION.md §2.1) is the visible-but-
  // not-chargeable line for work the agreement's billing plan already bills
  // through the nightly run: always $0 and non-taxable, structurally distinct
  // from a chargeable line so it can never drift into one and double-bill.
  // INITIAL_CHARGE (D4) is the agreement's down payment - on the first visit's
  // invoice (Pass 11d) or issued up front from the agreement card; its
  // description is the initialChargeType's label plus the agreement's name.
  // SURCHARGE (Pass 23, C3.6) is the field surcharge the technician recorded
  // on a ticket (serviceRecords.surchargeCents): one line per such ticket,
  // "<label> - <service type> - <date>", carrying the ticket's serviceId and
  // serviceRecordId beside its SERVICE / AGREEMENT_COVERED line, taxed as a
  // SERVICE line is, chargeable even on a covered visit.
  lineType: text("line_type").notNull().default("ADJUSTMENT"),
  description: text("description").notNull(),
  quantity: integer("quantity").notNull().default(1),
  unitPriceCents: integer("unit_price_cents").notNull(),
  amountCents: integer("amount_cents").notNull(),
  taxable: boolean("taxable").notNull().default(false),
  taxCents: integer("tax_cents").notNull().default(0),
  sortOrder: integer("sort_order"),
});

// A charge that is due: source records why (SCHEDULE_DRIVEN from the
// nightly billing run; INITIAL_CHARGE from the agreement's initial charge
// issued as a receivable at start, D4, with the fixed periodKey
// INITIAL_CHARGE_PERIOD_KEY so it can fire once per agreement; SERVICE_DRIVEN
// is the remaining source from PLAN_BILLING_V1.md §1.6, not built -
// generateInvoiceFromServiceRecord covers path 1 without going through this
// table). periodKey identifies the billing cycle within the agreement (its
// scheduled charge date) - the unique index on (agreementId, periodKey) is
// what makes the nightly run idempotent: a double-run or a manual re-trigger
// can never bill the same period twice.
export const billingEvents = pgTable("billing_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  agreementId: varchar("agreement_id").notNull().references(() => agreements.id),
  source: text("source").notNull(), // SCHEDULE_DRIVEN | SERVICE_DRIVEN | INITIAL_CHARGE
  periodKey: text("period_key").notNull(),
  amountCents: integer("amount_cents").notNull(),
  invoiceId: varchar("invoice_id").references(() => invoices.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Rendered PDF artifacts, per PLAN_BILLING_V1.md §1.7: "what you sent is
// what you can always re-produce, byte for byte." contentBase64 stores the
// PDF itself (base64 in a text column rather than a native bytea type -
// simplest path with Drizzle, and invoice-sized PDFs are small enough that
// the ~33% encoding overhead doesn't matter); contentHash (sha256 of the
// raw PDF bytes) is what lets a later regeneration be verified against the
// original without re-storing it. kind=INVOICE since Pass 50 (C6.3h): a
// copy that went to a customer, one row per invoice AND checksum
// (documents_invoice_hash_uidx; keepInvoiceDocumentCopy in storage.ts) and
// never changed afterwards. The invoice's PDF itself is rendered at every
// request and is not a row here; the rows stored before that pass (one per
// invoice, made at the first request) stay as records.
export const documents = pgTable("documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  kind: text("kind").notNull(), // INVOICE | STATEMENT | SERVICE_REPORT
  invoiceId: varchar("invoice_id").references(() => invoices.id),
  // A SERVICE_REPORT document's identity (PLAN_ROADMAP_V2.md C3.5, Pass 22;
  // canon §12): the ticket it reports. One per ticket by partial unique index
  // (document-bootstrap.ts), rendered on the first request and kept until the
  // ticket's content is written again - a re-post, an office edit that
  // changed something, a material row added by the legacy route - which
  // deletes the row so the next request renders the ticket as it now stands.
  // Null on every other kind, as invoice_id is null on a statement.
  serviceRecordId: varchar("service_record_id").references(() => serviceRecords.id),
  // A STATEMENT document's identity (PLAN_ROADMAP_V2.md C2.5, Pass 15): who
  // it is for, which variant (LOCATION | ACCOUNT | ZERO_BALANCE_LETTER -
  // shared/statements.ts), the period it rolls up (period_from null for a
  // letter, which speaks as of period_to) and who asked for it. Null on an
  // INVOICE document, exactly as invoice_id is null on a statement. One row
  // per generation, on request only, never re-rendered in place: a second
  // request for the same period is a second row, byte-identical when the
  // ledger has not moved (the renderer is deterministic), so the office can
  // always reproduce what it sent. Added by server/document-bootstrap.ts.
  statementVariant: text("statement_variant"),
  customerId: varchar("customer_id").references(() => customers.id),
  locationId: varchar("location_id").references(() => locations.id),
  periodFrom: date("period_from"),
  periodTo: date("period_to"),
  // Pass 47 (C6.3b): the closing balance a LOCATION / ACCOUNT statement
  // printed, kept so the email that carries it can state the same figure
  // without re-deriving it from a ledger that has moved since. Null on a
  // letter, on every other kind and on a statement stored before Pass 47
  // (its email then leaves the balance line out).
  statementBalanceCents: integer("statement_balance_cents"),
  generatedByUserId: varchar("generated_by_user_id"),
  generatedByLabel: text("generated_by_label"),
  contentHash: text("content_hash").notNull(),
  contentBase64: text("content_base64").notNull(),
  mimeType: text("mime_type").notNull().default("application/pdf"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Pass 65 (PLAN_ROADMAP_V2.md C3.11a): files people add - shared/stored-files.ts. Archived when removed or replaced, never
// deleted: a disclosure printed with one may have to be shown for two years.
export const storedFiles = pgTable("stored_files", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  kind: text("kind").notNull(),
  locationId: varchar("location_id").references(() => locations.id),
  materialProductId: varchar("material_product_id").references(() => materialProducts.id),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  pageCount: integer("page_count"),
  contentHash: text("content_hash").notNull(),
  contentBase64: text("content_base64").notNull(),
  uploadedByUserId: varchar("uploaded_by_user_id"),
  uploadedByLabel: text("uploaded_by_label"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  archivedAt: timestamp("archived_at"),
  archivedByLabel: text("archived_by_label"),
});
export type StoredFile = typeof storedFiles.$inferSelect;

// Pass 66 (PLAN_ROADMAP_V2.md C3.11b): a termite disclosure - shared/termite-disclosure.ts. A draft until it is printed; then its form is a
// TERMITE_DISCLOSURE document, the files behind it are named, and it changes no more.
export const termiteDisclosures = pgTable("termite_disclosures", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  customerId: varchar("customer_id").notNull().references(() => customers.id),
  locationId: varchar("location_id").notNull().references(() => locations.id),
  workKind: text("work_kind").notNull(),
  content: jsonb("content").notNull(),
  preparedByUserId: varchar("prepared_by_user_id"),
  preparedByName: text("prepared_by_name"),
  preparedByLicense: text("prepared_by_license"),
  documentId: varchar("document_id").references(() => documents.id),
  attachedFileIds: jsonb("attached_file_ids"),
  printedAt: timestamp("printed_at"),
  printedByLabel: text("printed_by_label"),
  discardedAt: timestamp("discarded_at"),
  createdByLabel: text("created_by_label"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
export type TermiteDisclosure = typeof termiteDisclosures.$inferSelect;

// Append-only, immutable comp basis ledger - PLAN_BILLING_V1.md §1.6.2:
// "PestFlow computes earnings. QuickBooks pays them." Phase 1 builds only
// this basis; the comp-plan/rate engine that reads it is Phase 2/3. Never
// updated or deleted once written (see storage.ts - IStorage exposes no
// update/delete for this table, only create-via-finalizeServiceRecord and
// reads) - corrections are new adjustment entries, never mutations, same
// discipline as invoices and credit memos. technicianId/technicianName are
// a snapshot of serviceRecords' own technician snapshot, not a live join -
// changing a technician's profile later must never alter historical
// earnings basis.
export const productionValueEntries = pgTable("production_value_entries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  serviceRecordId: varchar("service_record_id").notNull().references(() => serviceRecords.id),
  technicianId: varchar("technician_id"),
  technicianName: text("technician_name"),
  agreementId: varchar("agreement_id").references(() => agreements.id),
  serviceTypeId: varchar("service_type_id").references(() => serviceTypes.id),
  // SCHEDULED_AGREEMENT_SERVICE | ONE_TIME_SERVICE | CALLBACK | SURCHARGE.
  // SURCHARGE (Pass 23, C3.6) is the separate, additive credit for the field
  // surcharge line recorded on the ticket (serviceRecords.surchargeCents):
  // one per ticket beside its main entry, the posting technician's, its
  // amount the surcharge's - TRANSITIONAL until Phase 7's per-plan selector
  // (shared/field-surcharge.ts SURCHARGE_CREDIT_RULE). The four rows from
  // before Pass 23 (unit 15's collector inference) stand as history.
  basis: text("basis").notNull(),
  productionValueCents: integer("production_value_cents").notNull(),
  contractPriceCentsSnapshot: integer("contract_price_cents_snapshot"),
  expectedServiceCountSnapshot: integer("expected_service_count_snapshot"),
  finalizedAt: timestamp("finalized_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const communications = pgTable("communications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  customerId: varchar("customer_id").notNull().references(() => customers.id),
  locationId: varchar("location_id").references(() => locations.id),
  opportunityId: varchar("opportunity_id").references(() => opportunities.id),
  opportunityActivityId: varchar("opportunity_activity_id").unique().references(() => opportunityActivities.id),
  type: text("type").notNull(),
  direction: text("direction").notNull(),
  subject: text("subject"),
  body: text("body"),
  nextActionDate: date("next_action_date"),
  actorLabel: text("actor_label"),
  sentAt: timestamp("sent_at").defaultNow().notNull(),
  status: text("status").default("sent"),
});

// Branding fields feed the invoice/statement document renderer
// (server/documents/**) - PLAN_BILLING_V1.md §1.7. remitTo* is deliberately
// separate from any Contact/BillingProfile record: it's who the org itself
// is (their own letterhead), not a payer or a customer-facing contact.
export const organizations = pgTable("organizations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  status: text("status").notNull().default("active"),
  logoUrl: text("logo_url"),
  primaryColorHex: text("primary_color_hex"),
  remitToName: text("remit_to_name"),
  remitToAddress: text("remit_to_address"),
  remitToEmail: text("remit_to_email"),
  remitToPhone: text("remit_to_phone"),
  // Pass 62 (C3.9): the Texas Pest Control License number of the business. Printed on service reports and invoices.
  businessLicenseNumber: text("business_license_number"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// One identity table for everyone, office and field (owner decision 2,
// 2026-09-19; PLAN_ROADMAP_V2.md C2.2 then C5.7). `role` is a role profile's
// KEY (Pass 37, shared/role-profiles.ts); `status` is the LOGIN flag
// (server/auth.ts refuses a login that is not "active"). Since Pass 38 the
// technician profile lives here too (shared/technicians.ts): `technicianStatus`
// (ACTIVE | INACTIVE | TERMINATED; NULL = not a technician - the marker, no
// boolean) is the FIELD-availability flag the board and the pickers filter
// on, deliberately separate from the login flag (a technician who never signs
// in is inactive as a login and ACTIVE in the field), with `licenseId`,
// `color` (the board's row dot) and `technicianNotes` beside it; `phone` is
// any user's. `displayName` is NOT stored - it is "First Last"
// (shared/users.ts userDisplayName). The email is unique whatever its case:
// the `users_email_uidx` index on lower(email) declared below is the one the
// auth bootstrap creates on an established database (Pass 39, C5.8, replaced
// the column-level `.unique()` a db:push database used to get instead).
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("admin"),
  status: text("status").notNull().default("active"),
  phone: text("phone"),
  licenseId: text("license_id"),
  color: text("color"),
  technicianNotes: text("technician_notes"),
  technicianStatus: text("technician_status"),
  // Pass 56 (C5.9): when this person last set a password; null = never, so
  // they cannot sign in until they accept an invite. Written with the hash
  // (and by the first sign-in of a login that predates the column), never
  // through the users write.
  passwordSetAt: timestamp("password_set_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  emailIdx: uniqueIndex("users_email_uidx").on(sql`lower(${table.email})`),
}));

// Pass 56 (C5.9; shared/user-login.ts): the links a person sets a password
// with - an invite or a reset. Its own table rather than a purpose of
// `access_tokens`, which belongs to an invoice (invoice_id NOT NULL). Only the
// token's SHA-256 is kept. Live while `usedAt` and `revokedAt` are null and
// `expiresAt` is ahead; at most one per user is live. `emailMessageId` names
// the message that carried it (null = copied by the office), so a message the
// vendor refuses withdraws its own link. Created by
// server/user-login-bootstrap.ts with org_id NOT NULL.
export const userLoginLinks = pgTable("user_login_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  userId: varchar("user_id").notNull().references(() => users.id),
  purpose: text("purpose").notNull(), // INVITE | PASSWORD_RESET
  tokenHash: text("token_hash").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  emailMessageId: varchar("email_message_id"),
  createdByUserId: varchar("created_by_user_id"),
  createdByLabel: text("created_by_label"),
  usedAt: timestamp("used_at"),
  revokedAt: timestamp("revoked_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tokenHash: uniqueIndex("user_login_links_token_hash_uidx").on(table.tokenHash),
  user: index("user_login_links_user_id_idx").on(table.userId),
}));

export const auditLogs = pgTable("audit_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: varchar("entity_id").notNull(),
  action: text("action").notNull(),
  userId: varchar("user_id"),
  actorLabel: text("actor_label"),
  beforeJson: jsonb("before_json"),
  afterJson: jsonb("after_json"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  // Pass 32 (C5.1a): both reads filter on (org, entity_type, entity_id IN
  // ...) - the History tab ORs a dozen such lists. Created on an existing
  // database by server/audit-bootstrap.ts (CREATE INDEX IF NOT EXISTS).
  entityIdx: index("audit_logs_entity_idx").on(table.orgId, table.entityType, table.entityId),
}));

// Transactional outbox for the four integration ports (server/integrations/**).
// A domain change and its outbox_events row are written in the same DB
// transaction; the worker (server/jobs/outbox-worker.ts, Pass 42 - C6.2b)
// drains PENDING rows with retries. This is what makes "invoice synced to
// QuickBooks" reliable instead of best-effort. Its first producer is the
// batch card charge (port 'payments', event 'charge_invoice').
//   status          PENDING (waiting, not before availableAt) | PROCESSING
//                   (claimed, lockedAt) | SENT (handled - `result` says how) |
//                   FAILED (gave up after the attempts limit; lastError)
//   idempotencyKey  the producer's key: the same key enqueues once per org
//   batchKey        groups the events one confirmation enqueued (the progress read)
//   result          what the handler answered (PestFlow's own ids and words only)
export const outboxEvents = pgTable("outbox_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  port: text("port").notNull(), // 'payments' | 'accounting' | 'crm' | 'inventory' | 'email' (Pass 46)
  eventType: text("event_type").notNull(), // e.g. 'charge_invoice', 'send_message', 'push_invoice', 'emit_consumption'
  payload: jsonb("payload").notNull(),
  status: text("status").notNull().default("PENDING"), // PENDING | PROCESSING | SENT | FAILED
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  processedAt: timestamp("processed_at"),
  availableAt: timestamp("available_at").defaultNow().notNull(),
  lockedAt: timestamp("locked_at"),
  idempotencyKey: text("idempotency_key"),
  batchKey: text("batch_key"),
  result: jsonb("result"),
}, (table) => ({
  statusIdx: index("outbox_events_status_idx").on(table.status),
  orgIdx: index("outbox_events_org_id_idx").on(table.orgId),
  idempotency: uniqueIndex("outbox_events_idempotency_uidx").on(table.orgId, table.idempotencyKey),
  batchIdx: index("outbox_events_batch_key_idx").on(table.orgId, table.batchKey),
}));

// Pass 46 (PLAN_ROADMAP_V2.md C6.3): the org's email provider account - the
// credentials and the sender the email port (server/integrations/email/)
// builds its adapter from. One row per org and provider, like
// payment_provider_accounts: the API key and the webhook signing secret are
// stored ENCRYPTED (server/integrations/payments/credentials.ts, the same
// master key) with a short fingerprint beside each for the audit trail; no
// read ever answers a secret (shared/email.ts EmailProviderAccountSummary).
// `fromAddress` must be on a domain the org verified at the vendor - PestFlow
// does not check that, the vendor's refusal is shown. `replyTo` null = the
// org's Remit To email. `redirectTo` (decision 11c) sends every message to
// that one address instead of its recipients while set. A disconnect clears
// the secrets and sets `inactive`; the row is never deleted. Created by
// server/email-bootstrap.ts.
export const emailProviderAccounts = pgTable("email_provider_accounts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  provider: text("provider").notNull().default("resend"), // resend (fake on a dev boot that allows it)
  apiKeyEncrypted: text("api_key_encrypted"),
  apiKeyFingerprint: text("api_key_fingerprint"),
  webhookSecretEncrypted: text("webhook_secret_encrypted"),
  webhookSecretFingerprint: text("webhook_secret_fingerprint"),
  fromName: text("from_name"),
  fromAddress: text("from_address"),
  replyTo: text("reply_to"),
  redirectTo: text("redirect_to"),
  status: text("status").notNull().default("active"), // active | inactive
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  orgProvider: uniqueIndex("email_provider_accounts_org_provider_uidx").on(table.orgId, table.provider),
}));

// Pass 46 (C6.3): one row per message PestFlow was asked to send - the log
// the office reads ("what was sent to whom, and what became of it"). Written
// QUEUED in the transaction that enqueues its outbox job; the worker and the
// vendor's webhook move `status` forward (shared/email.ts
// EMAIL_MESSAGE_STATUSES) - the row's facts (who, to whom, about what) are
// never edited. The BODY is not stored: it carries the pay link, whose token
// exists nowhere in the database but hashed. `payLinkEncrypted` holds that
// link encrypted ONLY while the message is still QUEUED, so a retry sends the
// same message (the vendor refuses a reused request key with a different
// body) and never mints a second link; it is cleared the moment the message
// is sent or fails. `toAddresses` / `ccAddresses` are who it was addressed
// to; `redirectedTo` is where it really went when the test redirect was on.
// The vendor's message id is NOT here - it lives in email_provider_messages.
export const emailMessages = pgTable("email_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  kind: text("kind").notNull().default("INVOICE"), // INVOICE | STATEMENT | SERVICE_REPORT | PAYMENT_RECEIPT | REFUND_NOTICE | PAYMENT_RETURN_NOTICE | CHARGE_DECLINE_NOTICE | USER_INVITE | PASSWORD_RESET (shared/email.ts EMAIL_MESSAGE_KINDS)
  invoiceId: varchar("invoice_id").references(() => invoices.id),
  // An INVOICE message: the kept copy of the PDF it carried (Pass 50: the
  // copy with that checksum, shared by every message that carried the same
  // bytes), set when the message is first attempted. A
  // STATEMENT message: the statement's document, set when it is queued (a
  // statement's row is never deleted). Null on a SERVICE_REPORT message - a
  // report's document row is deleted whenever the ticket is written again,
  // so the message points at the ticket instead.
  documentId: varchar("document_id").references(() => documents.id),
  // Pass 47 (C6.3b): what a non-invoice message is about. serviceRecordId is
  // a SERVICE_REPORT message's ticket; customerId / locationId name whose
  // statement or report it was (locationId null on an account statement), so
  // the Email card's list can say so and History knows where to write.
  serviceRecordId: varchar("service_record_id").references(() => serviceRecords.id),
  customerId: varchar("customer_id").references(() => customers.id),
  locationId: varchar("location_id").references(() => locations.id),
  // Pass 48 (C6.3c): the payment a receipt or a refund notice is about, and
  // the refund a notice is about. An automatic message with nobody to write
  // to has an empty `toAddresses` and is FAILED from the start.
  paymentId: varchar("payment_id").references(() => payments.id),
  paymentRefundId: varchar("payment_refund_id").references(() => paymentRefunds.id),
  // Pass 56 (C5.9): the PestFlow user a USER_INVITE or PASSWORD_RESET message
  // is for. While such a message is QUEUED its link is kept in
  // `payLinkEncrypted`, as a pay link is, and cleared the same way.
  userId: varchar("user_id").references(() => users.id),
  toAddresses: jsonb("to_addresses").$type<string[]>().notNull(),
  ccAddresses: jsonb("cc_addresses").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  // Pass 55 (C6.3i part 2): the office's addresses this message was copied
  // to as a BCC. NULL until the message is first attempted (and on every
  // message from before Pass 55); set then - [] when nothing is copied - and
  // never changed, so a retry sends the same message. Under the test
  // redirect it is who WOULD have been copied.
  bccAddresses: jsonb("bcc_addresses").$type<string[]>(),
  subject: text("subject").notNull(),
  note: text("note"),
  includePayLink: boolean("include_pay_link").notNull().default(true),
  // Pass 49: a PAYMENT_RETURN_NOTICE can go without the invoices' PDFs; every other kind ignores it.
  includeAttachments: boolean("include_attachments").notNull().default(true),
  payLinkIncluded: boolean("pay_link_included").notNull().default(false),
  payLinkEncrypted: text("pay_link_encrypted"),
  status: text("status").notNull().default("QUEUED"), // QUEUED | SENT | DELIVERED | BOUNCED | COMPLAINED | FAILED
  failureMessage: text("failure_message"),
  redirectedTo: text("redirected_to"),
  batchKey: text("batch_key"),
  idempotencyKey: text("idempotency_key"),
  sentByUserId: varchar("sent_by_user_id"),
  sentByLabel: text("sent_by_label"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  sentAt: timestamp("sent_at"),
  statusAt: timestamp("status_at"),
}, (table) => ({
  invoiceIdx: index("email_messages_invoice_id_idx").on(table.invoiceId),
  orgCreatedIdx: index("email_messages_org_created_idx").on(table.orgId, table.createdAt),
  idempotency: uniqueIndex("email_messages_idempotency_uidx").on(table.orgId, table.idempotencyKey),
  batchIdx: index("email_messages_batch_key_idx").on(table.orgId, table.batchKey),
  documentIdx: index("email_messages_document_id_idx").on(table.documentId),
  serviceRecordIdx: index("email_messages_service_record_id_idx").on(table.serviceRecordId),
  paymentIdx: index("email_messages_payment_id_idx").on(table.paymentId),
}));

// Pass 46 (C6.3): the vendor's id of a message it accepted - provider-side,
// like payment_provider_charges: the webhook finds the message by it, and it
// reaches no answer, audit row or log.
export const emailProviderMessages = pgTable("email_provider_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  messageId: varchar("message_id").notNull().references(() => emailMessages.id),
  provider: text("provider").notNull(),
  providerMessageId: text("provider_message_id").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  message: uniqueIndex("email_provider_messages_message_id_uidx").on(table.messageId),
  providerMessage: index("email_provider_messages_provider_message_idx").on(table.provider, table.providerMessageId),
}));

// Pass 50 (C6.3h): the kept invoice copies a message carried when it carried
// more than one - a PAYMENT_RETURN_NOTICE attaches a PDF per reopened
// invoice. One row per message and copy; never updated. Created by
// server/email-bootstrap.ts.
export const emailMessageDocuments = pgTable("email_message_documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orgId: varchar("org_id").notNull(),
  messageId: varchar("message_id").notNull().references(() => emailMessages.id),
  documentId: varchar("document_id").notNull().references(() => documents.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  messageDocument: uniqueIndex("email_message_documents_message_document_uidx").on(table.messageId, table.documentId),
  documentIdx: index("email_message_documents_document_id_idx").on(table.documentId),
}));

export const insertCustomerSchema = createInsertSchema(customers).omit({ orgId: true, id: true, createdAt: true });
export const insertAccountSchema = createInsertSchema(accounts).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertContactSchema = createInsertSchema(contacts).omit({ orgId: true, id: true });
export const insertLocationSchema = createInsertSchema(locations).omit({ orgId: true, id: true }).extend({ constructionType: z.enum(CONSTRUCTION_TYPES).nullable().optional() });
export const insertBillingProfileTemplateSchema = createInsertSchema(billingProfileTemplates).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertBillingProfileSchema = createInsertSchema(billingProfiles).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertCustomerNoteSchema = createInsertSchema(customerNotes).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertNoteRevisionSchema = createInsertSchema(noteRevisions).omit({ orgId: true, id: true, createdAt: true });
export const insertServiceTypeSchema = createInsertSchema(serviceTypes).omit({ orgId: true, id: true });
// lastAppointmentId is the disposition's to write (Pass 27), never a client's.
export const insertServiceSchema = createInsertSchema(services).omit({
  orgId: true,
  id: true,
  createdAt: true,
  updatedAt: true,
  lastAppointmentId: true,
  // Pass 29: the field-add stamp and the office's review stamp are the
  // server's to write (the add route with origin FIELD, the review route).
  addedInFieldByUserId: true,
  fieldReviewedAt: true,
  fieldReviewedByUserId: true,
  fieldReviewedByLabel: true,
});
export const insertAppointmentSchema = createInsertSchema(appointments).omit({ orgId: true, id: true, createdAt: true });
export const insertBillingPlanSchema = createInsertSchema(billingPlans).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertAgreementCancellationPolicySchema = createInsertSchema(agreementCancellationPolicies).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertAgreementSchema = createInsertSchema(agreements).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertAgreementTemplateSchema = createInsertSchema(agreementTemplates).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertServiceRecordSchema = createInsertSchema(serviceRecords).omit({ orgId: true, id: true, createdAt: true });
export const insertAppSettingSchema = createInsertSchema(appSettings).omit({ orgId: true, updatedAt: true });
export const insertOpportunitySchema = createInsertSchema(opportunities).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertOpportunityDispositionSchema = createInsertSchema(opportunityDispositions).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertOpportunityCategorySchema = createInsertSchema(opportunityCategories).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertAgreementTypeSchema = createInsertSchema(agreementTypes).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertRoleProfileSchema = createInsertSchema(roleProfiles).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertZoneSchema = createInsertSchema(zones).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertOpportunityAssignmentRuleSchema = createInsertSchema(opportunityAssignmentRules).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertOpportunityActivitySchema = createInsertSchema(opportunityActivities).omit({ orgId: true, id: true, createdAt: true });
export const insertProductApplicationSchema = createInsertSchema(productApplications).omit({ orgId: true, id: true });
export const insertMaterialProductSchema = createInsertSchema(materialProducts).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertTargetPestSchema = createInsertSchema(targetPests).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertInvoiceSchema = createInsertSchema(invoices).omit({ orgId: true, id: true, createdAt: true, publicId: true, invoiceNumber: true });
export const insertInvoiceLineItemSchema = createInsertSchema(invoiceLineItems).omit({ orgId: true, id: true, invoiceId: true });
export const insertPaymentSchema = createInsertSchema(payments).omit({ orgId: true, id: true, createdAt: true });
export const insertPaymentApplicationSchema = createInsertSchema(paymentApplications).omit({ orgId: true, id: true });
export const insertCreditMemoSchema = createInsertSchema(creditMemos).omit({ orgId: true, id: true, createdAt: true });
export const insertCreditApplicationSchema = createInsertSchema(creditApplications).omit({ orgId: true, id: true });
export const insertBillingEventSchema = createInsertSchema(billingEvents).omit({ orgId: true, id: true, createdAt: true });
export const insertDocumentSchema = createInsertSchema(documents).omit({ orgId: true, id: true, createdAt: true });
export const insertProductionValueEntrySchema = createInsertSchema(productionValueEntries).omit({ orgId: true, id: true, createdAt: true });
export const insertTaxRateSchema = createInsertSchema(taxRates).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertTaxRuleSchema = createInsertSchema(taxRules).omit({ orgId: true, id: true, createdAt: true, updatedAt: true });
export const insertTaxExemptionCertificateSchema = createInsertSchema(taxExemptionCertificates).omit({ orgId: true, id: true, createdAt: true });
export const insertCommunicationSchema = createInsertSchema(communications).omit({ orgId: true, id: true });
export const insertAuditLogSchema = createInsertSchema(auditLogs).omit({ orgId: true, id: true, createdAt: true });
export const insertUserSchema = createInsertSchema(users).omit({ orgId: true, id: true, passwordSetAt: true, createdAt: true, updatedAt: true });
export const insertOrganizationSchema = createInsertSchema(organizations).omit({ id: true, createdAt: true, updatedAt: true });
export const insertOutboxEventSchema = createInsertSchema(outboxEvents).omit({ orgId: true, id: true, createdAt: true, processedAt: true, status: true, attempts: true, lastError: true });

export type Customer = typeof customers.$inferSelect;
export type InsertCustomer = z.infer<typeof insertCustomerSchema>;
export type Account = typeof accounts.$inferSelect;
export type InsertAccount = z.infer<typeof insertAccountSchema>;
export type Contact = typeof contacts.$inferSelect;
export type InsertContact = z.infer<typeof insertContactSchema>;
export type Location = typeof locations.$inferSelect;
export type InsertLocation = z.infer<typeof insertLocationSchema>;
export type BillingProfileTemplate = typeof billingProfileTemplates.$inferSelect;
export type InsertBillingProfileTemplate = z.infer<typeof insertBillingProfileTemplateSchema>;
export type BillingProfile = typeof billingProfiles.$inferSelect;
export type InsertBillingProfile = z.infer<typeof insertBillingProfileSchema>;
// Pass 40 (C6.1): written by storage alone (never from a request body), so
// no drizzle-zod insert schema - the select and insert row types only. The
// card row is StoredPaymentMethod: shared/payments.ts owns `PaymentMethod`.
export type PaymentProviderAccount = typeof paymentProviderAccounts.$inferSelect;
export type InsertPaymentProviderAccount = typeof paymentProviderAccounts.$inferInsert;
export type PaymentProviderCustomer = typeof paymentProviderCustomers.$inferSelect;
export type StoredPaymentMethod = typeof paymentMethods.$inferSelect;
export type InsertStoredPaymentMethod = typeof paymentMethods.$inferInsert;
export type CustomerNote = typeof customerNotes.$inferSelect;
export type InsertCustomerNote = z.infer<typeof insertCustomerNoteSchema>;
export type NoteRevision = typeof noteRevisions.$inferSelect;
export type InsertNoteRevision = z.infer<typeof insertNoteRevisionSchema>;
export type ServiceType = typeof serviceTypes.$inferSelect;
export type InsertServiceType = z.infer<typeof insertServiceTypeSchema>;
/** Pass 38 (C5.7): the old technicians row, projected from a users row (shared/technicians.ts). The name stays so the client's readers need no sweep. */
export type Technician = TechnicianSummary;
export type Service = typeof services.$inferSelect;
export type InsertService = z.infer<typeof insertServiceSchema>;
export type Appointment = typeof appointments.$inferSelect;
export type InsertAppointment = z.infer<typeof insertAppointmentSchema>;
export type BillingPlan = typeof billingPlans.$inferSelect;
export type InsertBillingPlan = z.infer<typeof insertBillingPlanSchema>;
export type AgreementCancellationPolicy = typeof agreementCancellationPolicies.$inferSelect;
export type InsertAgreementCancellationPolicy = z.infer<typeof insertAgreementCancellationPolicySchema>;
export type Agreement = typeof agreements.$inferSelect;
export type InsertAgreement = z.infer<typeof insertAgreementSchema>;
export type AgreementTemplate = typeof agreementTemplates.$inferSelect;
export type InsertAgreementTemplate = z.infer<typeof insertAgreementTemplateSchema>;
export type ServiceRecord = typeof serviceRecords.$inferSelect;
export type InsertServiceRecord = z.infer<typeof insertServiceRecordSchema>;
export type AppSetting = typeof appSettings.$inferSelect;
export type InsertAppSetting = z.infer<typeof insertAppSettingSchema>;
export type Opportunity = typeof opportunities.$inferSelect;
export type InsertOpportunity = z.infer<typeof insertOpportunitySchema>;
export type OpportunityDisposition = typeof opportunityDispositions.$inferSelect;
export type InsertOpportunityDisposition = z.infer<typeof insertOpportunityDispositionSchema>;
export type OpportunityCategory = typeof opportunityCategories.$inferSelect;
export type InsertOpportunityCategory = z.infer<typeof insertOpportunityCategorySchema>;
export type AgreementType = typeof agreementTypes.$inferSelect;
export type InsertAgreementType = z.infer<typeof insertAgreementTypeSchema>;
export type RoleProfile = typeof roleProfiles.$inferSelect;
export type InsertRoleProfile = z.infer<typeof insertRoleProfileSchema>;
export type RoleProfilePermission = typeof roleProfilePermissions.$inferSelect;
export type Zone = typeof zones.$inferSelect;
export type InsertZone = z.infer<typeof insertZoneSchema>;
export type OpportunityAssignmentRule = typeof opportunityAssignmentRules.$inferSelect;
export type InsertOpportunityAssignmentRule = z.infer<typeof insertOpportunityAssignmentRuleSchema>;
export type TechnicianPreference = typeof technicianPreferences.$inferSelect;
export type AppointmentTechnician = typeof appointmentTechnicians.$inferSelect;
export type OpportunityActivity = typeof opportunityActivities.$inferSelect;
export type InsertOpportunityActivity = z.infer<typeof insertOpportunityActivitySchema>;
export type ProductApplication = typeof productApplications.$inferSelect;
export type InsertProductApplication = z.infer<typeof insertProductApplicationSchema>;
export type MaterialProduct = typeof materialProducts.$inferSelect;
export type InsertMaterialProduct = z.infer<typeof insertMaterialProductSchema>;
export type TargetPest = typeof targetPests.$inferSelect;
export type InsertTargetPest = z.infer<typeof insertTargetPestSchema>;
export type Invoice = typeof invoices.$inferSelect;
export type InsertInvoice = z.infer<typeof insertInvoiceSchema>;
export type InvoiceLineItem = typeof invoiceLineItems.$inferSelect;
export type InsertInvoiceLineItem = z.infer<typeof insertInvoiceLineItemSchema>;
export type Payment = typeof payments.$inferSelect;
export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type PaymentApplication = typeof paymentApplications.$inferSelect;
export type PaymentProviderCharge = typeof paymentProviderCharges.$inferSelect;
export type AutoChargeRun = typeof autoChargeRuns.$inferSelect;
export type PaymentRefund = typeof paymentRefunds.$inferSelect;
export type PaymentProviderEvent = typeof paymentProviderEvents.$inferSelect;
export type AccessToken = typeof accessTokens.$inferSelect;
export type UserLoginLink = typeof userLoginLinks.$inferSelect;
export type InsertPaymentApplication = z.infer<typeof insertPaymentApplicationSchema>;
export type CreditMemo = typeof creditMemos.$inferSelect;
export type InsertCreditMemo = z.infer<typeof insertCreditMemoSchema>;
export type CreditApplication = typeof creditApplications.$inferSelect;
export type InsertCreditApplication = z.infer<typeof insertCreditApplicationSchema>;
export type BillingEvent = typeof billingEvents.$inferSelect;
export type InsertBillingEvent = z.infer<typeof insertBillingEventSchema>;
export type Document = typeof documents.$inferSelect;
export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type ProductionValueEntry = typeof productionValueEntries.$inferSelect;
export type InsertProductionValueEntry = z.infer<typeof insertProductionValueEntrySchema>;
export type TaxRate = typeof taxRates.$inferSelect;
export type InsertTaxRate = z.infer<typeof insertTaxRateSchema>;
export type TaxRule = typeof taxRules.$inferSelect;
export type InsertTaxRule = z.infer<typeof insertTaxRuleSchema>;
export type TaxExemptionCertificate = typeof taxExemptionCertificates.$inferSelect;
export type InsertTaxExemptionCertificate = z.infer<typeof insertTaxExemptionCertificateSchema>;
export type Communication = typeof communications.$inferSelect;
export type InsertCommunication = z.infer<typeof insertCommunicationSchema>;
export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
/** A user as any authenticated screen may see one: the row without its password hash (GET /api/users, /api/auth/me). */
export type UserSummary = Omit<User, "passwordHash">;
export type Organization = typeof organizations.$inferSelect;
export type InsertOrganization = z.infer<typeof insertOrganizationSchema>;
export type OutboxEvent = typeof outboxEvents.$inferSelect;
export type EmailProviderAccount = typeof emailProviderAccounts.$inferSelect;
export type EmailMessageRow = typeof emailMessages.$inferSelect;
export type EmailProviderMessage = typeof emailProviderMessages.$inferSelect;
export type InsertOutboxEvent = z.infer<typeof insertOutboxEventSchema>;
