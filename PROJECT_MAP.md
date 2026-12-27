# PestFlow Project Map

Mechanical reference only — stack, entry points, directories, environment. For domain rules, read
`CANONICAL_DOMAIN_RULES_V1.md`. For current priorities, read `CURRENT_FOCUS.md`.

## Stack
- Frontend: React + Vite + Tailwind
- Backend: Express + TypeScript
- ORM: Drizzle
- Database: Postgres
- Runtime: Node 22.12+ (`.nvmrc` pins 24; `engines` in `package.json` enforces the floor)
- Local DB: Docker Compose

## Entry points
- Server entry: `server/index.ts` — also where every `bootstrap*()` call is sequenced on boot
- Build script: `script/build.ts`
- Every HTTP route is under `/api` (behind `requireAuth` + `attachOrgStorage`, `server/index.ts`) except ONE
  since Pass 41: `POST /webhooks/payments/:providerAccountId`, the payment provider's webhook, registered in
  `server/routes.ts` before the SPA catch-all. It has no session; the signature over the raw body
  (`req.rawBody`, kept by `express.json`'s `verify`) is its credential.
  Since Pass 44 (C6.2d) FOUR more, the pay link's public routes in `server/public-pay-routes.ts`:
  `GET /public/pay/:token` (the page's data), `GET /public/pay/:token/document` (the stored invoice PDF),
  `POST /public/pay/:token/intent` and `POST /public/pay/:token/complete`. No session either: the token's
  SHA-256 finds the organization (`findAccessTokenOrgId`, `server/pay-link-token.ts`). Rate limited in process
  (`server/rate-limit.ts`; the numbers are `PAY_LINK_RATE_LIMITS` in `shared/pay-link.ts`), answered
  `no-store` / `no-referrer` / `noindex`, and logged by their own router with `[token]` in place of the token
  (the `/api` response logger never sees them). The page itself is the client route `/pay/:token`
  (`client/src/pages/pay-invoice.tsx`), which `App.tsx` renders BEFORE the login gate and which loads none of
  the app's queries.

## Important directories
- `server/` — backend app: `routes.ts` (every HTTP route, always via `req.storage`, never raw Drizzle),
  `storage.ts` (the single `IStorage`/`DatabaseStorage` repository — all org-scoped queries live here),
  `db.ts` (connection pool), `*-bootstrap.ts` (idempotent schema/seed scripts, one per feature area,
  run on every boot), `jobs/` (background work started in `server/index.ts`: `billing-run.ts`, the nightly
  billing run and, since Pass 51, the nightly auto-charge after it under one database lock (`runNightlyJob`) - since Pass 52
  with the run's invoices queued for email in between (`runInvoiceEmailCycle`: bill, email, charge) -, and since
  Pass 42 `outbox-worker.ts`, the in-process poller that drains `outbox_events` - today
  the batch card charge's `charge_invoice` jobs and, since Pass 46, each email message's `send_message` job, which since
  Pass 52 leave 0.6 seconds apart), `documents/`
  (PDF/HTML rendering), `integrations/` (the vendor ports - PLAN_BILLING_V1.md §0.4: `payments/types.ts` the
  port the domain imports, `payments/index.ts` the factory, `payments/providers/stripe.ts` the ONLY file that
  imports the `stripe` SDK, `payments/providers/fake.ts` the smoke test's double, `payments/credentials.ts` the
  encryption at rest; `outbox/index.ts` is `recordOutboxEvent`, whose rows `jobs/outbox-worker.ts` drains since
  Pass 42; `accounting/`, `crm/`, `inventory/` are types only - Pass 40, C6.1; the port's
  `charge` / `cancelCharge` / `refund` / `handleWebhook` are implemented in both adapters since Pass 41, C6.2a;
  since Pass 46, C6.3, `email/` is the second port built: `email/types.ts` the port (`send` - accepted, refused
  for good, or thrown to be retried - and `handleWebhook`), `email/index.ts` the factory,
  `email/providers/resend.ts` the ONLY file that knows Resend's API (plain `fetch`, no SDK and no new
  dependency), `email/providers/fake.ts` the smoke test's double; the key and the webhook secret are encrypted
  by `payments/credentials.ts` under the same master key)
- `client/` — frontend app (`src/pages/`, `src/components/`, `src/lib/`)
- `shared/` — schema, types, and cross-cutting constants shared by both client and server
  (`schema.ts`, `permissions.ts` - the permission list and the `can()` registry -, `role-profiles.ts`,
  `users.ts` - the display name, the login-status vocabulary, the email helpers -, `technicians.ts` -
  the technician status vocabulary and the `TechnicianSummary` projection `GET /api/technicians`
  answers since Pass 38 (a technician is a users row) -, `technician-preferences.ts`,
  `appointment-crew.ts`, `money.ts`, `production-value.ts`, `audit.ts`, `app-settings.ts` - the settings keys
  labelled for the Settings page's "Recent settings changes" list, Pass 39 -, `payment-methods.ts` - the card on
  file and the payment provider account: the vocabulary, the summaries every read answers (display fields, never
  a provider id), the error codes, Pass 40 -, `payment-charges.ts` - charging an invoice to a card on file and the
  card icon: the refusal codes and the shapes the charge, its options read and the two icon reads answer, Pass 41
  -, `auto-charge.ts` - which card an invoice is charged to, which invoices the batch charge prompt offers, and
  the shapes of its three routes and of the outbox job, Pass 42 -, `process-card.ts` - the keyed-in card, Pass 43
  -, `pay-link.ts` - the "pay this invoice" link: the flow, the limits, the refusal codes and what the office
  routes and the public page answer, Pass 44 -, `email.ts` - email delivery: the message states, who an
  invoice is emailed to, the shapes the Settings card, the Send dialog and the batch answer, the refusal codes
  and the invoice email's fixed template (`buildInvoiceEmail`), Pass 46 -, `returned-payments.ts` - a check the bank
  sent back: the reasons, who may be returned and why not, the two settings, the shapes of the payment modal and of the
  alert, Pass 49; since Pass 51 `auto-charge.ts` also holds the nightly auto-charge - its settings, the retry schedule,
  the hold reasons, the run log's shapes - and `payment-methods.ts` the card's authorization for automatic charges;
  since Pass 52 `email.ts` also holds the unsent-invoice list's shapes and the nightly send's two setting keys; since
  Pass 53 the kinds of payment a receipt tick exists for, their setting keys and defaults, and the refund notice's
  recipient choice with its resolver; since Pass 54 the invoice email's four rewordable parts - their setting keys, limits
  and built-in wording -, the six placeholders, and the validate / fill functions the server and the Settings preview share;
  since Pass 55 the office copy - its kinds, setting keys and defaults, the address validation, and the two functions
  that decide which tick a message falls under and who is copied (`officeCopyKindOf`, `resolveOfficeCopy`); `user-login.ts` -
  invites, password resets and the password rules: the page's paths, how long a link lives, the limits, the Users card's login badge,
  Pass 56). Which screens a role may open is `client/src/lib/page-access.ts` (Pass 57): the sidebar, the Operations Home and
  the router read it; `useCan(permission)` in `hooks/use-auth.ts` is a button's check. `org-time.ts` (Pass 58) answers every question
  about a day - today, the day of a timestamp, a range - in the organization's time zone, loaded at boot by `server/org-time-zone.ts`
  and carried to the client with the login. `construction-type.ts` (Pass 59) - the three values of a location's construction
- `script/` — build/util scripts

## Migration convention
No `drizzle-kit generate`/`migrations/` directory. The core tables come from `npm run db:push` on a
fresh database; every later schema change is hand-written idempotent SQL in `server/*-bootstrap.ts`
files (`CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, guarded backfills,
a one-time table merge that returns silently once the old table is gone - Pass 38's
`technician-users-bootstrap.ts` - and a guarded column drop or foreign-key add - Pass 39's
`billing-profile-bootstrap.ts`: `DROP COLUMN` behind a column-exists check, `ADD CONSTRAINT` behind a
`pg_constraint` check by column, each printed once and silent after; Pass 40's
`payment-methods-bootstrap.ts` creates its three tables behind a table-exists check and names its keys and
indexes the way `db:push` does, and since Pass 41 also adds the three card columns on `payments` and creates
`payment_provider_charges` / `payment_provider_events`, because they reference `payment_methods`; Pass 41's
`role-profile-bootstrap.ts` creates `role_profile_seeded_grants`, the record that makes a later-added permission's
grant to a built-in profile happen once; Pass 42 adds each new column in the bootstrap that OWNS its table -
`agreements.payment_method_id` in `agreement-bootstrap.ts`, because bootstraps that run before the payment-methods
one select every agreements column, with its foreign key added by `payment-methods-bootstrap.ts` once
`payment_methods` exists; Pass 44's `access-tokens-bootstrap.ts` creates `access_tokens`, and the two
configuration-id columns on `payment_provider_accounts` are added by `payment-methods-bootstrap.ts`, which owns
that table; Pass 45's `payment_refunds` table and `payments.refunded_cents` are in `payments-bootstrap.ts`, which
owns `payments`, with a one-time row for each payment refunded whole before it, and `payment_provider_refunds` is
in `payment-methods-bootstrap.ts` beside `payment_provider_charges`; Pass 46's `email-bootstrap.ts` creates
`email_provider_accounts`, `email_messages` and `email_provider_messages`, and `billing_profiles.billing_email`
is added by `billing-profile-bootstrap.ts`, which owns that table; Pass 47 adds
`documents.statement_balance_cents` in `document-bootstrap.ts` and `email_messages.service_record_id` /
`customer_id` / `location_id` in `email-bootstrap.ts` - each in the bootstrap that owns its table; Pass 48 adds
`email_messages.payment_id` / `payment_refund_id` there too; Pass 49 adds the return columns of `payments` and
`payment_applications.released_by_return` in `payments-bootstrap.ts`, `opportunities.priority` / `payment_id` and the
`BILLING` category in `service-scheduling-bootstrap.ts` - the key to `payments` is added by `payments-bootstrap.ts`, which
runs later - and `email_messages.include_attachments` in `email-bootstrap.ts`; Pass 50 replaces the index
`documents_invoice_id_uidx` by `documents_invoice_hash_uidx` in `document-bootstrap.ts` and creates
`email_message_documents` in `email-bootstrap.ts`; Pass 51 adds the five authorization columns of `payment_methods`,
creates `auto_charge_runs` and adds `payment_provider_charges.auto_charge_run_id` in `payment-methods-bootstrap.ts`,
which owns all three; Pass 56 adds `users.password_set_at` in `auth-bootstrap.ts`, creates `user_login_links` in
`user-login-bootstrap.ts` and adds `email_messages.user_id` in `email-bootstrap.ts`), run in sequence on every server
boot via `server/index.ts`. This is why
every pass's verification includes booting the server twice — the second boot is what proves the
migration is actually idempotent, not just correct on a fresh database.

## Environment
Required env vars (see `.env`):
- `DATABASE_URL`
- `PGHOST`
- `PGPORT`
- `PGUSER`
- `PGPASSWORD`
- `PGDATABASE`
- `SESSION_SECRET` - signs every sign-in. A production server does not start unless it is 32 characters or more and not the example
  (`server/production-start.ts`, Pass 60)
- `PORT`
- `PAYMENT_CREDENTIALS_KEY` (Pass 40, C6.1) - the master key that encrypts the payment provider's secret key and
  webhook signing secret at rest (`server/integrations/payments/credentials.ts`, AES-256-GCM): 32 bytes as 64 hex
  characters or base64. Make one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
  Unset, the server boots and warns every time, and Settings → Payments cannot store a key (503
  `PAYMENT_CREDENTIALS_KEY_MISSING`). Changing it orphans the stored secrets - save the provider keys again.
  Since Pass 46 (C6.3) the SAME key encrypts the email provider's API key and webhook signing secret (Settings →
  Email) - the name is narrower than its use; there is no second key - and, briefly, the pay link of an email
  that is waiting to be retried.
- `APP_BASE_URL` (Pass 44, C6.2d) - the address customers reach this server at, e.g. `https://app.example.com`
  (`http://localhost:5000` on a dev machine): what a pay link starts with (`<APP_BASE_URL>/pay/<token>`). An
  absolute http(s) address with no path (`server/app-base-url.ts`). Needed when a link is made, not at boot:
  unset or unusable, the server boots and warns every time, and "Pay link" on an invoice is refused (409
  `PAY_LINK_BASE_URL_MISSING`), and since Pass 56 an invite or a password reset too (409 `USER_LOGIN_LINK_NO_BASE_URL`); in
  production the first admin's link in the boot log needs it as well. It must be the address the CUSTOMER can open - a LAN or localhost address makes
  links only the office can use.

Optional (dev only):
- `PAYMENT_PROVIDER_FAKE_ALLOWED=1` - lets Settings → Payments connect the `fake` provider
  (`server/integrations/payments/providers/fake.ts`, an in-process double with no network) so a smoke test can
  drive the SetupIntent / confirm / remove paths without a Stripe key. Refused in production.
- `EMAIL_PROVIDER_FAKE_ALLOWED=1` (Pass 46, C6.3) - lets Settings → Email connect the `fake` email provider
  (`server/integrations/email/providers/fake.ts`, an in-process double that mails nothing; the first
  recipient's mailbox name picks the outcome - `refuse…`, `throw…`, `flaky…`, anything else accepted). Refused
  in production. With it, `EMAIL_FAKE_OUTBOX_DIR=<a folder>` makes the double write each accepted message there
  as a JSON file (who, the body, each attachment's name / size / SHA-256) - how a smoke test reads what would
  have been mailed. The email provider itself has NO env var: its key, sender and test redirect are per
  organization, in Settings → Email.

## Local startup
1. `docker compose up -d`
2. `npm run db:push` (first time on a machine - the core tables)
3. `npm run dev` (`npm run dev:full` does 1 and 3)
