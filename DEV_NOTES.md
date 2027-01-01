# Dev Notes

## Known good local setup
- Node 24.21.0 / npm 11 on Windows 11 (Node 22.12+ also works; Node 20 is end-of-life)
- Docker Desktop running
- Repo path: `C:\Dev\PestFlow` (not under OneDrive - see below)
- `gh` (GitHub CLI) logged in once per machine (`gh auth login`), so a session can open the pass's
  PR at the end (`AGENT_WORKING_AGREEMENT.md`). Unauthenticated, the session hands the owner the PR
  title, body and compare link instead - it cannot run the login flow itself.

## Startup
- First time on a machine: `docker compose up -d`, then `npm run db:push`, then `npm run dev`
- After that: `npm run dev:full` (= `docker compose up -d && npm run dev`)

## Backing up and restoring the local database
Dump from inside the container and copy the file out. Do **not** use
`docker exec pestflow-db pg_dump ... > dump.sql` in PowerShell: 5.1's `>` writes UTF-16LE and
produces a dump `psql` cannot read.

- `docker exec pestflow-db pg_dump -U pestflow -d pestflow -f /tmp/dump.sql`
- `docker cp pestflow-db:/tmp/dump.sql .\pestflow.sql`

Restore into an **empty** database. The dump carries the schema, so this replaces `db:push` - do not
run `db:push` afterwards.

- `npm run db:reset`, then give Postgres a few seconds to accept connections
- `docker cp .\pestflow.sql pestflow-db:/tmp/restore.sql`
- `docker exec pestflow-db psql -U pestflow -d pestflow -v ON_ERROR_STOP=1 -f /tmp/restore.sql`
- `npm run dev` - the bootstraps migrate the restored data the rest of the way

`ON_ERROR_STOP=1` matters: without it a failing statement leaves a half-restored database that still
looks like it worked. Keep dumps out of the repo (`*.sql` is not gitignored) and off OneDrive.

**Never restore over an older database** (found 2026-12-02, moving the work to a second machine): a
custom-format dump restored with `pg_restore --clean --if-exists` into a database that already held an
older copy only drops the objects the dump contains, so a table a later pass dropped survives from the
old copy. There it was `technicians` (dropped by Pass 38): `bootstrapTechnicianUsers` found it and logged
`column "user_id" does not exist` on every boot, with the server otherwise running. Restore into an
empty database as above; to check an existing one, compare
`SELECT tablename FROM pg_tables WHERE schemaname = 'public'` with the dump's `pg_restore -l` list.

## A second dev machine
- The other machine's repo is `C:\dev\PestFlow-main`, on Node 26.13.1 / npm 11.20 (the pinned version is
  24, `.nvmrc`). Its npm does not run dependency install scripts until they are approved (the `esbuild`
  and `bufferutil` warnings after `npm ci`); the app runs without them.
- `git pull`, `npm ci` (again after any checkout that changes `package.json`), then the database: dump on
  the old machine, restore into an EMPTY database on the new one (above).
- `.env` is per machine. `PAYMENT_CREDENTIALS_KEY` differs per machine, so the Stripe keys are entered
  again under Settings → Payments after a restore (a provider row saved under another machine's key does
  not decrypt).
- The agent's scratchpad is per machine and per session: a kit a handoff names (`smoke40.mts`,
  `pass41-inventory.md`) exists only where that session ran.

## Payments (Stripe) locally - Pass 40 (C6.1), Pass 41 (C6.2a), Pass 42 (C6.2b) and Pass 43 (C6.2c)
- Add `PAYMENT_CREDENTIALS_KEY` to `.env` (64 hex characters; `PROJECT_MAP.md` has the one-liner) and restart,
  or Settings → Payments cannot store a key and every boot warns.
- Connect a Stripe **test** account on Settings → Payments: mode Test, the `pk_test_...` publishable key and
  the `sk_test_...` secret key from the Stripe dashboard. Never a live key on the dev database.
- Then Edit Location on any customer shows "Cards on file" - Add card opens Stripe's own card field (test
  card 4242 4242 4242 4242, any future expiry, any CVC and ZIP; 4000 0000 0000 0002 is declined, 4000 0025
  0000 3155 asks for 3-D Secure). The card number never reaches PestFlow. The dialog is Stripe's
  Payment Element (Pass 40b's one-line Card Element was taken back in Pass 40c) with Link and the wallets asked
  off, a required Cardholder name above it and an optional nickname below.
- A smoke test without a key starts the server with `PAYMENT_PROVIDER_FAKE_ALLOWED=1` and connects
  `provider: "fake"` through `PUT /api/payment-provider` (see the Pass 40 smoke test in the session's
  scratchpad); the fake provider is refused without that flag and always in production.
- **Charging (Pass 41).** With a test account connected and a card on file, open an issued invoice with a
  balance: "Charge card on file" sits after Record Payment. Stripe's test cards decide the outcome - save
  4000 0000 0000 0341 as a card on file to see a decline at charge time (it attaches and then declines),
  4000 0027 6000 3184 (Stripe's "always authenticate" card) to see "the bank requires the cardholder to
  authenticate" (recorded Failed, nothing charged; 4000 0025 0000 3155 will NOT show it - once saved through a
  SetupIntent it charges without a prompt). Check the numbers against Stripe's testing page if one behaves
  differently. An approved charge shows in the Stripe dashboard under Payments with the description "Invoice
  INV-...". Refund it from the location's ledger (Payments and credits → Refund - since Pass 45 with an
  amount and without releasing it first; see "Partial refunds" below); the refund appears in the dashboard too.
- **The webhook (Pass 41).** Settings → Payments prints the endpoint address
  (`<site>/webhooks/payments/<provider account id>`) and the three events to select. Stripe cannot reach
  `localhost`: on a dev machine run the Stripe CLI, `stripe listen --forward-to
  localhost:5000/webhooks/payments/<provider account id>`, and paste the `whsec_...` it prints into the
  Webhook signing secret field (the CLI's secret, not the dashboard endpoint's). Without a stored secret a
  delivery is refused 409; a wrong one 400. The charge itself does not need the webhook - it is answered
  in the same request - the webhook covers a refund made in the Stripe dashboard and a charge that
  settles late.
- The fake provider's charge is decided by the amount's last two digits: ..05 declines, ..55 wants the
  cardholder, ..77 stays pending (a webhook settles it), ..99 fails the request, anything else succeeds;
  its webhook signature is the hex HMAC-SHA256 of the raw body under the stored signing secret, sent as
  `x-pestflow-signature` (the Pass 41 smoke test in the session's scratchpad drives all of it).
- **Auto-charge (Pass 42).** Two ways to make an invoice eligible: tick "Auto-charge the card on file" on a
  billing profile (Edit Location) - it reaches invoices issued AFTER that, never the ones already open - or pick
  a "Card for this agreement" on the agreement form, which reaches the agreement's open invoices at once. Then
  "Charge cards on file" on the Invoices screen (or the button in the Batch Invoice result view) lists them;
  Confirm queues the charges and the dialog shows each one being answered. The charges run in the server
  process (`server/jobs/outbox-worker.ts`, a 5-second poller) - restart the server and a queued charge is picked
  up again; nothing is charged twice. To see a decline in a batch, use Stripe's 4000 0000 0000 0341 as the card
  on file; with the fake provider an invoice total ending ..05 declines.
- The outbox, by hand: `SELECT status, attempts, last_error, result FROM outbox_events ORDER BY created_at DESC`.
  SENT = handled (the result says captured / failed / skipped), PENDING with `attempts` > 0 = waiting to be
  retried after an error, FAILED = gave up after 5 attempts or no handler.
- **Process card (Pass 43).** With a test account connected, open any customer → the location's Invoices tab →
  the Balance card → **Process card**. The dialog opens at the location's open balance; type the amount, the
  card (4242 4242 4242 4242 approves; 4000 0000 0000 0002 is declined - a Failed payment row appears and the
  dialog stays open; 4000 0025 0000 3155 opens the bank's 3-D Secure test prompt over the dialog - Complete
  charges, Fail records a Failed row) and Charge. The payment appears under "Payments and credits" as Card,
  Captured, unapplied - Apply puts it on an invoice, Refund sends it back. Tick "Also save this card on file"
  (the cardholder name is then required) and the card appears in Edit Location's Cards on file. Nothing reaches
  PestFlow or Stripe until Charge is clicked; a charge shows in the Stripe dashboard as "Card payment on
  account" under the customer. What the form offers besides a card (Link, wallets, bank debits, pay-later) is
  whatever Settings → Payment methods in the Stripe dashboard enables - nothing is hidden in code; methods that
  redirect to another site never appear here. Check the card numbers against Stripe's testing page if one
  behaves differently.
- The safety net: with `stripe listen` forwarding (above), a card payment whose browser tab was closed right
  after the bank approved is still recorded when `payment_intent.succeeded` arrives. Without the webhook that
  payment exists only in the Stripe dashboard.
- **The pay link (Pass 44).** Add `APP_BASE_URL=http://localhost:5000` to `.env` and restart (without it the
  server boots with a warning and the popover says why no link can be made). Open an issued invoice with a
  balance → **Pay link** in the modal's header (beside the status badge) → **Copy pay link**. Paste the address
  into a private / incognito window - no login - and you should see the company, the invoice's number, dates,
  Bill To name, total and balance, "View invoice (PDF)", a Name on card field and Stripe's form. Pay with
  4242 4242 4242 4242: the page turns into a receipt, the invoice is Paid, and the payment is listed as Card,
  Captured, collected by "Customer (pay link)" with the name in its memo. 4000 0000 0000 0002 is declined (a
  Failed payment row; the form stays); 4000 0025 0000 3155 opens the bank's 3-D Secure test prompt. Reload a
  paid invoice's link: "Paid in full". **Revoke** in the popover, reload: "This payment link is no longer
  active". Each Copy is a new link; the address is shown once and cannot be recovered - copy another.
  A link built on `localhost` only works on this machine; a customer needs `APP_BASE_URL` to be the public
  address. Apple Pay / Google Pay need https and (Apple Pay) the domain registered in Stripe's dashboard
  under Settings → Payments → Payment method domains, so neither shows on localhost.
- **What to set in the Stripe dashboard for it (test mode first).** Settings → Payments → Payment methods:
  create two configurations and paste each one's id (`pmc_…`) into PestFlow's Settings → Payments →
  "Payment methods per form". *Process card*: Cards on, everything else off (Link and the wallets too).
  *Pay link page*: Cards, Apple Pay and Google Pay on; bank debits (ACH), buy-now-pay-later, Cash App Pay and
  Amazon Pay off until C6.4 builds ACH properly; Link as you prefer (off to start). A blank field uses the
  account's default configuration. An id Stripe does not know makes that form's payment fail with "not
  available right now" - check the id. Receipts: PestFlow sends its own since Pass 48, and Stripe can send one
  too - Settings → Business → Customer emails → "Successful payments", to the address on the account's Stripe
  Customer (set when its first card was added - it can be stale or missing; to our knowledge not automatically
  in test mode). **Once PestFlow's receipt switch is on, turn Stripe's off**, or a card customer gets two;
  nothing in PestFlow checks or changes that setting.
- The pay link's safety net is the same webhook: with `stripe listen` forwarding, a payment whose tab was
  closed after the bank approved is recorded and applied when `payment_intent.succeeded` arrives.
- The public routes' limits are per process (`PAY_LINK_RATE_LIMITS`, `shared/pay-link.ts`): 60 requests per 5
  minutes and 20 dead links per 15 minutes per address, 10 payment attempts per hour per link; a restart
  clears them. The address is `req.ip`, which trusts ONE proxy hop (`trust proxy`, `server/auth.ts`): on a
  server reached directly, with no proxy in front, a caller can forge `X-Forwarded-For` and dodge the
  per-address limits (the per-link limit still holds) - put it behind a proxy that sets the header.
- The fake provider's "Process card" intent is confirmed the moment it is created, by the amount's last two
  digits: ..05 declined, ..55 3-D Secure left open, ..77 a bank debit still processing, ..33 never attempted,
  ..99 the request fails, anything else approved (the Pass 43 smoke test drives the two routes and the webhook
  with it; the browser dialog has no form for the fake provider and says so).
- **Partial refunds (Pass 45).** Restart the server first - the boot adds `payment_refunds`,
  `payments.refunded_cents` and `payment_provider_refunds` (three lines, once). As a manager or admin, open a
  customer → the location's Invoices tab → "Payments and credits": every confirmed or captured payment with
  anything left has **Refund**. With a test account connected, pay an invoice by card (Charge card on file, or
  a pay link) and click Refund on that payment: the dialog opens at the whole amount - change it to part, e.g.
  $20.00 of $100.00. Because the money is applied, the dialog says which invoice it is taken from and what
  that invoice will owe again; type a reason and confirm. Expect: the row reads "$100.00 - $20.00 refunded"
  with a "Partially refunded" label and a line for the refund; the invoice is open again for $20.00 with a
  released $100.00 application and a new $80.00 one; History on the payment says "Payment partially
  refunded"; the Stripe dashboard shows a $20.00 refund on the payment. Refund again (any number of times),
  then the rest: the payment becomes Refunded. One cent more than what is left is refused. A check or cash
  payment refunds the same way once confirmed - a record only, nothing goes to Stripe. A payment on two
  invoices asks which to take it from.
- **A refund made in the Stripe dashboard** (needs the webhook - `stripe listen` forwarding as above, with
  `charge.refunded` among the events): refund PART of a test payment in the dashboard. Expect the same result
  as above, signed "System" with the reason "Refunded at the payment provider"; the money is taken from the
  payment's unapplied part first, then from its newest application (which reopens that invoice for the
  refunded amount). `SELECT event_type, outcome, note FROM payment_provider_events ORDER BY received_at DESC`
  shows each delivery: `refunded` with what is left, or `ignored` when the event only repeats a refund
  PestFlow itself sent. To see a refusal, refund more in the dashboard than PestFlow still shows, then try the
  remainder from PestFlow - Stripe refuses and the dialog shows its reason; the attempt stays in
  `payment_refunds` as FAILED and is shown nowhere else.
- **What Stripe does on a refund (from memory - confirm in your test, none of it is in PestFlow's code).**
  PestFlow sends its own notice since Pass 48 (the button, or the switch on Settings → Email). Stripe emails one
  only if Settings → Business → Customer emails → "Refunds" is on AND the payment's Stripe Customer has an email
  (set when the account's first card was added; a pay-link or keyed-card payment's customer may have none) -
  **turn it off once PestFlow's switch is on**. The money usually reaches
  the card in 5-10 business days. Stripe keeps the original processing fee. A refund that fails AFTER it
  looked done (rare for cards - a closed account) is not reversed by PestFlow, and is not even logged unless
  the webhook endpoint also subscribes to `refund.failed` / `charge.refund.updated` (Settings lists three
  events; these are not among them).
- The fake provider's refund is decided by the REFUND amount's last two digits: ..05 the bank refuses
  (failed), ..77 pending at the provider (counted at once), ..99 the request fails, anything else succeeds; it
  keeps a refunded total per charge and refuses a refund past it. Its `charge.refunded` body is
  `{ paymentIntentId, amount, amountRefunded, refunded, metadata }` - `amountRefunded` is the RUNNING total
  (the Pass 45 smoke test in the session's scratchpad drives all of it).

## Email (Resend) locally - Pass 46 (C6.3)

PestFlow emails an invoice through an email provider - Resend - whose account is per organization, set on
Settings → **Email** (Manage Settings). There is no email env var: the API key is pasted into the card and
stored encrypted under `PAYMENT_CREDENTIALS_KEY` (the same key the payment provider uses; without it the card
says so and Save is refused). **Restart `npm run dev:full` after the merge** - the restart adds
`billing_profiles.billing_email` and creates `email_provider_accounts`, `email_messages` and
`email_provider_messages`.

**Before the first send, turn the test redirect on.** The dev database's customers carry real-looking
addresses (`david@goldengatefoods.com`, `sarah@goldengatefoods.com`, ...). Put your own address in **Test
redirect** on the Email card: every message then goes to you alone, with "[Test redirect]" in its subject and a
line naming who it was for, and the card shows a "Test redirect on" badge. Clear the field to send for real.

**Setting Resend up** (the steps were checked against Resend's documentation on 2026-12-11; the exact DNS
values are the ones Resend's dashboard shows for YOUR domain - copy them from there, not from here):
1. Create the account at resend.com.
2. Domains → Add domain. Resend recommends a subdomain (for example `mail.yourdomain.com`) so this mail's
   reputation stays apart from your office mail's.
3. Add the DNS records it lists at your DNS host, each exactly as the dashboard shows it (expect DKIM and SPF
   records - TXT and MX; the page read on 2026-12-11 did not print them, so the dashboard is the authority). A
   DMARC record is separate and advisable.
4. Press Verify and wait until the domain shows as verified. Until a domain is verified Resend refuses to send
   from it ("The domain is not verified"), and its own onboarding address only sends to the account's own
   email ("You can only send testing emails to your own email address") - PestFlow shows either refusal as the
   message's failure reason.
5. API Keys → create a key with **sending access** (that is all PestFlow needs).
6. Settings → Email in PestFlow: paste the key, type the From name and a From address on the verified domain,
   Save. Reply-To is the Remit To email (Settings → Organization) unless you type another.
7. For delivered / bounced: Webhooks → add the endpoint address the card prints, for the events
   `email.delivered`, `email.bounced`, `email.complained`, `email.failed`; paste its signing secret into the
   card. The endpoint must be an address Resend can reach - **not `localhost`** - so on a dev machine skip this
   step (or use a tunnel): a message then stops at "Sent" and is never marked Delivered or Bounced.

**Testing without mailing anyone** - Resend's test addresses (each also takes a label,
`delivered+anything@resend.dev`): `delivered@resend.dev` is accepted and delivered, `bounced@resend.dev` hard
bounces, `complained@resend.dev` is marked as spam, `suppressed@resend.dev` is treated as a suppressed
address (no label). They count against the account's quota. Without the webhook an accepted message reads
"Sent" in PestFlow whatever became of it (a bounce is reported only by the webhook).

**What to check by hand** (none of it has been rendered in a browser, and no message has ever reached a real
mailbox - the Resend adapter was written from the documentation and never run against Resend):
- **Settings → Email**: connect, the "Connected · Resend" badge, the From line, the webhook endpoint address,
  the test redirect and its badge, Recent messages with the "Failed, bounced and spam only" box, Recent
  changes, Disconnect.
- **An invoice**: open an issued invoice → **Send** in the header beside Pay link. The dialog shows who it
  will go to and where that address came from (the billing profile's Billing Email, the billed location's
  primary contact, or the customer's email), a CC field, a note, "Include a pay link" (greyed with the reason
  when the invoice is paid, Stripe is not connected or `APP_BASE_URL` is unset) and the attached PDF's name.
  Send: the toast says queued, "Sending..." shows beside the button for a few seconds, then the header reads
  "Sent <date>", the button reads "Send again", and History has "Invoice emailed" (and "Pay link created").
  The mail has the PDF attached and a "Pay online" button that opens the pay page.
- **A refusal**: with a From address on an unverified domain, the header shows
  "Email failed" in red (hover for the reason), the dialog's "Already sent" list shows it, the invoice is NOT
  marked Sent, and History has "Invoice email failed".
- **Mark as sent without emailing**: bottom left of the Send dialog on an invoice not yet sent - the old "Mark
  Sent" (the footer button is gone). History now says "Invoice marked sent".
- **A billing email**: Edit Location → the billing profile → **Billing Email**; the Send dialog then offers it.
- **Batch Invoice** → Generate → **Email all**: the block under the buttons counts queued / sent / failed and
  lists each invoice skipped for want of an address (click one to open it).
- **Service Ticket Review** → finalize the last ticket of a visit: the prompt says "Generate & Send also
  emails it ... to <address>", or why it cannot (the button is then disabled).

**What a message is in the database**: `SELECT status, to_addresses, subject, failure_message, redirected_to,
sent_by_label, created_at FROM email_messages ORDER BY created_at DESC`; its job is the `outbox_events` row
with `port = 'email'` (`attempts`, `last_error` while it is being retried - 30 s, 2 min, 4.5 min, 8 min, then
the message is FAILED); the vendor's id is in `email_provider_messages` and nowhere else.

**The fake email provider** (the smoke test's; it mails nothing): start the server with
`EMAIL_PROVIDER_FAKE_ALLOWED=1` and the Email card offers "Fake provider (dev)" - any API key is accepted. The
first recipient's mailbox name picks the outcome: `refuse…@` a final refusal, `throw…@` fails every time (a
retry, FAILED on the fifth attempt), `flaky…@` fails once then is accepted, anything else is accepted. With
`EMAIL_FAKE_OUTBOX_DIR=<folder>` each accepted message is written there as JSON (who, the body, each
attachment's name, size and SHA-256). Its webhook: `POST /webhooks/email/<account id>` with header
`x-pestflow-signature` = the hex HMAC-SHA256 of the raw body under the stored signing secret, body
`{ "type": "email.bounced", "data": { "email_id": "<vendor id>", "bounce": { "message": "..." } } }`
(the Pass 46 smoke test in the session's scratchpad drives all of it). Never set either variable in
production; the fake is refused there whatever the variable says.

### Statements and service reports by email - Pass 47 (C6.3b)

**Restart `npm run dev:full` after the merge** - the restart adds `documents.statement_balance_cents` and
`email_messages.service_record_id` / `customer_id` / `location_id` (four "added column" lines, once). **Keep
the test redirect on** - both documents default to the customers' real-looking addresses.

Send needs the Send Invoice permission (support, manager, admin); a technician sees the documents and no Send.
**What to check by hand** (none of it has been rendered in a browser; no message has reached a real mailbox):
- **A statement**: a location's Invoices tab → Statement → generate → **Send** beside Open PDF / Download. The
  dialog names who it goes to and where that address came from (the Bill To rule - the same as an invoice's), a
  CC, a note and the attached PDF's name; there is no pay link and no "Mark as sent". The mail's subject is
  "Statement from <company> - <from> to <to>", its body states "Balance as of <to>: $X" and the PDF is attached
  under the name Download gives it. Try the account statement ("for your N locations") and a paid-in-full
  letter (a location that owes nothing).
- **The statement's line** under "Statements" on the Invoices tab: a compact Send on each stored statement and,
  once sent, "Emailed to <address> on <date>" in place of the old "statements are not emailed yet". A statement
  generated BEFORE this pass can be sent; its mail has no balance line (the figure was not kept then).
- **A service report**: Service Ticket Review, or the location's Services tab → **Send** beside Service Report /
  Download. The default is the SERVICE location's primary contact (else the customer's email); when the payer's
  address differs (set a Billing Email on the billing profile to see it) a "CC the payer (<address>)" box
  appears, unchecked. An unposted ticket has no Send.
- **History**: "Statement emailed" on the location's History (an account statement's is on the customer's
  account-level History); "Service report emailed" on the ticket. A refusal - a From address on an unverified
  domain - shows "Email failed" beside the Send button and "Statement email failed" in History.
- **Settings → Email → Recent messages**: each line names what it was about ("Account statement 2026-12-01 to
  2026-12-15", "Service report 2026-12-10", an invoice's number).

In the database: `SELECT kind, status, document_id, service_record_id, customer_id, location_id, to_addresses,
subject FROM email_messages ORDER BY created_at DESC` - a STATEMENT row has its `document_id`, a SERVICE_REPORT
row has `service_record_id` and a null `document_id` (the stored report row is deleted when the ticket is
rewritten; the message must not hold it). Neither kind stamps anything on `documents`.

### Receipts and refund notices by email - Pass 48 (C6.3c)

**Restart `npm run dev:full` after the merge** - the restart adds `email_messages.payment_id` and
`payment_refund_id` (two "added column" lines, once). **Set the test redirect before turning a switch on**
(Settings → Email): on 2026-12-16 it was OFF on this database with a real Resend account connected, and from then
on recording a payment mails the customer's address on file without another click.

**What to check by hand** (none of it has been rendered in a browser; no receipt has reached a real mailbox):
- **The button**: a location's Invoices tab → "Payments and credits" → **Receipt** on a payment's row, beside
  Refund. The dialog is the statement's without an attachment. Record a check against an invoice and send its
  receipt before confirming it: it reads "leaving a balance of $0.00"; confirm the check, send again: "which is now
  paid in full". A voided, failed or fully refunded payment has no Receipt.
- **The switches**: Settings → Email → "Automatic emails", both off. They cannot be turned on with no provider
  connected. With receipts on: cash against an invoice, a technician's collection at a visit and Process card each
  send one; money recorded with no invoice sends none.
- **Nobody to write to**: a customer with no email anywhere - the payment's line says the receipt failed and why.
- **The pay page**: copy a pay link, type an address under "Email me a receipt (optional)", pay. The page says a
  receipt is on its way; it arrives with the switch off too. Leave the field empty with the switch off: nothing.
- **A refund**: each refund now has its own line with **Send notice**. The mail names the refund and the payment,
  not the invoice and not your reason.
- **History** on the payment: "Receipt emailed", "Refund notice emailed", and the failures.

`SELECT kind, status, payment_id, payment_refund_id, to_addresses, sent_by_label, failure_message FROM email_messages
ORDER BY created_at DESC` shows them. If an automatic message could not even be written, the server prints
`[payment-email] the receipt for payment ... was not queued` and the payment stands.

### Bounced checks and returned payments - Pass 49 (C6.5)

**Restart `npm run dev:full` after the merge** - the restart adds the columns (a dozen "added column" lines, once) and the
"Billing" opportunity category.

**Set up first** (Settings): under Billing Defaults, the returned-check fee's default amount (blank = none) and whether
a payment nobody has confirmed yet may be marked returned (off). Under the opportunity assignment rules, one rule with
Source = "Returned payment" and the AR manager - without it the alerts arrive unassigned. Keep the test redirect on
(Settings → Email) while trying the notice.

**What to check by hand** (none of it has been rendered in a browser):
- **The payment modal**: a location's Invoices tab → "Payments and credits" → **Details** on any payment. Refund moved here
  from the row. Returned shows for a manager or admin, on a check or "other" only. On an unconfirmed check it is
  greyed out and the modal says why, unless the setting allows it.
- **Returned**: record a check against an invoice, confirm it, open Details → Returned. Pick a reason and the day, tick the
  fee. The invoice reopens for exactly the check's amount, the fee is a new invoice, the payment reads Returned. Then it
  asks whether to email the customer; "Not now" sends nothing.
- **The notice**: both boxes are checked (PDFs, pay links). Each attached PDF shows the balance as it stands now.
- **The alert**: a red count on Opportunities in the sidebar, "High priority" at the top of the queue, a flag on the
  location's Opportunities tab, a red chip in the customer's header, and "Returned - needs follow-up" on the Payments
  screen. Pay and confirm every reopened invoice and void or pay the fee: it disappears everywhere by itself. "Mark resolved"
  in the modal closes it by hand.
- **Reports**: Payments → Collections for the day of the return says "Returned in this range"; the day it was received
  no longer counts it. A statement over both dates shows the payment and its return.

`SELECT status, returned_on, return_reason, return_fee_invoice_id FROM payments WHERE status = 'RETURNED'` and `SELECT status,
priority, dismissed_reason, assigned_user_id FROM opportunities WHERE payment_id IS NOT NULL` show the two halves.

**Fixed in Pass 50**: an invoice's PDF used to be made once, so one made while the invoice was paid still said "Balance
Due $0.00" after it reopened. It is rendered at every request now (next section).

### The invoice PDF follows the ledger - Pass 50 (C6.3h)

**Restart `npm run dev:full` after the merge** - the restart replaces one index on `documents` and creates
`email_message_documents` (two lines, once). The 25 invoice PDFs stored before are left as they are.

**What to check by hand** (none of it has been rendered in a browser):
- **Open PDF** on any issued invoice (the invoice modal's footer): under the totals it says **Balance Due** and
  **Balance as of <date>** - the day the invoice's ledger last moved, the issue date if it never did. Record a payment,
  open it again: Paid and the balance have moved. Mark a check Returned: the balance is back. Opening stores nothing.
- A payment still awaiting confirmation prints "Payment pending confirmation" and does not lower the balance.
- **Send** (the modal's header): each line under "Already sent" has **Open copy** - the PDF exactly as it went. Send the
  same unchanged invoice twice: both lines open the same file. Record a payment and send again: that line opens a new one.
- **Mark as sent without emailing** adds its own line to that list, with its copy.
- **Settings → Email**, recent messages: the same links; a returned payment's notice has one per attached invoice.
- **The pay page**: "View invoice (PDF)" shows the balance as it stands.

`SELECT invoice_id, count(*) FROM documents WHERE kind = 'INVOICE' GROUP BY invoice_id HAVING count(*) > 1` lists the
invoices with more than one kept copy; `SELECT m.id, m.kind, d.invoice_id, d.content_hash FROM email_message_documents e
JOIN email_messages m ON m.id = e.message_id JOIN documents d ON d.id = e.document_id` the copies a notice carried. The
dates are days in the time zone of Settings -> Time Zone (Pass 58).

### The nightly auto-charge - Pass 51 (C6.6)

**Restart `npm run dev:full` after the merge** - the restart adds five columns to `payment_methods`, creates
`auto_charge_runs` and adds one column to `payment_provider_charges` (seven lines, once). Nothing is charged by the
restart: the switch is off, and no card has an authorization on record.

**What to check by hand** (none of it has been rendered in a browser; your Stripe account is in test mode):
- **Settings → Payments**, under the provider form: **Automatic charges** - the switch, "Only invoices issued on or
  after", "Largest automatic charge" and the line "If this were on, tonight's run would charge N invoices for $X" with
  what is held and why. Before any card is authorized every invoice is held for "No authorization on record".
- **Edit Location → Cards on file**: **Authorize auto-charge** on a card's row (how it was given, a note); the row then
  says who recorded it and when; the same button withdraws it. **Add card** has the box too.
- Turn the switch on: the confirmation shows the preview for the date you pick. Nothing is charged yet.
- **Invoices**: a line "Auto-charge is on - no run yet · View" opens the log. **Run automatic charges now** there does
  tonight's run at once (an invoice already tried today is not tried again). Each run lists what it charged, what was
  declined and what it held.
- A declined charge: Stripe's test card `4000 0000 0000 0341` saves and then declines. The invoice stays open, "Charge
  cards on file" lists the invoice "Declined <date>" with "Next automatic try <date>", and - if **Settings → Email →
  "Email a notice when an automatic charge is declined"** is on - the customer's notice is in the recent messages (your
  test redirect still applies). **No opportunity yet** (Pass 51b): the **Auto-charge declined** opportunity (High
  priority, "Open payment") appears when the tries are over - after the third decline, 7 days after the first, or at
  once for a decline that is never retried (a 3-D Secure card such as `4000 0027 6000 3184`).
- On that opportunity: the Disposition menu offers follow-ups only (a call, a callback date - it stays open); **Open
  payment → Mark resolved** closes it by hand; paying or voiding the invoice closes it by itself. The sidebar's red
  count on Opportunities now adds these to the returned payments.
- **Settings → Payments → "A card saved through Process card is authorized for automatic charges"** (off). Turn it on,
  process a card with "Also save this card on file": the dialog says the authorization is recorded under your name,
  and the card's row in Cards on file then reads "by phone" with the note "Recorded with Process card".
- The payment's Details and History read "System (auto-charge)".

`SELECT r.created_at, r.trigger, r.run_date, r.livemode, r.queued, jsonb_array_length(r.held) AS held, r.note FROM
auto_charge_runs r ORDER BY r.created_at DESC` lists the runs; `SELECT c.invoice_id, p.status, p.failure_code, p.created_at
FROM payment_provider_charges c JOIN payments p ON p.id = c.payment_id WHERE c.auto_charge_run_id IS NOT NULL ORDER BY
p.created_at` every automatic try; `SELECT brand, last4, auto_charge_authorized_at, auto_charge_authorized_by_label,
auto_charge_authorization_method FROM payment_methods WHERE status = 'active'` the authorizations. The job runs at 3 AM
in the time zone of Settings -> Time Zone, and "today", the due date and the retry days are days there (Pass 58).

**Routing failed payments to the AR person** (the owner's review of Pass 51, B7 - no code, a rule you add): Settings →
Opportunities → Assignment rules → add a rule with category **Billing**, any work type, any zone, any source, and the
user who works failed payments; put it above any broader rule. Every returned payment and every declined automatic
charge raised from then on is assigned to that person at creation (the two can go to different people with two rules,
one per source: "Returned payment", "Auto-charge declined"). A rule names one user; a group is roadmap row C4.8.

### Emailing the invoices nobody sent - Pass 52 (C6.3d)

**Restart `npm run dev:full` after the merge.** There is no migration: the restart prints nothing new and sends nothing
(the switch is off, and a boot never emails).

**What to check by hand** (none of it has been rendered in a browser; keep the test redirect on):
- **Invoices**: a new button, **Email unsent invoices (1)**, beside "Charge cards on file". The 1 is INV-000269, a
  billing-run invoice that was never sent. The list shows each unsent invoice with where it came from (Billing run /
  Visit / Other), its issue date, balance and Bill To address; the billing run's are checked. **Email N invoices**
  queues them and shows each turn to Sent; **Mark N as sent without emailing** stamps the selected ones and emails
  nothing. An invoice with no address says so and can only be opened or stamped.
- Press it twice, or reopen the dialog while messages are still going: an invoice being sent reads "Sending..." and
  cannot be picked.
- **Settings → Email → Automatic emails → "Email the nightly billing run's invoices"** (off). Turning it on shows
  "Only invoices issued on or after" with today's date; nothing is sent by turning it on. From then on the 02:00 job
  emails the invoices its billing run issued, before it charges any card. To see it without waiting for 02:00 there is
  no button - `POST /api/billing-run` still writes invoices only; use Email unsent invoices for those.
- With the nightly auto-charge on and an authorized card: an invoice's email reads "Your card on file (Visa ending in
  4242) will be charged automatically on <date>. There is nothing you need to do." and has no Pay online button. Send
  on the invoice says the same. Without the authorization the Pay online button is back.
- **Settings → Email → Recent messages**: the night's messages read "System (nightly billing)" as the sender.

`SELECT i.invoice_number, i.issued_at::date, i.balance_due_cents FROM invoices i WHERE i.sent_at IS NULL AND
i.balance_due_cents > 0 AND i.status NOT IN ('DRAFT','VOID') ORDER BY 1` lists what the button counts; `SELECT
i.invoice_number, m.status, m.sent_at, m.failure_message FROM email_messages m JOIN invoices i ON i.id = m.invoice_id
WHERE m.idempotency_key LIKE 'nightly-invoice:%' ORDER BY m.created_at DESC` every message the night queued; `SELECT key,
value FROM app_settings WHERE key LIKE 'email_nightly%'` the switch and its floor date. Messages leave about 0.6 seconds
apart, so a few hundred take a few minutes.

### Which payments send a receipt, and who a refund notice goes to - Pass 53 (C6.3g)

**Restart `npm run dev:full` after the merge.** There is no migration: the restart prints nothing new and sends nothing.
Until something is changed in Settings, receipts and refund notices behave exactly as before (both switches are off on
the dev database, so nothing is automatic at all).

**What to check by hand** (none of it has been rendered in a browser; keep the test redirect on):
- **Settings → Email → Automatic emails.** Turn on "Email a receipt when a payment is taken": seven ticks appear under
  it - a card on file charged by the office, the nightly auto-charge, a pay link payment, Process card, cash / check /
  other recorded against an invoice, collected at a visit, put straight on the account. All are ticked but the last.
  Each tick saves at once and shows under "Recent settings changes" (Settings) with its before and after.
- Untick "collected at a visit", record a cash payment from a ticket's collect dialog: no receipt line on the ledger;
  **Receipt** on that payment's row still sends one. Tick it again.
- Tick "put straight on the account" and record a payment with no invoice from the location's Invoices tab: a receipt
  goes to the Bill To address.
- Turn on "Email a notice when a refund is made": a select appears - "For a pay link payment whose payer typed an
  address, send it to": the Bill To address / the address the payer typed on the pay page / both, in one message.
- Choose "the address the payer typed", open a pay link (Send on an invoice, or Pay link): under "Email me a receipt
  (optional)" the page now says "If this payment is refunded, the refund notice may also be sent to this address." Pay
  with an address typed, refund part of it from the payment modal: the notice's line on the ledger reads
  "... emailed to <that address> (address typed on the pay page)". With "both" the line lists two addresses.
- **Send notice** on a refund's line still opens with the Bill To address.

A typed address exists only for a pay link payment made while an email provider was connected (the field is offered
only then). Every other refund's notice goes to the Bill To address whatever the select says.

### The invoice email's wording - Pass 54 (C6.3i part 1)

**Restart `npm run dev:full` after the merge.** There is no migration: the restart prints nothing new and sends nothing.
Until a part is reworded every invoice email is exactly what it was.

**What to check by hand** (none of it has been rendered in a browser; keep the test redirect on):
- **Settings → Email**, below "Automatic emails": a block **Invoice email wording** reading "Built-in wording..." with an
  **Edit wording** button (Manage Settings only).
- The dialog: Subject, Greeting, Opening paragraph, Closing paragraph (optional) on the left, each showing the built-in
  wording to start with; a preview on the right with a select - a balance due with a pay link / paid in full / the card on
  file charged automatically. The preview should change as you type.
- Click a field, then a chip (Customer name, Invoice number, Invoice total, Balance due, Due date, Company name): the
  placeholder lands at the cursor.
- Type `{{invoice_no}}` in the subject: a red line under the field names it and Save wording is off.
- Type a closing ("Thank you for your business."), save, then **Send** an invoice (the dialog now shows "Subject: ..."):
  the message has your closing after the pay button and before "Questions?".
- **Reset to the built-in wording** asks first, then the block reads "Built-in wording" again.
- Settings → "Recent settings changes" lists each part you changed with its old and new wording.

`SELECT key, value FROM app_settings WHERE key LIKE 'email_invoice_wording_%'` shows what is stored (no row = built-in).
An invoice with no due date or no Bill To name prints nothing for that placeholder - check the wording around it reads
well without it ("due {{due_date}}" prints "due").

### A copy to the office, and the smaller Send box - Pass 55 (C6.3i part 2)

**Restart `npm run dev:full` after the merge.** The first restart prints one line -
`[email-bootstrap] added column email_messages.bcc_addresses` - and nothing after that. Nothing is sent, and until an
address is typed nothing is copied: every message is exactly what it was.

**What to check by hand** (none of it has been rendered in a browser; keep the test redirect on until the last step):
- **Settings → Email**, below "Invoice email wording": a block **Office copy** reading "Off. ..." with an **Edit** button
  (Manage Settings only).
- The dialog: one field "Send the copy to" (up to three addresses, commas between them) and eight ticks - only "A refund
  notice" and "A returned-payment notice" ticked. Type `nonsense`: a red line names it and Save is off. A fourth address
  is refused the same way.
- Save your own address and tick "An invoice sent by itself". The block now reads "<address> is copied on: single
  invoices, refund notices, returned-payment notices."
- **Send** on an invoice: the box is now small - the title, "To <address>", "A copy goes to the office (...)" (not while
  the test redirect is on - no copy is sent then), **Details**, Cancel and Send. **Details** opens the old fields (To, CC,
  note, pay link, subject, the attachment, "Already sent") and "Mark as sent without emailing"; "Hide details" folds it.
  An invoice with no address on file opens expanded. The same for Send on a statement and a service report, Receipt and
  Send notice on a payment.
- With the test redirect ON, the message you receive starts "Test redirect: this message was addressed - To ...; BCC
  <office> - ..." and no copy arrives. Turn the redirect off (only if the address on the invoice is yours), Send again:
  the customer's address gets the message, the office address gets the same message, and the customer's copy shows no
  trace of the office.
- "Already sent" in Details, and Settings → Email's recent messages, show "· copied to the office" on that message
  (hover for the address); the invoice's History row says "Copied to the office".
- Settings → "Recent settings changes" lists the address and each tick you changed.

`SELECT key, value FROM app_settings WHERE key LIKE 'email_office_copy_%'` shows what is stored (no address row = no
copy; no row for a tick = its default). `SELECT to_addresses, bcc_addresses, status FROM email_messages ORDER BY created_at
DESC LIMIT 5` shows what each message carried (`null` = from before this pass, or still queued).

A bounce of the office's own mailbox cannot be tried on a dev machine (the vendor's webhook cannot reach `localhost`).
It was verified against the test double only: whether Resend names the bounced recipient on a message with several is
not in its documentation, so the first real bounce of an office address is worth a look (Settings → Email, recent
messages: the customer's message should still read Sent / Delivered, with a History row "The office's copy of an email
did not arrive").

### Passwords and invites - Pass 56 (C5.9)

**Restart `npm run dev:full` after the merge.** The first restart prints three lines - `[auth-bootstrap] Pass 56: added column
users.password_set_at ...`, `[user-login-bootstrap] created table user_login_links`, `[email-bootstrap] added column
email_messages.user_id` - and nothing after that. The four demo logins keep `ChangeMe123!` on your machine. `APP_BASE_URL` must be in
`.env` (it is, since Pass 44).

**What to check by hand** (the code was run in a simulated browser; nobody has looked at it):
- **Settings → Users and technicians**: each row says "Login on", "Login off", "Invited" or "No login yet", with **Invite** or **Reset
  password** beside Edit (not on your own row).
- **Add User** with your own second address, role Technician. The invite box opens by itself: **Email it** or **Copy link**; **Not now**
  leaves them without a login. With the test redirect on, an emailed link goes to that address, and the box says so.
- Open the copied link in a private window (in your own window it signs you out of admin and in as them): the company, the name, two
  password boxes. Save and you are in, as them. Open the same link again: it says it was already used.
- Turn their login off (Edit): their window is signed out at its next click.
- The key beside your name, bottom left: **Change password**. Do this for the admin login before anyone else can reach the server.
- Sign out, **Forgot password?**, type an address: the same answer for any address; the mail comes only to a login that is on.

**In production** no demo login exists and `ChangeMe123!` opens nothing. The server's log prints one link to set the first admin's
password (`APP_BASE_URL` must be set). Then change that user's email from `admin@heritage.local` to yours in Settings → Users.

`SELECT email, status, password_set_at FROM users` shows where each login stands (no date = no login yet).

### What each role may do - Pass 57 (C5.10)

**Restart `npm run dev:full` after the merge.** The first restart prints four lines - `[role-profile-bootstrap] Pass 57: ... granted to
...` - and nothing after that. No new env, no new table.

**What to check by hand** (the code was run in a simulated browser; nobody has looked at it):
- Sign in as `tech@heritage.local`: you land on the Tech View. The menu has Customers, Tech View, Service History, Communications and
  Settings. Open a customer: no Edit, Add or Invoices tab (balances: see Pass 61 below); a phone number dials.
- Work a visit as the technician: time in, add a service, post, collect, ask to reschedule. All as before.
- Sign in as `support@heritage.local`: everything as before.
- **Settings -> Roles**: Edit customers, Schedule work, Manage agreements, View invoices and payments (the boxes themselves came with Pass 61). Tick one for
  Technician, sign in again as the technician, and that work is there. Tick Manage agreements for technicians who sell.

`SELECT p.key, x.permission FROM role_profile_permissions x JOIN role_profiles p ON p.id = x.profile_id WHERE x.permission IN
('edit_customers','schedule_work','manage_agreements','view_billing') ORDER BY 1, 2` shows who holds what.

### What day it is - Pass 58 (C5.5)

**Restart `npm run dev:full` after the merge.** The first restart may print one line - `[invoice-bootstrap] Pass 58: N invoice due
date(s) moved ...` - and nothing after that. No new env, no new table.

**What to check by hand** (the code was run in a simulated browser; nobody has looked at it):
- **Settings -> Time Zone** says Central.
- After 6 PM: record a payment. On Payments and on the customer it carries today's date, and Collections for today counts it.
- After 6 PM: issue an invoice. The invoice, its PDF and Reports -> aging say today.
- Post a ticket: the date and time on it are the ones you saw while posting.

`SELECT value FROM app_settings WHERE key = 'org_time_zone'` answers no row until someone changes the zone. To test a day from code,
import `orgToday` / `orgDayKey` from `shared/org-time.ts`; `toISOString().slice(0, 10)` is the UTC day and wrong after 6 PM.

### The ticket review screen - Pass 59 (C3.8)

**Restart `npm run dev:full` after the merge.** Two columns are added without a line in the log. No new env.

**What to check by hand** (nobody has seen it on a screen, and the width is the point of it):
- **Ticket Review**: open a posted ticket. Nothing scrolls sideways, at the window size you work at. The bottom row is five icons and
  Finalize; hover each icon.
- In the queue, clicking beside a customer's name opens the ticket; clicking the name opens the customer.
- **A location -> Edit**: Construction, beside Sq Ft. It shows on the location once set.
- **Settings -> Material Products -> Edit**: Consumable is ticked. Untick it on a trap; the list says "Not consumable".

### A clean first production start - Pass 60 (C5.11)

**Restart `npm run dev:full` after the merge.** Nothing prints and nothing changes on a development database. `GOING_LIVE.md` is the list to
follow, part 1 for the test on screen.

- To see a production start on this machine: create an empty database, `npm run db:push` against it, `npm run build`, then `npm run start` with
  `DATABASE_URL`, `SESSION_SECRET` and `APP_BASE_URL` set. Signing in needs HTTPS, so on localhost the page opens and the sign-in does not hold.
- The demo data goes into a development database that has no service types and no customers.
- The server's `/api` log lines carry the answers in development only.

### What a technician sees a customer owes - Pass 61

**Restart `npm run dev:full` after the merge.** The first restart prints one line - `[role-profile-bootstrap] Pass 61: view_balances granted to
...` - and nothing after that. No new env, no new table.

**What to check by hand** (the code was run in a simulated browser; nobody has looked at it):
- As `tech@heritage.local`, open a visit on the Tech View: under the customer it says the open balance and how old it is, or "No open balance here".
  "Due today" stays its own figure further down. The customer's page shows the same balances, still with no Invoices tab.
- Settings -> Roles -> Technician: untick **View customer balances**, save, reload as the technician. Both are gone. Tick it again.
- The same list now has a box for every permission. "View invoices and payments" brings the balances with it and says so.
- A role you made yourselves does not have the new box ticked unless it had View invoices and payments.

### The state pesticide record - Pass 62 (C3.9)

**Restart `npm run dev:full` after the merge.** Four columns are added on the first restart, silently. No new env.

**What to check by hand** (simulated browser only so far):
- Settings -> Organization Branding: **Business License # (TPCL)**. It prints on service reports and invoices, and is copied onto each ticket when
  it is posted. Tickets posted before you enter it print the current one.
- A ticket: **Also on this job** starts with the visit's support crew. Add anyone who applied, supervised or trained; each line carries
  their license as it was that day.
- A termite ticket (the service's name or category says termite, or a termite is among the pests): each material asks for **Square Feet
  Treated**, except bait. Leave it empty and an amber line says so, on the ticket and in Ticket Review. Nothing is blocked.
- Open the service report from Ticket Review and read it against 4 TAC 7.144. What has no field yet is listed in
  `CANONICAL_DOMAIN_RULES_V1.md` section 12.

### Visit length and double booking on the board - Pass 63 (C4.6)

**Restart `npm run dev:full` after the merge.** Nothing prints; no new env, table or column.

**What to check by hand** (simulated browser only, which has no layout: nobody has SEEN the cards stretch):
- A two-hour visit covers two columns in the 1-hour view, four in the 30-minute view, one in the 2-hour view. Two short visits in one
  column sit one above the other. A visit that runs past the last column is cut there.
- Place, move or reassign a visit onto time the technician already has: "Already booked then" lists the visits in the way. **Go back** changes
  nothing; **Schedule anyway** / **Save anyway** does it, and the visit's History says "Double booking confirmed".
- The same when you change a visit's end, or a service's minutes, so that it runs into another. Making it shorter never asks.
- A visit with a support technician is checked for them too.
- To double-book on purpose, click the strip under the card.

### Linear feet on termite work - Pass 64 (C3.10)

**Restart `npm run dev:full` after the merge.** Two columns are added on the first restart, silently. No new env; nothing stored changes.

**What to check by hand** (simulated browser only so far):
- A termite ticket: each material but bait has **Linear Feet Treated** and, beside it, **Square Feet Treated (optional)**. Leave the first
  empty and the amber line says so; posting is never stopped. Both print on the service report, under the product's areas.
- Settings -> Service Types -> a type -> **Area Treated**: Automatic, Linear feet, Square feet, Linear or square feet, Linear and square feet, Not
  asked for. Only someone with Manage Settings can change it. Open tickets follow the setting at once.
- Automatic reads "pretreat", "pre-treat" or "preconstruction" in the type's name or category as a pretreatment, which asks for square feet.

### Graphs, photos and labels - Pass 65 (C3.11a)

**Run `npm install` after the merge** (one new package, `pdf-lib`), then restart `npm run dev:full`. Two lines on the first restart: the table `stored_files` and the
permission `prepare_disclosures`, granted to the four built-in roles. No new env.

**What to check by hand** (simulated browser only so far, which cannot shrink or turn a picture - so look at a real phone photo):
- A location -> **Documents**: Add graph, Add photo. A photo is saved at a size worth printing. Remove asks first. History keeps both.
- Settings -> Material Products: **Add label**, then the link Label and Replace.
- Settings -> **State Documents**: the Consumer Information Sheet and the builders guide. PestFlow does not write them: the rule says the Department's own sheet
  must be used.
- A PDF locked against copying is refused with what to do about it. Many manufacturers' labels are locked: open it, print it to PDF, add that.
- Settings -> Roles: **Graphs and termite disclosures**. A role you made yourselves does not have it ticked.

### The termite disclosure - Pass 66 (C3.11b)

**Restart `npm run dev:full` after the merge** (and `npm install`, if you have not since Pass 65). One line on the first restart: the table `termite_disclosures`. No new env.

**What to check by hand** (simulated browser only so far; the PDF itself was looked at):
- A location -> **Documents** -> **New disclosure**, one of four kinds. It starts with today, the location's latest graph and, if you have a license number, you as the preparer.
- The amber line says what the form does not have yet. Nothing is blocked. **Preview** opens the draft with DRAFT at the foot of each page.
- **Print to sign** asks once, then the form is fixed. Open PDF gives the same pages later, whatever has changed since. **Copy to a new one** to change it.
- The warranty's wording comes along from the last one printed of the same kind. Check it each time.
- The price is one figure; say in "About the price" whether tax is on top. It makes no service and no invoice.
- If the browser blocks the new window, allow pop-ups for PestFlow; the PDF is also under Open PDF.

## Known issues solved
- Windows requires `cross-env` for NODE_ENV in scripts
- `.env` must be loaded with `import "dotenv/config";`
- OneDrive path caused Vite/EPERM file lock issues
- Postgres container name: `pestflow-db`

## Troubleshooting
### DB seed error: "client password must be a string"
Cause:
- `.env` not loaded or password var missing

Fix:
- ensure `import "dotenv/config";` is first in `server/index.ts`
- verify `.env` exists in project root (copy `.env.example`; do not rename it - it is tracked)

### Boot: every bootstrap logs `relation "customers" does not exist` (and similar)
Cause:
- fresh database - `npm run db:push` was never run, so none of the base tables exist. The
  `server/*-bootstrap.ts` scripts alter and seed tables; they do not create the schema.

Fix:
- `npm run db:reset` (the failed boot left a few tables behind, which would make `db:push` stop on
  an interactive rename prompt), then `npm run db:push`, then `npm run dev`

### Boot: `listen ENOTSUP: operation not supported on socket 0.0.0.0:5000`
Cause:
- `reusePort: true` in `httpServer.listen()`. Windows has no `SO_REUSEPORT`; Node 20 ignored the
  option, Node 22.12+ throws. Removed in the `chore/windows-node-lts-dev-setup` pass - if you see
  this, you are on older server code.

### Boot: `null value in column "org_id" ... violates not-null constraint` from several bootstraps
Cause:
- the database came from `db:push` (every table already has `org_id NOT NULL`) but the boot ran the
  org-unaware seed inserts before `bootstrapTenancy()` set the Heritage default. Fixed in the same
  pass: tenancy now runs once right after `bootstrapOrganizations()` and again in its old slot.

### Restore: `psql` fails on the dump's first line, or the file reads `- -   P o s t g r e S Q L`
Cause:
- the dump is UTF-16LE, from PowerShell's `>` or `Out-File` (5.1 defaults to UTF-16 for both).
  `Get-Content dump.sql | docker exec -i ... psql` fails the same way from the other side: PS 5.1
  re-encodes pipeline text bound for a native exe through `$OutputEncoding`, which defaults to ASCII.
  Either way, avoid moving dump bytes through PowerShell - use `docker cp`, as above.

Fix (converting a dump you already have; the LF normalize matters for `COPY` data):
- `$t = [IO.File]::ReadAllText("$PWD\dump.sql", [Text.Encoding]::Unicode)`
- `[IO.File]::WriteAllText("$PWD\dump-utf8.sql", $t.Replace("`r`n", "`n"))`

`[IO.File]` resolves a relative path against .NET's working directory, not the shell's, so pass
`$PWD` explicitly or the file lands somewhere unexpected.

## Verifying a migration against a copy of the dev database
A bootstrap that only adds nullable columns is safe to run on PORT=5001 against the shared dev
database while `npm run dev:full` keeps running (its old code selects only the columns it knows).
A bootstrap that **drops or renames a column** is not: the running server selects the column by
name and every read of that table fails until it is restarted. Verify such a pass against a copy
(Pass 21 was the first):

- `docker exec pestflow-db pg_dump -U pestflow -d pestflow -f /tmp/verify.sql`
- `docker exec pestflow-db psql -U pestflow -d postgres -c "CREATE DATABASE pestflow_verify OWNER pestflow;"`
- `docker exec pestflow-db psql -U pestflow -d pestflow_verify -q -v ON_ERROR_STOP=1 -f /tmp/verify.sql`
- boot with `DATABASE_URL` pointing at `/pestflow_verify` (the server reads only `DATABASE_URL`;
  the `PG*` variables are for tools) and `PORT=5001`; run the smoke test and the table counts with
  `psql ... -d pestflow_verify`
- afterwards `DROP DATABASE pestflow_verify` and delete `/tmp/verify.sql` in the container

The shared database is then untouched, and the owner's `npm run dev:full` restart runs the
migration and prints its effect.

Git Bash trap: `docker exec ... /tmp/verify.sql` has its path rewritten to a Windows temp path
unless `MSYS_NO_PATHCONV=1` is set - and with it set, `taskkill //F` is no longer translated, so
write `taskkill /F /T /PID <pid>`. The `/T` matters: it kills the `tsx` child that actually holds
the port; killing the `npm` wrapper alone leaves the port bound and the next boot fails with
`EADDRINUSE`.
