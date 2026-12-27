# Current Focus

## Active goal
Phase 1 — Billing core — is **complete** (D1-D9, verified in PR #70, closed by Pass 10 in PR #71):
appointment-anchored invoicing wired to finalization, payments-lite ledger (cash/check, unapplied
balances, application/release), COA as payment application, and `audit_logs` as the system-wide
immutable financial history.

Now active: **Phase 2 — Invoices you can work from**, per `PLAN_ROADMAP_V2.md`. Passes 11a-11d (the
Invoice modal, core and reach; the invoice document's parties; the down payment on the first
visit's invoice) are merged (PRs #73, #74, #76, #78), as are the owner review of 2026-09-21 (PR
#75) and the dev-setup chore (PR #77); Pass 12 (Billing Plan required on every Agreement + sale
attribution) is merged (PR #79); Pass 16 (ticket lockdown, D9, enforced server-side - the C3.1
row of that document's Phase 3 table, pulled forward because it was an integrity hole, not a
feature) is merged (PR #81); Pass 13 (Batch Invoice on the Invoices screen + Draft invoice for a
visit, C2.3) is merged (PR #82); Pass 14 (Aging and balances on the customer screen, C2.4) is
merged (PR #83); Pass 25 (Opportunity taxonomy, assignee and search, C4.1 - the first Phase 4
pass, pulled forward by the recommended order) is merged (PR #84); Pass 27 (Cancel and Reschedule,
one path, C4.2 - the other pulled-forward Phase 4 pass) is merged (PR #85) with the owner's
live-testing review of 2026-09-25 recorded on the same branch; Pass 27b (that review's two
defects, C4.2b) is merged (PR #86); Pass 15 (Statements, C2.5 - the last of the recommended
immediate order) is merged (PR #87); Pass 15b (the location balance row inside the notes box,
the owner's note of 2026-09-25) is merged (PR #88); Pass 17 (the reopen-reason pop-up, C3.2 - the
first Phase 3 row in phase order, the recommended order being exhausted) is merged (PR #89); Pass
18 (the office Edit on the review modal, C3.1b) is merged (PR #90); Pass 19 (the technician
ticket modal's money and instructions, C3.3) is merged (PR #91); Pass 20 (material units and
application areas, C3.4a) is merged (PR #92); Pass 21 (target pests at two levels, C3.4b) is
merged (PR #93); Pass 22 (the service report document, C3.5) is merged (PR #94); Pass 23 (the
field surcharge line, C3.6) is merged (PR #95); Pass 24 (service designation and callback
attribution, C3.7 - the last Phase 3 row) is merged (PR #96); Pass 26 (opportunity assignment
rules and zones, C4.1b - the first open Phase 4 row in phase order) is merged (PR #97); Pass 28
(appointment composition on the server and the dispatch sheet, C4.3a) is merged (PR #98); Pass 29
(appointment composition in the field, C4.3b) is merged (PR #99); Pass 30 (technician preferences and
crew, C4.4) is merged (PR #100); Pass 30b (the owner's two additions to it, C4.4b) is merged (PR #102);
Pass 31 (dispatch board settings, C4.5 - the last Phase 4 row, with the owner's FB-021 board layout as
Pass 31b on the same PR) is merged (PR #103); Pass 32 (non-financial audit coverage, C5.1a - the first
Phase 5 row) is merged (PR #104); Pass 33 (customer-level History + Revert, C5.1b) is merged (PR #105);
Pass 34 (billing profile on the customer screen, C5.2) is merged (PR #106); Pass 35 (agreement vocabulary,
C5.3) is merged (PR #107); Pass 36 (UI hygiene, C5.4) is merged (PR #108); Pass 37 (role profiles in Settings,
C5.6) is merged (PR #109); Pass 38 (technicians are users, C5.7 - the last scheduled Phase 5 row) is merged
(PR #110); Pass 39 (schema and settings hygiene, C5.8 - the last Phase 5 row built) is merged (PR #111); Pass 40
(the payment provider port, C6.1 - the first Phase 6 row, with the owner's first hands-on notes FB-024 to FB-027 as
Pass 40b and FB-028 as Pass 40c on the same PR) is merged (PR #112); Pass 41 (charge from the invoice, C6.2a - the
first half of the C6.2 row, split on the owner's decision of 2026-12-03) is merged (PR #113); Pass 42 (the
per-agreement card, auto-charge and the outbox worker, C6.2b - that row split again on the owner's decision of
2026-12-07) is merged (PR #114); Pass 43 ("Process card", C6.2c - a card keyed in for one payment from the
location's Invoices tab) is merged (PR #115); Pass 44 (the "pay this invoice" link, C6.2d - the first page
outside the login gate, and the per-form Payment Method Configuration ids) is merged (PR #116); Pass 45 (partial
refunds, C6.2e) is merged (PR #117); Pass 46 (email delivery, C6.3 - the email port, Settings → Email, Send on the
invoice, "Email all") is merged (PR #118); Pass 47 (statements and service reports by email, C6.3b) is merged
(PR #119); Pass 48 (receipts and refund notices by email, C6.3c) is merged (PR #120); Pass 49 (bounced checks and
returned payments, C6.5) is merged (PR #121); Pass 50 (the invoice PDF follows the ledger, C6.3h - the owner's decision
of 2026-12-18 on finding F1) is merged (PR #122); Pass 51 (the nightly auto-charge and its decline notice, C6.6) and
Pass 51b are merged (PR #123); Pass 52 (emailing the invoices nobody sent, C6.3d) is merged (PR #124); Pass 53 (which
payments send a receipt and who a refund notice goes to, C6.3g - FB-029 and FB-030) is merged (PR #125); Pass 54 (the invoice
email's wording editable per organization, C6.3i part 1 - FB-031) is merged (PR #126); Pass 55 (a copy to the office on the
emails that leave, C6.3i part 2, with the owner's FB-032 - every Send dialog opens minimized) is pushed, awaiting merge; **the next
pass is the owner's to pick** - the handoff prompt assumes C6.3i part 3 (the service report emailed at finalization), which
closes the email row; C6.3f, C6.3e, C6.4 (ACH),
C4.8, C5.5, C5.9 and C5.10 are the other open rows. The roadmap
sequences every remaining item below; this file keeps the status pointer and, as its last
section, the handoff prompt that starts the next session.

## Status
Pass 1 (`feature/phase-1-appointment-status-enum`, D1a) merged as PR #56.
Pass 2 (`feature/phase-1-audit-log-infrastructure`, D7 infra half) merged as PR #57 — `audit_logs` has
a single transaction-aware `recordAuditLog()` write helper on `DatabaseStorage`, a read-only
`GET /api/audit-logs`, and a History tab on the location screen, with the entity/action vocabulary in
`shared/audit.ts` as compile-time unions.

Pass 3 (`feature/phase-1-invoice-appointment-anchor`, D1) merged as PR #58 — invoices now
anchor on `appointmentId` (one visit, one invoice, one line per finalized Service Record), with
`serviceRecordId` kept as the fallback anchor for appointment-less one-offs and two mutually-exclusive
partial unique indexes enforcing both. Whether an agreement service is $0 or chargeable is decided by
one shared predicate — `isScheduleBilledPlan()` in `shared/billing-plan.ts`, read by both the nightly
run and invoice generation so they can never disagree about who bills a visit. Generation is
audit-logged as `invoice_issued` and surfaces on the location History tab. The helper signatures and
the behavior passes 4-5 need to know are written out in `PLAN_BILLING_V1_1_EXECUTION.md` under
"Shipped in Pass 3" — read that rather than re-deriving it.

Pass 3.5 (`feature/phase-1-agreement-billing-plan-selector`) merged as PR #59 — an
unplanned pass inserted ahead of Pass 4, from Pass 3's live-testing finding that `billingPlanId` had no
writer anywhere in the client. Both the agreement form and the agreement-template form now carry a real
Billing Plan selector in place of the free-typed billing-frequency input, and attaching a plan to an
**existing** agreement now sets `nextBillingDate` and refreshes `billingPlanSnapshot` — it previously
set neither, so an edited agreement looked correctly configured and was never billed by anyone. The
attachment rules (mid-term anchoring, the two refusals that prevent double-billing, and what is
deliberately still legacy) are written out in `PLAN_BILLING_V1_1_EXECUTION.md` under "Shipped in
Pass 3.5". It also fixes `advanceAgreementDate()`, which had no `DAY`/`WEEK` case and so billed a
daily or weekly plan monthly, at roughly 30x the correct per-period amount — unreachable until
agreements could carry a plan.

Pass 4 (`feature/phase-1-draft-invoice-lifecycle`, D3 + Q3) merged as PR #60. Invoices
now have a real `DRAFT` lifecycle: the office can draft an invoice against an appointment before its
tickets are finalized, and it holds the visit's anchor so nothing else invoices that visit. Issuing
re-prices it from the finalized tickets and stamps `issuedAt`; issuing *before* finalization needs
both the new `ISSUE_INVOICE_PREFINALIZATION` permission (a profile holding it - manager and admin by default) and an explicit confirmation, and
flags the unfinalized tickets `FLAGGED_FOR_REVIEW` — a ticket posted later onto an already-invoiced
visit is flagged the same way. Generation adopts a draft it finds on a finalized visit rather than
creating a second invoice, which is most of D2's "adopt" already. Cancelling an appointment that
carries a draft now prompts (void it or keep it) on all three cancel paths — the plan named two; the
schedule screen's status PATCH was a third. Signatures and behavior are under "Shipped in Pass 4" in
`PLAN_BILLING_V1_1_EXECUTION.md`.

Pass 5 (`feature/phase-1-finalize-invoice-wiring`, D2) merged as PR #61. Finalization is
now wired to invoicing: the finalization that completes a visit reports an invoicing outcome on the
finalize response, governed by a new org setting `invoiceOnFinalize` (`PROMPT` default | `AUTO_DRAFT` |
`OFF`, Settings → "Invoicing on Finalization", admin-only to change). Under `PROMPT` both finalize
screens (Service Ticket Review, location Services tab) open one shared Generate / Generate & Send /
Later prompt; Generate is the existing generate route, so a DRAFT is adopted, never duplicated, and
Later leaves the visit on the ready-for-billing list exactly as before. `AUTO_DRAFT` creates the
visit's DRAFT inside the finalize transaction under a savepoint, so a refused draft (a priceless
service, a plan-less price-less agreement) reports `DRAFT_FAILED` rather than undoing the
finalization. "Send" still only stamps `sentAt` - there is no delivery mechanism, and the prompt says
so. Signatures and behavior are under "Shipped in Pass 5" in `PLAN_BILLING_V1_1_EXECUTION.md`.

Pass 5.5 (`feature/phase-1-initial-charge-to-agreement`, D4 owner correction) merged as PR #62. The
initial charge - down payment / cleanout surcharge / prepay-in-full, its amount, and who may
collect it - now lives on the Agreement (`initialCharge*`) with the Agreement Template carrying the
default, and is set next to Price on both forms; the Billing Plan keeps only `initialChargeCoversFirstPeriod`
and `fieldAddableSurcharge`, and `buildBillingPlanSnapshot()` no longer carries the moved keys. The
amount has a mode - flat cents or **percent of contract price** (basis points), so "half down" is now
expressible - and one shared resolver (`shared/initial-charge.ts`) turns it into cents everywhere.
`initialChargeCollectedBy` is nullable (null = either role may collect) and is a permission, not a record:
the technician's *separate* SURCHARGE production-value credit now fires only for a cleanout surcharge
(never a down payment - that money is in the contract price the technician is already credited for) and
only when the technician is the *sole* permitted collector; per-service production value (contract price
÷ expected visits) is untouched and never depends on collection. The owner's review of this pass
(2026-09-13) is recorded under D4 in `PLAN_BILLING_V1_1.md` and adds a Pass 6 requirement (a down
payment counts toward the contract price by default) and the field-surcharge unit below. The bootstrap
migration backfilled the 4 agreements
whose `billingPlanSnapshot` carried a charge (their snapshots are left as frozen history) and the one
template whose plan set one, then dropped the three plan columns. Signatures and behavior are under
"Shipped in Pass 5.5" in `PLAN_BILLING_V1_1_EXECUTION.md`.

Pass 6 (`feature/phase-1-payments-lite`, D5 + D4) merged as PR #63. The payments ledger
exists: `payments` (CASH | CHECK | OTHER; posts `PENDING`, confirmed by the office - cash only by a
profile holding `CONFIRM_CASH_PAYMENT`, manager and admin by default), `payment_applications`, `credit_memos`, `credit_applications`, all append-only with
stamped lifecycle transitions (confirm / void / refund / release, each with a required reason where it
is a correction) and every act audit-logged. Invoices carry `amountPaidCents` / `balanceDueCents`,
recomputed from the ledger under a row lock inside every transaction that touches them, and
**status is derived from them - "Mark Paid" is gone**; a PENDING payment shows on the invoice but
counts only once confirmed. The unapplied balance lives at the **location**; D4's "Apply $X location
balance to this invoice?" fires from the finalize prompt right after Generate, and from every open
invoice row on the location's Invoices tab, which now carries the ledger panel (balances, payments,
credit memos, applications with Release). The initial charge is a **real issued receivable at
agreement creation** (an `INITIAL_CHARGE` line, an `INITIAL_CHARGE` billing event that makes it fire
once), refused - never $0 - when a percent charge has no price, with an explicit "Issue initial charge
invoice" on the agreement card for that case and for the 4 pre-Pass-6 agreements. Per the owner
review, **a down payment counts toward the contract price by default**: `initialChargeInAdditionToPrice`
is the explicit exception, and `resolveRemainingContractPriceCents()` is what the per-visit line, a
PREPAID_TERM charge and a recurring plan's per-period share now bill from. Signatures and behavior
are under "Shipped in Pass 6" in `PLAN_BILLING_V1_1_EXECUTION.md`. **The receivable-at-creation
half is reversed by the owner's 2026-09-21 review** `[Roadmap: Pass 11d, C2.1d]`: a down payment
bills on the first visit's invoice, the automatic standalone invoice stops, and the explicit "Issue
initial charge invoice" stays as the up-front path. Everything else in this paragraph stands.

Pass 7 (`feature/phase-1-coa-and-field-display`, D6) merged as PR #64. The field now sees
money the way the invoice will: one read, `GET /api/appointments/:id/billing-summary`, prices every
service on a visit through the same `resolveServiceLineBillingTx` invoicing uses and reports
**Price / COA / Due today** per service plus the visit's due-today sum, each service designated
`BILLABLE` (collect today) or `PRODUCTION` (agreement-covered, $0, nothing due). Once the visit's
invoice is issued the figures are its frozen lines and applications (pending ones included, so a
check the office has not cleared is not collected twice); before that they are what generation would
price right now, and "COA available" is the location's unapplied balance the visit could draw on, in
D4's order (designated-to-this-agreement first, designated-elsewhere never). **COA never touches a
price** - verified live: applying the location balance moved due today and left the line amount, tax
and total exactly as issued. Shown on the service ticket, the technician's appointment details, and
the dispatch board's appointment sheet. The **billing-plan pill** (plan name + periodic amount, e.g.
`Monthly · $50/mo`) sits on the agreement card and, named per agreement, on the Location Profile
card; its arithmetic is `resolveBillingPlanCharge()` in `shared/billing-plan.ts`, which the nightly
run now bills from too, so the card can never promise a number the run does not charge. No migration.
Signatures and behavior are under "Shipped in Pass 7" in `PLAN_BILLING_V1_1_EXECUTION.md`.

Pass 7.5 (`feature/phase-1-tech-collect-relabel`, D8's post-ticket sequence relabel) merged as
PR #65. The technician flow is now **finish → collect → post**: the service ticket's primary
button is "Finish & Collect", which opens the field's collect step - the customer-facing summary
(the visit's Price / COA / Due today rows and total, from Pass 7's one read), payment type (cash /
check / other), check number or reference, memo, and the amount defaulted to the visit's due today -
and "Post Service Ticket" lives there. Collecting records the payment through the existing
`POST /api/payments` under `TAKE_PAYMENT_FIELD`: PENDING, **unapplied** (the office applies -
`APPLY_PAYMENT` is support+ and the dialog never sends `applyToInvoiceId`), the collector stamped
from the session, designated to the ticket's service agreement as D4 intent. The same dialog opens
from "Collect Payment" on the technician's appointment details, designated to the one agreement the
visit's services share. Cash still confirms only by a manager. Nothing says "Complete" - office
finalization owns that word. The office's Record Payment dialog is untouched. No migration. Not built:
card / ACH (Phase 2), signatures, a printable customer copy. Signatures and behavior are under
"Shipped in Pass 7.5" in `PLAN_BILLING_V1_1_EXECUTION.md`.

Owner review of Pass 7.5 (2026-09-15, decisions approved 2026-09-16), from live testing of the
field → office loop: the Service Ticket Review modal shows no money at all, so the reviewer
finalizes without seeing what the technician collected; a payment cannot be tied to the visit it
was collected at; once the D4 prompt applies a PENDING payment the money is visible only behind the
location Invoices tab's "Applications" toggle (D5's "pending shows, confirmed counts" is right, the
display is not); and confirmation lives only on the location ledger panel, with no org-wide list,
no batch confirmation and no collections report. Recorded under D5 in `PLAN_BILLING_V1_1.md` and
resolved as two inserted passes, in this order, ahead of Pass 8.

Pass 7.6 (`feature/phase-1-review-modal-field-collection`, D9's review-modal blocks and D5 owner
review items 1-3) merged as PR #66. The Service Ticket Review modal now shows money
before Finalize: the visit's Price / COA / Due today rows (Pass 7's one read), a **"Collected in the
field"** list of what the technician recorded at *this visit* with Confirm gated exactly as the
ledger panel gates it (`CONFIRM_PAYMENT`; cash also `CONFIRM_CASH_PAYMENT`, with the "cash is
confirmed by a manager" line for support), one line for the location's *other* unapplied balance,
the address block, and Back / Next over the filtered queue. A payment now records the visit it was
collected at: `payments.appointmentId`, nullable, set once by the field collect dialog on both of
its surfaces, never by the office's Record Payment dialog, validated like the agreement designation
(the appointment must exist and sit at the payment's location). The D4 order is now
**visit-collected → agreement-designated → undesignated**, confirmed before pending, oldest first,
in the prompt and in the field's "COA available" alike; money collected at a different visit stays
eligible (a preference, not a fence). Invoices carry a third stored rollup, `pendingAppliedCents` -
applied money from PENDING payments, recomputed with the other two in the same transaction and
never read by status - shown as "pending confirmation" on the Invoices screen's rows and Open tile,
the location Invoices tab's rows and the ledger panel's Pending tile. Migration: two nullable
columns and a one-shot backfill of the pending rollup from the ledger (0 everywhere on the dev DB).
Not built: D9's office edit button and reopen-reason dropdown (unscheduled); anything on a Payments
screen (7.7). The owner's first render found a stale-dev-server test artifact (a server started on
pre-7.6 code dropped the collect dialog's `appointmentId`, so two payments have no visit link and
never will) and dead space in the header and money blocks; the second commit makes the header
identity | address | status on one row, the billing a full-width per-service table, and the
collections one line per payment, and reports a failed read as such rather than as "nothing
collected", and keeps Next / Back visible after Finalize by walking a snapshot of the queue rather
than the live filtered list (`client/src/lib/review-queue-nav.ts`, pure, exercised by a scratchpad
script since the repo has no test runner). **Restart `npm run dev:full` before manually testing any
pass that changes server code.** Signatures and behavior are under "Shipped in Pass 7.6" in
`PLAN_BILLING_V1_1_EXECUTION.md`.

Pass 7.7 (`feature/phase-1-payments-screen`, D5 owner review item 4) merged as PR #67.
The office has a **Payments** screen (sidebar Operations → Payments, route `/payments`). One read,
`GET /api/payments`, is the org-wide list with every filter applied in SQL - status, method,
received-date range, collector, and a search over customer name / company, location name / address /
city, check number, reference and memo - capped at 200 rows with the total reported, plus summary
tiles (pending, pending cash, confirmed) computed over the *whole* filtered set with the status
filter deliberately ignored, and the collector options. The **pending-confirmation queue** is that
list under its default Pending filter: a checkbox on every row the user may confirm, select-all over
those, and **Batch Confirm** through `POST /api/payments/confirm-batch`, where the route gate is
`CONFIRM_PAYMENT` and cash authority is decided once and applied *per payment*, so a support user's
cash is skipped and reported with the reason while their checks confirm; each confirmation is
`confirmPayment`'s own transaction and audit row, and a skipped one never rolls back the rest. Rows
link to the location and, when the payment named its visit, to the appointment on the schedule.
The **Collections report** tab, `GET /api/payments/collections`, groups a date range by day /
collector / method, pending against confirmed, with voided and refunded payments counted as
excluded and never summed - the deposit-slip view. The grouping (`summarizeCollections`) and the
confirm gate (`mayConfirmPayment`) are pure functions in `shared/payments.ts`; the location ledger
panel and the review modal now read the gate from there too. Nothing new is stored; no migration.
Days are **UTC calendar days**, like every other date-only value in this repo, so an evening
collection lands on the next day's slip until an org timezone exists (not scheduled). Not built:
a printable slip, paging past the cap, void / refund / apply from this screen (the location ledger
panel keeps those), D9's office edit button and reopen-reason dropdown. **Restart `npm run
dev:full` before manually testing - this pass adds routes.** Signatures and behavior are under
"Shipped in Pass 7.7" in `PLAN_BILLING_V1_1_EXECUTION.md`.

Pass 8 (`feature/phase-1-audit-log-backfill`, D7 remainder) merged as PR #68. The
financial mutations that predate the audit helper now write it, each inside its own transaction
and each **only when a value actually changed**: the **field price override** - a ticket post
(`POST /api/services/:id/complete`) that stamps a different `priceCents`, by a technician on a
manual service or by a profile holding `ADJUST_PRICE_AGREEMENT` (manager and admin by default) on an agreement service - records
`price_overridden` on a new `service` audit entity, because the price lives on the Service and the
ticket only reads it; a technician's price on an agreement service is not stamped and writes
nothing, and the ticket dialog sends the current price on every post of a manual service, so an
unchanged post writes nothing either. **Ticket reopen** records `ticket_reopened` on the ticket,
before FINALIZED / ready for billing, after REOPENED with the reason. The invoice **notes /
due-date PATCH** (the only invoice edit that exists) records an `update` on the invoice. The
location History tab's rollup now includes the location's services, so an override shows there
with a "Service" badge. With this, every mutation D7 lists writes the log except "line edits while
DRAFT", which has no mutation to log: nothing edits an invoice line in place (lines are written at
draft / issue and re-priced from the tickets on issue), so `invoice_line_edited` keeps no writer
until a line editor exists. Nothing new is stored; no migration. Not built: a row for a field
service-type change with no price change (not a price override), D7's non-financial entities
(its own follow-up pass), D9's office edit button and reopen-reason dropdown, and the technician
ticket modal items in the owner's notes below (the draft price does not move the ticket's
figures until Post, which is after Collect). **Restart `npm run
dev:full` before manually testing - this pass changes server code.** Signatures and behavior are
under "Shipped in Pass 8" in `PLAN_BILLING_V1_1_EXECUTION.md`.

Pass 9 (`feature/phase-1-legacy-billing-frequency-removal`, D9's column drop) merged as PR #69.
`agreements.billingFrequency` and `agreementTemplates.defaultBillingFrequency` are
gone - from the schema, both `CREATE TABLE` statements, the four normalize writes, the
template-to-agreement propagation line and the seed - so `billingPlanId` + `billingPlanSnapshot` is
the only billing mechanism in the code, as it already was in the nightly run. The migration is one
guarded block in `server/agreement-bootstrap.ts`, keyed on the column still existing (the D4 /
money-bootstrap shape), so it ran once on the dev DB and every later boot is a no-op. Before the
drop it printed the **pre-migration report**: every plan-less agreement, in two buckets - the 9
with legacy text (all `"Monthly"`, all named `Quarterly Control`) and the 2 with no billing data at
all (both `Wildlife Trapping Program`). **No plan was assigned**: the 11 remain plan-less and bill
per visit, and they are exactly the rows the "Billing Plan required on every Agreement" item below
resolves. The legacy text of the 9 was carried into each agreement's `notes` as one marked line
(`Legacy billing frequency "Monthly" - no Billing Plan attached. Assign one on the agreement form;
until then this agreement bills per visit.`) so whoever assigns the plan still sees what was typed
at the sale and can delete the line afterward; the 4 agreements that had legacy text *and* a plan
lost the text without a note (the plan governs), the 2 no-data rows were reported only, and no
template was in the legacy-text-no-plan bucket, so nothing was carried for templates. A client
that still sends either legacy key has it stripped by zod, not refused; no client has since Pass
3.5. **Restart `npm run dev:full` now, not after the merge: a server started on pre-Pass-9 code
selects the dropped column by name and every agreement read on it fails, and the migration ran on
the shared dev DB during this pass's verification boot.** Signatures and behavior are under
"Shipped in Pass 9" in `PLAN_BILLING_V1_1_EXECUTION.md`.

With Pass 9 the D1-D9 sequence is built.

Phase 1 verification (`verify/phase-1-acceptance`, 2026-09-16) merged as PR #70. A
docs-only branch: no code changed. The eight acceptance targets in `PLAN_BILLING_V1_1.md` and the
three conflict-resolution guards at the end of `PLAN_BILLING_V1_1_EXECUTION.md` were run end to end
on the merged D1-D9 code (PORT=5001, `invoiceOnFinalize = PROMPT`) by a 91-assertion scratchpad
script: fixtures built through the API as the four roles, the nightly run triggered with the fixture
as the only due agreement, everything deleted afterward with all eleven table counts back at their
pre-run values. **Every target and guard held.** One defect surfaced and was left unfixed on purpose
(this pass verifies, it does not build): `voidInvoiceTx` in `server/storage.ts` zeroes
`amountPaidCents` / `balanceDueCents` / `paidDate` by hand and predates Pass 7.6's
`pendingAppliedCents`, so an invoice voided while a PENDING payment was applied to it keeps that
amount in `pendingAppliedCents` after the application is released (verified: 4000 left on a VOID
invoice whose status, balance, released application and location pool were all correct). The
stored rollup is wrong; which screens print it for a VOID row was not rendered here. Fix, one
line plus a backfill: `pendingAppliedCents: 0` in that UPDATE (or call `recomputeInvoiceRollupTx`),
and a one-shot `UPDATE invoices SET pending_applied_cents = 0 WHERE status = 'VOID'` in
`payments-bootstrap.ts`. **Fixed in Pass 10 below.** Two observations, not defects: the batch-invoicing date range filters on
the ticket's posting date (`postedAt`, falling back to `serviceDate`), which the Batch Invoice
dialog should say; and a DELETE / PATCH / PUT / POST to `/api/audit-logs` falls through to the SPA
shell with a 200 rather than a 404, because no such route exists - nothing is written, but an API
client cannot tell "no route" from "page". Per-target evidence is under "Verification" at the end
of `PLAN_BILLING_V1_1_EXECUTION.md`.

Pass 10 (`feature/phase-1-invoice-document-and-location`, 2026-09-17) merged as PR #71. The
owner's pick from the unscheduled items: the two Invoices-screen gaps that gated real
use of the billing engine, with the void rollup defect riding along. **The invoice document has
an affordance**: every invoice row on the Invoices screen and on the location's Invoices tab now
carries Open PDF (a new tab), Download (the same route with `?download=1`, answered as an
attachment) and, for an issued invoice not yet sent, Mark Sent (`SEND_INVOICE`), with "Sent
<date>" shown once stamped; a draft's buttons say Preview and store nothing. "Send" is still
only the `sentAt` stamp - there is no email delivery and the button says so - but marking sent
now **pins the stored PDF** (`batchSendInvoices` renders it before the stamp), so §1.7's "what
you sent is what you can reproduce" holds from the moment of sending rather than from whenever
someone first opened it. **A manual invoice carries a location**: the New Invoice dialog has a
required Location selector (the customer's locations, defaulting to the primary), the server
refuses a manual invoice without one or with another customer's, and the path now writes
`invoice_issued` like every other issuing path, so the invoice lands on the location's Invoices
tab, in its balance and on its History tab. The Invoices screen names each row's location and
marks the two pre-existing location-less rows "No location" - INV-000001 and INV-000072 (still
OPEN; an earlier note here said voided), both on two-location customers, so **neither was
backfilled** (a guess, and Pass 9's rule is report, never guess). The void fix is
`pendingAppliedCents: 0` in `voidInvoiceTx` plus a self-guarding one-shot UPDATE in
`payments-bootstrap.ts`, which squared nothing on the dev DB and squared the smoke test's forced
row. Not built: email delivery, engine-driven tax on manual invoices, a repair path for the two
location-less rows. **Restart `npm run dev:full` before manually testing - this pass changes
server code and a route.** Signatures and behavior are under "Shipped in Pass 10" in
`PLAN_BILLING_V1_1_EXECUTION.md`.

Roadmap (`docs/roadmap-v2`, 2026-09-19): `PLAN_ROADMAP_V2.md` classifies every owner note as done /
partial / absent against the code, records the notes that contradict D1-D9 with the owner's answers,
and sequences Phases 2-9 as passes 11a-38. Its recommended immediate order, as amended by the
owner's review of 2026-09-21: **11a → 11b (Invoice modal) → 11c (invoice document parties: Bill To
from the primary location, a Service Location block) → 11d (down payment on the first visit's
invoice) → 12 (Billing Plan required + sold-by) → 16 (ticket lockdown — a defect: the service-record
PATCH has no gate and a re-post un-finalizes a FINALIZED ticket) → 13 (Batch Invoice + Draft) → 14
(aging) → 25 (opportunity taxonomy) → 27 (cancel / reschedule)**. Each unscheduled item below now
carries a `[Roadmap: …]` pointer to the unit that owns it.

Pass 11a (`feature/phase-2-invoice-modal-core`, 2026-09-19, C2.1a) merged as PR #73. **The
Invoices screen is a list again and the invoice has a modal.** One new read, `GET /api/invoices/:id`
(the row, its lines with the ticket's status / service type / service date behind each, the
customer, the location and the visit - composed from `getInvoiceLineItems` and
`storage.getAppointment`, no new appointment route), feeds `InvoiceDetailDialog`
(`client/src/components/invoice-detail-dialog.tsx`): header with the derived status badge, sent
stamp and customer / location links; a visit block with "Open on schedule", or a line saying why
there is no visit (manual, schedule-driven, initial charge, one-off ticket); the lines table (type
badge - AGREEMENT_COVERED reads "Covered"); totals with paid / pending / balance; terms (billing
profile snapshot, tax reason, editable due date); applications with Release and Confirm gated as
the ledger panel; editable notes; the invoice's audit history through the History tab's renderer
(extracted to `audit-log-entry-card.tsx`). The footer follows the state: DRAFT has Preview / Issue
(409 → the prefinalization confirm) / Void; issued has Open PDF / Download / Mark Sent, Record
Payment, Apply location balance (only when the server suggests an amount), Issue credit memo
(`IssueCreditMemoDialog` is now exported and preselects the invoice), Void; VOID is read-only with
the void row shown. **Void follows the server**: offered on PAID too, behind a confirm that names
the applications it releases. The Invoices screen row is data plus open - customer and location are
links, no button, no quick action (owner) - and `/invoices?invoiceId=` deep-links into the modal.
No migration. Not built (11b): the per-line "Open ticket", the location tab's rows opening the
modal, `GET /api/invoices/by-appointment/:id`, `assign-location`. **Restart `npm run dev:full`
before manually testing - this pass adds a route, and the modal's layout has not been rendered by
anyone yet.** Signatures and behavior are under "Shipped in Pass 11a" at the end of
`PLAN_ROADMAP_V2.md` Part D.

Pass 11b (`feature/phase-2-invoice-modal-reach`, 2026-09-20, C2.1b) merged as PR #74. **The
invoice modal reaches everywhere an invoice is named, and the ticket is one click from its line.**
The location's Invoices tab rows are data plus open (the same slim row as the Invoices screen; Record
Payment, Apply balance, Applications and the document buttons left the row for the modal) and
`/customers/:id?locationId=&tab=invoices&invoiceId=` deep-links into it, as does the Services tab's
Invoice column and the Service Details dialog. Every invoice line with a ticket behind it carries
"Open ticket", and Service Ticket Review reads `?recordId=` to open that ticket (once per id, the
queue's filters untouched, the parameter cleared on close). One new read,
`GET /api/invoices/by-appointment/:id` (`shared/invoice-detail.ts` `AppointmentInvoiceStatus`:
the visit's non-void invoice through either anchor, DRAFT included, plus `finalized` and the
unfinalized tickets - composed from the helpers Generate itself reads), feeds an **invoice badge**
in the review modal's header that opens the modal, or **Generate invoice** when the visit is
finalized and un-invoiced - the finalize prompt's "Later" case - through the prompt's own generate
route, then D4's apply-balance question. `POST /api/invoices/:id/assign-location` (new
`ASSIGN_INVOICE_LOCATION`, held by the built-in manager and admin profiles, audit `update`) is the repair for the two location-less rows:
"Assign location" in the modal's header, the customer's locations only, refused once a location
exists (a repair, never a transfer). **Neither row was assigned - the owner picks.** No migration.
**Restart `npm run dev:full` before manually testing - this pass adds two routes and a permission,
and none of the new UI (the badge column, the slim rows, the assign dialog) has been rendered by
anyone yet.** Signatures and behavior are under "Shipped in Pass 11b" at the end of
`PLAN_ROADMAP_V2.md` Part D.

Owner review of 2026-09-21 (`docs/owner-review-2026-09-21`, docs only, no code, merged as PR #75): two
items from the owner's live test on James Peterson (Home). **The invoice's Bill To prints the service location** -
`getInvoiceDocumentContext` falls back to the service location's live address when no billing
profile address was snapshotted, which is every invoice on the dev DB; canon says the primary
location / account, with a location override. And **a down payment set for technician collection is
its own invoice at agreement creation while the technician is shown $0.00 due** - D4's recorded
design, which the owner reversed: a down payment bills on the first visit's invoice, whoever
collects it, with the agreement card's explicit up-front button kept. The assessment (1a-1c, 2a-2c),
the answers and the one open flag (the three unissued `Daily Rodent Trapping` down payments) are
recorded under D4 in `PLAN_BILLING_V1_1.md` and in `PLAN_ROADMAP_V2.md` Part E; the work is two
passes inserted ahead of Pass 12, C2.1c (**11c**) and C2.1d (**11d**), specified in the Phase 2
table. Canon §13 is corrected in 11d's PR, with the code.

Pass 11c (`feature/phase-2-invoice-document-parties`, 2026-09-21, C2.1c) merged as PR #76.
**The invoice's parties are decided at issue and frozen.** `resolveInvoiceTermsForLocationTx` now
always writes `billingProfileSnapshot` when the invoice has a location - profile or not - and grows
it with `billTo { name, address, source }` and `serviceLocation { name, address }`; the source is
`PROFILE` (the profile's own `billingAddress`), `LOCATION_OVERRIDE` (a location-level profile with no
address bills that location's own address) or `PRIMARY_LOCATION` (no profile, or an account-level
profile with no address - the customer's primary location per canon §4 / §5, found by the small
`getPrimaryLocationTx` helper the pass added). The manual path (snapshot was hardcoded null) and the
schedule-driven path (an inline copy of the snapshot) both call the resolver now, so every issuing
path freezes the same thing. The document (`getInvoiceDocumentContext`) reads the keys and prints a
third block, **Service Location**, beside Remit To and Bill To in both the PDF and the HTML; the 64
pre-11c rows (45 with no snapshot, 19 with the profile-only shape) resolve at render by the same
rule - the snapshotted profile address if any, else the **primary** location's, never the service
location's - marked transitional. The invoice modal's Terms shows "Bill to <name>, <address>
(primary location)" and "Service location: …" from the shared reader. No migration; documents
already stored keep their bytes (§1.7), so the eight PDFs rendered before this pass still print the
service location as Bill To until the owner decides to re-render them. Not built: the wider document
redesign (owner: later), a screen that creates a billing profile or gives one an address (C5.2, built
as Pass 34 - until then only Golden Gate's two locations resolved a profile on the dev DB and every
other new invoice billed the primary location), profile terms as the
manual invoice's default due date (left for C2.3). **Restart `npm run dev:full` before manually
testing - this pass changes server code and the document renderer, and the third block's layout has
not been rendered by anyone yet.** Signatures and behavior are under "Shipped in Pass 11c" at the end
of `PLAN_ROADMAP_V2.md` Part D.

Dev-setup chore (`chore/windows-node-lts-dev-setup`, 2026-09-21, no domain change) merged as PR #77.
Prompted by a new Windows machine on Node 24: `reusePort: true` in `httpServer.listen()`
threw `ENOTSUP` (Node 22.12+ no longer ignores it on Windows) - removed; `engines` (`>=22.12`) and
`.nvmrc` (24) added; README / DEV_NOTES / PROJECT_MAP now say Node 22/24 and the real first-boot
sequence. That sequence had never been run: **a fresh `npm run db:push` database could not boot**,
because the auth / agreement / settings bootstraps insert seed rows without `org_id` and relied on
`bootstrapTenancy()` - which ran after them - to have set the Heritage default, and tenancy's PK
swap on `app_settings` assumed the constraint name `app_settings_pkey` (push names it
`app_settings_org_id_key_pk`). `bootstrapTenancy()` now skips tables that do not exist yet,
inspects the PK's columns rather than its name, and is called once right after
`bootstrapOrganizations()` as well as in its old slot; all no-ops on the established DB. Verified:
`db:reset` → `db:push` → boot (zero bootstrap errors, seed ran, admin login and the main reads
answered) → boot again (no errors, every table's row count unchanged). The machine's dev DB is then
**the previous machine's, restored from a `pg_dump`** - 10 customers, 14 locations, 24 agreements,
66 invoices, 18 payments, 137 audit rows - so this file's history applies to it. Booting the pass's
code on the restored DB logged no bootstrap error and left all 43 tables' row counts unchanged
across a reboot, so the tenancy change is a no-op on an established database as well as a fresh one.
The dump / restore procedure, and the PowerShell UTF-16 trap that silently corrupts a dump taken
with `>`, are in `DEV_NOTES.md`. One correction to the Pass 10 note above: **INV-000001 and
INV-000072 are both VOID, and INV-000001 carries a location** - that note describes them as still
OPEN and location-less, which was true when Pass 10 shipped and is not true of this DB.

Pass 11d (`feature/phase-2-down-payment-first-visit`, 2026-09-22, C2.1d) merged as PR #78.
**A down payment bills on the first visit's invoice.** `createAgreement` issues nothing any more;
`buildVisitInvoiceLinesTx` appends, for each agreement behind the visit with a `DOWN_PAYMENT`, a
resolvable amount and no **live** `INITIAL_CHARGE` event (live = no invoice, i.e. settled outside
the ledger, or an invoice that is not VOID), an `INITIAL_CHARGE` line "Down payment - <agreement>"
after the service lines, taxed as the standalone path taxes it. Generation, issue and the explicit
up-front route attach the event to the invoice they issue (a draft previews the line and attaches
nothing), under a row lock on the agreement so two visits cannot both carry it; a voided carrier
invoice makes the event non-live, so the corrected invoice carries the line again and the event is
re-pointed, never duplicated. `getVisitBillingSummary` gains `charges` - the pending line priced
`BILLABLE` before invoicing, the invoice's own line after - counted in the totals and drawn on by COA
after the services, so the ticket, appointment details, collect step, review modal and dispatch
sheet all show the deposit as due, and a covered visit reads $0 covered plus the deposit, never "No
charge". `initialChargeCollectedBy` has its readers: `POST /api/appointments` and
`POST /api/agreements` return `initialChargeDue` when a down payment the office may collect is still
owed and no money designated to the agreement covers it, and the schedule screen's placement and the
agreement form open "Collect the $X down payment now?" → Record Payment with the designation and
amount preset (the money lands designated to the agreement and is offered first at invoicing); the
technician's surfaces carry a "Down payment $X" callout unless the office is the only collector, in
which case the collect step leaves it out of its default amount. The card's explicit button stays as
"Issue up front instead" (`GET .../initial-charge-status` replaces `.../initial-charge-invoice`)
and is refused once the charge is live anywhere. **Migration** (`agreement-bootstrap.ts`,
self-guarding one-shot, per-row report at boot): the three `Daily Rodent Trapping` deposits - never
issued, first visits already invoiced at $0 - are **settled outside the ledger** per the owner
(2026-09-22): an `INITIAL_CHARGE` event with no invoice each; the Wildlife Trapping Program deposit
(25% of $499, no visit yet) rides its first visit, as the owner chose. Canon §13 corrected in the
same PR. Not built: the batch-invoice preview's per-ticket amounts do not show a pending deposit that
generate will bill (C2.3), and a visit carrying two agreements' deposits prompts the office for the
first only. The owner's first render (2026-09-23) found the per-service block on the ticket and the
technician's appointment details saying "nothing due today / Due today $0.00" for a covered service
beside the callout's "$108.20 is due" - the service's own figure in the visit's vocabulary, and no
visit total on the ticket at all. Second commit: that block says "nothing due for the service
itself" and reconciles the two in one line ("This service $0.00 + down payment $108.20 = visit due
today $108.20"), and the duplicate "(covered by agreement)" suffix from Pass 7 is gone. **Restart
`npm run dev:full` now, not after the merge: the migration ran on the shared
dev DB during this pass's verification boot, and a server on pre-11d code still issues a deposit
invoice at agreement creation.** Signatures and behavior are under "Shipped in Pass 11d" at the end
of `PLAN_ROADMAP_V2.md` Part D.

Pass 12 (`feature/phase-2-billing-plan-required-sold-by`, 2026-09-23, C2.2) merged as PR #79.
**Every agreement carries a Billing Plan, and records who sold it.** `agreements.billingPlanId` is
NOT NULL: the route's zod refuses null and "", `buildAgreementInsertFromTemplate` refuses an
agreement that names no plan when its template carries none (template propagation untouched), and
the form's "No billing plan" option is gone. **Migration** (`agreement-bootstrap.ts`, keyed on the
column still being nullable, so it ran once and a `db:push` database skips it): the 11 plan-less
agreements were attached to **Monthly Recurring** on the owner's answer of 2026-09-19, each row's
effect under Pass 3.5's attach rules printed at boot before it was written - the 4 ACTIVE
`Quarterly Control` rows anchored on the boot's UTC day (**next billing 2026-09-24**; the elapsed
periods are never back-billed, so the nightly run bills each $33.33/mo from there to its term end),
the 5 CANCELLED `Quarterly Control` rows attached for the constraint only (no schedule; the DB has
5, the roadmap said 4), the 2 `Wildlife Trapping Program` rows refused by the term-end rule (terms
ended 2026-05-23 / 2026-05-30 - plan attached, nothing billed); no row hit the billing-events
refusal; the 9 marked "Legacy billing frequency" note lines Pass 9 wrote were deleted; then
`ALTER COLUMN billing_plan_id SET NOT NULL`. The snapshot builder moved to `shared/billing-plan.ts`
(`buildBillingPlanSnapshot`) so the migration and storage freeze the same shape. **Sale
attribution**: `agreements.soldByUserId`, a `users` FK, defaults to the session user at creation;
naming anyone else (or nobody) at creation, and any later change, needs the new
`ASSIGN_SALE_CREDIT` (manager and admin by default), and a change writes an audit `update` on a new `agreement` entity
(before / after carry the id and the user's name; the location History tab rolls agreements in).
The 25 existing rows are null - "Not recorded", never guessed from `createdByUserId`. Shown as a
"Sold by" selector on the agreement form (read-only below manager, defaulted to you) and a "Sold
by" cell on the agreement card. `technicians.userId` is the nullable bridge to the login (one
technician per user, a partial unique index), set from a "Linked user" selector on Settings →
Technicians, with each row naming its user; the full merge stays C5.7. New `GET /api/users`
(names, roles, status - never the hash). Canon §9 / §13 / §16 and D9 updated in the same PR. Not
built: a backfill of sold-by for the 25 pre-pass rows (the owner assigns from the form), audit rows
for any other agreement edit (C5.1a), a required plan on templates (a template without one just
makes the office pick on each agreement; its selector now says so). **Restart `npm run dev:full`
now, not after the merge: the migration ran on the shared dev DB during this pass's verification
boot, and a server on pre-Pass-12 code still lets the form send a plan-less agreement, which the
database now refuses.** Signatures and behavior are under "Shipped in Pass 12" at the end of
`PLAN_ROADMAP_V2.md` Part D.

Pass 16 (`feature/phase-3-ticket-lockdown`, 2026-09-23, C3.1) merged as PR #81.
**Ticket lockdown (D9) is enforced server-side.** A defect fix, not a feature: `PATCH
/api/service-records/:id` had no permission gate and no status guard, and a re-post through
`completeService` overwrote a FINALIZED ticket and un-finalized it. Now the PATCH is gated by a
new **`EDIT_TICKET`** (support+) and takes the ticket's **content only** - service date,
technician, notes, target pests, areas, conditions, recommendations, follow-up, signature, and
materials as replace-all when sent - through a strict zod object, so a lifecycle column
(`confirmed`, `ticketStatus`, the stamps, `readyForBilling`) or an identity column is a 400, never
a silent write; a FINALIZED ticket answers 409 `TICKET_FINALIZED` ("reopen first"); an edit that
changes nothing writes nothing (Pass 8's rule); one that does writes **`ticket_edited`** (a new
`AuditAction`) with the ticket row plus its product applications before and after, the materials
snapshotted as content without ids so an unchanged list compares equal; a technician change
re-copies the name and license from the new profile and follows onto
`services.assignedTechnicianId`; and the Service's own status is no longer touched (the old path
flipped it COMPLETED on `confirmed` - a completion without finalization). `completeService`
refuses a re-post over a FINALIZED ticket for everyone (409) and over a ticket in office review
(OFFICE_REVIEW_PENDING or FLAGGED_FOR_REVIEW) unless the caller holds `EDIT_TICKET` (403
`TICKET_IN_REVIEW`: the office reopens, the technician re-posts the REOPENED ticket), checked
before the Service's price or type is touched; every accepted re-post over an existing record -
the technician's on a REOPENED one, the office's on one in review - writes `ticket_edited` too, so
a ticket's History reads reopened, edited, finalized in order. The rules live in one shared
module, **`shared/ticket-status.ts`** (`isTicketFinalized`, `isTicketInOfficeReview`,
`isTicketReopened`, `technicianMayPostTicket`, `describeTicketLifecycle`), read by the server and
the technician view alike. **"Finalized" is any of the three signals** finalize sets and reopen
clears - `ticketStatus = FINALIZED`, `confirmed`, `readyForBilling` - which is also what covers
the **10 legacy rows** on the dev DB carrying `confirmed = true` under `OFFICE_REVIEW_PENDING` (the
old Service History Confirm): they already read as finalized on the Services tab and the review
modal, the PATCH and a re-post now say "reopen first", and reopen clears them (verified on a
simulated row); no migration, by design. **The Service History "Confirm" button is gone** (dev
behavior rule 6): it was `PATCH { confirmed: true }`, the pre-Phase-1 completion that marked a
Service COMPLETED with no finalization, no invoicing moment and no audit row; each card now shows
the ticket's real lifecycle badge (Pending review / Flagged for review / Reopened / Finalized)
and a **Review ticket** / **Open ticket** link into Service Ticket Review (`?recordId=`, Pass
11b), where Finalize and Reopen live - no third finalize surface was built. The technician view's
button reads the shared predicate (Create / Resume Service Ticket, Edit Reopened Ticket, and the
disabled Ticket in Office Review / Ticket Finalized), and the ticket dialog is handed a record
only when it is REOPENED - a posted or finalized record is never passed. Not on the PATCH: the
Service's price and type (an office price edit is C3.1b's, with `ADJUST_PRICE_AGREEMENT`), and
`POST /api/service-records` (the Service History page's direct create) is untouched. No schema
change, no migration. **Restart `npm run dev:full` before manually testing - this pass changes
server code and a route's gate; the badge and link on Service History and the technician view's
relabelled button have not been rendered by anyone yet.** Signatures and behavior are under
"Shipped in Pass 16" at the end of `PLAN_ROADMAP_V2.md` Part D.

Pass 13 (`feature/phase-2-batch-invoice-and-draft`, 2026-09-24, C2.3) merged as PR #82.
**Batch Invoice lives on the Invoices screen, New Invoice is gone, and the manual invoice is "Add
fee / adjustment" on the location's ledger.** The batch is an invoicing action, so it left the
Service Ticket Review queue (button, dialog, queries and types removed; the queue's own filters
untouched) for a dialog on the Invoices screen (`BatchInvoiceDialog`): "Posted from" / "Posted to"
(the last 30 days by default) and a Technician selector (all technicians by default), with the copy
saying **posted between** - the server has always filtered `postedAt` falling back to
`serviceDate`, and now says so. The preview groups by **technician, then service date, then
visit** (a "route" is a technician on a day; appointments carry no route columns), each visit
listing its tickets (amount / Covered / Callback / Cannot bill) and, new, the **down payment
generate will bill** - Pass 11d's INITIAL_CHARGE line, resolved read-only through
`resolvePendingInitialChargesTx` for the agreements behind every finalized ticket of the visit and
listed once per agreement on the first visit in the batch that would carry it; the old preview was
silent about it. The technician filter goes to both `GET /api/invoices/batch-preview` and
`POST /api/invoices/batch-generate` (`technicianId`, optional; the two parse one
`BatchInvoiceFilters`), and it picks **visits**: a visit with one of that technician's tickets in
the window is in, and once in it bills every finalized ticket on it, whoever posted them - the
range boundary's existing rule. Generate's result rows (number, customer, total) open the invoice
modal; Send All stays (`SEND_INVOICE`, still the `sentAt` stamp plus the pinned PDF). The batch's
shapes and the grouping are one shared module, `shared/batch-invoice.ts`
(`groupBatchInvoicePreview`, pure, exercised by the smoke test); the preview route answers
`{ tickets, charges }` now instead of an array, and its only client was the dialog this pass
removed. **New Invoice is removed** (owner, B6, answered twice on 2026-09-19): the screen's header
carries **"Draft invoice for a visit"** instead - customer → location (primary by default) → that
location's draftable visits (the Services tab's rule: scheduled or in progress, an active service,
no non-void invoice; a finalized visit belongs to Ready to Bill) → Pass 4's
`draft-for-appointment` route, the DRAFT opening in the modal, the server still refusing a
cancelled or invoiced visit and returning the existing draft rather than a second. The manual
invoice (one ADJUSTMENT line, no service behind it) survives only as **"Add fee / adjustment"** on
the location ledger panel's Balance card, beside Record Payment and Issue Credit Memo, where the
location is already known: description (required), amount, tax (typed, not computed), due date,
notes, through the unchanged `POST /api/invoices` (`GENERATE_INVOICE`; the location still
required, Pass 10) - and a **blank due date now defaults from the location's billing terms**
(`createManualInvoice` falls back to `resolveInvoiceTermsForLocationTx`'s due date; null when no
profile resolves - every location on the dev DB but Golden Gate's two until Pass 34 (C5.2) let the
office give a location one), the default Pass 11c left for
C2.3; the dialog's hint reads the resolved profile and says which. `LocationLedgerPanel` takes
`customerId` (required) and `onOpenInvoice`, which the customer screen passes. No schema change,
no migration. Also this pass, at the owner's request (2026-09-24): **every pass ends by opening its
PR** after the push (`gh pr create`; the owner merges), recorded in `AGENT_WORKING_AGREEMENT.md`,
`CLAUDE.md` and `DEV_NOTES.md` - everything else in the working agreement is unchanged. Not
built: paging the preview, excluding one visit from a batch, delivery, a draft for a service with no
appointment (no anchor, Pass 4's limit). **Restart `npm run dev:full` before manually testing -
this pass changes server code and two routes' inputs, and the three dialogs and the ledger panel's
third button have not been rendered by anyone yet.** Signatures and behavior are under "Shipped in
Pass 13" at the end of `PLAN_ROADMAP_V2.md` Part D.

Pass 14 (`feature/phase-2-aging-and-balances`, 2026-09-24, C2.4) merged as PR #83.
**Aging and balances on the customer screen - derived, never stored.** Two reads compute the
aging at request time from the ledger's stored rollups (D5) and the unapplied pool the location
switcher already reads: `GET /api/customers/:id/aging` (per location plus the rollup) and
`GET /api/reports/aging` (org-wide, per customer and per location) - the same figures summed, so
the two cannot disagree. Buckets are **Current (0-30) / 31-60 / 61-90 / Over 90 days since
invoiced** (B20, owner 2026-09-19): whole UTC calendar days from `issuedAt`, never days past due;
the Invoices screen's Overdue tile keeps its due-date meaning and every surface says "days since
invoiced". What ages is an issued invoice with a balance (`isInvoiceIssued` - a DRAFT or VOID owes
nothing - and `balanceDueCents > 0`, so a PAID row drops out); an invoice with no location (the
legacy manual rows) lands under its customer with `locationId` null rather than vanishing. Beside
the aged balance, never netted: money on account (confirmed payments and issued credit memos with
value left to apply, at the location, D4), pending money applied to the aged invoices
(`pendingAppliedCents`, "pending shows, confirmed counts") and pending money recorded but not yet
applied. The customer-wide figure is a rollup; the balance still lives at the location (canon rule
1). The bucketing, the day arithmetic, the rollup and the ordering are one pure shared module,
`shared/aging.ts` (`summarizeAgingByLocation`, `rollupAging`; exercised directly by the pass's
unit script), read by storage (`getCustomerAging`, `getAgingReport`) and the client. Customer
screen: the header card's chip row, beside the primary-location chip, carries Open $X across all
locations, Oldest: <bucket> days since invoiced, $Y on account and $Z pending confirmation
(`CustomerAgingChips`); the location profile's right column carries the location's **Balance**
strip below `LocationNotesPanel` (`LocationAgingStrip`): the four bucket rows with the invoices
behind each as buttons that open the invoice modal (`openInvoice`, Pass 11b's URL), on account and
pending beneath. Reports: an **Aging** section fed by `/api/reports/aging` - bucket tiles and a
table of customers with their locations, every row a link to the customer screen
(`/customers/:id` and `?locationId=`), a totals row; the five existing cards untouched (the page
has no tabs, so a section rather than the roadmap row's "tab"). **Gate: both reads are open to any
authenticated role**, like every read in `server/routes.ts` and specifically like
`/api/location-balances/:customerId`, `/api/locations/:id/ledger-summary` and `GET /api/invoices`,
which already hand every role the same open and on-account figures: a gate would 403 the header
while the switcher one inch below still says "Open $X", the RBAC matrix (PLAN_BILLING_V1.md 0.3)
gates cost / margin / LTV and not receivables, and a real read gate would be a permission a profile holds (Pass 37 built the profiles and added none for reads; Pass 39 listed the money reads under C5.10 - the owner decides per route).
`invalidateInvoiceViews` refreshes both reads with the ledger. No schema change, no migration,
nothing stored. Not built: due-date aging (B20's later Settings toggle for Net-terms accounts), an
`asOf` parameter, aging by technician (V1 §1.4's "by tech"), statements (C2.5). **Restart
`npm run dev:full` before manually testing - this pass changes server code, and the header chips,
the strip and the Reports section have not been rendered by anyone yet.** Signatures and behavior
are under "Shipped in Pass 14" at the end of `PLAN_ROADMAP_V2.md` Part D.

Pass 25 (`feature/phase-4-opportunity-taxonomy`, 2026-09-24, C4.1) merged as PR #84.
**Opportunity taxonomy, assignee and search.** Two axes on every opportunity, as D8 and B7
decided: `categoryKey` is the reason - a key of the new settings-managed `opportunity_categories`
list, seeded per org with NEW_SALE / SERVICE_DUE / RESCHEDULE / WINBACK / RETENTION and no others
(owner, second review of 2026-09-19; Settings edits label, order and active; nothing creates or
deletes a key, and POST / DELETE on the list answer 405) - and `workType` is AGREEMENT | ONE_TIME.
Both are stamped at creation from `source` by one shared function (`shared/opportunities.ts`
`taxonomyForSource`), read by the four runtime writers in storage and by the bootstrap's backfill,
so a migrated row and a new row of the same source cannot disagree: AGREEMENT_CONTACT_REQUIRED ->
SERVICE_DUE / AGREEMENT, AGREEMENT_INITIAL -> NEW_SALE / AGREEMENT, AGREEMENT_CANCELLATION_RETENTION
-> RETENTION / AGREEMENT, the two APPOINTMENT_ sources -> RESCHEDULE with the work type from the
source service's agreement, NON_CONTRACT_FOLLOW_UP -> SERVICE_DUE / ONE_TIME; WINBACK has no
automatic source until Pass 27's cancel flow and is chosen by hand (the category chip on the
Opportunities screen is a picker). The migration (`service-scheduling-bootstrap.ts`, guarded,
per-row effect printed before the write) seeded the 5 categories, mapped the 16 dev rows (4
RETENTION / AGREEMENT; 8 RESCHEDULE, 3 of them AGREEMENT and 5 ONE_TIME; 4 SERVICE_DUE /
ONE_TIME), made both columns NOT NULL and gave `assigned_user_id` its `users` FK;
`opportunityType` stays the display label, transitional. The assignee uses the existing
`assigned_user_id` / `assigned_at` pair (April 2026, no reader until now): `PATCH
/api/opportunities/:id` is narrowed to a strict content schema (notes, the two dates, the two
axes, the assignee - the loose `insertOpportunitySchema.partial()` that let any client write
identity and lifecycle columns is gone, the Pass 16 pattern), the assignee must be an active user
of the org or null, `assignedAt` is stamped on every change (null when unassigned), and every
assignee / category / work-type change writes an audit `update` on the new `opportunity` entity
with the users named before and after (the location History tab lists them). **The gate:
`ASSIGN_OPPORTUNITY`, support+** - a changed assignee needs it (an unchanged one sent back by a
form is not an assignment, the Pass 12 sold-by rule), a technician gets 403 even assigning to
themselves, and reads stay open to every role like every read in `routes.ts`; the reasoning is in
the shipped record. The list read gains categoryKey, workType, assignee (a user id, `me` resolved
by the route, or `unassigned`), source, a zip prefix and a location / customer text search, all
applied in SQL like `listPayments`. Opportunities screen: those filters, a **My Opportunities**
preset, category / work type / source / assignee chips on every card (the category and work-type
chips are pickers), and an assign Select (Unassigned, Me, then everyone active) disabled - not
hidden - without the permission; the location's Opportunities tab shows the chips; Settings gains
an Opportunity Categories card beside Dispositions. Found on the way: AGREEMENT_INITIAL is an
appointments / services source that no writer puts on an opportunity - the mapping carries it for
completeness and the dev DB has no such row. Not built: auto-assignment rules and zones (Pass 26 - since built),
the board's cancel / reschedule path (Pass 27), dispositions, convert, sale attribution, aging.
**Restart `npm run dev:full` before manually testing - this pass changes server code and the
schema, and the chips, the filters, the assign control and the Settings card have not been
rendered by anyone yet.** Signatures and behavior are under "Shipped in Pass 25" at the end of
`PLAN_ROADMAP_V2.md` Part D.

Pass 27 (`feature/phase-4-cancel-reschedule`, 2026-09-25, C4.2) merged as PR #85.
**Cancel and Reschedule, one path.** One `POST /api/appointments/:id/disposition { mode: CANCEL |
RESCHEDULE, reasonCode?, notes?, opportunity: UPDATE_EXISTING | CREATE | NONE, voidDraftInvoices? }`
on a new `dispositionAppointment` (grown from the technician's
`requestAppointmentCancelOrReschedule`, which is gone): both modes write the D1a shape - CANCELED,
the flag (true for a reschedule), the reason (required for CANCEL and refused unless on the
settings list, optional for RESCHEDULE), the actor's label - share the Q3 draft prompt and write
one audit row on the new `appointment` entity (`appointment_cancelled` /
`appointment_rescheduled`, the appointment and its services before and after, the actor). RESCHEDULE
returns every service to the queue with its dates kept, no reason, and from the board no
opportunity; CANCEL recycles agreement services with due date and window reset from today by the
agreement's `serviceWindowDays`, cancels one-time services, and runs the opportunity choice per
touched service (UPDATE_EXISTING re-dates every open opportunity on the service or creates one
when none is open; CREATE inserts; NONE nothing) with the category by path through a seventh
source: a requeued service is RESCHEDULE / by agreement, a cancelled one-time service is
`APPOINTMENT_CANCELLATION_WINBACK` -> WINBACK / ONE_TIME, so `taxonomyForSource` stays the one
mapping. The technician's route is a thin alias with origin FIELD - a handoff (canon §9): every
service returns to the queue whatever the mode, the office-handoff opportunity is re-dated or
created; its dialog is unchanged. The status PATCH to CANCELED answers 409
`CANCEL_DISPOSITION_REQUIRED` (in storage, so no path cancels through the generic update); the
dispatch sheet's status select drops CANCELED (a cancelled placement shows its state read-only)
and "Cancel Service" is now **Cancel appointment** (reason from the list, notes, the opportunity
radios defaulting to Update existing when one is open on the visit's services) and **Reschedule**
(a confirm); board moves ask "Move to <technician>, <day time>?" before writing. The location's
Services tab tells Scheduled / Pending scheduling / Rescheduling / Cancelled apart through
`resolveServiceScheduleState` (`shared/appointment-disposition.ts`) and a new
`services.lastAppointmentId` - the placement a service was last taken off, set on every service a
disposition touches, since a requeued sibling on a multi-service visit had no other link back;
the migration adds the column, index and FK and backfills only representatives (none on the dev
DB), printed per row. Found on the way and fixed: the generic update's service sync set every
linked service SCHEDULED for any status but CANCELED (a completed visit's finalized services
included) and re-linked a representative placed elsewhere; it is now a no-op for CANCELED and
COMPLETED appointments. Skipped, never touched: a COMPLETED or CANCELLED service and a
representative placed on another visit. Not built: service-level cancel (C4.3a), an appointment
cancellation policy (Phase 9), a permission on the disposition (none yet - listed under C5.10), un-cancelling from the
sheet, Pass 26 (since built). **Restart `npm run dev:full` before manually testing - this pass changes server
code and the schema, and the two dialogs, the move confirmation, the read-only cancelled state and
the Services-tab badges have not been rendered by anyone yet.** Signatures and behavior are under
"Shipped in Pass 27" at the end of `PLAN_ROADMAP_V2.md` Part D. **Owner's live test,
2026-09-25, before merge** (Part E of the roadmap; docs updated on this branch, no code changed):
(1) a cancelled or rescheduled placement must leave the board so the slot is free - the Services
and History tabs keep the record - and (4) both dialogs must close when the disposition completes
(the sheet resets its dialog state only while an appointment is set) - both defects, **Pass 27b**;
(2) an agreement service returning to the queue on CANCEL and (3) its opportunity reading
CONVERTED once the recycled service was placed again both pass as the agreement path's rules;
(5) cancelling a `PENDING_SCHEDULING` service without placing it first is added to C4.3a
(Pass 28), the queue's details link shipped in C5.4 (Pass 36).

Pass 27b (`feature/phase-4-cancel-reschedule-review`, 2026-09-25, C4.2b) merged as PR #86.
**Cancel and Reschedule, owner review: the two defects.** (1) A CANCELED placement leaves the
dispatch board, cancelled and rescheduled alike: one shared predicate, `isBoardPlacement()` in
`shared/appointment-disposition.ts` (false for CANCELED whatever the flag), applied once in
`schedule.tsx` where the board's list is derived, so the viewport, the slot map, the analytics
(Jobs in View, Scheduled Revenue, per technician) and the card selection all read one list and
cannot disagree; the slot is free, and the location's Services tab ("Was <date>", the reason) and
History tab keep the record. The read (`GET /api/appointments`) is unchanged - the dashboard, the
Reports page, Service Ticket Review and the Services tab's by-location read still need the row -
so the filter is the board's, not the server's. The sheet's read-only "cancelled" state became
unreachable (the sheet resolves its appointment through the predicate) and was removed rather than
left dead; the status select is always offered and Save always sends it (CANCELED through the
generic update still answers 409). A `?appointmentId=` deep link to a placement that has left the
board (an invoice's "Open on schedule", a payment's visit link) toasts its state and clears the
selection. (2) The Cancel appointment and Reschedule dialogs close when the disposition completes:
their state (mode, reason, notes, choice) resets in its own effect keyed on the appointment's id,
null included - one mechanism - instead of inside the form reset that returned early on null;
keyed on the id so a refetch of the same placement cannot close a dialog mid-edit. (3) Finding 3
re-verified with a fresh agreement service and a fresh one-time service through the real routes:
the opportunity a CANCEL creates is OPEN and on the Opportunities screen's default list until the
recycled agreement service is placed again, when placement converts it with the "Rescheduled"
disposition (filterable under CONVERTED); the one-time service's WINBACK row is converted by
nothing. The rule: placement converts the open reschedule / cancel-review opportunities of the
service it places; nothing else does. No schema change, no migration, no server code. Not
touched: the disposition, the technician alias, the Services tab, cancelling a pending service
outright (C4.3a, Pass 28), the queue's details link (C5.4, built in Pass 36). **No restart of `npm run dev:full` is
needed - no server code changed, and Vite serves the new board module to the running client - but
the board without its red cards, the two dialogs closing on completion and the deep-link toast have
not been rendered by anyone: the repo has no browser automation and the session had no browser.**
Signatures and behavior are under "Shipped in Pass 27b" at the end of `PLAN_ROADMAP_V2.md` Part D.

Pass 15 (`feature/phase-2-statements`, 2026-09-25, C2.5) merged as PR #87.
**Statements.** Three customer-facing documents through the invoice document's pattern - storage
assembles the context, the renderer is pure and byte-deterministic, the bytes are stored - all on
request, none on a schedule. A **location statement** (`POST /api/locations/:id/statements
{ periodFrom, periodTo }`, two inclusive UTC days like every other date-only value): the opening
balance (invoices issued before the period less the confirmed applications and credits made
before it), the period's lines in date order (invoices issued; payments and credit memos applied
- a confirmed payment counts, a pending one shows and is marked; money received but not applied
is an on-account line that moves nothing; refunds), the closing balance = opening + charges -
credits, and the aging strip as of the period's end derived from the same rows cut off there - so
for a period ending today the closing balance equals the ledger summary's open balance and the
strip equals the customer aging read's entry, which the smoke test holds it to. An **account
statement** (`POST /api/customers/:id/statements`): one section per location, primary first, a
trailing section for issued invoices with no location when any exist, the figures summed and
`rollupAging` for the strip - keyed on the **customer**, as the aging rollup is: the canonical
Account has no screen and no read of its own and selects the same rows, and the customer header
is the surface. A **paid-in-full letter** (`POST /api/locations/:id/zero-balance-letter`) as of
today: the zero balance, any money on account or awaiting confirmation, the invoices to date, and
the location's agreements with their status, active first (the home-sale case) - **refused with
409 `LOCATION_HAS_BALANCE`** naming the balance while the location owes anything (a letter that
says "you owe $X" is a balance-due statement, and the office generates a location statement for
that); pending money applied to an open invoice does not clear it. The balance model is the
ledger's (D4 / D5), not a customer-account one: the balance is what is owed on issued invoices, it
moves when money is applied and confirmed, money on account is shown beside it and never netted,
and a DRAFT, a VOID, a released application and a payment recorded in error do not appear;
statuses are as of generation, dates place the rows. The arithmetic is one pure shared module,
`shared/statements.ts` (`summarizeLocationStatement`, `summarizeAccountStatement`,
`buildZeroBalanceLetter`, `zeroBalanceLetterRefusal`; 60 checks drive it directly); the
document is `server/documents/statement-pdf.ts` (pdfkit, dates pinned to the statement date, a
paginating table helper; no HTML twin - `renderInvoiceHtml` has no consumer). **Storage**: a
statement's identity is a small nullable column set on `documents` (`statement_variant`,
`customer_id`, `location_id`, `period_from`, `period_to`, `generated_by_user_id`,
`generated_by_label`) rather than a second table - the same org / hash / bytes / created-at
columns serve both kinds, the list reads are one query, and the columns are null on an INVOICE row
exactly as `invoice_id` is null on a statement; one row per generation, never re-rendered in
place (a second request over an unmoved ledger is a second, byte-identical row - the hash proves
it); the migration (`document-bootstrap.ts`, guarded on the first column, `IF NOT EXISTS`
throughout) printed its effect once on the dev DB (11 INVOICE rows untouched, nothing backfilled)
and nothing on the second boot. **Routes**: the three generates under `GENERATE_INVOICE`
(support+ - a statement is the office's customer-facing billing document, the same act as Add fee
/ adjustment, and no closer permission exists; the technician is 403), list reads per location and
per customer, an info read, and the bytes read (`GET /api/statements/:id/document`, inline,
`?download=1` for an attachment named statement- / account-statement- / paid-in-full-letter-
<day>.pdf), all open like every document read. **Client**: a **Statement** button on the location
Invoices tab's Balance card (location statement or paid-in-full letter, in `StatementDialog`, the
period month to date by default) and beside Add Location in the customer header (the account
statement across every location), the generated figures shown with Open PDF / Download
(`StatementDocumentActions`, the invoice pattern minus Mark Sent - a statement has no sent stamp
until delivery arrives), and a **Statements** card on the Invoices tab listing the location's
stored statements and the account-wide ones that cover it. Not built: delivery (C6.3), a scheduled
monthly statement (a later Settings toggle), a preview that stores nothing, per-invoice line detail
(the first line's description and "+N more"), due-date aging. **Restart `npm run dev:full` before
manually testing - this pass adds routes and a migration (the migration already ran on the shared
dev DB during this pass's verification boot; a server on the old code neither reads nor needs the
new columns), and the two Statement buttons, the dialog, the Statements card and the three PDFs'
layout have not been rendered by anyone: the repo has no browser automation and the session had
no browser.** Signatures and behavior are under "Shipped in Pass 15" at the end of
`PLAN_ROADMAP_V2.md` Part D.

Pass 15b (`feature/phase-2-aging-strip-placement`, 2026-09-25, owner's note after Pass 15 merged)
merged as PR #88. **The location balance rides inside the Location Notes box.** The owner's
note: Pass 14's aging strip under the notes took too much vertical space. Now the notes box
carries one horizontal row directly below the notes (`LocationAgingSummaryRow` in
`aging-strip.tsx`, passed as the notes panel's `footer`): the open balance, then Current always
and the other buckets only when something is owed in them, then on account and pending when
non-zero, with "days since invoiced" as the caption - no invoice links. The full strip with the
invoices behind each bucket (`LocationAgingStrip`, now titled "Balance by days since invoiced")
moved to the Invoices tab, under the ledger panel's Balance card and above the invoice rows, so
the links live where invoices are. Same read, no server change, no migration. **Not rendered by
anyone - the row's wrapping inside the notes box reaches the owner first.**

Pass 17 (`feature/phase-3-reopen-reason-popup`, 2026-09-25, C3.2) merged as PR #89.
**The reopen reason is a pop-up over a settings list.** A reopen names a reason from the org's
list - `ticket_reopen_reasons`, one `app_settings` row in the shape of
`appointment_cancel_reschedule_reasons` (a JSON array of strings; no row reads as the eight
defaults in `shared/ticket-reopen.ts`: Wrong price, Wrong service date, Wrong technician,
Materials missing or incorrect, Notes incomplete, Customer dispute, Posted on the wrong service,
Finalized in error) - or the fixed code `OTHER` with the reason typed out. "Other" is never a
list entry: the server drops it from every save (an Other-only list is refused) and every read,
and the pop-up offers it itself, last. The ticket carries `reopenReasonCode` (the list entry as
written, or `OTHER`) and `reopenReason` (the text - required for Other, optional detail beside a
listed reason); the technician's re-post clears the code with the other reopen stamps. **The
route**, `POST /api/service-records/:id/reopen`, takes `{ reasonCode, reason? }` (strict - the
old `{ reason }` body is a 400) and answers, before anything is written, 400
`REOPEN_REASON_NOT_ON_LIST`, 400 `REOPEN_REASON_TEXT_REQUIRED` or 403 `REOPEN_OTHER_FORBIDDEN` -
the new `REOPEN_TICKET_OTHER` (manager and admin; `REOPEN_TICKET` stays support+) is checked
first, so a support user is told who may whatever they typed. The `ticket_reopened` audit row
carries the code and the text through its before / after snapshots like any other column. **The
list**: `GET / PATCH /api/settings/ticket-reopen-reasons` in the cancel list's shape, the GET open
(the pop-up reads it) and the PATCH `MANAGE_SETTINGS` - the invoice-on-finalize convention, not
the cancel list's ungated PATCH, which is left as it is; a **Ticket Reopen Reasons** card beside
the cancel card on Settings edits it one reason per line, disabled for anyone but an admin. **The
migration** (`service-scheduling-bootstrap.ts`, guarded on the column): `reopen_reason_code`
nullable, the effect printed once - the dev DB's 4 reopened rows keep their free text with a null
code, never guessed - and nothing on the second boot. **The review modal**: the inline textarea
is gone; Reopen opens a small dialog (a Select fed by the list with Other last - disabled, not
hidden, and labelled "(manager or admin only)" for a support user - a required text box that
appears for Other, Cancel / Reopen); the Reopen Audit block prints the reason and the text (a
legacy row its text alone); the Services tab's "Reopen Reason" line reads code - text. **Close on
Finalize**: Finalize carries whether `resolveReviewNav` has a next step when it is pressed; with
none - the last ticket of a run, a run of one, or a deep-linked ticket that was never in a run -
the modal closes once the finalize is done, after the D2 prompt is answered (Generate, Generate &
Send, Later or dismissed; D4's balance prompt lives inside the invoice prompt and outlives the
modal) or at once when there is none; otherwise it stays on the ticket exactly as before, so Next
still walks the run. Not touched: the finalize path itself, the technician's view, the location
Services tab's Review ticket link, the office edit button (C3.1b, Pass 18), the disposition's own
reasons list. **Restart `npm run dev:full` before manually testing - this pass adds routes and a
migration (the migration already ran on the shared dev DB during this pass's verification boot; a
server on the old code neither reads nor needs the column), and the pop-up, its disabled Other
option, the close-on-exhausted behaviour and the Settings card have not been rendered by anyone:
the repo has no browser automation and the session had no browser.** Signatures and behavior are
under "Shipped in Pass 17" at the end of `PLAN_ROADMAP_V2.md` Part D.

Pass 18 (`feature/phase-3-office-edit-ticket`, 2026-09-25, C3.1b) merged as PR #90.
**The office edits a posted ticket from the review modal.** An **Edit** button sits between
Close and Reopen in the modal's footer, for `EDIT_TICKET` holders only (support+); on a finalized
ticket - any of the three signals `isTicketFinalized` reads - it is disabled, not hidden, and
reads "Edit (reopen first)" (dev rule 6). It opens `service-completion-dialog.tsx` in a new
**`mode="office-edit"`** (a prop; `"post"` is the default, so the technician view and the
Services tab's caller are untouched): the same fields and materials, seeded from the selected
record and its `/api/product-applications` rows, titled "Edit Service Ticket", the badge naming
the ticket's lifecycle, the technician and the service date editable (a Select and a
datetime-local - the PATCH's content, which a post fixes at start), no local draft read or
written, no collect step, no time-out prompt, Cancel / Save Changes. The save is **`PATCH
/api/service-records/:id`** - Pass 16's gated, strict, content-only route - which now also takes
**`serviceTypeId` / `priceCents`** in the post's shape: `updateServiceRecord` applies them to the
**Service** under the post's `allowFieldServiceOverride` rule (a manual service, or
`ADJUST_PRICE_AGREEMENT` on an agreement-generated one), checked before anything is written - a
body carrying either for an agreement-generated service without the permission is refused
whole, **403 `PRICE_ADJUSTMENT_FORBIDDEN`**, the message naming "manager or admin" (the Pass 17
pattern, a new `TicketEditError`), so support edits everything but an agreement price or type;
the ticket's own `serviceTypeId` follows the Service's as a post copies it; a price that moved is
logged **`price_overridden`** on the Service exactly as a post's is (the Service row before and
after, so a type change in the same save shows in the diff; a type-only change shows in the
ticket's `ticket_edited` diff instead); `ticket_edited` is written only when the ticket or its
materials changed - **one transaction** for the Service and the ticket, a price-only save
writing `price_overridden` alone; a save that changes nothing writes nothing; a FINALIZED ticket
answers 409 `TICKET_FINALIZED` before the price is looked at; `priceCents: null` clears the stamp
(an agreement service back to its derived amount). The dialog sends the type and price only when
this user may set them (an agreement price only when changed from the computed default, as the
post does) and shows the locked field with who may. The generic `PATCH /api/services/:id`
(ungated, unlogged) is not the path and is untouched. A successful save invalidates the review
data (records, services, appointments - prefix-matching the visit billing summary - and product
applications) and leaves the modal on the ticket. Not touched: the post route's body, finalize,
reopen and its pop-up, the disposition, the Services tab's link, the technician view (it passes
no mode and `existingServiceRecord` only for a REOPENED record), the field surcharge (C3.6). No
schema change, no migration. **Restart `npm run dev:full` before manually testing - this pass
changes a route's body and storage; the Edit button, its disabled state, the dialog's
office-edit mode and its editable technician / date cards have not been rendered by anyone: the
repo has no browser automation and the session had no browser.** Signatures and behavior are
under "Shipped in Pass 18" at the end of `PLAN_ROADMAP_V2.md` Part D.

Pass 19 (`feature/phase-3-tech-ticket-money-instructions`, 2026-09-25, C3.3) merged (PR #91).
**The price typed on the ticket drives the figures, priced by the server.** `GET
/api/appointments/:id/billing-summary?serviceId=&priceCents=` (together or not at all) prices THAT
service at the draft price through the same `resolveServiceLineBillingTx` and `resolveTaxDecision`
the visit invoice uses - the draft reaches the resolver as the Service's `priceCents` and nothing
else changes, so the same branches price it (a COD service at the draft; an agreement on a plan the
run does not bill at the draft; a covered plan still $0 whatever is typed) and there is no second
pricing path - and writes nothing: the stored price still changes only at Post (Pass 8's
`price_overridden`), no audit row. **The post's rule, with the session's role**: an
agreement-generated service is re-priced only for `ADJUST_PRICE_AGREEMENT` (manager and admin by default); a draft the
role may not apply is **ignored, not refused** - echoed in the summary's new `draft` field
(`{ serviceId, priceCents, applied, note }`, the note naming "manager or admin") - because the read
previews what Post will produce and `completeService` ignores that price too; a refusal would blank
the ticket's billing block for a case the dialog never sends. An issued invoice's figures are the
invoice's and are never re-priced (echoed with the invoice number). A `serviceId` not on the visit
is 400 `DRAFT_SERVICE_NOT_ON_VISIT`; `priceCents` is digits only (an empty or fractional value is a
400, never a $0 preview); one param without the other is a 400. **The dialog**
(`service-completion-dialog.tsx`, both modes - the header block is shared): the price box commits
on blur, formatted to dollars.cents (`commitPrice`), and the committed value becomes the draft
under exactly `serviceOverridePayload`'s rule (only when this user may set the price, only when it
differs from the stored price, never an agreement service's computed default), so the figures
preview what Post will stamp; the draft rides the summary query key's last segment as the query
string (`visitBillingSummaryQueryKey(id, draft)`, so the `["/api/appointments"]` prefix
invalidations still reach it, and the same visit's last figures stay on screen while the re-read
is in flight); `CollectPaymentDialog` takes the same `draftPrice`, so **Finish & Collect shows and
defaults to the new amount**; the billing block says what its figures are priced at ("Priced at
the ticket's $X - not posted yet", or why the draft is not applied). **Instructions** near the top
of the open ticket: the agreement's `serviceInstructions`, the service's `notes` and the location's
notes, each labelled, absent when empty; the location's notes are the canonical LOCATION-scope
`customer_notes` rows through `GET /api/notes/location/:locationId` (the customer screen's notes
read and query key; pinned first, then newest, one paragraph each) - `locations.notes` is the
transitional legacy column and is empty everywhere, which is why the sheet's Location Notes block
had been silently blank since before this pass; the sheet reads the same route now (the owner's
live test of 2026-09-26, fixed on the branch before merge). **The billing-plan pill** (D6's
`BillingPlanPill`; `useBillingPlanById` now takes `enabled`) sits under the mode badge in the header
for an agreement service; the location's resolved billing profile prints under it since Pass 34
(C5.2). **Time in now?** lives in
the technician view (`technician-work.tsx`), in front of the ticket's open: an `AlertDialog` when
the appointment has no `timeInAt` - "Time in and open" posts the existing
`POST /api/appointments/:id/time-in` and opens the ticket on the stamped appointment, "Open
without timing in" opens it anyway (bypass allowed), Escape opens nothing; a failed time-in toasts
and still opens the ticket. The technician view is the one surface that opens the post mode from a
visit, so the office-edit mode never sees the prompt. The open appointment-details sheet now
follows the day's read (`detailVisit` derived from `visits` by appointment id over the selected
snapshot), so a Time In / Time Out recorded from the sheet or the prompt shows without reopening
it. Landing after Post unchanged (B1). Not touched: the post route's body and price stamping (Pass
8), the office-edit save (Pass 18), finalize / reopen, the field surcharge (C3.6), add-a-service
from the field (C4.3b), the tax engine's rules. No schema change, no migration. **Restart `npm run
dev:full` before manually testing - this pass changes a read's query and the technician's modal;
the re-pricing on blur, the instructions block, the pill and the time-in prompt have not been
rendered by anyone: the repo has no browser automation and the session had no browser.**
Signatures and behavior are under "Shipped in Pass 19" at the end of `PLAN_ROADMAP_V2.md` Part D.

Pass 20 (`feature/phase-3-material-units-areas`, 2026-09-26, C3.4a) merged (PR #92, 2026-09-27).
**Material units and application areas.** Two Settings-managed lists in the reopen list's shape
(`shared/material-lists.ts`; one `app_settings` row each, `material_units` and
`application_areas`, the defaults until Settings saves one - oz / fl oz / gal / lb / g / mL / L /
each, and ten areas from Exterior to Yard): `GET` open, `PATCH` MANAGE_SETTINGS, a Settings card
each (a textarea one entry per line, disabled - not hidden - for anyone but an admin), placed above
Material Products. **The product form** picks Default Unit from the unit list (a Select), Allowed
Areas from the org's area list (a multi-select) and Default Area from the product's allowed areas.
**The material line** picks Unit from the unit list (a Select) and its **Application Areas** - a
list per row, `productApplications.applicationAreas text[]` - from the product's allowed areas or,
when the product names none, the org's list (a Popover + Command multi-select,
`client/src/components/list-multi-select.tsx`, shared with the product form); the collapsed
summary, the review modal, the customer screen's service history and the Service History page
print the list. **Areas serviced is derived by the server** now (canon §12): whenever a post or an
office edit sends materials, `areasServiced` is the union of every row's areas in row order, the
body's own text counting only when no row names an area; the dialog stopped computing it.
**Decided: a unit or area outside the lists is kept, never refused**, and the editors show it
marked "not on the list" (an extra Select option, an outlined chip) - a material row is the
compliance record of what the technician did, a post from the field must not fail over vocabulary
the technician cannot edit, and 8 of the 45 existing rows carry free text no list names; a value
matching a list entry apart from casing or whitespace is written in the list's spelling (Each ->
each, GARAGE -> Garage) on every post, office edit and product save, so the vocabulary converges
without a refusal, and a re-save that differs only in casing writes nothing.
`applicationLocation` stays as the **transitional single value** (dev rule 4): written as the first
area by storage, read only by surfaces that predate the list, its fate C3.4b's. **Migration**
(`bootstrapMaterialVocabulary`, guarded on the new column, the per-row effect printed once): 44 of
45 `product_applications` got their `application_location` copied in as a one-element array (the
row with none stays null); `Live Trap`'s `default_unit` and its 3 application rows went `Each` ->
`each`; every other unit already matched. **It ran against the shared dev DB during this pass's
verification boot, so the owner's `npm run dev:full` restart prints nothing for Pass 20.** The
legacy `POST /api/product-applications` row goes through the same normalizer; the Service History
page's pre-Phase-1 "New Service Record" form (freeform Areas Serviced and Application Location,
its own `POST /api/service-records`) is untouched and remains the one surface with a freeform area
field. Not touched: target pests (C3.4b), the post's price / type path (Passes 8, 18, 19), the tax
engine, the service report (C3.5), the material-products routes' gating (none, as before).
**Restart `npm run dev:full` before manually testing - this pass adds a column, four routes and a
column on two bodies; the Unit Select, the two multi-selects, the product form's pickers and the
two Settings cards have not been rendered by anyone: the repo has no browser automation and the
session had no browser.** Signatures and behavior are under "Shipped in Pass 20" at the end of
`PLAN_ROADMAP_V2.md` Part D.

Pass 21 (`feature/phase-3-target-pests-two-levels`, 2026-09-27, C3.4b) merged (PR #93, 2026-09-27).
**Target pests at two levels.** Each material row carries its own target pests
(`productApplications.targetPests text[]`, beside Pass 20's `applicationAreas`) - the compliance
record of what a product was applied for - picked in the ticket dialog from the org's target-pest
list through a Target Pests multi-select per row (the Pass 20 `<ListMultiSelect>`); the
ticket-level control left its pill toggles and search box for the same multi-select, placed at the
top of the Materials section, and holds the ticket's own picks. **The ticket's set is derived by
the server** (B13: one rule in the route): on every post and every office edit,
`service_records.targetPests` = the picks (the body's, or the stored set when the body omits them)
∪ every material row's pests - the picks first in the order picked, then the rows' in row order,
each in the pest list's spelling where the match is case-insensitive and kept as written
otherwise (Pass 20's rule: "Crickets" on an old ticket, "Squirrels" on a row stay and are shown
marked), deduped; the rows are the ones the ticket ends up with (the body's when materials are
sent, the existing rows otherwise), so the set never names fewer pests than the rows. Only the
union is stored: on an office edit the stored set seeds the picks whole, so a pest that arrived
through a material stays until someone removes it - never silently dropped. **The summary line**
at the top of the ticket (the header card, under the service type, both modes, absent when empty)
shows the same union, computed by the shared `deriveTicketTargetPests()` storage uses; the review
modal's Target Pests line reads the stored union, and every material line (review modal, customer
screen, Service History page) prints the row's pests. **Decided: `applicationLocation` is
dropped** - a guarded `DROP COLUMN` in the bootstrap after a safety copy of any row whose location
was its only area (0 on the dev DB), the effect printed once. Every reader already went through
`applicationAreasOf()` / `formatApplicationAreas()`, every writer wrote `applicationAreas`, no
service worker caches an older client, and the one in-repo writer still sending the old field
(the Service History page's legacy "New Service Record" form) now sends `applicationAreas`; the
field left the API with its column (a body naming it is not read), the `ticket_edited` snapshot
carries `targetPests` in its place, and the dialog's restore of a pre-Pass-20 local draft is the
one reader left of the name. **Migration** (`bootstrapMaterialTargetPests`, two guarded steps
printed once): `target_pests text[]` added with no backfill (no row carried a pest; 45 rows on the
dev DB); `application_location` dropped. **It has NOT run against the shared dev DB: this pass's
verification ran against a copy (`pestflow_verify`, dropped afterwards - the recipe is in
`DEV_NOTES.md`), because a column drop breaks any server still running the previous code against
the same database; the owner's `npm run dev:full` restart runs it and prints both lines.** The
legacy `POST /api/product-applications` row goes through the same normalizer and folds its pests
into its ticket's set. Not touched: the unit and area lists (Pass 20), the post's price / type
path, the service report (C3.5), the target-pests routes' gating (none, as before), the legacy
form's freeform Areas Serviced. **Restart `npm run dev:full` before manually testing - this pass
adds a column, drops one and changes two bodies; the two multi-selects, the summary line and the
material lines' pest captions have not been rendered by anyone: the repo has no browser automation
and the session had no browser.** Signatures and behavior are under "Shipped in Pass 21" at the
end of `PLAN_ROADMAP_V2.md` Part D.

Pass 22 (`feature/phase-3-service-report-document`, 2026-09-27, C3.5) merged (PR #94, 2026-09-27).
**Service report document.** The customer-facing summary of a posted ticket, in the invoice
document's shape: `documents.kind = 'SERVICE_REPORT'`, one row per ticket keyed by a new
`service_record_id` column (partial unique index), rendered by a pure, paginating
`renderServiceReportPdf()` (`server/documents/service-report-pdf.ts`, the statement renderer's
template) on the first `GET /api/service-records/:id/report` and answered as the stored bytes
after that - inline, `?download=1` for an attachment, named
`service-report-<service day>-<location>.pdf`; `GET .../report-info` answers the row without its
bytes plus the file name. It prints the org header and letterhead, the customer, the service
location, the technician and license from the ticket's compliance snapshot (canon §12), the
service date (the UTC day, as every document here prints dates), the service type, the stored
target-pest union, the derived areas serviced, the follow-up, a materials table (product, EPA #,
amount + unit, dilution, method, areas, pests), notes / conditions found / recommendations when
written, and a signature line that says whether a signature was captured on the ticket.
**Decided: a stored report is retired when the ticket's content is written again** - a re-post,
an office edit that changed something and a material row added by the legacy route each delete
the row in their own transaction, and the next request renders the ticket as it now stands;
finalize and reopen change no content and keep it. **The collect step's "Preview report"** posts
the unposted ticket's content (`POST /api/service-records/preview-report`, the post's body shape
plus `serviceId`, any session role) and gets the PDF back marked "PREVIEW - not yet posted",
stored nowhere; the tab is opened on the click and the PDF navigated into it. **Open / Download**
(`ServiceReportActions`, the statement component's shape) sit beside Open Location on the review
modal and before Reopen / Finalize in the Services tab's ticket dialog. **The Settings toggle
"Attach service report to visit invoices"** (B11; `app_settings` key
`attach_service_report_to_invoices`, boolean, default off; GET open, PATCH `MANAGE_SETTINGS`; a
Switch card that says an invoice PDF already rendered keeps what it rendered): when on,
`getInvoiceDocumentContext` of an invoice with an `appointmentId` appends the report of each
distinct ticket among its lines, in line order, **drawn into the same pdfkit document**
(`drawServiceReport()`; decided over a merge dependency - pdfkit cannot embed another PDF's pages
and the repo carries no second PDF library); a DRAFT preview follows the same rule unstored; a
schedule-driven, manual or standalone initial-charge invoice has no visit and appends nothing.
Both documents stay separately openable. **Migration** (`bootstrapDocuments`, guarded, printed
once): `service_record_id` and its partial unique index. **It ran against the shared dev DB
during this pass's verification boot (an additive change, safe under the running server), so
the owner's `npm run dev:full` restart prints nothing for Pass 22.** Not touched: the invoice
document's own layout, email delivery (C6.3), the ticket dialog's fields, the legacy Service
History form, the target-pests routes' gating. **Restart `npm run dev:full` before manually
testing - this pass adds a column, an index, a settings key and five routes; the two Open /
Download pairs, the Preview button, the Switch card and the PDF's look have not been rendered by
anyone: the repo has no browser automation and the session had no browser.** Signatures and
behavior are under "Shipped in Pass 22" at the end of `PLAN_ROADMAP_V2.md` Part D.

Pass 23 (`feature/phase-3-field-surcharge-line`, 2026-09-27, C3.6) merged as PR #95.
**Field surcharge line.** A cleanout surcharge is a line the technician adds on the ticket, not
a term of the sale (owner, 2026-09-13, the Pass 5.5 review under D4): `service_records.
surchargeCents` / `surchargeLabel` (nullable; the label defaults to "Cleanout surcharge";
`shared/field-surcharge.ts` normalizes both - no amount means no label), accepted by the post,
the office PATCH and the report preview's body. **Decided: it lives on the ticket, not on the
Service** - it is the ticket's content (the office PATCH edits it, `ticket_edited` snapshots it,
the service report prints it), and the owner's case is an agreement service whose price the
technician may not touch; D6 holds, the price is never mutated and the surcharge is its own line.
**Audited as `surcharge_recorded`** (a new action on the ticket, before / after `{ surchargeCents,
surchargeLabel }`, both null before a first post) whenever a post or an edit records, changes or
removes one - beside the content's `ticket_edited`, as `price_overridden` sits beside it. **The
gate** is one function for the server's refusal and the dialog's disabled input
(`resolveFieldSurchargeGate`): `ADD_FIELD_SURCHARGE` for whoever sends a new or changed surcharge
(403 `SURCHARGE_FORBIDDEN`, before anything is written) and, for an agreement service, the
agreement template's toggle (403 `SURCHARGE_NOT_ALLOWED`; an agreement with no template is refused
too); **decided: a non-agreement service needs the permission alone** (it has no template to ask,
the technician may already set its price, and a labelled line is the more honest record than a
folded-in extra); removing one needs the permission alone; an unchanged value is never re-gated,
so a template toggled off later never strands a recorded surcharge. Every role holds
`ADD_FIELD_SURCHARGE`, so the role refusal was verified on the pure function, not live. **The
invoice line:** `buildVisitInvoiceLinesTx` appends one SURCHARGE line per ticket right after its
service line - "<label> - <service type> - <date>", the ticket's ids, taxed by
`resolveTaxDecision` as the SERVICE line is, never counted toward the contract price, chargeable
on a covered visit (so `isFullyAgreementCovered` never reads "No Charge" beside one); generation,
DRAFT and issue share it, and a DRAFT priced before the ticket exists carries none. **The
visit's money:** `VisitChargeBilling` is a union - `INITIAL_CHARGE` (unchanged) | `SURCHARGE`
(serviceId, serviceRecordId, label, collectedBy null) - priced BILLABLE before invoicing and
paired with its line after, so the ticket's block, the appointment details, the collect step's
default (`technicianCollectibleCents` includes it) and the review modal all show it; the billing
read's draft gains `&surchargeCents=` (alone or beside `priceCents`; 0 previews a removal) under
the same gate, echoed as `surchargeApplied` / `surchargeNote`; the batch preview's charges gain
`kind` and list each finalized ticket's surcharge on its visit. **The toggle moved:**
`agreementTemplates.fieldSurchargeAllowed` (the template form's checkbox, the card's "Field
surcharge:" line), `billingPlans.fieldAddableSurcharge` dropped with its checkbox and its snapshot
key - **decided: the jsonb snapshots keep the old key as dead history**, as Pass 5.5 left its
keys; an agreement reads the toggle through its template, so a flip applies to every agreement
on it at once. **The vocabulary:** `INITIAL_CHARGE_TYPES` is `["DOWN_PAYMENT"]`; the Select, the
labels, `initialChargeCountsTowardPrice`, `isTechnicianSoleInitialChargeCollector`,
`isTechnicianCollectedCleanoutSurcharge` and the comments lost the two types;
`createSurchargeEntryIfConfigured` is gone. **The credit - TRANSITIONAL (dev rule 4),
`SURCHARGE_CREDIT_RULE`:** when a ticket carrying a surcharge is finalized,
`createProductionValueEntriesForFinalizedRecord` writes one basis SURCHARGE row for the posting
technician with the amount (the main entry and the surcharge entry are checked independently, so
a reopen that adds one and re-finalizes still earns it; a second finalize writes none; an amount
changed after the credit is not re-credited - the ledger is append-only and has no adjustment
entry until Phase 7's per-plan selector). **Decided: the four SURCHARGE rows from unit 15 (Unit 15
Ledger Test's $50.00 cleanout and the three Daily Rodent Trapping $99.95 down payments) stand as
history** - append-only, no adjustment vocabulary, no comp engine paying them. **Migration**
(three guarded one-shots, each printed once): `service_records.surcharge_cents` /
`surcharge_label` (service-scheduling-bootstrap, no backfill); the toggle (agreement-bootstrap,
keyed on the plan column still existing) - **decided per template: its agreements' plans all
agree on the flag → that value; no agreements → its own default plan's flag; the plans disagree
→ off** - on the dev DB Daily Rodent Trapping ALLOWED (Daily Recurring on, Pay In Full on),
Quarterly Control off (Monthly on, Quarterly off, Unit 15 plan off), Wildlife Trapping Program off
(COD off, Monthly on, Pay In Full on), then the plan column dropped; the vocabulary one-shot -
Unit 15 Ledger Test's `CLEANOUT_SURCHARGE` $50.00 → no initial charge (its $50.00 credit row
stands), PREPAY_FULL 0 agreements and 0 templates; the Pass 5.5 one-shot's IN lists narrowed to
DOWN_PAYMENT. **It has NOT run against the shared dev DB: this pass's verification ran against a
copy (`pestflow_verify`, dropped afterwards - the `DEV_NOTES.md` recipe), because the column drop
breaks any server still running the previous code against the same database; the owner's
`npm run dev:full` restart runs all three and prints their seven lines.** Client: the Surcharge
($) and Surcharge Label inputs under the price grid (post and office-edit modes; disabled with
the gate's message, never hidden, "Checking..." while an agreement service's rows load; a locked
box still shows and re-sends what the ticket carries), the figures following the typed amount
through the read's draft (the block shows the service's own surcharge line and the draft echo;
the reconciling line reads "This service $X + surcharge $Y + down payment $Z = visit due
today"), the review modal and the Services tab printing "Surcharge: <label> $X", the invoice
modal's SURCHARGE badge (already there), the service report's Surcharge row in its Service
section, the plan form's checkbox gone. Not touched: the down payment's path (C2.1d), the comp
engine (Phase 7), email delivery (C6.3), the manual invoice path, the Service History legacy form,
`technicianMayCollectInitialCharge` (still exported, still read by nothing). **Restart
`npm run dev:full` before manually testing - this pass adds two columns, drops one, changes three
bodies and the billing read; the two inputs, the template checkbox and card line, the figures
and the report row have not been rendered by anyone: the repo has no browser automation and the
session had no browser.** Signatures and behavior are under "Shipped in Pass 23" at the end of
`PLAN_ROADMAP_V2.md` Part D.

Pass 24 (`feature/phase-3-service-designation-callbacks`, 2026-09-27, C3.7) merged as PR #96.
**Service designation and callback attribution.** A callback is a kind of work, not a position in
a counter (canon §10). Built as the **work kind** - `serviceTypes.workKind` (the type's default,
set in Settings → Service Types) and `services.workKind` (the instance, defaulted from the type on
every creation path: the customer screen's form, the dispatch board's prefill, agreement
generation, an opportunity's conversion, the seed), vocabulary `SERVICE | PRODUCTION | CALLBACK`
in `shared/service-kind.ts`. **Decided: the name.** The canon's "category" collided with
`serviceTypes.category`, which already exists as free text ("General / Termite / Rodent") and
stays the display grouping; "designation" collided with `ServiceBillingDesignation` (BILLABLE /
PRODUCTION - what the invoice LINE is). So the new thing is the work kind everywhere, and its
badge reads "Kind: Callback"; on the dispatch sheet, where both badges show, the kind block's
caption says the Billable / Production badge below is the invoice line. **Decided: the default's
one exception** - an agreement's own AGREEMENT_GENERATED / AGREEMENT_INITIAL visit never defaults
to CALLBACK (nothing to answer), so a CALLBACK type there reads PRODUCTION; a MANUAL service on an
agreement customer keeps the type's CALLBACK. **The link** is `services.answersServiceId` (a self
FK): required on a CALLBACK, refused on anything else, the answered service at the same location,
COMPLETED and not itself a callback (so the callback rate per original service is one group-by) -
seven refusal codes (`CALLBACK_LINK_REQUIRED` / `_NOT_ALLOWED` / `_NOT_FOUND` / `_SELF` /
`_LOCATION_MISMATCH` / `_NOT_COMPLETED` / `_IS_CALLBACK`), chosen on the customer screen's New
Service line and Edit form (an Answers Select over the location's completed non-callback services)
and shown as "Answers <type> on <date>" on the Service Details, the queue and the dispatch sheet;
an opportunity of a CALLBACK type converts into a callback answering its source service, and one
with no source is refused rather than re-kinded. **Decided: the override is the price's rule** -
`ADJUST_PRICE_NON_AGREEMENT` (every role) on a non-agreement service, `ADJUST_PRICE_AGREEMENT`
(manager and admin by default) on an agreement one, at creation when the kind differs from the type's default and on
any later change of the kind or the link; a change is refused 409 `SERVICE_KIND_LOCKED` once the
ticket is finalized or the visit is invoiced (a DRAFT does not lock; a posted, unfinalized ticket
is the review moment) and audited as `work_kind_changed` ({ workKind, answersServiceId } before and
after); a type change never re-derives the kind and the ticket does not carry it. **Decided: the
type routes' writes are MANAGE_SETTINGS** (admin), as the other Settings cards are - they had no
gate at all; the card says "Admins manage service types." to everyone else. **The credit reads the
kind** (`productionBasisForService`): CALLBACK → basis CALLBACK $0, priced or not (no production on
callbacks); an agreement's PRODUCTION / SERVICE visit → SCHEDULED_AGREEMENT_SERVICE at the per-visit
value **whatever the count** - **decided: the slot counter goes and so does the cap**; an extra
visit past `expectedServiceCount` credits the per-visit value like any other, the designation is
the control, and a wrongly credited visit is visible where a real visit credited $0 was not. **The
$0 decision reads the kind before the plan** (`resolveServiceLineBillingTx` no longer reads a
production entry): an unpriced callback is AGREEMENT_COVERED "warranty callback - no charge" on
every plan - **decided: "warranty callback", not "covered by agreement", on a schedule-billed plan
too**, the more specific truth - and with no agreement at all (a warranty return on a one-time
job); a priced callback bills SERVICE "callback" on every plan, since it is not one of the plan's
paid visits; a DRAFT prices a callback $0 before its ticket exists (before this pass the DRAFT
showed the contracted amount and a price-less one-time service could not be drafted at all); the
batch preview's CALLBACK kind follows through the note. **PRODUCTION vs SERVICE drives nothing
yet** - the office's classification for the badge and later analytics; the ledger basis follows
the agreement link and billing follows the plan for both, as before. **Decided: the three CALLBACK
rows and their $0 lines stand as history** (append-only; Phase 7 owns adjustment entries); their
services carry the type's kind. **Migration** (`bootstrapServiceWorkKind`, three guarded steps,
each printed once): `service_types.work_kind` NOT NULL DEFAULT 'SERVICE' with every type printed
(all six → SERVICE; the office re-kinds its program and callback types in Settings),
`services.work_kind` backfilled from the type then NOT NULL DEFAULT 'SERVICE' (102 from their
type, 0 without one), `services.answers_service_id` with a partial index and the FK. **It has NOT
run against the shared dev DB: this pass's verification ran against a copy (`pestflow_verify`,
dropped afterwards); the migration is additive and safe under the owner's running server, and the
owner's `npm run dev:full` restart runs it and prints its ten lines.** Client: the Work Kind Select
on the Service Types form and the kind badge on the card; `ServiceWorkKindBadge` /
`ServiceWorkKindListBadge` (lists show the kind only when it is not the plain SERVICE; detail views
always); the Work Kind + Answers controls on the New Service lines and the Edit form (the kind
follows the type until touched; disabled with the reason; submit disabled while a callback has no
answer); the Services tab row's badge; the Service Details' Work Kind cell and answers line; the
dispatch queue's badge and answers line; the dispatch sheet's "Work kind per service" block; the
board's service dialog's Work Kind cell; an onError toast on the board's prefill. Not touched: the
technician's ticket (its Service Type select and its badges are unchanged), the surcharge line
(C3.6), the comp engine (Phase 7), C4.3b's add a service in the field, the opportunity flow beyond
the conversion's link, the billing-plan predicate, the technician's day. **Restart `npm run
dev:full` before manually testing - this pass adds three columns and changes the service bodies;
the Select, the badges, the picker and the sheet's block have not been rendered by anyone: the repo
has no browser automation and the session had no browser.** Signatures and behavior are under
"Shipped in Pass 24" at the end of `PLAN_ROADMAP_V2.md` Part D.

Pass 26 (`feature/phase-4-opportunity-assignment-rules`, 2026-09-28, C4.1b) merged as PR #97.
**Opportunity assignment rules and zones.** Two org-scoped Settings tables on the target_pests /
opportunity_categories pattern - **decided: tables, not `app_settings` JSON lists** (a rule needs a
stable zone FK, typed columns and an order; a JSON blob has no row ids) - `zones` (name, `zipCodes`
text[], active, sort order, notes; unique on org + lower(name); `shared/zones.ts`) and
`opportunity_assignment_rules` (sort order; nullable matchers categoryKey / workType / zoneId FK /
source; `assignedUserId` users FK NOT NULL; active; `shared/opportunity-assignment.ts`). **Decided:
matching** - a null matcher matches anything; a zone matches when the first five characters of the
location's zip are on the zone's list (a ZIP+4 location matches its five-digit ZIP; a zone's list
is normalized to unique five-digit ZIPs and an entry that is not a ZIP or a ZIP+4 is refused by
name, never dropped); rules are tried in sort order and the first active, sound match assigns; no
match leaves the row unassigned exactly as before. **Decided: the actor and the action** - the four
runtime writers now insert through ONE storage helper, `insertOpportunityTx` (the dead
`createOpportunity` - no route, no caller - is deleted so nothing can insert around the rules),
which loads the rules, zones, users and categories once per transaction, reads the location's zip,
stamps `assignedUserId` / `assignedAt` / the new `opportunities.assignedByRuleId` on the insert and
writes one audit row `opportunity_auto_assigned` (a new action, not the manual `update`) under
`SYSTEM_AUDIT_ACTOR` ({ userId: null, actorLabel: "System" }, canon §17) with the manual row's
snapshot shape plus the rule's id and text ("Any category · Any work type · Zone North · Any source
-> Heritage Support"), so the History tells a rule from a person. **Decided: MANAGE_SETTINGS for
both lists' writes** (reads open; the manual assign stays ASSIGN_OPPORTUNITY - support should not
route every future opportunity to themselves). **Decided: no re-run** on a later category /
work-type change ("at creation"). **Decided: an inactive user is refused at save**
(RULE_ASSIGNEE_INVALID on create and on a change of the user) **and a rule whose user or zone later
goes inactive is skipped and reported on the card** through the same shared `describeRuleProblems`
the resolver reads, never re-pointed; an inactive rule is not considered. **Decided:
`assignedByRuleId`** (a nullable FK, nulled by a manual reassignment) is how the read knows: the
chips' assignee says "(auto)" and the manual `update` diffs the rule going to null beside the users
before and after - a person overriding a rule. **Decided: DELETE with a guard, plus deactivate** -
a zone named by a rule is 409 ZONE_IN_USE and a rule that assigned rows is 409 RULE_IN_USE (history
keeps its references); otherwise DELETE is 204; reordering is one `POST .../reorder { ids }` naming
every rule once (the card's Move up / Move down). Routes: `GET/POST /api/zones`, `PATCH/DELETE
/api/zones/:id`, `GET/POST /api/opportunity-assignment-rules`, `POST .../reorder`, `PATCH/DELETE
.../:id`; storage refusals carry codes (ZIP_CODES_INVALID / ZIP_CODES_REQUIRED / ZONE_NAME_REQUIRED
/ ZONE_NAME_TAKEN / ZONE_IN_USE / RULE_CATEGORY_UNKNOWN / RULE_ZONE_UNKNOWN / RULE_ASSIGNEE_INVALID
/ RULE_IN_USE / RULE_ORDER_INVALID). **Migration** (`bootstrapOpportunityAssignment`, three guarded
steps, each printed once): the two CREATEs with their indexes (no seed: the office names its own
zones, and with no rule every new opportunity stays unassigned as before) and
`opportunities.assigned_by_rule_id` with a partial index and the FK (no backfill: 30 rows, none
assigned). **It has NOT run against the shared dev DB: verification ran against a copy
(`pestflow_verify`, dropped afterwards); the migration is additive and the owner's `npm run
dev:full` restart runs it and prints its three lines.** Client: Settings -> Zones card (Add / Edit
dialog with a ZIP textarea that previews what is kept and, in amber, what will be refused; Delete
in the dialog; "Admins manage zones." for everyone else) and Settings -> Opportunity Assignment
card (rules in order with their matchers, "Any" where null, the user, Active, amber problem lines,
Move up / Move down, an Add / Edit dialog with four Selects and the assignee; "Admins manage
assignment rules." otherwise), both after Opportunity Categories; the taxonomy chips' assignee
reads "(auto)" with a title naming the rule's origin, on the queue and the location tab alike.
Found on the way and corrected in the docs: the follow-up opportunity for a one-time service is
written at office **finalization** (`finalizeServiceRecord` -> `ensureOpportunityForServiceRecordTx`,
canon §12), not at the technician's post as the Pass 26 handoff said; and the Pass 25 record named
the fourth writer `requestAppointmentCancelOrReschedule` (it is `dispositionAppointment` since
Pass 27). Not touched: the disposition flow's opportunity choices (C4.2), Smart Schedule (Phase
9), the categories' keys, the technician's view, a "this rule would assign ..." preview on the
card (the row called it optional), a bulk assignment of the 30 existing rows (the rules are
forward-only). **Restart `npm run dev:full` before manually testing - this pass adds two tables and
a column; the two cards, their two dialogs and the "(auto)" chip have not been rendered by anyone:
the repo has no browser automation and the session had no browser.** Signatures and behavior are
under "Shipped in Pass 26" at the end of `PLAN_ROADMAP_V2.md` Part D.

Pass 28 (`feature/phase-4-appointment-composition`, 2026-09-29, C4.3a) merged as PR #98.
**Appointment composition on the server and the dispatch sheet, and cancelling ONE service.** Four
routes, each one transaction over `getLinkedServicesForAppointmentTx` and one audit row, with the
vocabulary in a new `shared/appointment-composition.ts`: **add** a service to a visit (`POST
/api/appointments/:id/services` - a pending service at the same location from the queue, or a new
one-time service created placed with its type's duration and price as defaults), **remove** one back
to the queue (`POST .../services/:serviceId/remove` - the disposition's RESCHEDULE semantics for one
service: PENDING_SCHEDULING, dates kept, `lastAppointmentId` stamped, the technician cleared),
change one's **type or duration** (`PATCH .../services/:serviceId`), and **cancel ONE service**
outright (`POST /api/services/:id/cancel`, placed or pending, the owner's review finding 5: a reason
from the settings list, the opportunity choice, a one-time service CANCELLED and taken off its
visit, an agreement service recycled with its window reset from today - never cancelled; ending the
plan is the agreement workflow). **Decided (1):** the representative (`appointments.serviceId`) and
`serviceTypeId` follow the first remaining sibling by creation when the current one leaves, never
null while a service remains. **Decided (2):** a service cancelled off a live visit is detached, and
`finalizeServiceRecord`'s rollup now skips CANCELLED linked services like the billing group, so a
cancelled sibling never holds a visit open. **Decided (3):** adding a service, or lengthening one,
extends `scheduledEndDate` by that duration; nothing shrinks it (the sheet says so). **Decided
(4):** `appointmentAuditSnapshot` carries notes, the end and each service's type / duration / kind.
**Decided (5):** `service_cancelled` on the service and `appointment_composition_changed` on the
appointment (add / remove / type / duration / notes, one row per request). **Decided (6):**
everything ungated like the disposition except an agreement service's type, which is
`ADJUST_PRICE_AGREEMENT` (403 `SERVICE_TYPE_LOCKED`). **Decided (7):** that lock holds on the
generic service PATCH too, whose lifecycle writes are now refused - status CANCELLED (409
`SERVICE_CANCEL_REQUIRED`), `appointmentId: null` (400), SCHEDULED -> PENDING_SCHEDULING while placed
(409 `SERVICE_REMOVE_REQUIRED`) - and the customer Edit form's type Select is disabled with the
reason. **Decided (8):** every service landing on a visit converts its open handoff opportunities
through one `convertPlacementOpportunitiesTx`, and the board's attach-from-queue and the grouped
placement's extras go through the add route. **Decided (9):** the cancel-reasons PATCH is
`MANAGE_SETTINGS`. The **last active service** is refused everywhere (`LAST_SERVICE_ON_APPOINTMENT`):
the sheet prompts to reschedule or cancel the appointment. A posted ticket, a settled service and an
issued invoice refuse. Client: the sheet's "Work kind per service" block is now the composition
block (type select locked with the reason, Minutes committed on blur, kind badge, answers line,
price, Remove / Cancel, "Add service" from the queue or a new one-time line); the cards' "+N other
services" and revenue skip CANCELLED; one `ServiceCancelDialog` component serves the sheet, the
queue row's new Cancel and the Services tab's new Cancel (disabled with the reason when it cannot
apply); the Settings reasons card is admin-only. **Migration**: one partial index,
`services_appointment_id_idx`, printed once; **it has NOT run against the shared dev DB** -
verification ran on a copy (`pestflow_verify`, dropped afterwards); the owner's `npm run dev:full`
restart creates it and prints one line. Found and left: `cancelAgreement` still writes CANCELED
directly (canon §11 notes it); the Services tab's Reopen posts `{ reason }` to a route that needs
`reasonCode` since Pass 17 (broken since then, noted in the roadmap record). **Restart `npm run
dev:full` before manually testing - this pass adds four routes, gates one, and none of the new UI
(the composition block, the last-service prompt, the two Cancel actions, the cancel dialog, the
disabled type select) has been rendered by anyone: the repo has no browser automation and the
session had no browser.** The owner's first render (2026-09-30, before merge) found the sheet
could not be scrolled - the composition block pushed the buttons below the fold of a sheet pinned
to the viewport's height; the second commit gives `SheetContent` `overflow-y-auto`, as the
technician's Appointment Details dialog already had. Signatures and behavior are under "Shipped in
Pass 28" at the end of `PLAN_ROADMAP_V2.md` Part D.

Pass 29 (`feature/phase-4-field-composition`, 2026-10-02, C4.3b) merged as PR #99.
**Appointment composition in the field.** The technician's Appointment Details edits the visit
through the dispatch sheet's routes (B13; the Phase 3 design rule - every field action is a route).
Each linked service row opens on click: a **type** select on non-agreement, un-ticketed work (the
C4.3a PATCH; an agreement service shows the locked label, the lock the server's) and an
**instructions** editor (`services.notes`) only on a service this user added in the field; every row
shows the kind badge, an Agreement marker, the field-added flag and the planned duration;
"Appointment Notes" stays read-only. **Add service** (a small button, then a compact form: type,
minutes and price defaulting to the type's, instructions) posts the C4.3a add route with
`origin: "FIELD"`. **Decided (1):** "flagged for office review" is a new nullable
`services.addedInFieldByUserId` (users FK, stamped by a FIELD add, never cleared) plus the office's
review stamp `fieldReviewedAt` / `fieldReviewedByUserId` / `fieldReviewedByLabel` - flagged while the
first is set and the second null; not a boolean (the identity is needed for the instructions rule,
and who / when would be lost); the ticket's `FLAGGED_FOR_REVIEW` untouched. **Decided (2):** the
session user attributes the add, never the technician picker (no technician row is linked to a user
on the dev DB); the work route stays open (C5.7). **Decided (3):** the overlap rule is a server
check for origin FIELD - the next stop is the next not-CANCELED placement of the same technician on
the visit's day (as `getTechnicianWork` reads the day), the would-be end is `extendPlannedEnd` (a
null end falls back to the representative's duration), 409 `NEXT_STOP_OVERLAP` names both times and
writes nothing; an add that extends nothing cannot overlap; the office's add is never refused but
every add's result and audit row carry `nextStop`, and the sheet's toast warns when the visit now
runs past it. **Decided (4):** `origin` on the body of the existing add route (default OFFICE), not
a separate route; FIELD = one-time work only (400 `FIELD_ADD_NEW_ONLY` on a queued service), the
stamp and the check; open to every role - the surface decides, the flag is the control.
**Decided (5):** the type edit posts the C4.3a PATCH; the technician role is enough. **Decided (6):**
the instructions are `services.notes`; the generic `PATCH /api/services/:id` now refuses a
technician's notes change unless `addedInFieldByUserId` is theirs (403
`SERVICE_INSTRUCTIONS_LOCKED`); the office's roles are not held to it. **Decided (7):** the kind
badge, the agreement marker and the duration show; the price through `ServiceBillingBlock` as
before; the answers line not (the day's read does not carry the answered service). **Decided (8):**
no new permission; the review (`POST /api/services/:id/field-review`, one `field_service_reviewed`
row) is `FINALIZE_TICKET` (support+) so a technician cannot clear their own flag. The "Field-added -
review" badge and **Mark reviewed** are on the dispatch sheet's composition row, the location's
Services tab and Service Ticket Review (one `FieldAddedBadge` / `MarkFieldReviewedButton`
component); the technician's row shows the badge. **Migration**: four nullable columns on
`services` and one partial index, printed once; **it has NOT run against the shared dev DB** -
verification ran on a copy (`pestflow_verify`, dropped afterwards); the owner's `npm run dev:full`
restart adds them and prints one line. Found and left: the Services tab's Reopen still posts
`{ reason }` (the Pass 17 defect, noted a third time); `cancelAgreement` still writes CANCELED
directly. **Restart `npm run dev:full` before manually testing - this pass adds four columns, a
body field, a route and gates it, and none of the new UI (the technician's row editor, the Add
service form and its inline refusal, the badge on four surfaces, the Mark reviewed button) has been
rendered by anyone: the repo has no browser automation and the session had no browser.**
Signatures and behavior are under "Shipped in Pass 29" at the end of `PLAN_ROADMAP_V2.md` Part D.

Pass 30 (`feature/phase-4-technician-preferences-crew`, 2026-10-03, C4.4) merged as PR #100.
**Technician preferences and crew** (B14; D8 "Preferred technician"; the "Crew." gap below).
**Decided (1):** one org-scoped `technician_preferences` table (scope ACCOUNT | LOCATION, accountId /
locationId, technicianId, kind PREFERRED | EXCLUDED, note, createdByUserId, createdAt, updatedAt), one
row per technician per scope (partial unique indexes), FKs to accounts / locations / technicians /
users (accounts and locations come from `db:push`, never a bootstrap, so the boot order cannot bite);
`shared/technician-preferences.ts` carries the vocabulary and the resolve rule. **Decided (2):** a
location reaches its account through `locations.accountId`; "customer-level" is the ACCOUNT row,
written by "Apply to all locations" on the primary location's Edit Location (the server refuses it
elsewhere, 409 `ACCOUNT_SCOPE_PRIMARY_ONLY`); **the location's row wins** for the same technician (a
location PREFERRED lifts an account-wide exclusion there); the header card shows the account's chips,
the location card what applies there with inherited rows marked "(all locations)". **Decided (3):** the
block sits in `createAppointment` before the insert and in `updateAppointment` only when the
technician changes - 409 `TECHNICIAN_EXCLUDED` naming the technician and the scope, nothing written;
`{ overrideExclusion: { reason } }` under the new `OVERRIDE_TECHNICIAN_EXCLUSION` (manager, admin; 403
/ 400 otherwise), one `placement_exclusion_overridden` row; the composition add inherits the visit's
technician (no check); `lockTechnician` stays client-only (noted). **Decided (4):**
`appointment_technicians` - one LEAD mirroring `assignedTechnicianId` (kept in step by its two writers;
**115** rows backfilled on a copy of the dev DB, the handoff's 112 having grown) and SUPPORT rows from
the sheet's crew block (`POST` / `DELETE /api/appointments/:id/crew`, one `appointment_crew_changed`
row each); an excluded SUPPORT technician is refused the same way; the support technician's day lists
the visit read-only ("Support"); production stays the lead's. **Decided (5):** dedicated actions
`technician_preference_set` / `_cleared` on the location (or the account's customer for an ACCOUNT row
- every location's History shows it), no new entity type. **Decided (6):** the queue row reads "Prefers
<tech>" / "Never <tech>", the sheet's select marks each option and warns; an excluded technician stays
choosable and the 409 opens the reason prompt for a manager and resends. **Decided (7):** the editors
are open to every role (customer data), the override a profile holding `OVERRIDE_TECHNICIAN_EXCLUSION` (manager and admin by default), the crew routes ungated like every
appointment write. **Decided (8):** Smart Schedule (Phase 9) will read the same table and rule -
PREFERRED a weight, EXCLUDED a constraint; nothing built. **Migration**: two tables, five indexes and
the LEAD backfill, printed once; **it has NOT run against the shared dev DB** - verification ran on a
copy (`pestflow_verify`, dropped afterwards); the owner's `npm run dev:full` restart creates them and
prints two lines (with the backfill count). Found and left: the technician CRUD routes are still not
MANAGE_SETTINGS-gated; the Services tab's Reopen still posts `{ reason }` (noted a fourth time);
`cancelAgreement` still writes CANCELED directly. **Restart `npm run dev:full` before manually testing -
this pass adds two tables, a permission, seven routes and a body field on the placement routes, and none
of the new UI (the preference editors in Edit / Add Location, the chips on the header and location
cards, the queue hint, the sheet's marked select and warning, the override prompt, the crew block, the
support card on the technician's day) has been rendered by anyone: the repo has no browser automation
and the session had no browser.** Signatures and behavior are under "Shipped in Pass 30" at the end of
`PLAN_ROADMAP_V2.md` Part D.

Pass 30b (`feature/phase-4-crew-schedule-review`, 2026-10-03, C4.4b) merged as PR #102. **The
owner's two additions after Pass 30 merged** (`OWNER_FEEDBACK.md` FB-018, FB-019). **(1) The support
technician's copy of the visit.** A SUPPORT technician now shows the visit on their own row of the
dispatch board - a dashed "Support" card, "With <lead>", that opens the visit's sheet and is never
selected for a move (the lead's card moves the visit). **Decided:** a second card, not a second
appointment - one visit, one set of services, one invoice; the copy reads the crew
(`GET /api/appointment-crews/support?from=&to=`). Adding a support technician who is already booked -
as lead or support on any live visit whose planned window overlaps this one (the stored end, else the
representative's duration, else 60 minutes; back-to-back is not a clash) - is refused 409
`CREW_SCHEDULE_CONFLICT` listing the visits; the sheet's crew block shows them and **Add anyway**
resends with `confirmConflicts: true`, the ADD audit row recording `conflictsAcknowledged`. An excluded
technician is refused first (the override), then the conflict. **(2) The preferred technician's
reminder.** Placing a visit - a slot click, a confirmed move or the sheet's Save - on anyone but the
customer's PREFERRED technician (when the location has one in effect) is refused 409
`PREFERENCE_NOT_HONORED` naming the preferred ones and their notes; the board asks "The customer prefers
X" and **Schedule Y** resends with `acknowledgePreference: true` - any role, recorded as
`placement_preference_bypassed` on the visit. **Decided:** a manager's exclusion override covers it (one
prompt; the override row lists the preference passed over); an unchanged technician, an unassigned
visit and a SUPPORT add are not asked (a preference names the lead). The sheet warns before saving. No
migration; verified on a copy of the dev DB (54 new smoke assertions and the Pass 30 suite's 108 again,
first run; double boot clean). **Not done, noted:** a visit MOVED later in time is not re-checked against
its support technicians' other visits, and the lead's own placement is still not checked for a clash
(neither was asked; the support cards now make a clash visible on the board); Pass 29's field-add
next-stop check still reads the lead's day only. **Nothing new was rendered in a browser** - the support
card, the conflict dialog, the preference dialog and the sheet's warning reach the owner first. Signatures
under "Shipped in Pass 30b" at the end of `PLAN_ROADMAP_V2.md` Part D.

Pass 31 (`feature/phase-4-dispatch-board-settings`, 2026-10-03, C4.5) merged as PR #103. **Dispatch
board settings** - the last Phase 4 row. **Decided (1), the shape:** one shared module
`shared/dispatch-board.ts` and one `app_settings` row per value (`dispatch_view_interval_minutes` 30 | 60
| 120, default 120; `dispatch_snap_minutes` 15 | 30 | 60, default 60; `dispatch_default_start_hour` /
`dispatch_default_end_hour`, defaults 8 and 18, whole hours 6..21), no seed row (the reader returns the
defaults - today's board), read together by `GET /api/settings/dispatch-board` and written by a partial
`PATCH` (MANAGE_SETTINGS, like every settings write but service-time-tracking) that lays the body over
what is stored, checks the four together and upserts only the keys given - 400
`DISPATCH_BOARD_SETTINGS_INVALID` when start >= end or the snap is coarser than the view interval, a zod
400 for an unknown interval, an hour off the board, a non-integer, an unknown field or an empty body. One
key per value rather than one JSON key because each value then normalizes on its own (an unrecognised
view falls back without losing the snap) and `dispatch_snap_minutes` is the key the row names. **Decided
(2), the snap:** there is no drag-and-drop anywhere in the client - placement is a slot click, a move is
click-then-confirm - so "drag placement rounds to it" became: the sheet's Scheduled Start / End step by
the snap and round to it on save (nearest, a half up; an end that rounds onto or before the start keeps
one snap of duration), and every placement / move start passes through `snapDateToInterval` in
`handleSlotClick` - a no-op on a slot start, because the rules refuse a snap coarser than the view
interval (a 60-minute snap on a 30-minute view would place a :30 slot's click on the next hour, in a
different cell than the one clicked; the Settings card disables those options and sends the snap down
with a finer view; on the board the snap in use is min(snap, view) when the session override picks a
finer view). The server stores the snap and never rounds a time an API caller asked for (a client rule,
noted, as lockTechnician is). **Decided (3), the 30-minute view:** slots are minutes of day end to end -
`slotStartsForWindow`, `buildSlotDate(day, minutes)`, `formatMinutesOfDay` ("8:30 AM"), `slotStartFor`,
the keys `tech:day:minutes` for the lead map, the support-card map and the grid; `isSameStart` compares to
the minute, so a move inside the same hour is a time move and lockTime holds (and clicking a card's own
slot now offers, with the confirm, to put it on the slot's start). **Decided (4), the hours:** the
settings seed the board's window and the grid waits for them; the Window popover writes a session override
(React state, reset on reload - there never was a persisted one, and the footer says so) with a "Back to
the defaults" button; the hour options and the end-hour clamp come from the shared module (the old clamp
set 21 on a select that stopped at 20 - the end select now reaches 9 PM); "in view" is per day - the
visit's own day on the board and its start inside [start, the last slot's end) - which fixed the
multi-day spill for free (an off-window visit on a middle day of a 3-day view used to land in the first
or last slot) and stops a visit up to one interval past the end hour riding the last slot; Jobs In View
counts what the grid shows. **Decided (5), the rename:** "View Interval" (was "Slot Interval") with 30
minutes / 1 hour / 2 hours; the Board Window card reads "8 AM - 6 PM | 2-hour view". **Decided (6):** a
"Dispatch Board" card on the flat Settings page, four selects saving at once, disabled with "Only an
admin can change this setting." for a non-admin. No migration, no table, no column; verified against the
shared dev DB (82 smoke assertions first run; double boot clean). Found and left: the
service-time-tracking PATCH is still ungated; the technician CRUD routes are still not
MANAGE_SETTINGS-gated; the Services tab's Reopen still posts `{ reason }`; `cancelAgreement` still writes
CANCELED directly; the owner's FB-020 (a card spanning its duration, a conflict prompt on a duration
change) is recorded as roadmap row C4.6, unscheduled. **Restart `npm run dev:full` before manually
testing - this pass adds two routes and a shared module, and none of the new UI (the Settings card, the
30-minute board, the renamed popover and its reset, the sheet's stepped inputs and their rounding) has
been rendered by anyone: the repo has no browser automation and the session had no browser.** Signatures
and behavior are under "Shipped in Pass 31" at the end of `PLAN_ROADMAP_V2.md` Part D.

Pass 31b (Pass 31's branch and PR, 2026-10-04, C4.5b) - the owner's `OWNER_FEEDBACK.md` FB-021, given while
PR #103 was open: **the board's layout.** The page is full-width and the 1-day view's slot columns share
it with no minimum, so a day fits without horizontal scrolling at every view interval (the 30-minute
view's cards are narrow - compact padding; the hover card carries the detail); a 3-day or week view keeps
a 96 px floor per column and scrolls. Nothing variable sits above the navigation row any more: the
in-view figures (Jobs In View, Scheduled Revenue, Board Window, the per-technician cards) moved to the
bottom of the page under "In view" - moved, not removed - and the selection box ("Clear Selection") sits
directly below the board, above the pending queue. Client only; `npm run check` clean, one boot, Vite
200. **Not rendered in a browser.**

Pass 32 (`feature/phase-5-audit-coverage`, 2026-10-04, C5.1a) merged as PR #104. **Non-financial
audit coverage** - the first Phase 5 row, D7's follow-up. Every create / update / status change of a
customer, location, contact, billing profile (instance and org template), agreement, agreement template,
appointment and service now writes `audit_logs` inside its own transaction. **Decided (1), vocabulary:**
`contact`, `billing_profile`, `billing_profile_template`, `agreement_template` join `AuditEntityType`; no
`account` (canon has none; the primary flip is logged as each location's `update`, the account's facts
sit on the customer); `created` / `status_changed` / `deleted` join `AuditAction`, updates reuse the
existing `update`. **Decided (2), snapshots:** whole rows for the simple entities (the agreement's with
its sold-by user named - Pass 12's row widened into one), the curated service / appointment snapshots
grown; a change is written only when the History tab's own diff would show something
(`auditChangeAction` in `shared/audit.ts`; `updatedByUserId` joins the ignore list as a last-actor
stamp), `status_changed` when `status` moved - so a form that sends the row back unchanged leaves no
trace, and `updateLocationProfile`'s always-write is fixed; a service's status move made by a placement
rides the visit's row. **Decided (3), actor:** every request signs what it causes, derived writes
included; `SYSTEM_AUDIT_ACTOR` signs an agreement's own schedule executing - the generated service
(also from the three write-on-GET routes: location-counts, appointments/by-location,
agreements/location - logged, decided), the recurrence advance, the billing run's `nextBillingDate`.
The fourteen actor-less methods take `actor`; every route passes `getAuditActor(req)`. **Decided (5),
read side:** the location History lists the contacts' and the billing profiles' rows; the templates are
read by `entityType` + `entityId` (nothing on the tab); the five dead `["/api/audit-logs"]`
invalidations became `invalidateAuditViews()` (one predicate), called from every mutation that now
writes a row. **Decided (6):** `cancelAgreement`'s visits carry the disposition's cancel fields and a
`status_changed` each (not routed through the disposition, which would recycle the services); the
agreement's CANCELLED is a `status_changed`. **(7)** `audit_logs_entity_idx` (org_id, entity_type,
entity_id), `CREATE INDEX IF NOT EXISTS` in the new `server/audit-bootstrap.ts` - the one migration,
additive. **(8)** the dead public `recordAuditLog` is gone; canon §17 names `recordAuditLogTx` and the
explicit system actor. **Found and fixed:** `deleteService` of a visit's last service had failed on the
crew table's FK since Pass 30. Verified against the shared dev DB on PORT=5001: `npm run check` clean,
88 smoke assertions (third run; the first two lost one each to the test harness, one to the FK above),
double boot clean, Vite 200 on the nine touched modules. **Not rendered in a browser:** the History
tab's new rows; a `created` / `deleted` row prints "Recorded with no field-level differences" (the card
renders only two-sided diffs - C5.1b's, with the rollup and Revert). Signatures and behavior under
"Shipped in Pass 32" at the end of `PLAN_ROADMAP_V2.md` Part D. **The owner's restart after the merge
prints nothing for the index** (CREATE INDEX IF NOT EXISTS is silent).

Pass 33 (`feature/phase-5-customer-history-revert`, 2026-10-05, C5.1b) merged as PR #105.
**Customer-level History + Revert** - the second Phase 5 row. **Decided (1), the read:** `?customerId=`
is the third exclusive form of `GET /api/audit-logs`, backed by `getAuditLogsForCustomer` - the
account's locations (keyed on the account, the screen's own source; `locations.customerId` only for a
legacy customer with no account row, and the read never creates one) with every record anchored to them,
plus the customer's own rows, the account's billing profiles with no location and any contact with no
location; newest first at the read's clamp (500 - the client asks for exactly that and says "Showing the
latest 500 changes" when it got that many; paging is a later pass); each row annotated `locationId` /
`locationName` (null = "Account") from the refs collected; the two reads share one ref collector, so the
location tab returns exactly the rows it did. **Decided (2), where:** a **History** button on the
customer screen's toolbar beside Statement opening a right-hand sheet with a location filter ("Every
location" / "Account level" / each location) and a record-type filter, the account-level rows folded
into the one stream under an "Account" chip - the tab list is location-scoped by canon, so no
customer-level tab; the per-location History tab untouched; open to every role. **Decided (3), which
rows revert:** the pure rule is shared (`shared/audit.ts` `describeAuditRevertability`, run by the
client for the button and by the server first): `update` / `status_changed` / `reverted` rows (a revert
of a revert is a redo) of customer, location, contact, billing profile, the two org templates and
agreement. Refused with a 409 code and nothing written: `created` / `deleted` (their inverses are a
delete / a re-create - out of scope), the financial entities (D7: void and re-enter), service /
appointment / opportunity rows (curated snapshots, lifecycle moves the PATCHes refuse; not special-cased),
every special action, an agreement's cancellation (the cancel took visits and services with it), a
location made non-primary (the invariant would re-promote at once), a gone entity, and a stale row -
**a revert puts back the fields the row changed, not the whole row**, and "stale" means those fields no
longer hold the row's after values (the body carries the current row and the drift), so an unrelated
later edit neither blocks nor is clobbered, and a later row on the same field must be reverted first.
**Decided (4), the write - ONE row:** `POST /api/history/:auditLogId/revert` (not under
`/api/audit-logs`; the table's API stays read-only and this writes nothing to it directly) under
`REVERT_HISTORY`: the storage plans (the row, the entity now, the payload = before's values for the
changed fields minus id / orgId / createdAt / the actor stamps / the ownership keys / the agreement's
derived fields, timestamps back to Dates), the route validates the planned payload with the SAME zod
schema the entity's PATCH uses and applies the PATCH's own permission rule (an agreement's sale credit),
and the entity's existing update method replays it with `AuditChangeOptions` - its own `auditChangeTx`
writes `reverted` INSTEAD of `update`, the after carrying `reverted` = { auditLogId, action, createdAt,
actorLabel }, after re-checking the fields inside its transaction (a concurrent edit rolls the revert
back as 409). The write path's refusals pass through: the agreement's "Use the agreement cancellation
workflow" 400 (a row whose before is CANCELLED), the plan requirement, the location invariant (reverting
the "lost primary" row makes it primary again and writes the sibling's `update` - two rows, the second a
consequence), the contact's demotions; a plan change re-derives the snapshot and nextBillingDate (not
pure, stated). **Decided (5):** `reverted` joins `AuditAction`; the marker key joins the diff's ignore
list (never a field change; the stale check skips it); the read limits moved to the shared module.
**Decided (6), the card:** `canRevert` / `onRevert` / `revertPending`; an AlertDialog confirm listing
the fields that go back; `invalidateAuditViews()` plus the entity's own reads after; a one-sided row
renders its snapshot; a location chip; a "Reverted the <action> of <date> by <label>" line. **Decided
(7):** `REVERT_HISTORY` in the manager set, `can()` per site, 403 regardless. **Decided (8):** the
account-level rows are the customer's own (Pass 30's account-scoped preferences included), the
account-default billing profiles and location-less contacts, under "Account". **Fixed on the way:**
`?tab=communications` selected nothing; `server/auth.ts`'s comment named a file that does not exist;
four stale A1 citations. No migration. Verified against the shared dev DB on PORT=5001: `npm run check`
clean, 63 smoke assertions first run (the reads, every refusal code, the reverts of six entity kinds, a
revert of a revert, the invariant's two rows, the write path's 400, cleanup to baseline), double boot
clean, Vite 200 on the six touched modules. **Not rendered in a browser:** the History sheet, its filters,
the Revert button and its confirm, the one-sided snapshot, the location chip and the "Reverted the..."
line - restart `npm run dev:full` before trying them. Signatures and behavior under "Shipped in Pass 33"
at the end of `PLAN_ROADMAP_V2.md` Part D. **The owner's restart after the merge prints nothing** (no
migration).

Pass 34 (`feature/phase-5-billing-profile-customer-screen`, 2026-10-05, C5.2) merged as PR #106.
**Billing profile on the customer screen** - the third Phase 5 row. **Decided (1), the pointer:**
`billing_profiles.location_id` is the truth (canon §4, the resolver, Pass 11c); the compat read's
`hasBillingOverride` and the two "Billing Override" badges stopped reading `locations.billing_profile_id`
and read a `billing` projection (ACCOUNT_DEFAULT / LOCATION_OVERRIDE / NONE with the profile's id, label,
type and terms, resolved by the invoices' own resolver) plus `accountDefault` and
`billingOverrideLocationIds`; the legacy column is still written as a mirror by the profile write path
(no location audit row) and left the location PATCH bodies (not POST /api/locations, which still took it);
`customers.default_billing_profile_id` is read by nothing and left; both were DROPPED by Pass 39 (C5.8).
**Decided (2), the org default:**
`shared/billing-profile-defaults.ts`, one `app_settings` key `default_billing_profile_template_id` on
Pass 31's one-key pattern (no seed row, null = none; the PATCH refuses an unknown or inactive template
with 400 `BILLING_DEFAULTS_INVALID`, null deletes the row); `GET /api/settings/billing-defaults` open,
`PATCH` MANAGE_SETTINGS; a Billing Defaults card on Settings; the write not audited then (no `set*` writer was;
Pass 39, C5.8, audits every one). **Decided (3), creation:** `createCustomerWithPrimaryLocation` creates the account-default row
from the template in its transaction, audited `created`; no template, or a stale one, creates nothing;
`createLocation` creates nothing (a location inherits); no backfill - an existing account gets its default
from the primary location's Edit Location. **Decided (4), the selector:** both location dialogs carry a
Billing radio (inherit the account default, its label and terms shown, or override with label / type /
terms / billing name / address - the card and ACH tokens never typed); Add Location posts the override
after the location; Edit Location creates, updates or retires it (`status: "inactive"`, never a delete -
invoices carry the id); the primary location's Edit Location (the customer editor) carries the account
default's fields, created there when the account has none, prefilled from the org template. **Decided
(5), permissions:** the template routes' writes are MANAGE_SETTINGS (the card gated); the instance routes
stay open like the location PATCH; the writers refuse a foreign location, a second active override per
location and a second active default per account with a code, and the strict route schema never accepts
the tokens. **Decided (6):** `getAuditLogsForLocation` lists the location's own override rows and the
account's location-less rows, not a sibling's override. **(7)** the invoice side unchanged (the resolver
now reads through the caller's transaction); the smoke proves an invoice on an override location carries
its snapshot and terms. **(8)** the ticket header prints the resolved profile under the billing-plan pill.
**Found and fixed:** four docs claimed no dev-DB location resolved a profile (Golden Gate's two do).
Verified against the shared dev DB on PORT=5001: `npm run check` clean, 55 smoke assertions first run,
double boot clean, Vite 200 on the five touched modules. **Not rendered in a browser:** the Billing
section of both dialogs, the Billing Defaults card, the gated Templates card, the chip's text, the badges,
the profile card's billing line, the ticket header's line - restart `npm run dev:full` before trying
them. Signatures and behavior under "Shipped in Pass 34" at the end of `PLAN_ROADMAP_V2.md` Part D. **The
owner's restart after the merge prints nothing** (no migration).

Pass 35 (`feature/phase-5-agreement-vocabulary`, 2026-10-06, C5.3) merged as PR #107. **Agreement
vocabulary** - the fourth Phase 5 row. **Decided (1), the list:** a new `agreement_types` table on Pass 25's
`opportunity_categories` pattern (org-scoped, unique (org_id, key)), seeded per org with Pest control /
Termite / Mosquito / Wildlife / Evaluation (`shared/agreement-types.ts`); `agreements.agreementType` and
`agreementTemplates.defaultAgreementType` keep their columns and hold the type's KEY, nullable - a type is
not required (the dropdowns offer "None"; no "Untyped" entry); the bootstrap turned the one free-text value
"Annual" (16 agreements, the Quarterly Control template) into the entry ANNUAL "Annual" for the office to
rename or merge - never silently Pest control - and left NULL as NULL (9 agreements, 2 templates), printed per
row; `server/seed.ts` names the seed keys on its templates. **Decided (2), rename or merge:** Settings →
Agreement Types with Add (the key derived from the label, upper snake, previewed; fixed once created), Edit
(label / description / active / sort) and **Merge** (`POST /api/agreement-types/:id/merge { intoId }`: every
agreement and template on the source moves to the target in one transaction, the source inactive); a type in
use (any agreement whatever its status, or any template) cannot be made inactive without a merge (409
`AGREEMENT_TYPE_IN_USE`); no DELETE (405); the writes MANAGE_SETTINGS, the card admin-only, the read open with
each row's usage counts. **Decided (3), audit:** `agreement_type` joins `AuditEntityType` (`created` /
`update`, never revertable) and `agreement_type_merged` joins `AuditAction` (the source's row, the after
naming the target and the counts) PLUS one `update` per moved agreement and template with the writers' own
snapshots (the key as a field change on the agreement's History) - direct UPDATEs inside the merge's
transaction, not `updateAgreement`; the migration's mapping is not audited (printed at boot). **Decided (4),
the dropdowns:** a Select over the active types plus "None" on the template form and the agreement form (the
template's default preselected; the row's own key kept if since inactive); the type showed nowhere before and
shows in one place now, "Type: <label>" on the agreement card. **Decided (5), CUSTOM → DAY / WEEK:** one unit
enum `AGREEMENT_UNITS` = DAY | WEEK | MONTH | QUARTER | YEAR for all four columns; the migration rewrote
CUSTOM(N) → DAY(N) with the same interval on 9 agreements and 2 templates (recurrence CUSTOM/1 ×9 and ×2; term
CUSTOM/7 ×6 and ×2, CUSTOM/10 ×3 - the roadmap's "7 agreements" and "CUSTOM/7 recurrence" were wrong), exact,
never WEEK(1) for a 7, next-service and billing dates untouched; `advanceAgreementDate` dropped its CUSTOM
case; `addAgreementInterval` gained DAY / WEEK; the three labelers share the shared ones; billing plan
`anchorMode`, cancellation `effectiveDateMode` and the material "Custom / Unlisted" untouched. **Decided (6),
Revert:** a pre-migration row whose before holds CUSTOM replays as DAY (`REVERT_UNIT_FIELDS`); the dev DB's two
`agreement|update` rows carry only `soldBy`. **Decided (7):** POST / PATCH `/api/agreement-templates` and the
Settings Agreement Templates card stayed ungated until Pass 39 (C5.8). **Found and fixed:** the row's counts,
CURRENT_FOCUS's Wildlife claim, A1 :61's line and seed claim, canon §9's fixed enum and `frequencyRule`, the
schedule module's header, D8's `serviceCategory` name. Verified on the **copy-database recipe** on PORT=5001:
`npm run check` clean, boot 1 printed the seed rows and the two per-row reports, boot 2 printed nothing with
every count unchanged, 100 smoke assertions first run (the migrated rows, every role and refusal code, the
merge's four audit rows, DAY(7) and WEEK(1) stepping the same seven days through the real post-and-finalize
path, two reverts, cleanup to baseline), Vite 200 on the five touched modules. **Not rendered in a browser:**
the Agreement Types card and its two forms, the two type dropdowns, the four unit selects, the agreement
card's "Type:" line - restart `npm run dev:full` before trying them. Signatures and behavior under "Shipped in
Pass 35" at the end of `PLAN_ROADMAP_V2.md` Part D. **The owner's restart after the merge prints the
migration once** (the five seed rows, the 17 "Annual" rows, the 11 CUSTOM rows) and nothing after.

Pass 36 (`feature/phase-5-ui-hygiene`, 2026-10-07, C5.4) merged as PR #108. **UI hygiene** - the fifth
Phase 5 row; no migration, no table, no column, no new route. **Decided (1), the link convention:** a wouter
`<Link>` with `hover:underline` and a `link-*` test id (the Pass 11a / 14 precedent), the targets built by one
new client module `client/src/lib/customer-links.ts` (`customerPath`, `locationPath(customerId, locationId,
tab?)`, `stopLinkPropagation`); a service name links to the location's Services tab (`&tab=services`) - no
`serviceId` deep link (decided against); one shared labeler, `shared/customer-label.ts`
(`describeCustomerLabel` / `describeLocationLabel`), with `schedule.tsx`'s and `service-ticket-review.tsx`'s
copies delegating with their own fallback words (Pass 35's precedent) and `services.tsx` reading it (its inline
ignored `companyName`); `batch-invoice-dialog.tsx`'s copy left. **Decided (2), the surfaces:** the board card's
name a real `<Link>` (it was a `setLocation()` button - A1 :38's "DONE"), the hover card's and the support
card's names (stopping the slot's / the card's click), the sheet header's customer / service type / location
(the composition rows stay plain - the edit surface), the dispatch Service Details dialog's three (its
description reworded), the queue row's customer / location, the Ticket Review list row restructured from one
`<button>` to a `div[role=button]` with Enter / Space so its customer / address links can nest, the modal's
customer / service type / address block with "Open Location" a link-styled button (disabled with a title when
no location), the Service History page's customer link and a location line it never had (plus the search).
**Decided (3), the queue's Details:** `button-queue-details-*` opens the board's `ServiceDetailDialog` through
`setDetailServiceId` (it resolves from `GET /api/services` - no new read); `customer-detail.tsx`'s
`ServiceDetailModal` stays file-local, not exported. **Decided (4), the badge:** `SCHEDULING_MODES` /
`SCHEDULING_MODE_LABELS` / `SCHEDULING_MODE_DESCRIPTIONS` / `describeSchedulingMode` ("Scheduling:
auto-eligible") / `describeSchedulingModeLabel` / `describeSchedulingModeDetail` in `shared/agreement-types.ts`;
the queue badge (its title = what the mode means today), the agreement card and the Settings template row read
it, the two form selects read the labels ("Auto Eligible" → "Auto-eligible"), `routes.ts`' enum reads the list;
no text promises auto-scheduling (the smoke asserts it; canon §9 says so). **Decided (5), Make Primary:** the
inline button and `setPrimaryContactMutation` removed; the dialog's checkbox disabled on the current primary
with a note; the zero-primary guard - `ContactError` 400 `CONTACT_PRIMARY_REQUIRED` (`shared/contacts.ts`) from
`updateContact` when the location's only primary would be made non-primary (or moved - unreachable through the
routes, whose schemas drop `locationId`), mapped by the contact PATCH and the revert route (a promotion row's
revert is refused; the demotion row is the one to revert, and that revert promotes back); both dialog mutations
invalidate `["/api/contacts", customerId]` (the switcher's label was stale); `POST /api/contacts/:id/set-primary`
kept (promotes only; API callers; the same audit rows); canon §3 gained the rule. **Decided (6), the modal:**
`max-w-2xl` (`dialog-service-form`), Edit Service too - FB-010 DONE and archived. **Decided (7), what stays:**
FB-002 reviewed QUALIFIED (new roadmap row C3.8), FB-013 / -014 / -015 ACCEPTED (new row C4.7) - none built, by
the owner's word; `batch-invoice-dialog.tsx` :252-253 and `opportunities.tsx` :395 noted; the queue's raw
`status` badge (C4.7); the selection box and the move confirm. **Found and fixed:** A1 :38-42, :47, :54 and A3
:120, :123 (drifted lines, a "DONE" that was a button, "invoice rows ABSENT" stale since Pass 11a, `sm:max-w-lg`
for `max-w-lg`), B23, Part E item 5. Verified against the shared dev DB on PORT=5001: `npm run check` clean,
double boot printing only the serving line with every count unchanged, **59 smoke assertions on the second run**
(the first lost two to the test - the contact schema drops `locationId`, and psql prints a `||`-joined boolean as
`true` - none to the code), Vite 200 on the five pages, the client lib and the three shared modules. **Not
rendered in a browser:** every link, the Details button, the badge and its title, the review rows' keyboard
handling, the disabled checkbox and its note, the modal width, the selects' labels - restart `npm run dev:full`
before trying them (the server changed). Signatures and behavior under "Shipped in Pass 36" at the end of
`PLAN_ROADMAP_V2.md` Part D. **The owner's restart after the merge prints nothing** (no migration).

Pass 37 (`feature/phase-5-role-profiles`, 2026-10-08, C5.6) merged as PR #109. **Role profiles in
Settings** - the sixth Phase 5 row; two tables, a per-org seed, a new shared module, a 29th permission, the users
write route, two Settings cards. **Decided (1), how `can()` reads a profile:** design (A) - the role string IS the
profile key. `users.role` holds a `role_profiles.key` (the four built-ins keep `admin` / `manager` / `support` /
`technician`, so no user row moved; no `users.role_profile_id`), and `can(role, permission)` stays synchronous and
keyed by the string, reading a process-level registry (`setPermissionMatrix` / `getPermissionMatrix`) the server
fills at boot and after every profile write and the client fills from the `roleProfiles` list `/api/auth/me` and
the login answer carry - zero call-site changes, as the row intended; an empty registry falls back to
`ROLE_PERMISSIONS`, now exported as the built-in defaults. The known limit is stated in the row and the code: the
registry is per process, not per org (exact with one org; Phase 9 keys it by org). **Decided (2), the schema:**
`role_profiles` + `role_profile_permissions` (a join row per permission), both org-scoped and in
`TABLES_REQUIRING_ORG_ID`, created and seeded by a new `server/role-profile-bootstrap.ts` called between the auth
and agreement bootstraps; the built-in keys stay lowercase, the office's own derive upper snake keys from their
names (`deriveRoleProfileKey`, the agreement-type derivation), a derived key compared case-insensitively against
the taken ones. **Decided (3), the cards and routes:** a Roles card (rows, Add / Edit with a grouped permission
checklist, Clone, Deactivate through Edit's Active select) and a Users card (name / email / status / a role
select per row) over `GET /api/role-profiles` (open), `POST` / `PATCH /:id` / `POST /:id/clone` (MANAGE_SETTINGS,
strict), `DELETE` 405, and `PATCH /api/users/:id { role }` (MANAGE_SETTINGS; an ACTIVE profile key; live on the
next request). **Decided (4), the guards:** (a) 409 `ROLE_PROFILE_SELF_LOCKOUT` on the admin's own profile
(removing Manage Settings or making it inactive) and on their own assignment; (b) 409
`ROLE_PROFILE_LAST_SETTINGS_MANAGER` built in storage as defense in depth - unreachable through the API while
the actor must hold Manage Settings and (a) protects their own profile, so the smoke exercises it through the
storage with a synthetic actor; the in-use rule 409 `ROLE_PROFILE_IN_USE`. **Decided (5), audit:** `role_profile`
(`created`, a clone's row naming its source under `clonedFrom` - plain `created`, no dedicated action - and
`update` with the permission list in both snapshots) and `user` (`update`, role before / after, never the hash)
join `AuditEntityType`; neither revertable. **Decided (6), the direct role check:** a 29th permission,
`EDIT_ANY_SERVICE_INSTRUCTIONS` (support / manager / admin, not technician), read by the instructions lock
instead of `actorRole === "technician"`, so a clone of Technician inherits it - the seed counts are 4 / 13 / 28 /
29. **Decided (7), the copy:** `rolesWithPermission()` returns profile NAMES from the registry (the existing
refusal sentences stay true: "Manager or Admin"), `describePermissionHolders()` phrases them, and the 17
settings.tsx strings, 6 client strings and 4 server refusals read it - the mechanical sweep, done. **Decided
(8), the client's read:** `useAuth()`'s queryFn and the login's onSuccess call `setPermissionMatrix()` BEFORE
the payload is committed, so the first render that knows the user reads the org's matrix; the Roles / Users
cards invalidate `/api/auth/me`. **Decided (9), not done:** the "manager+ until C5.6" surfaces needed no code
(they are permissions; the docs now say "a profile holding X - the built-in manager and admin do"); the
ungated writes the roadmap deferred to C5.6 stayed ungated - Pass 39 (C5.8) gated the Settings reference data
and listed the rest under C5.10; `technicians.userId` stays the C5.7 bridge; no password / invite flows; §0.3's "own only" /
"partial" nuances not modeled. **Found and fixed:** A3 :141's drifted matrix lines, B16, the C5.1b / C5.3 /
C5.8 rows' "until C5.6" phrasing, Part E answer 8 and the B16 index row, the inventory's §6 list of
"manager+" lines in this file, the roadmap, the canon and PLAN_BILLING_V1_1.md; canon §16 gained the role
profile. **Verified** on PORT=5001 against a COPY of the dev DB (`pestflow_verify`, dropped afterwards): `npm
run check` clean; boot 1 printed the seed (four profiles, 4 / 13 / 28 / 29) and "permission registry loaded: 4
active profile(s)", boot 2 only the serving line with every count unchanged across the 51 tables; **100 smoke
assertions on the first run** (the pure registry, the parity check of every built-in profile against
`ROLE_PERMISSIONS`, `/api/auth/me` carrying the matrix, 403s, create and every refusal code, a clone of
Support gaining REVERT_HISTORY and the tech login's revert 403 -> 200 on the next request, the `user` rows,
the three self-lockouts, in-use, an inactive profile refused on assignment, the converted lock for the
built-in technician and its clone, a built-in's 405 / rename, rule (b) through the storage, cleanup to
baseline); Vite 200 on the seven client modules and four shared modules. **Not rendered in a browser:** the
Roles and Users cards, the checklist, the clone form, the role select, every toast and the swept copy -
restart `npm run dev:full` before trying them (the server and the schema changed). Signatures and behavior
under "Shipped in Pass 37" at the end of `PLAN_ROADMAP_V2.md` Part D. **The owner's restart after the merge
prints the seed once** (the four profiles and the registry line) and nothing after.

Pass 38 (`feature/phase-5-technicians-are-users`, 2026-10-08, C5.7) merged as PR #110. **Technicians are
users** - the seventh and last scheduled Phase 5 row; five users columns, a one-time migration, a new shared
module, a 30th permission, the users write surface, one merged Settings card, the Tech View's identity.
**Decided (1), where the profile lives:** on `users` - `phone`, `licenseId`, `color`, `technicianNotes` and
`technicianStatus` (ACTIVE | INACTIVE | TERMINATED; NULL = not a technician, the marker, no boolean);
`displayName` is derived ("First Last"), never stored; `users.status` stays the LOGIN flag and `technicianStatus`
the FIELD flag - not folded (Austin Lowe and John Doe are `inactive` / ACTIVE: on every picker, unable to log
in). **Decided (2), the migration key and the ids:** the bridge was EMPTY, so each unlinked technician is MINTED
as a users row under the SAME id (name split on the first space, the technician's email, a random unusable
scrypt hash, `inactive`, role `technician`, the block copied) and no FK row is rewritten; a linked one (none)
would be remapped onto its user across the five FK columns and the bare ledger column; the five FKs are dropped
by the names the catalog holds and re-created against `users(id)` under the db:push names; the 38 audit rows
embedding a technicianId stay as history; option (B) (new ids, ~600 rewrites) not taken. **Decided (3), the
table is DROPPED, not a view:** `getTechnicians` is a facade over users rows with a technician status answering
`TechnicianSummary` (`shared/technicians.ts`), exported from the schema under the old name `Technician` so the
ten client readers and the shared helpers read on unchanged; every storage join on the old table reads users
through one `technicianProfileTx`; the pgTable, `insertTechnicianSchema`, `createTechnician` /
`updateTechnician` / `assertTechnicianUserLink` are gone; seed.ts's two demo technicians are users rows.
**Decided (4), the users write surface:** `POST /api/users` (MANAGE_SETTINGS, strict; status `inactive`, no
password - C5.9) and `PATCH /api/users/:id` widened from `{ role }` to the name, email, login status, role and
the block, with `USER_NAME_REQUIRED` / `USER_EMAIL_INVALID` / `USER_EMAIL_TAKEN` / `USER_STATUS_INVALID` (400),
`USER_SELF_DEACTIVATE` and `TECHNICIAN_HAS_HISTORY` (409 - a user with field history is retired by TERMINATED,
never un-made), `USER_NOT_FOUND` (404) beside the Pass 37 role rules; `POST` / `PATCH /api/technicians` (ungated
since Pass 12) removed; the Technicians card MERGED into the Users card ("Users and technicians": Add / Edit one
person with the technician block, the inline role select kept); the old card's stale-cache bug fixed by a prefix
invalidation (`invalidateUserViews`). **Decided (5), the Tech View identity:** the page defaults to the session
user when their login has a technician status and shows the picker only to a role holding the 30th permission,
`VIEW_OTHER_TECHNICIAN_WORK` (support / manager / admin by default), which the work route requires for any day
but one's own (403 `TECHNICIAN_WORK_FORBIDDEN`); the ticket dialog's default follows the page; the permission
is granted to the seeded built-ins by `SEEDED_PROFILE_GRANTS` in the role-profile bootstrap - the first exercise
of Pass 37's rule (4 / 14 / 29 / 30). **Decided (6), Heritage Tech:** the auth bootstrap makes
`tech@heritage.local` an ACTIVE technician with placeholder license DEMO-0001, once. **Decided (7), not done:**
the password / invite flow (a minted or created user cannot log in - new roadmap row C5.9), the audit JSON
remap, the client `Technician` -> `UserSummary` sweep (left again by Pass 39; C5.9), the text snapshots, the 5 null-technician tickets
(canon §12 notes them), Smart Schedule. **Found and fixed:** the C5.7 row's FK list (`production_value_entries`
has none) and its field list, A3 :142 and the C2.2 row's `schema.ts:160-172` cite, canon §16's field list (seven
fields that never existed), §11's `assignedTechnicianId`, §12's null-technician note, the sale-attribution bullet
and the field-add parenthetical, the Pass 29 / 30 records' "C5.7" futures, Part E answer 2, PROJECT_MAP's shared
list, migration convention and startup (`db:push`). **Verified** on PORT=5001 against a COPY of the dev DB
(`pestflow_verify`, dropped afterwards): `npm run check` clean; boot 1 printed the five columns, Heritage Tech's
grant, the five constraint drops, the two minted users, the five adds, the drop and the permission grant, boot 2
only the serving line with every count unchanged by name across the 50 tables; **87 smoke assertions on the second
run** (the first lost one query to a `group by` mistake in the test, none to the code - the migration's result,
the facade as every role, the work route's three answers, the users create / update with every refusal code and
audit row, a ticket posted as the tech carrying "Heritage Tech" / DEMO-0001 from the users row, cleanup to
baseline); Vite 200 on the three pages, the hook and the four shared modules. **Not rendered in a browser:** the
merged Users card, the UserForm and its technician block, the Tech View's default and hidden picker, every
refusal toast - restart `npm run dev:full` before trying them (the server and the schema changed). Signatures and
behavior under "Shipped in Pass 38" at the end of `PLAN_ROADMAP_V2.md` Part D. **The owner's restart after the
merge prints the migration once** (the columns, Heritage Tech, the five drops, the two minted users, the five
adds, the drop, the grant and the registry line) and nothing after.

Pass 39 (`feature/phase-5-schema-settings-hygiene`, 2026-10-08, C5.8) merged as PR #111. **Schema and
settings hygiene** - the unscheduled Phase 5 list the owner sequenced after Pass 38; two column drops, three
foreign keys, an audit entity, fourteen gates, one new card. **Decided (1), the dead pointers:** DROPPED, both -
`locations.billing_profile_id` and `customers.default_billing_profile_id` - by the billing-profile bootstrap
behind a column-exists guard, the reverse-pointer carry onto `billing_profiles.location_id` run one last time
before the drop (0 rows: the one pointer agreed), the mirror writer `syncLegacyLocationPointerTx` and its three
comments gone, the columns gone from the schema so no body can carry them (stripped, not refused - the customer /
location schemas are not strict; `accountId` leaves the two location create bodies too, storage derives it), the
dropped customer field stripped from a revert payload (`REVERT_ENTITY_STRIPPED_FIELDS`); the 16 location and 14
customer snapshots embedding the fields stay as history. **Decided (2), the foreign keys:** the three added under
db:push's names when no key exists on the column (`pg_constraint` by column; an orphan printed and the key
skipped, never deleted), the `template_id` index, `billing_profile_templates` in `TABLES_REQUIRING_ORG_ID`, and
the gap the keys would have exposed closed: an unknown `templateId` is 400 `BILLING_PROFILE_TEMPLATE_UNKNOWN` on
POST and PATCH. **Decided (3), the settings audit:** `app_setting` joins `AuditEntityType` (never revertable); the
nine setters take the actor and write through one `upsertSettingTx` / `clearSettingTx` pair - `update` on the
KEY, `{ key, value }` before / after (null for no row or a deleted one), nothing on an unchanged save; the nine
routes pass `getAuditActor(req)`; `PATCH /api/settings/service-time-tracking` is MANAGE_SETTINGS (the one
ungated settings write) with its select disabled below it; the audit read takes `entityType` alone and a
**Recent settings changes** card (the last 20, rendered by the History tab's card) sits at the bottom of
Settings - visible, so the trail can be seen without a database. **Decided (4), seed.ts:** recorded, nothing to
merge - the seed is a demo for an empty org, the dev DB is the owner's data. **Decided (5), the gates:** the
Settings reference data only - agreement templates, target pests, material products, billing plans,
cancellation policies, opportunity dispositions and the categories PATCH are MANAGE_SETTINGS (14 routes with
service-time-tracking) and the seven cards hide Add and disable Edit below it; the other 43 ungated writing
routes and the money reads are LISTED under the new row C5.10, grouped (customer data, scheduling, services,
agreements, opportunities, communications, the money reads, the dev invariants route), not decided - each is a
workflow decision. **Decided (6), `service_types.category`:** stays free text (a program versus a shelf;
Termite the one overlap; no reader). **Decided (7):** the `Technician` -> `UserSummary` sweep LEFT
(behaviour-free; on C5.9 with the users work - this pass already touches the schema, the bootstrap, nine
writers, fourteen routes and seven cards); `users.email`'s `.unique()` replaced by the declared
`users_email_uidx` on lower(email); `POST_SERVICE_TICKET` now read - it gates `POST /api/services/:id/complete`
and `POST /api/service-records` (every built-in holds it; a profile stripped of it is 403);
`VIEW_COST_MARGIN_LTV` kept, its description pointing at C5.10. **Found and fixed:** the C5.8 row's "no reader"
claims, the roadmap's "leaves every location body" and "Pass 11c" (f4d43c8, Phase 1 unit 7), canon §1's Account
`defaultBillingProfileId` (never a column), the Agreement's and the Invoice's `billingProfileId` (neither table
has one; the invoice carries the jsonb snapshot), index.ts's tenancy-order comment, the eleven routes.ts
comments still naming C5.6. **Verified** on PORT=5001 against a COPY of the dev DB (`pestflow_verify`, dropped
afterwards): `npm run check` clean; boot 1 printed the two drops (0 pointers carried), the index and the three
keys, boot 2 only the serving line with every count unchanged by name across the 50 tables; **135 smoke
assertions on the first run** (the pure labels and vocabulary, the migration's result and the FK refusing a
bogus account by SQL, the dead fields stripped from three bodies and a bogus `accountId` ignored, the templateId
refusal on POST and PATCH, every settings PATCH as every role with its audit row and the silent re-save, the
cleared billing default, the org-wide audit read, the six reference lists 403 x3 / 201 / 200 and the
categories PATCH, the ticket post 201 then 403 on a permission-less profile and back, cleanup to baseline);
Vite 200 on settings.tsx, customer-detail.tsx and the six shared modules. **Not rendered in a browser:** the
seven cards' hidden Add / disabled Edit and notes, the disabled time-tracking select, the Recent settings
changes card, every refusal toast - restart `npm run dev:full` before trying them (the server and the schema
changed). Signatures and behavior under "Shipped in Pass 39" at the end of `PLAN_ROADMAP_V2.md` Part D. **The
owner's restart after the merge prints the migration once** (the two drops, the index, the three keys) and
nothing after. OWNER_FEEDBACK FB022 reviewed: QUALIFIED - most of it exists since Pass 38; the home / starting
address joins C5.9.

Pass 40 (`feature/phase-6-payment-provider-port`, 2026-10-09, C6.1) merged as PR #112 (with 40b and 40c). **The payment
provider port** - the first Phase 6 row; three tables, one column, a reshaped port and the Stripe adapter, a 31st
permission, two audit entities, one Settings card, one block in Edit Location. **Decided (1), the account model:**
a per-org provider-account ROW (`payment_provider_accounts`: provider, mode test | live, the keys, a nullable
`connectedAccountId`) the adapter is built from per request (`server/integrations/payments/index.ts`), never a
process env key; Heritage on its own Stripe account; Stripe Connect later is a data change (the connected
account id becomes the Stripe-Account header) plus onboarding, not a refactor. **Decided (2), the secrets:** that
table, born `org_id NOT NULL` - the secret key and the webhook signing secret AES-256-GCM under env
`PAYMENT_CREDENTIALS_KEY` (`.env.example`, PROJECT_MAP, DEV_NOTES) with an 8-hex fingerprint beside each;
write-only from Settings → **Payments** (`PUT` / `DELETE /api/payment-provider`, MANAGE_SETTINGS; a blank secret
keeps the stored one, a mode change or a reconnect needs that mode's key) whose read answers configured / mode /
publishable key / connected account / hasWebhookSecret / encryptionReady and never a secret; the boot WARNS every
time while the env key is unset. **Decided (3), test mode:** explicit per-org `mode`, `livemode` on every card
row, Test mode badges on the card, the dialog and beside every test card. **Decided (4), who:** the 31st
permission `MANAGE_PAYMENT_METHODS` (support / manager / admin by default, SEEDED_PROFILE_GRANTS: 4 / 15 / 30 /
31); the last four open to every role (B18); field capture at the visit NOT built - open for the owner.
**Decided (5), the row:** `payment_methods` per V1 §1.2 (account-level; provider ids, type, brand, last4, expiry,
isDefault, status active | removed, livemode, the stamps) and `billing_profiles.defaultPaymentMethodId` (the
key named explicitly - db:push's derived name exceeds 63 characters; checked by `assertBillingProfileRulesTx`,
400 `BILLING_PROFILE_PAYMENT_METHOD_UNKNOWN`; cleared inside a removal; never put back by a revert); the three
legacy token columns left UNREAD and the one `'4242'` ignored (seed data with no token behind it - the hygiene
pass that drops the columns takes it). **Decided (6), the Stripe Customer:** one per account per provider and
mode (`payment_provider_customers`), minted by the first session outside any transaction, reused after.
**Decided (7), the flow:** `POST /api/accounts/:accountId/setup-intents` (a SetupIntent, usage off_session,
card only) → Stripe's Payment Element in the browser (`@stripe/stripe-js` 9.17.0 / `@stripe/react-stripe-js`
6.12.0, loaded from js.stripe.com when the dialog opens) → `POST /api/accounts/:accountId/payment-methods`
with the intent id, read back from the provider and refused unless it is the account's customer's, succeeded
and a card (`PAYMENT_METHOD_INTENT_MISMATCH` / `_SETUP_INCOMPLETE` with the status / `_TYPE_UNSUPPORTED` /
`_LOCATION_MISMATCH`); idempotent; the first active card the default; no webhook; ACH not captured. **Decided
(8), the port:** `types.ts` reshaped (createCustomer / createSetupIntent / retrieveSetupIntent /
detachPaymentMethod, `PaymentMethodRef` with brand / last4 / expiry / livemode, `PaymentProviderError`; charge /
refund / handleWebhook declared, 501 until C6.2), the `stripe` SDK 22.6.2 imported by `providers/stripe.ts`
alone, a `providers/fake.ts` double the route accepts only under `PAYMENT_PROVIDER_FAKE_ALLOWED=1` outside
production (the smoke test's provider), the row type `StoredPaymentMethod`. **Decided (9), the screen:** Edit
Location's Billing block gains an account-level **Cards on file** list ("Visa •••• 4242 · exp 04/28", Default /
Expired / Test mode, Make default, Remove behind a confirm, Add card - disabled with the reason when no provider
is connected or the role lacks the permission) and each profile's fields a **Card for this profile** select; the
header chip and the location line append "· Visa •••• 4242" (`LocationBillingProjection.paymentMethod`, display
fields only); the ticket / appointment icon stays C6.2. **Decided (10):** `billingType` stays the payer
arrangement; a card-type profile with no card WARNS, not refused - the owner's call. **Decided (11), audit:**
`payment_method` (created / update / status_changed; display fields, never a provider id; on the customer-level
and location History) and `payment_provider_account` (the fingerprints, never a key; listed on the Payments
card); neither revertable. **Decided (12), not done:** charging, webhooks, the outbox worker, the magic link,
email, ACH, the legacy column drop, C5.5 / C5.9 / C5.10, Smart Schedule. **Found and fixed:** roadmap :53 / :91
/ :132 ("no provider port", "no card icon") and B18 ("nothing of it exists"), :92's "dead esbuild external"
(the bundle allowlist), canon §4's token fields and §14's "Phase 2", V1 :40's "nothing here is built yet", D5's
"Stripe remains Phase 2", the "Phase 2" comments in `shared/payments.ts` and `collect-payment-dialog.tsx`,
org-bootstrap's wrong branding route name; LEFT: V1 §1.2's other profile fields (billingContactId, billingEmail,
deliveryMethod, paymentTermsDays, autoChargeOnFile, taxExempt - C6.2 / C6.3), V1 §1.4's payments shape, V1
§1.8's locations.publicId, seed.ts :67's auto-charge promise (C6.2), the role-profile bootstrap's "once" comment
(the grant re-inserts on every boot and prints once - a finding for the owner). **Verified** on PORT=5001
against a COPY of the dev DB (`pestflow_verify`, dropped afterwards) with the fake provider allowed and a
throwaway credentials key: `npm run check` clean; boot 1 printed the grant, the three tables, the column and the
key, boot 2 only the serving line with every count unchanged by name across the 53 tables; **99 smoke
assertions on the second run** (the first lost one to the fake double's pending intent carrying no customer,
none to the code: the pure helpers, the migration, the provider account's eleven refusals and reads with the
secret encrypted and never answered or snapshotted, the sessions, the confirm with every refusal, the pointer,
make-default / remove / promotion, disconnect and reconnect, the owner's Corporate Card row untouched, cleanup
to baseline); Vite 200 on the two pages, the two new components, the two client libs and the six shared
modules. **Not rendered in a browser:** the Payment Element, the Cards on file block, the card select, the
Payments card and every refusal toast - there is no Stripe key on this machine; after the merge, add
`PAYMENT_CREDENTIALS_KEY` to `.env`, restart `npm run dev:full` (the server and the schema changed), connect a
Stripe TEST account on Settings → Payments and try Add card on a customer's Edit Location with 4242 4242 4242
4242. Signatures and behavior under "Shipped in Pass 40" at the end of `PLAN_ROADMAP_V2.md` Part D. **The
owner's restart after the merge prints the migration once** (the grant, the three tables, the column, the key)
and, until the env key is set, the `PAYMENT_CREDENTIALS_KEY is unset` warning on every boot. OWNER_FEEDBACK
FB-023 reviewed: QUALIFIED - the per-agreement card pointer joins C6.2's auto-charge; the payer-split half is a
billing-profile-per-agreement question for the owner.

Pass 40b (2026-12-02, Pass 40's branch and PR #112, C6.1b) merged with it. **The owner's first
hands-on test of the card on file**, on a second dev machine with a Stripe test account connected (cards saved,
3-D Secure worked): four notes, logged as FB-024 to FB-027 and built on the open PR at the owner's word. **(1) The
Add card dialog (FB-024):** Stripe's Payment Element is a customer checkout form (Link's "save my information"
sections) and stood taller than a laptop screen - replaced by the one-line Card Element with Link disabled
(`stripe.confirmCardSetup` on the session's client secret), the dialog limited to 90% of the window with its own
scroll. The "no clear error" on a declined card had a cause in the code, not in Stripe: the card fields were a
`<form>` rendered from inside Edit Location's form, and React delivers a submit through the dialog's portal to
the outer form, so Save card ALSO saved the location and closed Edit Location, taking the dialog and the decline
message with it. The fields are a `<div>` with `type="button"` buttons now; a refusal is a banner above the card
field and a toast; Save is disabled until the card is complete. **(2) A card nickname (FB-025, from the owner's
FB-023 answer):** `payment_methods.nickname` (nullable, 40 characters; the bootstrap adds the column and prints
once), typed in the Add card dialog, changed by the row's Add nickname / Rename through `PATCH
/api/payment-methods/:id` (MANAGE_PAYMENT_METHODS, strict, audited, 409 on a removed card); every card
projection carries it and `describeStoredPaymentMethod` prints it first ("Tenant · Visa •••• 4242 · exp 11/28").
**(3) The billing profile label (FB-026, the owner's option 4a):** filled from the billing type and terms
(`deriveBillingProfileLabel`: "Card on file", "Net 30 invoice", ...), following the type until it is typed
over; a blank label saves as the derived one, so the two "A billing override needs a label" refusals are gone;
an untouched blank label on an account with no default still creates none. **(4) The header chip (FB-027):**
"Billing: CC on File · Visa •••• 4242" - the source, the terms, the nickname and the expiry moved to its hover
text; the location line is unchanged. **FB-023:** the owner answered - a card per agreement, chosen from the
account's cards, with a cardholder name and an optional nickname at capture; reviewed QUALIFIED again: the
nickname is built, the pointer is C6.2b's, and two points are still open (a cardholder-name field; whether the
tenant needs their own Bill To). **Verified** on PORT=5001 against a copy (`pestflow_verify`, dropped) with the
fake provider: `npm run check` clean; boot 1 printed the column, boot 2 only the serving line; 33 smoke
assertions; Vite 200 on both client modules. **Not rendered in a browser** - the Card Element, the banner, the
rename dialog, the label and the chip are the owner's check after restarting `npm run dev:full` (the server and
the schema changed). **Found on this machine:** its dev database was restored over an older copy and kept a
pre-Pass-38 `technicians` table, so every boot logs `Technician users bootstrap error: column "user_id" does not
exist` (the server runs); the fix is `DROP TABLE technicians` on that database - proved on the copy (a third
boot with an empty error log), left for the owner to approve on the dev database; `DEV_NOTES.md` records the
trap and the second machine (Node 26.13.1, `C:\dev\PestFlow-main`, no Pass 40 scratchpad kit).

Pass 40c (2026-12-03, the same branch and PR #112, C6.1c; FB-028) merged with it. The owner
tested Pass 40b and reversed one item: **the Add card dialog is back on Stripe's Payment Element** ("the size and
format was fine once I turned Link off; the compact one line version isn't working and is not intuitive"), with
`wallets: { applePay, googlePay, link: "never" }` and `fields.billingDetails.name: "never"`, confirmed by
`stripe.confirmSetup({ elements, confirmParams: { return_url, payment_method_data: { billing_details: { name } } },
redirect: "if_required" })`. **A required Cardholder name field** (PestFlow's own input above the element) answers
FB-023's open point (1): the name goes to Stripe as the card's billing name and is stored as
`payment_methods.cardholder_name` (nullable, 100 characters; the bootstrap adds the column and prints once) -
`PaymentMethodRef.cardholderName` from the provider when it reports one (Stripe's `billing_details.name`), else
the confirm body's `cardholderName`; on every card projection and audit snapshot; shown beside the card in Cards
on file; not editable after capture (the PATCH stays nickname-only). Kept from Pass 40b: the nickname, the
banner and toast, the fields as a `<div>` (never a `<form>`), the dialog's scroll. **The stale `technicians`
table was dropped on this machine's dev database** at the owner's word (2 rows, no foreign key pointed at it).
**Verified** on PORT=5001 against a copy (dropped) with the fake provider: `npm run check` clean; boot 1 printed
`added column payment_methods.cardholder_name` and no technician-bootstrap error, boot 2 only the serving line;
25 smoke assertions (`smoke40c.ps1`). The fake provider reports no name, so the "provider's name wins" branch
ran only through its fallback. **Not rendered in a browser.** FB-023 point (2) (the tenant's own Bill To) is
still open.

Pass 41 (`feature/phase-6-charge-from-invoice`, 2026-12-03, C6.2a) merged as PR #113. **An invoice is
charged to a card on file.** The session began with the scope question and seventeen numbered decisions, each with
a recommendation; the owner answered "all as recommended, except 4b: allow more" (recorded in `PLAN_ROADMAP_V2.md`
Part E, "Owner's decisions of 2026-12-03") and the C6.2 row was split: C6.2a here, C6.2b next. **The charge:**
"Charge card on file" sits after Record Payment on the invoice modal (and nowhere else), for a role holding the
new `CHARGE_CARD` (support / manager / admin), on an issued invoice with a balance whose account has a card. The
dialog preselects the location's billing profile's card, else the account default (a picker only with more than
one card), and defaults the amount to the balance - editable down (a partial payment) and UP (paid-in-advance
customers: what the invoice cannot take stays on the location's account as unapplied money).
`POST /api/invoices/:id/charge` writes a `CARD` payment PENDING, asks the provider for the money outside any
transaction (an off-session PaymentIntent on the stored card, keyed by the payment's id so a retry is one charge),
and records the answer: **CAPTURED - counted at once, no office confirmation - and applied**, or **FAILED** with
the bank's reason, kept as the record of the attempt. A bank that would only approve with the cardholder present
(3-D Secure) is cancelled at the provider and recorded FAILED, never left open. `paymentHoldsValue` /
`paymentCountsAsPaid` learned CAPTURED and every hard-coded CONFIRMED site reads them. A card payment is never
hand-confirmed or voided; **Refund** (the existing action, `REFUND_PAYMENT`, release from the invoice first) sends
the whole payment back through the provider. **The provider's ids never reach the payment row** - they live in
`payment_provider_charges` beside it - so no ledger read, list or audit snapshot can carry one. **The webhook:**
`POST /webhooks/payments/:providerAccountId`, the one route outside `/api`, verifies the signature against that
account's stored signing secret, records each delivery once (`payment_provider_events`) and settles a late charge
or records a full refund made in the provider's dashboard (released and REFUNDED, signed "System"; a partial one
is logged, not applied). Settings → Payments prints the endpoint address and the three events to select.
**The card icon** (brand, or "No card on file") is on the ticket header, the dispatch sheet and the technician's
Appointment Details for everyone; the card behind it needs the new `VIEW_CARD_ON_FILE`, granted to all four
built-in profiles. **Grants once:** a later-added permission is granted to a built-in profile one time
(`role_profile_seeded_grants`), so one the office removes stays removed - the first boot on this code runs the
Pass 38 / 40 grants one last time. The response log no longer prints a provider client secret. **Migration**
(`payment-methods-bootstrap.ts`, `role-profile-bootstrap.ts`; additive, each step printed once): three nullable
columns on `payments`, three tables, the two grants (5 / 17 / 32 / 33 permissions on the built-ins). **Verified**
on PORT=5001 against a copy (dropped) with the fake provider: `npm run check` clean; boot 1 printed the steps,
boot 2 only the serving line with all 56 table counts unchanged; 107 smoke assertions. **Not rendered in a
browser** (the dialog, the button, the icon, the Payments filters, the Settings webhook lines) and **never run
against Stripe** - the real adapter's charge / cancel / refund / webhook ran only through the fake provider; the
owner's test with his test key is the first real one (`DEV_NOTES.md`). Not built: "Process card", batch
auto-charge and the outbox worker, the magic link, the per-agreement card (all C6.2b), partial refunds, disputes.
**Restart `npm run dev:full` after the merge** - the pass adds columns, tables and routes; nothing is dropped, so a
server still on the old code keeps working until then. Signatures and behavior are under "Shipped in Pass 41" at
the end of `PLAN_ROADMAP_V2.md` Part D.

Pass 42 (`feature/phase-6-agreement-card-auto-charge`, 2026-12-07, C6.2b) merged as PR #114. **Cards on
file are charged from a confirmed list, and an agreement can name its own card.** The session opened with the
scope question and nineteen numbered decisions, each with a recommendation; the owner answered "all as
recommended" (`PLAN_ROADMAP_V2.md` Part E, "Owner's decisions of 2026-12-07") and the row was split again: C6.2b
here, "Process card" (C6.2c), the magic link (C6.2d) and partial refunds (C6.2e) each their own pass. **Which
card:** one order wherever an invoice's card is resolved - the agreement's, then the billing profile's, then the
account default. The agreement's card (`agreements.payment_method_id`, FB-023 - the pointer only, Bill To
unchanged; "Card for this agreement" on the agreement form, a Card line on the agreement card) applies when the
whole invoice is that one agreement's: its scheduled billing invoice, an up-front initial charge, or a visit
whose every charged line is the agreement's; a mixed visit and a fee / adjustment invoice use the profile's
card. The Charge card dialog (Pass 41) preselects by the same rule. **Which invoices:** the billing profile
has "Auto-charge the card on file" (`auto_charge_on_file`, default off, frozen into the invoice at issue - so
it reaches invoices issued after it is turned on), and an agreement that names a card is itself the instruction
(read live - its already-open invoices are offered at once). **The confirmation:** "Charge cards on file" on
the Invoices screen (every open eligible invoice - how the nightly billing run's invoices are charged; the run
charges nothing by itself) and "Charge N cards on file - $X" in the Batch Invoice result view (that batch's).
The list shows the invoice, the customer, the card and where it came from, and the amount - what the invoice
can still take, never more - with a checkbox per row; an invoice whose last charge was declined is listed
unchecked. `CHARGE_CARD`, no new permission. **The outbox worker:** Confirm names invoices only; the server
resolves each card and amount again, queues one job per invoice (`outbox_events`, which gained `available_at`
/ `locked_at` / `idempotency_key` / `batch_key` / `result`) and answers at once; `server/jobs/outbox-worker.ts`
runs each through Pass 41's own charge while the dialog shows progress. A decline never stops the rest and is
never retried; only a job that fails before an answer is retried (five attempts, a growing delay), and a retry
cannot charge twice. **Migration** (additive, each step printed once): `agreements.payment_method_id` and its
foreign key, `billing_profiles.auto_charge_on_file`, five columns on `outbox_events`. **Verified** on PORT=5001
against a copy (dropped) with the fake provider: `npm run check` clean; boot 1 printed the seven columns and
the key, boot 2 only the serving line with all 56 table counts unchanged; 102 smoke assertions. **Not rendered
in a browser** (the batch charge dialog and its two buttons, the agreement form's card select and the card
line, the profile's checkbox, the charge dialog's agreement note) and **the worker path never ran against
Stripe** - it calls the same adapter `charge` the owner's own test of Pass 41 exercised, but only through the
fake provider here. Not built: "Process card", the magic link, partial refunds, an overlap guard on the nightly
run, the flag on profile templates. **Restart `npm run dev:full` after the merge** - the pass adds columns,
routes and the worker; nothing is dropped, so a server still on the old code keeps working until then.
Signatures and behavior are under "Shipped in Pass 42" at the end of `PLAN_ROADMAP_V2.md` Part D.

Pass 43 (`feature/phase-6-process-card`, 2026-12-07, C6.2c) merged as PR #115. **A card can be keyed in
for one payment.** The session opened with the row's decisions as numbered questions, each with a
recommendation; the owner agreed to all but one (`PLAN_ROADMAP_V2.md` Part E, "Owner's decisions of 2026-12-07
for Pass 43"): **the button is not on the invoice modal** ("too much on the invoice modal") - it is **Process
card** on the Balance card of the location's Invoices tab, beside Record Payment. Two follow-ups settled what
that changes: the payment names no invoice and **always lands unapplied on the location's account** (the office
applies it from the payment's row), and the dialog offers the optional "For agreement" designation Record
Payment has. **The dialog** is one screen: the amount (opening at the location's open balance, free both
ways), the designation, the cardholder name, Stripe's Payment Element, and "Also save this card on file"
(unchecked; shown only to a role that also holds Manage cards on file; the name is required and a nickname
offered when it is ticked). No `wallets` option and no method list - the Stripe dashboard decides what the form
offers; the one code-side limit, agreed, is that methods which redirect to another site are not allowed on it.
**Nothing is written until Charge is clicked**, and then only at the provider: `POST
/api/locations/:locationId/card-payments/intent` creates the on-session intent and writes nothing; the browser
confirms it (the bank's 3-D Secure prompt opens over the dialog when a card asks for one); `POST
.../card-payments/complete` reads the intent back from the provider - the body carries nothing about the
money - and writes the payment: CARD, CAPTURED, counted at once; a decline or an unfinished 3-D Secure prompt
is a FAILED row and the dialog stays open; an intent that was never attempted records nothing. An unsaved
card leaves only its brand and last four on the payment (`payment_method_id` null); a saved one becomes a card
on file (the default only when it is the account's first, never attached to a profile or agreement), stored
only when the charge succeeds. **The safety net:** if the browser dies after the bank approves, the provider's
webhook records the same payment from the intent's metadata, signed by the user who charged; both writers key
on the intent, so it is never written twice. Refunds are the existing whole-payment Refund through the
provider - no card on file needed. `CHARGE_CARD`, no new permission. **No migration, no new env, no route
outside `/api`.** The port gained `createPaymentIntent` / `retrievePaymentIntent` (Stripe and the fake).
**Verified** on PORT=5001 against a copy (dropped) with the fake provider: `npm run check` clean; both boots
printed only the serving line with all 56 table counts unchanged; 81 smoke assertions. **Not rendered in a
browser** (the dialog and its button - a script cannot mount the Payment Element) and **never run against
Stripe** (the two new adapter methods, the browser's confirm, a real decline, a real 3-D Secure prompt, a real
saved card, the webhook safety net with Stripe's own event) - the owner's test with his test key, `DEV_NOTES.md`
"Process card (Pass 43)". Before that test, in the Stripe dashboard: turn off bank debits, buy-now-pay-later,
Cash App Pay and Amazon Pay (decision 3b; "bank debits" is ACH, which the owner wants built properly - roadmap C6.4, unscheduled). Not built: the magic link (C6.2d - which now also carries the
per-form Payment Method Configuration id, decision 3c), partial refunds (C6.2e), paying an invoice with a
keyed card in one click (the owner's choice). **Restart `npm run dev:full` after the merge** - the pass adds
two routes; nothing is added to or dropped from the database, so a server still on the old code keeps working
until then. Signatures and behavior are under "Shipped in Pass 43" at the end of `PLAN_ROADMAP_V2.md` Part D.

Pass 44 (`feature/phase-6-pay-link`, 2026-12-09, C6.2d) merged (PR #116). **A customer can pay an
invoice from a link, with no login.** The session opened with the row's decisions as numbered questions (0 to
10, each with a recommendation); the owner answered "All as recommended" (`PLAN_ROADMAP_V2.md` Part E, "Owner's
decisions of 2026-12-08 for Pass 44"). **The office side:** an issued invoice's modal has **Pay link** in its
HEADER, beside the status badge - not the footer, which already carries up to eight buttons. Its popover
copies a link (`SEND_INVOICE`): each copy is a NEW link good for 30 days, links already sent keep working, and
Revoke withdraws every live link of the invoice. PestFlow emails nothing - the office pastes the link into its
own message (email is C6.3) - and copying does not mark the invoice Sent. **The link** is
`<APP_BASE_URL>/pay/<token>`; the token is 32 random bytes and only its SHA-256 is stored (the new
`access_tokens` table), so a link is shown once. **The page** is the first screen outside the login gate
(`App.tsx` renders it before the gate; it loads none of the app's queries and sends no session cookie): the
company's name, logo and colour, the invoice's number, dates, Bill To name, total, paid and balance, "View
invoice (PDF)" (the stored document), a required Name on card, and Stripe's Payment Element for exactly what
the invoice can still take - the server's figure, never the browser's. No lines, no address and no id on the
page; an unknown, expired or revoked link and a voided invoice all get one identical "no longer active"
answer; a paid invoice's link says "Paid in full" until it expires. **The payment** reuses Pass 43's flow with
an invoice: nothing is written until Pay is clicked, the server reads the intent back from the provider and
records it CARD, CAPTURED, collected by **"Customer (pay link)"** (no user) with the name in its memo, and
applies it to the invoice at once; what the invoice can no longer take (it was paid another way while the page
was open) stays unapplied on the location's account; a decline is a FAILED row; the webhook is the same safety
net. No card is saved from the page. Redirect-based methods are allowed here (the customer's own browser) and
return to the page. **Payment methods per form:** Settings → Payments has two optional fields, "Pay link page"
and "Process card" - a Stripe Payment Method Configuration id each (blank = the account's default), so what
each form offers is the dashboard's decision; nothing is hidden or forced in code. **The public routes**
(`/public/pay/<token>` and its `/document`, `/intent`, `/complete` - with the webhook, the only routes outside
`/api`) are rate limited in process (60 requests / 5 min and 20 dead links / 15 min per address, 10 attempts /
hour per link), answered no-store / no-referrer / noindex, and logged with `[token]` in place of the token.
**One new env, `APP_BASE_URL`**, needed only when a link is made (the server boots without it, with a warning).
**Migration:** two nullable columns on `payment_provider_accounts` and the `access_tokens` table - additive, so
a server still on the old code keeps working. No new permission. Also fixed: the provider read answered a
disconnected row ahead of the connected one when an org had both (reachable only with the dev double beside
Stripe). **Verified** on PORT=5001 against a copy (dropped) with the fake provider: `npm run check` clean;
boot 1 printed the two columns and the table, boot 2 only the serving line with all 57 table counts unchanged;
139 smoke assertions, the public routes with no session included. **Not rendered in a browser** (the public
page, the popover and its clipboard copy, the Settings fields) and **never run against Stripe** (the
configuration id and the default redirects on a real intent, the form on a page with no session, a wallet, a
real redirect and return, the webhook with Stripe's own event) - the owner's test with his test key,
`DEV_NOTES.md` "The pay link (Pass 44)", which also says what to set in the Stripe dashboard. **Before testing:
add `APP_BASE_URL=http://localhost:5000` to `.env` and restart `npm run dev:full` after the merge** - the
restart runs the migration. Signatures and behavior are under "Shipped in Pass 44" at the end of
`PLAN_ROADMAP_V2.md` Part D.

Pass 45 (`feature/phase-6-partial-refunds`, 2026-12-10, C6.2e) merged as PR #117. **A payment can be
refunded in part, any number of times, and a partial refund made in the Stripe dashboard is applied instead of
only logged.** The session opened with the row's decisions as numbered questions (0 to 8, each with a
recommendation); the owner answered "Agreed. Continue" (`PLAN_ROADMAP_V2.md` Part E, "Owner's decisions of
2026-12-10 for Pass 45"). **What a refund is:** its own row in the new `payment_refunds` table (amount, reason,
who, when). The payment's amount is never edited; `payments.refundedCents` is the stored total; what the payment
is still worth - amount less refunds, `paymentNetCents` - is what every reader now uses (the unapplied figure
behind the location balances, the ledger panel, aging and the apply prompts; applying; the Payments tiles and
the collections report; statements); the status turns REFUNDED only when nothing is left. **Where:** the
existing **Refund** on the payment's row of the location's ledger panel (`REFUND_PAYMENT` - manager and admin),
shown while anything is left; its dialog has an amount, defaulting to everything refundable, and a reason.
Nothing was added to the invoice modal or the Payments screen. **Applied money (the owner's 2-B):** the office
no longer releases first. The refund takes the unapplied part, and past it the dialog names the invoice it is
taken from (with several invoices the office ticks which); that application is released whole and what the
refund did not need is applied back, so the invoice reopens for exactly the refunded amount - a release, a
refund and an application, each its own record. **A card** goes back through the provider: the refund row is
written PENDING first (reserving the amount), the provider is asked keyed on that row, then the row is
completed; a refusal leaves a FAILED row holding nothing and shows the provider's reason. **Cash, check,
other** are a record, same table and dialog. **The dashboard:** `charge.refunded` carries a running total, so
the webhook applies only what PestFlow does not already hold - signed "System", "Refunded at the payment
provider", newest application first - and never counts PestFlow's own refund twice. **The row** reads
"$100.00 - $20.00 refunded" with a "Partially refunded" label and a line per refund; History says "Payment
partially refunded" ("Payment refunded" for the one that leaves nothing); a statement prints one line per
refund; a live pay link of a reopened invoice offers the new balance. The provider's refund id lives in the new
`payment_provider_refunds` and reaches no answer or audit row. **Migration:** two tables and one column,
additive, plus a one-time row for any payment refunded whole before (the dev database has none); a server still
on the old code keeps working. No new permission, no new env. **Verified** on PORT=5001 against a copy
(dropped) with the fake provider: `npm run check` clean; boot 1 printed the two tables and the column, boot 2
only the serving line with all 59 table counts unchanged; 123 smoke assertions as all four roles. **Not
rendered in a browser** (the Refund dialog, the row's refund lines, the Payments and ticket-review wording) and
**never run against Stripe** (a real partial refund, Stripe's own `charge.refunded`, a real refusal) - the
owner's test with his test key, `DEV_NOTES.md` "Partial refunds (Pass 45)". **Restart `npm run dev:full` after
the merge** - the restart runs the migration. Nine things beyond the numbered decisions are listed for the
owner as B1-B9 under "Shipped in Pass 45" at the end of `PLAN_ROADMAP_V2.md` Part D, with the signatures (B3: a
refused attempt is kept and shown nowhere; B9: a refund that fails later is not even logged unless the webhook
also subscribes to that event - the owner accepted both on 2026-12-11).

Pass 46 (`feature/phase-6-email-delivery`, 2026-12-11, C6.3) merged as PR #118. **PestFlow emails an
invoice.** The session opened with the row's decisions as numbered questions (0 to 11c, each with a
recommendation); the owner answered "agree with all" (`PLAN_ROADMAP_V2.md` Part E, "Owner's decisions of
2026-12-11 for Pass 46"). **The vendor** is Resend, behind an email port (`server/integrations/email/`), called
with `fetch` - no new dependency. **The account** is per organization on the new Settings → **Email** card
(Manage Settings): the API key and the webhook signing secret, stored encrypted under the same
`PAYMENT_CREDENTIALS_KEY` and shown as a fingerprint; a From name and a required From address (on a domain
verified at Resend - PestFlow does not check it, Resend's refusal is shown); Reply-To (the Remit To email
unless overridden); and a **test redirect** that sends every message to one address instead. **Who it goes to**
follows the Bill To rule: the billing profile's new **Billing Email** (`billing_profiles.billing_email`, on
the profile form), else the primary contact of the location the profile bills, else the customer's email -
never the service location's contact when the account pays. **Where:** **Send** in the invoice modal's header
beside Pay link; the footer's "Mark Sent" is gone. Its dialog has To (prefilled, editable for that message),
CC, an optional note, "Include a pay link", the list of what was already sent, and "Mark as sent without
emailing". **What it sends:** the stored PDF attached and a new pay link in a fixed template. **How:** every
message is an `email_messages` row written queued with one outbox job; the worker sends it; the invoice is
stamped Sent when Resend ACCEPTS it (never moved after); a refusal is final and shown, a network fault is
retried (5 attempts) and the pay link is minted once. **The batch:** "Send All" is now "Email all" and
"Generate & Send" on the finalize prompt emails the address the prompt names; an invoice with no address is
skipped and listed. **Bounces:** `POST /webhooks/email/<account>` (optional to connect) marks a message
delivered, bounced, marked as spam or failed; the header shows "Email bounced" beside the stamp. **History** on
the invoice: Invoice emailed / email failed / email bounced / email marked as spam / marked sent (the manual
stamp wrote nothing before). **Not built, by decision:** statements and service reports by email (new row
C6.3b), receipts and refund notices (C6.3c), an "Email unsent invoices" door for the billing run's invoices, an
editable template, a BCC (C6.3d). **Migration:** one nullable column and three tables, additive; a server
still on the old code keeps working. No new permission (33), no new required env (two optional dev ones:
`EMAIL_PROVIDER_FAKE_ALLOWED`, `EMAIL_FAKE_OUTBOX_DIR`). **Verified** on PORT=5001 against a copy (dropped) with
the fake email provider: `npm run check` clean; boot 1 printed the column and the three tables, boot 2 only the
serving line with all 62 table counts unchanged; 133 smoke assertions as all four roles; a Vite 200 on every
touched client module. **Not rendered in a browser** (the Send dialog, the Email card, the batch block, the
finalize prompt, the Billing Email field) and **no message ever reached a real mailbox** - the Resend adapter
was written from Resend's documentation and never run against Resend. The owner's test, with his own Resend
key, is `DEV_NOTES.md` "Email (Resend) locally - Pass 46 (C6.3)" - **turn the test redirect on first: the dev
database's customers carry real-looking addresses.** **Restart `npm run dev:full` after the merge** - the
restart runs the migration. Twelve things beyond the numbered decisions are listed for the owner as B1-B12
under "Shipped in Pass 46" at the end of `PLAN_ROADMAP_V2.md` Part D, with the signatures (B1: the pay link of
a message waiting to be retried is kept encrypted on its row; B9: "Generate & Send" is disabled, not silently
downgraded, when there is no address).

Pass 47 (`feature/phase-6-email-statements-reports`, 2026-12-15, C6.3b) merged as PR #119. **PestFlow
emails a statement and a service report.** The session opened with the row's decisions as numbered questions
(0 to 9, each with a recommendation); the owner answered "yes to all, 3e is yes by default"
(`PLAN_ROADMAP_V2.md` Part E, "Owner's decisions of 2026-12-15 for Pass 47"). **Where:** one **Send** control
(`components/document-send-control.tsx`) beside Open / Download - in the Statement dialog's result view, on
each stored statement's line of the location's Invoices tab, and beside Service Report / Download on Service
Ticket Review and the location's Services tab. Its dialog is the invoice's without the pay link and without
"Mark as sent". **Who:** a statement (location, account, paid-in-full letter) goes to the Bill To's address -
the Pass 46 rule, read from the statement's location or the account's primary location; a service report goes
to the SERVICE location's primary contact, else the customer's email, with "CC the payer" offered unchecked
when the payer differs. **What:** the stored PDF under Download's name and a fixed template - the statement's
names the period and the balance it printed and carries nothing payable; the report's is the ticket as it
stands when sent, for a posted ticket only. **How:** the same `email_messages` row, outbox job, port, retry,
webhook and test redirect; `kind` is now INVOICE | STATEMENT | SERVICE_REPORT; a statement message points at
its document, a report message at the ticket (`service_record_id`). **Nothing is stamped** - the message log
is the record; the statement's line reads "Emailed to X on <date>". **History:** Statement emailed / email
failed / bounced / marked as spam on the location (or the customer, for an account statement); Service report
emailed / ... on the ticket. **Permission:** `SEND_INVOICE` for both, no new one (33). **Not built, by
decision:** "email all statements" and the scheduled statement (new row C6.3e), a report emailed at
finalization (noted on C6.3d), a Send in the Tech View. **Migration:** four nullable columns
(`documents.statement_balance_cents`, `email_messages.service_record_id` / `customer_id` / `location_id`),
additive; a server still on the old code keeps working. No new env. **Verified** on PORT=5001 against a copy
(dropped) with the fake email provider: `npm run check` clean; boot 1 printed the four columns, boot 2 only the
serving line with all 62 table counts unchanged; 109 smoke assertions as all four roles; a Vite 200 on every
touched client module. **Not rendered in a browser** (the Send control in its four mounts, its dialog, the
statement line, the Email card's list) and **no message ever reached a real mailbox** - the Resend adapter has
still never been run against Resend. The owner's test is `DEV_NOTES.md` "Statements and service reports by
email - Pass 47 (C6.3b)" - **keep the test redirect on.** **Restart `npm run dev:full` after the merge** - the
restart runs the migration. Twelve things beyond the numbered decisions are listed for the owner as B1-B12
under "Shipped in Pass 47" at the end of `PLAN_ROADMAP_V2.md` Part D, with the signatures (B1: the new
`statement_balance_cents` column, so an older statement's email has no balance line; B6: the Send control and
the "Emailed to X" line show only to a `SEND_INVOICE` holder). Pass 46's B1, B2, B3, B4, B7, B9 and B12 are
still unanswered.

Pass 48 (`feature/phase-6-email-receipts`, 2026-12-16, C6.3c) pushed, awaiting merge. **PestFlow emails a
payment's receipt and a refund's notice.** The session opened with the row's decisions as numbered questions (0
to 11e, each with a recommendation); the owner answered "Proceed ... with the following refinements" and changed
four (`PLAN_ROADMAP_V2.md` Part E, "Owner's decisions of 2026-12-16 for Pass 48"). **When a receipt exists:** cash,
check and other from the moment they are RECORDED (1b, owner - proof of paying at the time of service, not the
office's confirmation); card and bank money once the provider says it moved. **By hand:** **Receipt** on the
payment's row of the location ledger beside Refund, **Send notice** on each refund's line (`SEND_INVOICE`).
**By itself:** two switches on Settings → Email, off by default (Manage Settings) - a receipt for a payment
recorded against an invoice, collected at a visit or made by card or bank debit, never for money put straight on
the account (1d, owner); a notice per completed refund, the provider dashboard's included. **The pay-link page** offers
"Email me a receipt (optional)", honoured with the switch off too; the address is kept on that message only.
**What it says:** words only - the payment as it stands when sent, each invoice with its balance; a notice names no
invoice (5d, owner) and neither carries the memo or the refund's typed reason. **How:** the same `email_messages`
row, job, port and webhook; an automatic one is written with the money behind a savepoint, once per payment or
refund, so email trouble never blocks a payment; nobody to write to is a FAILED message on the ledger line.
**History** is on the payment. **Not built, marked as future work at the owner's word:** the nightly auto-charge
with its decline notice (new row C6.6 - the nightly run charges nothing today), the bounced-check revert with an
alert and a customer notice (new row C6.5), a receipt before the technician leaves (new row C6.3f). **Migration:**
two nullable columns on `email_messages` and an index, additive. No new permission (33), no new env. **Verified**
on PORT=5001 against a copy (dropped) with the fake providers: `npm run check` clean; boot 1 printed the two
columns, boot 2 only the serving line with all 62 table counts unchanged; 79 smoke assertions as all four roles; a
Vite 200 on every touched client module. **Not rendered in a browser** and **no receipt has reached a real
mailbox.** The owner's test is `DEV_NOTES.md` "Receipts and refund notices by email - Pass 48 (C6.3c)" - **set the
test redirect first: it was off on 2026-12-16 with a real Resend account connected.** **Restart `npm run
dev:full` after the merge** - the restart runs the migration. Nine things beyond the numbered decisions are listed
as B1-B9 under "Shipped in Pass 48" at the end of `PLAN_ROADMAP_V2.md` Part D (B1: the exact rule for which
payments send one by themselves). No item of `OWNER_FEEDBACK.md` was touched.

Pass 49 (`feature/phase-6-returned-payments`, 2026-12-17, C6.5) merged as PR #121. **A check the bank sent
back is marked Returned, the invoices it paid reopen, and somebody is told.** The session opened with the row's
decisions as numbered questions (0 to 10b); the owner changed three and confirmed a fourth "for now"
(`PLAN_ROADMAP_V2.md` Part E, "Owner's decisions of 2026-12-17 for Pass 49"). **Where:** a new payment modal - **Details** on the
payment's row of the location ledger - holds the payment's facts, **Refund** (it left the row) and **Returned** (3a,
owner). **What Returned does:** in one step, for a check or "other": releases the payment from every invoice, reopens each
for exactly that amount, optionally bills a returned-check fee as its own invoice (default amount on Settings →
Billing Defaults), and stamps the payment `RETURNED` - not a void, not a refund, final. An unconfirmed payment can be
returned only if a second setting there allows it (1c, owner; off). Manager and admin (7a, "for now"). **The alert is an
Opportunity** (5a, owner): source "Returned payment", a new category Billing, priority High, assigned by the assignment
rules (**add a rule "Source = Returned payment" to send them to the AR manager** - without one they arrive unassigned),
flagged in the queue, on the sidebar and on the location's tab; also a list on top of the Payments screen and a red
chip in the customer's header. It closes by itself when every reopened invoice and the fee are paid or void, or by hand.
**The customer's notice** is offered right after, never automatic: the invoices with their balances, PDFs and a pay link
each (two boxes, both checked), never the bank's reason. **Reports:** off the day it was received, "Returned in this
range" by the day it came back, a Returned filter, a statement line. **Migration:** additive - seven columns on
`payments`, one on `payment_applications`, two on `opportunities`, one on `email_messages`, one category row. No new
permission (33), no new env. **Verified** on PORT=5001 against a copy (dropped) with the fake providers: `npm run check`
clean; boot 1 printed the new columns, boot 2 only the serving line with all 62 table counts unchanged; 86 smoke
assertions as all four roles; a Vite 200 on every touched module. **Not rendered in a browser**; no returned-payment notice
has reached a real mailbox. The owner's test is `DEV_NOTES.md` "Bounced checks and returned payments - Pass 49 (C6.5)".
**Restart `npm run dev:full` after the merge** - the restart runs the migration. Twelve things beyond the numbered
decisions are listed as B1-B12 under "Shipped in Pass 49" at the end of `PLAN_ROADMAP_V2.md` Part D, with a finding, F1: an
invoice's stored PDF made while it was paid still says $0.00 due after the invoice reopens (older than this pass).
FB-029 and FB-030 have a row now, C6.3g, not built.

Pass 50 (`feature/phase-6-live-invoice-pdf`, 2026-12-18, C6.3h) merged as PR #122. **The invoice PDF follows the
ledger: rendered at every request, each sent copy kept once.** The row is the owner's decision of 2026-12-18 on Pass 49's
finding F1 (a PDF made while the invoice was paid said "Balance Due $0.00" for good); it replaced the C6.6 prompt, which
is carried forward. The rule was the owner's; ten further decisions were asked as numbered questions and all answered as
recommended (`PLAN_ROADMAP_V2.md` Part E, "Owner's decisions of 2026-12-18 for Pass 50"). **What changed:** Open PDF,
Download, the invoice email and the pay page's download all render the PDF at that moment - the frozen bill (lines,
prices, tax, total, Bill To, Service Location, issue date) with the ledger's paid, pending and balance. Every issued
invoice prints **Balance Due** and **Balance as of <date>**, the date being the day the ledger last moved on that invoice
(an application, a confirmation, a release - as recorded, a UTC day), never today's - so an unchanged invoice renders the
same bytes on any day. **Copies:** a copy is stored only for what goes to a customer - an invoice email, a returned
payment's notice, "Mark as sent without emailing" - and only when its checksum is new for that invoice; it is never
changed. **Open copy** on each message's line (the Send dialog, Settings → Email) opens it. Open PDF, the pay page and
making a pay link store nothing. **Migration:** the unique index on `documents` now covers invoice and checksum; one new
table, `email_message_documents` (63); the 25 PDFs stored before are untouched. No new permission (33), no new env.
**Verified** on PORT=5001 against a copy (dropped) with the fake providers: `npm run check` clean; boot 1 printed the
index change and the table, boot 2 only the serving line with all 63 table counts unchanged; 59 smoke assertions as all
four roles; the same bytes after a restart; Pass 49's 86 assertions (two changed); a Vite 200 on every touched module.
**Not rendered in a browser**; nothing was sent to a real mailbox. The owner's test is `DEV_NOTES.md` "The invoice PDF
follows the ledger - Pass 50 (C6.3h)". **Restart `npm run dev:full` after the merge** - the restart runs the migration.
Nine things beyond the numbered decisions are listed as B1-B9 under "Shipped in Pass 50" at the end of
`PLAN_ROADMAP_V2.md` Part D, with findings F2-F6 (none new to this pass's code).

Pass 51 (`feature/phase-6-nightly-auto-charge`, 2026-12-19, C6.6) merged as PR #123. **The nightly auto-charge
(auto-draft) and its decline notice.** The owner asked for the row on 2026-12-16; thirty-nine numbered decisions were put to
him before any code and all answered as recommended (`PLAN_ROADMAP_V2.md` Part E, "Owner's decisions of 2026-12-19 for
Pass 51"). **What changed:** an organization switch on Settings → Payments, off by default (`MANAGE_SETTINGS`), with a
floor date, an optional largest charge and a standing preview of tonight's run. While it is on, the 02:00 job - the
billing run, then the charges, under one database lock - charges every open invoice that carries the standing
instruction and is due, for what it can still take, to the card that resolves that night, **only if that card carries
the cardholder's authorization** (new: recorded on the card, `MANAGE_PAYMENT_METHODS`, audited; none exists yet, so
nothing is charged until the office records one). Everything else is held with a reason and shown in the **run log**
(a line on the Invoices screen, `CHARGE_CARD`; "Run automatic charges now" there, `MANAGE_SETTINGS`). A decline is tried
again 3 and 7 days after the first try; a final decline and a 3-D Secure demand are not. When the tries are over (Pass
51b, below) a High-priority **Auto-charge declined** opportunity opens; it closes when the invoice is paid or void; a second
switch on Settings → Email (off) sends the customer a **decline notice** with a pay link and no PDF. Payments and
History are signed "System (auto-charge)". The office's batch charge is unchanged. **Migration:** five columns on
`payment_methods`, the table `auto_charge_runs` (64), one column and one index on `payment_provider_charges`. No new
permission (33), no new env. **Verified** on PORT=5001 against a copy (dropped) with the fake providers: `npm run check`
clean; boot 1 printed the seven lines, boot 2 only the serving line with all 64 table counts unchanged; 108 smoke
assertions as all four roles; Pass 50's 59 and Pass 49's 86 unchanged; a Vite 200 on every touched module. **Not
rendered in a browser**; the holds "no card" and "card of another mode" were not exercised; nothing was charged or sent
from the owner's database. The owner's test is `DEV_NOTES.md` "The nightly auto-charge - Pass 51 (C6.6)". **Restart
`npm run dev:full` after the merge** - the restart runs the migration and charges nothing. Twenty-one things beyond the
numbered decisions are listed as B1-B21 under "Shipped in Pass 51" at the end of `PLAN_ROADMAP_V2.md` Part D, with
findings F7-F9. `OWNER_FEEDBACK.md` had no open item for this row and no new note; it is unchanged.

Pass 51b (the same branch and PR #123, 2026-12-20) merged with it. **The owner's review of Pass 51's B1-B21.** He
accepted seventeen and asked to change four (B5, B6, B7, B14); eight numbered decisions were put to him and all answered
as recommended (`PLAN_ROADMAP_V2.md` Part E, "Owner's decisions of 2026-12-20 for Pass 51b"). **What changed:** the
office's alert for a declined automatic charge now opens when the automatic tries are over (the third decline, or at once
for one never retried), not at the first decline; it is worked like a returned payment's - only follow-up dispositions,
closed by payment or by "Mark resolved" on its payment, never two open for one invoice, a later failure opens a new one;
the sidebar's red count adds these to the returned payments; and a setting on Settings → Payments, off by default, makes
Process card's "Also save this card on file" record the cardholder's authorization by phone under the user's name. The
customer's decline notice is unchanged. Routing these alerts to the AR person is an assignment rule the owner adds
(`DEV_NOTES.md`, "Routing failed payments"); a group as an assignee is the new unscheduled row **C4.8**. **No migration.**
**Verified** on PORT=5001 against a copy (dropped): `npm run check` clean; the double boot unchanged; Pass 51's smoke test
rewritten and extended to 126 assertions, 0 failed; Pass 49's 86 and Pass 50's 59 unchanged; a Vite 200 on every touched
module. **Not rendered in a browser.** Nine things beyond his answers are listed as b1-b9 under "Shipped in Pass 51b".

Pass 52 (`feature/phase-6-email-leftovers`, 2026-12-20, C6.3d) merged as PR #124. **The invoices nobody sent.** The
owner started the row from Pass 51's recommendation; the numbered decisions (0 to 9) were put to him before any code and all
answered as recommended, with one note - the invoice email's wording should be customizable by the end user, in a later pass
(`PLAN_ROADMAP_V2.md` Part E, "Owner's decisions of 2026-12-20 for Pass 52"; the note is FB-031). The pass built part (a) of the
row; the wording, a copy to the office and the service report at finalization are the new row **C6.3i**. **What changed:**
**Email unsent invoices (N)** on the Invoices screen, beside "Charge cards on file" (`SEND_INVOICE`): every issued invoice
that is still owed and has no Sent stamp, marked Billing run / Visit / Other, the billing run's checked; "Email N invoices"
sends them to each one's Bill To address with the progress of "Email all", "Mark N as sent without emailing" stamps them, an
invoice with no address is listed and never guessed, one being sent cannot be picked. A switch on Settings → Email, off by
default (`MANAGE_SETTINGS`, needs a connected provider), with a floor date: while it is on, the 02:00 job emails the invoices
its billing run issued, after the run and before any charge (bill, email, charge - one lock), once per invoice, signed
"System (nightly billing)". Being emailed is not a condition for being charged. An invoice the nightly auto-charge will take
says so in its email - "Your card on file (Visa ending in 4242) will be charged automatically on <date>. There is nothing
you need to do." - and carries no pay link, from every door. Email jobs leave 0.6 seconds apart. **No migration**, no new
permission (33), no new env; two `app_settings` keys. **Verified** on PORT=5001 against a copy (dropped) with the fake
providers: `npm run check` clean; both boots printed only the serving line, all 64 table counts unchanged; 79 smoke
assertions as all four roles, 0 failed; Pass 51's 126, Pass 50's 59 and Pass 49's 86 unchanged; a Vite 200 on every touched
module. **Not rendered in a browser**; a real vendor's rate-limit answer and a press of hundreds were not exercised; nothing
was sent or charged from the owner's database. The owner's test is `DEV_NOTES.md` "Emailing the invoices nobody sent - Pass
52 (C6.3d)". **Restart `npm run dev:full` after the merge** (code only). Eleven things beyond his answers are listed as
B1-B11 under "Shipped in Pass 52" at the end of `PLAN_ROADMAP_V2.md` Part D, with findings F10-F12. `OWNER_FEEDBACK.md`:
FB-031 added and reviewed (ACCEPTED, on C6.3i); nothing archived.

Pass 53 (`feature/phase-6-receipt-settings`, 2026-12-20, C6.3g) merged (PR #125). **Which payments send a receipt,
and who a refund notice goes to** - FB-029 and FB-030, the owner's two open items, both done. The session found PR #124
(Pass 52) still open, put that and the numbered decisions (0 to 7b) to him before any code, and he answered "Merged PR
#124, all decisions as recommended" (`PLAN_ROADMAP_V2.md` Part E, "Owner's decisions of 2026-12-20 for Pass 53"). **What
changed:** under "Email a receipt when a payment is taken" on Settings → Email, shown while the switch is on, a tick per
kind of payment - a card on file charged by the office, the nightly auto-charge, a pay link payment, Process card, cash /
check / other recorded against an invoice, collected at a visit, put straight on the account. The defaults are Pass 48's
fixed rule (all on but the last), so nothing changes until a tick is changed. A receipt asked for on the pay page still
goes whatever the tick says; Receipt by hand is unchanged. Under "Email a notice when a refund is made", a choice for a
pay link payment whose payer typed an address: the Bill To address (the default), the typed address, or both in one
message - the same address once, the Bill To address when nothing was typed. While the choice is not Bill To the pay
page says the address may be used for a refund notice. A refund notice's typed recipient is marked in the ledger's lines,
Settings → Email's recent messages and History. `MANAGE_SETTINGS`; each tick and the choice is an `app_settings` row
written only when its value changes. **No migration**, no new permission (33), no new env, no new route. **Verified** on
PORT=5001 against a copy (dropped) with the fake providers: `npm run check` clean; both boots printed only the serving
line, all 64 table counts unchanged; 58 smoke assertions as all four roles, 0 failed; Pass 52's 79, Pass 51's 126, Pass
50's 59 and Pass 49's 86 on fresh copies (two of them after adjusting the copy for the dev database as it now stands -
F13, F14 under "Shipped in Pass 53"); a Vite 200 on every touched module. **Not rendered in a browser**; a bank debit
settling later through the webhook and a real vendor taking two recipients were not exercised; nothing was sent or
charged from the owner's database. The owner's test is `DEV_NOTES.md` "Which payments send a receipt, and who a refund
notice goes to - Pass 53 (C6.3g)". **Restart `npm run dev:full` after the merge** (code only). Twelve things beyond his
answers are listed as B1-B12 under "Shipped in Pass 53" at the end of `PLAN_ROADMAP_V2.md` Part D. `OWNER_FEEDBACK.md`:
FB-029 and FB-030 reviewed DONE and archived.

Pass 54 (`feature/phase-6-invoice-email-wording`, 2026-12-21, C6.3i part 1) merged (PR #126). **The invoice email's
wording, editable per organization** - FB-031, the owner's one open email item, done. The session found PR #125 (Pass 53)
still open, showed today's template part by part, put that and the numbered decisions (0 to 8) to him before any code,
and he answered "Merged PR #125, all decisions as recommended" (`PLAN_ROADMAP_V2.md` Part E, "Owner's decisions of
2026-12-21 for Pass 54"); in the same message he accepted Pass 53's B1 to B9. **What changed:** Settings → Email has a
block "Invoice email wording" below "Automatic emails" - one line and an **Edit wording** button. The dialog holds the
subject, the greeting, the opening paragraph and an optional closing paragraph (printed after the pay button, before
"Questions?"), six placeholders clicked in from chips (customer name, invoice number, invoice total, balance due, due
date, company name), a live preview of a sample invoice in three cases, and "Reset to the built-in wording". The balance
line, the pay button, the auto-charge sentence, the "Questions?" line and the company name stay fixed. An unknown
placeholder is refused at save by name; an empty value prints nothing. One wording for every door; a queued message is
written with the wording as it stands when it leaves, and the log's subject becomes the subject that left. The Send
dialog shows the subject. `MANAGE_SETTINGS`; four `app_settings` rows written only when a part changes; its own routes
(`GET` / `PATCH /api/settings/invoice-email-wording`). **No migration**, no new permission (33), no new env. **Verified**
on PORT=5001 against a copy (dropped) with the fake providers: `npm run check` clean; both boots printed only the serving
line, all 64 table counts unchanged; the unedited template identical to Pass 53's over 209,952 inputs; 72 smoke
assertions as all four roles, 0 failed; Pass 53's 58, Pass 52's 79, Pass 51's 126, Pass 50's 59 and Pass 49's 86 on fresh
copies (all passed; Pass 52's and Pass 49's after the copy was adjusted for the dev database as it now stands - F13 to F15); a Vite 200 on every touched module. **Not rendered in a browser**; nothing was sent or charged
from the owner's database. The owner's test is `DEV_NOTES.md` "The invoice email's wording - Pass 54 (C6.3i part 1)".
**Restart `npm run dev:full` after the merge** (code only). Fifteen things beyond his answers are listed as B1-B15 under
"Shipped in Pass 54" at the end of `PLAN_ROADMAP_V2.md` Part D, with what is still the same for every organization
(decision 8). `OWNER_FEEDBACK.md`: FB-031 reviewed DONE and archived.

Pass 55 (`feature/phase-6-email-office-copy`, 2026-12-22, C6.3i part 2) pushed, awaiting merge. **A copy to the office on the
emails that leave**, and the owner's addition in the same message, **every Send dialog opens minimized** (FB-032). The
session found `main` holding the Pass 54 merge and no PR open, put the numbered decisions (0 to 10c) to him before any code,
and he answered "All as recommended, except for 2b - default all off except for refunds and returns", adding the minimized
dialog; its four questions (S1 to S4) were asked and answered as recommended (`PLAN_ROADMAP_V2.md` Part E, "Owner's decisions
of 2026-12-22 for Pass 55"). **What changed:** Settings → Email has a block "Office copy" below "Invoice email wording" - one
line and an **Edit** button. The dialog takes up to three addresses and a tick per kind of message: an invoice sent by
itself, invoices sent together (a batch of two or more, and the night), a statement, a service report, a payment receipt, a
refund notice, a returned-payment notice, a decline notice - only the two notices ticked to start with. A copied message
carries the office as a BCC on the customer's own message (one message, one row; the customer never sees the address); an
office address already a To or a CC is not copied twice; the copy is decided when the message leaves and kept on it
(`email_messages.bcc_addresses`), so a retry sends the same message; the test redirect sends no copy and its note names it.
A message that left shows "· copied to the office" in the Send dialog's list and in the recent messages, and History names
the address. A bounce or complaint that names only the office's address leaves the customer's message as it is and writes
one History row. Until an address is typed nothing changes - the vendor is sent no bcc field at all. **The Send dialogs**
(an invoice, a statement, a service report, Receipt, both Send notice) open as a small box - the title, "To <address>",
Details, Cancel, Send - and expand to the old fields; "Mark as sent without emailing" moved inside Details; a dialog with no
address on file opens expanded. `MANAGE_SETTINGS`; `GET` / `PATCH /api/settings/email-office-copy`; up to nine `app_settings`
rows written only when a value changes. **One migration** (the column), no new permission (33), no new env. **Verified** on
PORT=5001 against a copy (dropped) with the fake providers: `npm run check` clean; boot 1 printed the one column, boot 2 only
the serving line, all 64 table counts unchanged; 85 smoke assertions as all four roles, 0 failed; Pass 54's 72 and
`compare54.mts` (0 different), Pass 53's 58, Pass 52's 79, Pass 51's 126, Pass 50's 59 and Pass 49's 86 on fresh copies; a
Vite 200 on every touched module. **Not rendered in a browser**; nothing was sent or charged from the owner's database; a real
bounce of an office address could not be tried (F17). The owner's test is `DEV_NOTES.md` "A copy to the office, and the
smaller Send box - Pass 55 (C6.3i part 2)". **Restart `npm run dev:full` after the merge** (it adds the column). Sixteen
things beyond his answers are listed as B1-B16 under "Shipped in Pass 55" at the end of `PLAN_ROADMAP_V2.md` Part D, with
findings F16 and F17. `OWNER_FEEDBACK.md`: FB-032 added, reviewed DONE and archived.

Next up: **the owner picks** - no row is scheduled. Open rows: C6.3i part 3 (the service report emailed at finalization -
the last part of the email row), C6.4 (ACH - the status and
release step for returned money exist since Pass 49; a bank debit has no receipt tick of its own until then, Pass 53's
1i), C6.3f (the receipt, or the ticket showing the amount paid, before the technician leaves), C6.3e (statements in a
batch and the scheduled monthly statement), C5.5 (the org timezone - the nightly job's "today", the due date and the
retry days are UTC days until then, as the "Balance as of" day is), C5.9 (the password / invite flow, the client
Technician sweep, FB022's home address), C5.10 (the workflow gates) and C4.8 (a group as an opportunity's assignee).
Also unscheduled: the owner's nineteen field notes of 2026-12-26, formalized as `OWNER_FEEDBACK.md` FB-033 to FB-051 and
grouped by size in `PLAN_ROADMAP_V2.md` Part C, "Owner's field notes of 2026-12-26" (docs only - nothing built; group A is
six small items, of which FB-047 and FB-048 close C3.8).
Also unplaced: FB-012 (collapse "Payments and credits" and "Balance by Days Invoiced" on the location's Invoices tab),
the Pass 41 leftovers on the C6.2e row (charging from other surfaces, disputes / chargebacks, tap to pay), and the
wording of the other templates (statements and service reports could get Pass 54's treatment as their own row - decision
6). Twelve passes are still unrendered by any session (44 the pay page, 45 the refund dialog, 46 to 48 email, 49 the
payment modal and the alert, 50 the PDF's new lines and "Open copy", 51 the auto-charge section, the authorization and
the run log, 52 the unsent list and its switch, 53 the receipt ticks and the refund recipient, 54 the wording dialog, 55
the Office copy block and the minimized Send dialogs) -
the owner's hands-on findings, when there are any, come first. The handoff prompt at the end of this file assumes **Pass
56 = C6.3i part (3), the service report emailed at finalization**, this session's recommendation, and says so in its first
lines - the owner names another row to change it. That session writes the next one.

Phase 1's ordered plan, impact analysis, conflict resolutions, and per-pass verification steps live in
`PLAN_BILLING_V1_1_EXECUTION.md` — read it when a pass builds on a Phase 1 helper (its "Shipped in
Pass N" sections are the signatures). Update the roadmap's pass table and this file when a pass
finishes, and replace the handoff prompt at the end of this file with the next pass's (the
working agreement's end-of-pass step, owner, 2026-09-23). This file tracks the "where are we"
pointer and that prompt.

## Reference documents, in reading order
1. `AGENT_WORKING_AGREEMENT.md` — how a session works here (one pass, one branch, when to stop)
2. `CANONICAL_DOMAIN_RULES_V1.md` — canonical domain model; measure any change against this
3. `PLAN_BILLING_V1_1.md` — the settled decision record (D1-D9); governs over any older billing doc
4. `PLAN_BILLING_V1_1_EXECUTION.md` — the ordered, impact-analyzed execution plan for D1-D9
5. `PLAN_ROADMAP_V2.md` — Phases 2-9 pass by pass, the owner's recorded decisions, the next pass's spec
6. This file — current status pointer, and the handoff prompt for the next session as its last section

## Constraints (apply to every pass below)
- Finalization remains the authoritative completion event. Pre-finalization invoices are DRAFT-only;
  issuing early requires `ISSUE_INVOICE_PREFINALIZATION` (Manager+) and flags the ticket.
- Agreement revenue comes only from the nightly billing run **for plans the run actually bills**
  (`isScheduleBilledPlan()`); those services appear on visit invoices at $0 billable. Every other plan
  — COD/per-service, charge-at-start, installment — makes the visit the billing event and the line
  carries a real amount; every agreement carries a plan since Pass 12. Never emit service-driven
  billing events for agreement work either way.
- Price is never mutated by COA, deposits, or applications. Status fields derive from amounts and are
  never hand-set.
- Payments, applications, credit memos, and audit logs are append-only. Corrections are new records
  (void + re-entry, credit memo, forward revert), never edits or deletions.
- All money integer cents; all tables org-scoped; no route trusts a client-supplied actor.
- Not in this phase, each now owned by a roadmap unit (`PLAN_ROADMAP_V2.md`): Stripe/card
  processing (roadmap Phase 6 — "Phase 2" in older notes), QBO sync (Phase 9), preferred / excluded
  technician (Pass 30, C4.4), proposal generator (Phase 9). The tech payment-collection UI relabel
  that used to sit in this list shipped as Pass 7.5, the opportunity taxonomy migration as Pass 25
  (C4.1), and the reschedule-to-queue action with the Services-tab
  PENDING_SCHEDULING-vs-SCHEDULED display clarity as Pass 27 (C4.2).
- Also not in this phase, each documented where it belongs rather than scheduled here. The first two
  are the ones that gate real use of the billing engine:
  - ~~**Attach a Billing Plan to an Agreement (UI).**~~ **Done — Pass 3.5**, pushed as
    `feature/phase-1-agreement-billing-plan-selector`. Both forms now carry a real plan selector, and
    plan-attachment-on-update sets the billing schedule instead of silently doing nothing. This
    unblocks D9's column drop and the required-field work below, and clears the sequencing constraint
    that Pass 5 (D2) could not land before it.
  - ~~**Open / download / send an invoice document.**~~ **Done — Pass 10**, pushed as
    `feature/phase-1-invoice-document-and-location`. Open PDF / Download / Mark Sent on every
    invoice row of the Invoices screen and the location Invoices tab, from one component; Mark Sent
    pins the stored PDF. Still no email delivery: "send" is the `sentAt` stamp, the button says so,
    and the office delivers the PDF itself.
  - ~~**Manual invoices must carry a location.**~~ **Done — Pass 10**, same branch: a required
    Location selector on New Invoice (the customer's locations, defaulting to the primary) and the
    server refusing a manual invoice without one or with another customer's; the path also writes
    `invoice_issued` now. The two pre-existing location-less rows were **not** backfilled:
    INV-000001 (Sarah Chen) and INV-000072 (Alex Jones - still OPEN, not voided as this entry once
    said) each belong to a two-location customer, so a backfill would be a guess. They show "No
    location" on the Invoices screen with Record Payment disabled. **The repair exists since Pass
    11b**: open either in the invoice modal as a manager and use "Assign location"; the pass
    assigned neither, since which location is the owner's call.
  - ~~**Billing Plan required on every Agreement**~~ **Done — Pass 12** (`feature/phase-2-billing-plan-required-sold-by`,
    2026-09-23): all 11 attached to Monthly Recurring, `billingPlanId NOT NULL` + zod, sale attribution
    (`soldByUserId`, `ASSIGN_SALE_CREDIT`) and the `technicians.userId` bridge riding along. As it was
    specified: backfill the 11 plan-less agreements, then
    `billingPlanId NOT NULL` + zod. **Unblocked by Pass 3.5**: the creation UI, template propagation,
    and plan-attachment-on-update all exist now, so what remains is the backfill and the constraint.
    Until then a plan-less agreement bills COD per visit. D9's column drop (Pass 9, 2026-09-16)
    reported the same 11 rows without assigning anything: the 9 `Quarterly Control` agreements
    carry their old free-text `"Monthly"` in `notes` (a marked line; **the owner answered
    2026-09-19: attach the Monthly Recurring billing plan to all 11**, the 2 Wildlife rows included —
    delete the line once the plan is attached); the 2 `Wildlife Trapping Program` agreements never
    had any billing data and sit past their term end, so the attach rule starts no schedule for them. **Carry sale attribution with it** — a sold-by reference on the agreement,
    assignable to any user and role-gated — per the compensation entry below: same form, same zod,
    same propagation path, and it is basis that cannot be reconstructed later.
  - ~~**Service designation + callback attribution**~~ **Done — Pass 24**
    (`feature/phase-3-service-designation-callbacks`, 2026-09-27, C3.7): the **work kind**
    (`serviceTypes.workKind` / `services.workKind`, `SERVICE | PRODUCTION | CALLBACK`; the canon's
    "category" was renamed because `serviceTypes.category` already exists as free text and
    "designation" is the billing badge's word), the required `services.answersServiceId` link on a
    callback, the override under the price's permissions, the ledger basis and the invoice's $0
    decision reading the kind with the slot counter gone. See `CANONICAL_DOMAIN_RULES_V1.md` §10.
    `[Roadmap: Pass 24, C3.7]` As specified: `ServiceType.category`
    (`CALLBACK | PRODUCTION | SERVICE`) in Settings, instance designation on Service, and a required
    link from a callback to the Service it answers. Its urgency once came from plan-less agreements
    (every agreement carries a plan since Pass 12); the case it fixes is a COD-plan callback
    charged as a scheduled visit, and the scheduled visit past the count credited $0.
  - **Service-level cancel / return-to-queue** `[Roadmap: Pass 28, C4.3a]` — cancelling or rescheduling ONE service on a
    multi-service appointment. Only the appointment-wide path exists: since Pass 27 the dispatch
    sheet's buttons are **Cancel appointment** and **Reschedule** and act on the whole visit, as they
    say (the "Cancel Service" wording that cancelled the whole appointment is gone), and the
    disposition skips a COMPLETED or CANCELLED service but still requeues one with a posted,
    unfinalized ticket. Note that once a ticket is posted, remaining services on that appointment
    can be cancelled without disturbing the invoice.
  - ~~**Move Batch Invoice from Service Ticket Review to the Invoices screen**~~ **Done — Pass 13**
    (`feature/phase-2-batch-invoice-and-draft`, 2026-09-24): it is an invoicing action, and it now sits on
    the Invoices screen with its range labelled "posted between", grouped by technician then service
    date, the technician filter on preview and generate, and the down payment generate will bill shown
    in the preview.
  - ~~**Field surcharge line.**~~ **Done — Pass 23** (`feature/phase-3-field-surcharge-line`,
    2026-09-27, C3.6): items (1)-(4) below as specified, the toggle on `agreementTemplates.
    fieldSurchargeAllowed` with the plan column dropped, the credit keyed off the recorded line
    under the transitional always-credit rule (`SURCHARGE_CREDIT_RULE`) until Phase 7's selector,
    and the two types gone from the vocabulary (Unit 15 Ledger Test's cleanout cleared at boot;
    the Quarterly Control template never carried a cleanout default - it carried a DOWN_PAYMENT,
    which stands). `[Roadmap: Pass 23, C3.6]` Owner-specified 2026-09-13 in the Pass 5.5 review. A cleanout surcharge
    is not a term of the sale: the technician charges it at the initial service for what could not be
    seen at scheduling (larger home, conducive conditions), and it is *in addition to* the contract
    price, unlike a down payment. Build: (1) a SURCHARGE line the technician adds on the ticket, with
    an amount, flowing onto the visit invoice as a `SURCHARGE` line item; (2) an allow/reject toggle
    on the **agreement template** — today `fieldAddableSurcharge` sits on the billing plan and has no
    reader anywhere; (3) the SURCHARGE production credit keyed off that recorded line and gated by
    the technician's comp-plan surcharge selector (compensation entry below), deleting
    `createSurchargeEntryIfConfigured()`'s collector inference; (4) `CLEANOUT_SURCHARGE` and
    `PREPAY_FULL` leave `INITIAL_CHARGE_TYPES` (paid-in-full is a `PREPAID_TERM` plan), leaving
    `DOWN_PAYMENT`, with the `Quarterly Control` template and `Unit 15 Ledger Test` cleanout defaults
    migrated or dropped. Sequence after Pass 6, since the line is an invoice line and the credit wants
    the payments ledger's collection record. Whether the *comp* for that line is production or
    commission is a comp-plan question (§1.6.2), not this unit's.
  - **Technician ticket modal — owner notes (2026-09-16, after Pass 8).** `[Roadmap: items 1-4 built as Pass 19, C3.3 (2026-09-25); item 5 Pass 29, C4.3b; item 6 Phase 9, with sale attribution in Pass 12]` Six items on the field
    ticket. None was built by Pass 8 (which only *logged* the price override) and none is
    scheduled; together they are one technician-view pass, to be planned after Pass 9. What
    exists today, and the gap:
    1. **The draft price must drive the figures.** The ticket's billing block (top of the modal:
       designation badge, Price + tax, COA, Due today) and the collect step's summary both read
       `GET /api/appointments/:id/billing-summary`, which prices from the **stored**
       `services.priceCents`. The price typed in the Service Price box lives in browser state
       until Post Service Ticket writes it. So the block does not move when the technician
       changes the price, and, worse, **Finish & Collect shows the old Price / Due today and
       defaults the collected amount to it**, because Post happens after Collect. Wanted: the
       block updates when the technician leaves the price box, and the collect step prices from
       the new price. Design: give the billing-summary read a draft-price override
       (`?serviceId=&priceCents=`) so the server prices the draft through the same
       `resolveServiceLineBillingTx` and the tax engine, rather than a second pricing path in the
       browser. Tax stays computed from the org's tax settings, display-only, never editable or
       recomputed client-side. The stored price still changes only at Post, and Pass 8 already
       logs that as `price_overridden`; the preview writes nothing.
    2. **Tax on the ticket** already exists: the tax engine's per-line answer shows as
       "+ $x tax" under Price in that block (the dev org's Standard Rate, 8.25%, default and
       active, with a rule on the general service type), display only. Item 1 makes it follow
       the draft price; nothing else to build.
    3. **Dollars.cents formatting.** The price input is a bare number field: "250" parses as
       $250.00 but is not reformatted. Format to two decimals on blur.
    4. **Service instructions inside the open ticket**, near the top with the service info: the
       agreement's `serviceInstructions` (defaulted from the template's `defaultInstructions`),
       the service's own notes, and the location's notes. The technician's *appointment details*
       already show location notes and service notes; the ticket modal shows none of the three.
    5. **Add a service in the field.** Changing the service *type* exists (non-agreement
       services only; agreement work is locked). Adding a second service to the visit from the
       field does not exist anywhere. The field-surcharge line above is the nearest unit (an
       add-on line, not a service). A real add must go through the appointment↔services rollup
       (`getLinkedServicesForAppointmentTx`, dev behavior rule 10) and the same designation and
       pricing rules office scheduling applies, so the visit invoice sees it as one more line.
       **Built as Pass 29** (C4.3b, 2026-10-02): "Add service" on the technician's Appointment
       Details posts the composition add route with origin FIELD - one-time work at the visit's
       location through `attachServiceToAppointmentTx`, the type's duration and price as defaults,
       the visit's end extended, the technician's next stop respected, the service stamped
       `addedInFieldByUserId` and flagged for office review until the office marks it reviewed.
    6. **Create an agreement from the field.** Not built; the technician cannot reach the
       agreement form. D8 names a field proposal generator as future/external, and the
       compensation entry below wants **sale attribution** recorded on the agreement before
       field selling is real: a technician who sells an annual program on site is exactly the
       "same person earns production and commission" case.
  - **Compensation & attribution — crew splits, sales commission, non-technician payees.** `[Roadmap: sale attribution Pass 12, C2.2; crew Pass 30, C4.4; split allocation and the engine Phase 7]`
    Owner-specified 2026-09-10. **Read `PLAN_BILLING_V1.md` §1.6.2 first.** An earlier version of this
    entry said the comp model was nowhere in the plan. That was wrong: §1.6.2 ("Compensation — build
    the basis, defer the engine") already designs it, and it is still the intended direction —
    `comp_plans` (org-scoped, Settings-configurable, assignable per technician), `comp_components`
    typed `PERCENT_OF_PRODUCTION | PERCENT_OF_COLLECTED_REVENUE | FLAT_PER_SERVICE | HOURLY | SALARY
    | COMMISSION_ON_NEW_AGREEMENT | TIERED_BONUS` with per-service-type filters and tiers, and
    `comp_earnings` as an append-only ledger with **plan and rate snapshotted at time of earning**, so
    editing a comp plan never retroactively changes what someone was already paid. That covers the
    owner's bar — "configure to meet nearly any comp plan within reason" — including the company that
    pays commission on new sales and no production value at all. It is correctly deferred to Phase
    2/3 and gated on the payment ledger.

    **Two axes, not one pot.** Production value (earned by doing the work — contract price ÷ expected
    service count, per canon) and commission (earned by selling it, on its own basis and rate) are
    separate earnings, not one amount divided among parties; one person can draw both for the same
    job. The owner's scenarios:
    - a salesperson closes a complex high-ticket job that two or more technicians perform — the
      salesperson earns commission, the technicians **split** the production value
    - a technician performs a one-time service **and** sells an annual program — the same person earns
      the production value of the service *and* commission on the sale
    - office staff sells over the phone and earns the commission; the technician performs the work and
      earns the production value

    **Three gaps in §1.6.2, all of them "basis" rather than "engine":**
    1. **Crew.** `[Built in Pass 30, C4.4: appointment_technicians - one LEAD mirroring
       appointments.assignedTechnicianId, SUPPORT rows from the dispatch sheet; production still
       credits one technician until split allocation]` `services.assignedTechnicianId` / `appointments.assignedTechnicianId` are single FKs
       with no join table, so the app cannot record that two technicians ran a job.
    2. **Split allocation.** `production_value_entries.technicianId` is one nullable varchar, so an
       entry credits exactly one technician. Needs append-only allocation rows beneath the entry
       (party, share), corrections being a new allocation set rather than an edit — the same
       append-only discipline the entry itself already follows.
    3. **Non-technician payees and sale attribution.** Every §1.6.2 component pays a *technician*, and
       nothing anywhere records **who sold** an agreement, so `COMMISSION_ON_NEW_AGREEMENT` has no
       payee to resolve. Needs a sold-by reference assignable to any **user** (`technicians` and
       `users` are separate tables, so the party reference must span both), plus role-gating on who
       may assign or change sales credit.

    **Sequencing (owner delegated the call, 2026-09-10):**
    - **Sale attribution → Phase 1**, riding with the "Billing Plan required on every Agreement" pass
      above: same form, same zod, same template-propagation path, so it is cheap to do together.
      **Built in Pass 12** (`soldByUserId`, a users FK; `ASSIGN_SALE_CREDIT`; the `technicians.userId`
      bridge; C5.7 merges the tables).
      §1.6.2's own rule is that Phase 1 builds the basis because "you cannot reconstruct what a
      technician earned last March if the basis was never recorded" — and *who sold it* is basis.
    - **Crew assignment → the deferred scheduling pass** (D8, which already collects unschedule and
      preferred-technician). It is a scheduling capability, not a comp one, and the comp work needs
      real crew data to allocate against.
    - **Split allocation → immediately after that pass**, being meaningless without crews.
    - **The engine → Phase 2/3, unchanged**, per §1.6.2, gated on the payment ledger (Pass 6) and
      extended so a component can pay a non-technician.
    - **Nothing needs to jump the queue.** The whole DB is test data and no multi-technician service
      has been exercised (owner confirmed 2026-09-10), so nothing is being lost today and no schema is
      locked in. The "unrecoverable after the fact" argument is real but only bites once live.

    When this is scheduled it should graduate to its own plan doc rather than growing here.

    Same principle as Pass 5.5's `initialChargeCollectedBy` finding, which is this problem in
    miniature: credit must key off what was **recorded to have happened**, never inferred from a
    configuration field.

    **Surcharge production is a comp-plan setting (owner, 2026-09-13).** Whether a technician earns
    production on a cleanout/surcharge line is decided per comp plan — a selector on the plan (or a
    filter on its production component) reading roughly "earns production on surcharge lines:
    yes / no" — not a global rule, and never inferred from who collected the money. A down payment
    earns no extra production on any plan: 25% down changes the initial visit's charge, not the
    contract price that production is derived from. This answers the question the historical plan
    left open (its "cleanout / down-payment surcharge" decision). Until the comp engine exists, a
    transitional rule stands in for a plan that answers "yes": since Pass 23 (C3.6) a SURCHARGE line
    recorded on the ticket ALWAYS credits the posting technician with its amount at finalization
    (`shared/field-surcharge.ts` `SURCHARGE_CREDIT_RULE`, written by
    `createProductionValueEntriesForFinalizedRecord`, marked transitional under development rule
    4); it replaced `createSurchargeEntryIfConfigured()`'s inference from the collector permission.
    Phase 7's selector replaces the rule, not the line.
  - ~~**`PLAN_BILLING_V1.md` is cited but missing.**~~ **Resolved 2026-09-10** — restored from git
    history with a header marking it historical and superseded, so the ~24 `§x.x` citations in
    `shared/schema.ts`, `server/storage.ts` and elsewhere resolve to something readable. Per the owner
    it is a **historical reference only: do not cite it in new work**, and it stays off `CLAUDE.md`'s
    reading list — a stale plan sitting beside the current one is how a fresh session picks up the
    wrong instructions, which is why it was removed in the first place.
  - ~~**`CUSTOM` recurrence silently means "days"**~~ `[Roadmap: Pass 35, C5.3]` — **Built in Pass 35**
    (`feature/phase-5-agreement-vocabulary`, 2026-10-06). The agreement term and service recurrence
    dropdowns (agreement form and template form) offered `MONTH | QUARTER | YEAR | CUSTOM` while
    `billingPlans.intervalUnit` offered `DAY | WEEK | MONTH | QUARTER | YEAR`, and `advanceAgreementDate()`
    mapped `CUSTOM` to `addDays()` - "Custom / 7" meant every 7 days with nothing saying so. Now one unit
    vocabulary for all four columns (`shared/agreement-types.ts` `AGREEMENT_UNITS`), the route enum refuses
    `CUSTOM`, the switch has no `CUSTOM` case, and the agreement bootstrap rewrote `CUSTOM(N)` → `DAY(N)` with
    the same interval. This entry's data claim was wrong in two ways the Pass 34 inventory found: NINE
    agreements (6 active, 3 cancelled) and 2 templates carried CUSTOM, not 7 and 2, and every one of them had
    RECURRENCE `CUSTOM/1` (daily) - the 7 and the 10 sat on the TERM (`term_unit`), so the Wildlife rows were
    not "CUSTOM/7 term *and* recurrence" and the migration covered the term columns too (recurrence
    CUSTOM/1 → DAY/1 ×9 and ×2; term CUSTOM/7 → DAY/7 ×6 and ×2, CUSTOM/10 → DAY/10 ×3). Exact, never
    WEEK(1) for a 7; the office may pick WEEK afterwards.

## Handoff prompt for the next session

Replaced at the end of every pass (`AGENT_WORKING_AGREEMENT.md`, the end-of-pass step). The owner
pastes it verbatim to start the next session; it is also the last thing in the finishing session's
final message. Written 2026-12-22, after Pass 55 was pushed as `feature/phase-6-email-office-copy`.
Its file:line citations were grepped on the finished Pass 55 tree; they drift, the names do not - grep the
names before trusting a line. Its data figures are the dev database's on 2026-12-22 UTC (the second dev machine);
run the SQL.
**No row is scheduled after Pass 55.** This prompt is that session's recommendation, C6.3i part 3 (a finalized
ticket's service report emailed at finalization); the owner changes its first line to start another row, and the
session then asks for that row's decisions the same way.

```
Start Pass 56 — a finalized ticket's service report emailed at finalization (C6.3i part 3; Pass 47's 9)
(PLAN_ROADMAP_V2.md Phase 6 table, row C6.3i - grep `| C6.3i (`, :460; C6.3 :456 and C6.3b :457 are the rows it stands
on, Passes 46 and 47). I have NOT scheduled this row - it is your recommendation from the end of Pass 55: it is the last
part of the email row. If I changed the line above to another row (C6.4 ACH :467, C6.3f a receipt before the technician
leaves :462, C6.3e statements in a batch :461, C5.5 the org timezone :439, C5.9 the password / invite flow, the client
Technician sweep and FB022's home address :441, C5.10 the workflow gates :442, C4.8 a group as an opportunity's assignee
:423, FB-012 from OWNER_FEEDBACK.md, which has no row, or the wording of statements and service reports - Pass 54's
decision 6 left them fixed), build THAT one and ask me its decisions the same way; decision 0 confirms the row either
way. Read the CLAUDE.md docs in order first, then OWNER_FEEDBACK.md (its review process applies at the start and end of
the session; FB-012 :97, FB-017 :126 - warranty information on the service report, not this row; FB-032 is archived;
FB-033 to FB-051 are my field notes of 2026-12-26, formalized and unscheduled - roadmap Part C, "Owner's field notes
of 2026-12-26", :498).
CURRENT_FOCUS.md's Pass 55 entry and "Next up", "Shipped in Pass 47" (roadmap, :5748 - statements and reports by email,
decision 9 "a report is emailed on a click only"), "Shipped in Pass 48" (:5857 - the automatic receipt, the model of a
message nobody clicked), "Shipped in Pass 52" (:6326 - the nightly send, the model of a switch that is off until turned
on), "Shipped in Pass 55" (:6622) and Part E's "for Pass 47" (:7038), "for Pass 48" (:7075), "of 2026-12-20 for Pass 52"
(:7256 - decision 9 is this row's shape, not yet answered) and "for Pass 55" (:7366) are the ones that matter.

Branch feature/phase-6-report-at-finalization from origin/main (name it after the row if I picked another). Confirm main
contains the Pass 55 merge (feature/phase-6-email-office-copy) before branching - at Passes 53 and 54 the previous PR was
still open when the session started; if this one is, say so first and ask.

Rules that matter most to me (unchanged):
- Build exactly what I ask. Put any extra product decision, hidden option or vendor-setting override to me as a
  numbered question BEFORE building it, each with your recommendation, and wait for my answers before writing
  code. Label them (decision 0, 1, 2a ...) - I answer by number. What you add beyond my answers, list at the
  end as B1, B2 ... so I can accept or change each.
- I control payment methods and Stripe's own customer emails in the Stripe dashboard, and the sender domain at
  Resend. Do not hide, force or re-check a vendor's dashboard setting in code.
- The CRM's purpose is an intuitive UI: build the feature without crowding a screen. The invoice modal is crowded -
  Process card went to the location's Balance card, Pay link and Send to the modal's header, receipts to the ledger
  panel, Refund and Returned to the payment modal, "Open copy" to the Send dialog's list, the auto-charge's log to a line
  on the Invoices screen, "Email unsent invoices" to the Invoices screen's header, the receipt ticks and the refund
  recipient under their switches on Settings -> Email (Pass 53), the invoice email's wording and the office copy each
  behind a button in its own dialog (Passes 54 and 55). Every Send dialog opens minimized - title, "To", Details, Cancel,
  Send (Pass 55, FB-032). Offer a placement off a crowded footer before adding a button to it - Settings -> Email is a
  long card.
- Keep the pass to its row. ACH (C6.4), the technician's receipt (C6.3f) and statements in a batch (C6.3e) are their own
  passes.

Answered from Pass 55 (2026-12-22; "Shipped in Pass 55", Part E): decisions 0 to 10c all as recommended except 2b - the
office is copied as a BCC on the customer's own message; up to three addresses; a tick per kind of message, only refund
notices and returned-payment notices ticked to start with; an invoice sent by itself and invoices sent together are two
ticks; the block and its dialog on Settings -> Email; the addresses kept on the message (email_messages.bcc_addresses);
never twice; no copy under the test redirect; a bounce of the office's address is not the customer's; decided when the
message leaves and kept. S1 to S4 as recommended - the minimized Send dialogs.
Open from Pass 55, answer or leave: B1 - a batch of ONE invoice counts as "sent by itself", the night always as "sent
together"; B2 - automatic messages follow the same ticks as the ones sent by hand; B3 - ticks save with no address; B4 -
the copy is decided at the first attempt and a retry sends the same message; B5 - the column is nullable; B6 - no
"copied" mark under the test redirect; B7 - a "delivered" about the office's copy does not mark the message delivered;
B8 - one History action for every kind; B9 - a bounce naming the office on an uncopied message is the message's own;
B10 - the button reads "Send", the minimized box is narrower; B11 - the "To" line's CC, "nobody yet" and the red
problem; B12 - Receipt and Send notice expand by themselves when nothing is on file; B13 - the copy line; B14 - the
labels, help text and toasts; B15 - its own route and refusal code; B16 - no mark in the "Email all" progress view.
Findings F16 (Pass 54's wording is read again on a retry - a different body under the same request key) and F17 (Resend's
documentation does not say whether a bounce names the recipient it is about; 8a is proven against the test double only).
Still open from Pass 54: B1 to B15, F15; from Pass 53: B10 to B12, F13, F14; from Pass 52: B1 to B11, F10 to F12; from
Pass 51b: b1 to b9; from Pass 50: B1 to B9; from Pass 49: B1 to B7, B9 to B12; from Pass 48: B2, B3, B5, B6, B8; from
Pass 47: B1, B2, B3, B6, B10, B12; from Pass 46: B1, B2, B3, B4, B7, B9, B12. If my hands-on test of Passes 44 to 55 found
defects they are in OWNER_FEEDBACK.md - review them first.

Decisions already made (do not ask again):
- Email goes through the port, one email_messages row and one outbox job per message; the Bill To rule
  (resolveInvoiceEmailRecipientTx); nobody is guessed; nothing about a vendor id on a screen or in History. The test
  redirect covers every message: while it is on, the message goes to that ONE address instead of all its recipients.
- A message is written when it is SENT, not when it is queued; the office's optional note sits after the greeting; the
  PDF is rendered live and its sent copy kept once by checksum (Pass 50).
- A service report goes to the SERVICE location's primary contact, else the customer's email - not the Bill To address;
  the payer is offered as an unchecked CC in the Send dialog; only a posted ticket's report is emailed; the report is the
  ticket as it stands when the message leaves; nothing is stamped on the ticket - the message log is the record (Pass 47).
- A payment or a refund has at most ONE automatic message; an automatic message with nobody to write to is a FAILED row
  from the start so the office sees it; email trouble never blocks the thing that caused it (Pass 48).
- The office's copy: a tick per kind ("A service report" is one of them, off by default), decided when the message
  leaves (Pass 55). An automatic report is copied by that same tick.
- Settings writes are MANAGE_SETTINGS, each an app_settings row with its audit row and a label in
  shared/app-settings.ts; a row is written only when the value changes (setPaymentEmailSettings,
  setInvoiceEmailWording, setOfficeCopySettings).
- Payments are append-only; invoice rollups are recomputed from the ledger under a lock; no status is hand-set.

Decisions to put to me, with recommendations (C6.3i part 3):
(1) The switch: one more under "Automatic emails" on Settings -> Email ("Email the service report when a ticket is
    finalized"), off by default (your Pass 52 recommendation), needing a connected provider to turn on like the others -
    or a choice per finalization in the finalize prompt, or both.
(2) Who it goes to: the service location's primary contact, else the customer's email (Pass 47's rule for Send) - and
    whether the payer is copied when that is somebody else (a property manager who wants proof of service): never,
    always as a CC, or a tick beside the switch.
(3) No address: skipped - and how the ticket shows it (a FAILED row from the start like an automatic receipt, so the
    line beside the report's Send button says "not emailed - no email address on file"), never guessed.
(4) When exactly: at office finalization (FINALIZE_TICKET) - not when the technician posts; in the finalizing
    transaction (queued with it, like an automatic receipt) or after it; and that email trouble never blocks a
    finalization.
(5) A ticket reopened and finalized again: your recommendation is that it does NOT send by itself (the customer already
    has a report; the office uses Send for the corrected one) - or it sends again, or only when the report changed.
(6) Which tickets: every finalized ticket, or not a callback / a no-charge visit / a ticket with no completed service;
    whether a ticket finalized together with others for one appointment sends one message or one each.
(7) With "Generate & Send": the same finalization can email the invoice. Two messages (the report to the service
    contact, the invoice to the Bill To address) even when both are one person - or one. The Settings toggle "attach the
    service report to visit invoices" already exists (Pass 22): what the automatic report does when that is on.
(8) What it says: the fixed service report template of Pass 47 (Pass 54's decision 6 left it fixed) with no note, the
    PDF attached - or a different opening for an automatic one.
(9) Who signs it in the log and in History: the user who finalized, or "System"; and how the ticket shows that it was
    automatic.
(10) A floor: only tickets finalized after the switch is turned on (no backfill - I expect so); what a boot and a
    missed moment do (nothing).
(11) The office copy and the test redirect apply as for every message (I expect so). Whether the finalize prompt or the
    review queue shows that a report will be emailed, and to whom, before the office presses Finalize - without adding to
    a crowded dialog.
(12) Who changes the switch (MANAGE_SETTINGS), how it is audited, its key and label.

Ground truth (Pass 55's tree; grep the names):
- server/storage.ts: finalizeServiceRecord :10677, reopenServiceRecord :10843, resolveServiceReportEmailRecipientTx
  :18727, getServiceReportEmailOptions :18791, enqueueDocumentEmail :18842, sendServiceReportEmail :18947,
  getOrCreateServiceReportDocument :20979, prepareDocumentEmail :19606, runSendEmailJob :19702 (the office copy is
  decided there through officeCopyForMessage :18250), queueAutomaticPaymentEmailTx :19063 (the model of a message
  nobody clicked: a savepoint that swallows its own failure, a FAILED row when there is no address),
  getPaymentEmailSettings :18977, setPaymentEmailSettings :19010 (the switches of "Automatic emails"),
  runNightlyInvoiceEmail :18546, readOfficeCopySettingsTx :18208, setOfficeCopySettings :18224 (the newest model of a
  settings write), handleEmailProviderWebhook :19890, emailAuditTargetTx :19526 (a report's History rows are on the
  ticket), describeEmailMessage :18003, resolveInvoiceEmailRecipientTx :17966, upsertSettingTx :11008 / clearSettingTx
  :11022.
- server/routes.ts: /api/service-records/:id/finalize :3267 (FINALIZE_TICKET), /api/service-records/:id/report-email
  :4097 and its options :4091, /api/settings/payment-emails :3517 (GET) and :3521 (PATCH, strict),
  /api/settings/email-office-copy :3590 / :3594, /api/settings/invoice-on-finalize :3445 / :3450, /api/email-messages
  :1692, /api/invoices/batch-email :3986.
- server/integrations/email/types.ts: the port's message (to, cc, bcc :38), the webhook event's recipients :58,
  EmailProviderError :73; the Resend and the fake adapters beside it.
- shared/email.ts: EMAIL_MESSAGE_KINDS :89, PAYMENT_EMAIL_SETTING_KEYS :93, PaymentEmailSettings :102,
  NIGHTLY_BILLING_ACTOR_LABEL :99, OFFICE_COPY_KINDS :205 / OFFICE_COPY_KIND_SETTINGS :209 / officeCopyKindOf :284 /
  resolveOfficeCopy :306, EmailMessageInfo :536, DocumentEmailOptions :617, serviceReportEmailSubject :1032,
  buildServiceReportEmail :1045.
- shared/app-settings.ts :14 (every settings key needs its label there for "Recent settings changes");
  shared/invoice-on-finalize.ts :19 (INVOICE_ON_FINALIZE_SETTING_KEY), shared/service-report.ts :16
  (ATTACH_SERVICE_REPORT_SETTING_KEY).
- shared/schema.ts: serviceRecords :686, appSettings :758, emailMessages :1856 (bcc_addresses :1888 - null until the
  message is first attempted).
- Client: components/email-provider-settings-card.tsx (Settings -> Email: "Automatic emails" :270, the wording block
  :375, the office copy block :378, the recent messages :381), components/document-send-control.tsx
  (DocumentEmailSentLine :143 - "emailed to X on <date>" beside a report; DocumentSendControl :180 - the minimized Send
  dialog), components/invoice-send-control.tsx (EmailMessageLine :57, OfficeCopyLine :89, SendDetailsToggle :100),
  components/service-report-actions.tsx :70 (where a ticket's report gets its Send), components/
  invoice-on-finalize-prompt.tsx :127 (Generate & Send - the finalize prompt), components/email-office-copy.tsx (Pass 55 -
  a block that is one line on the card and a small dialog behind a button).
- Canon: CANONICAL_DOMAIN_RULES_V1.md "the service report" :1256, §13 "emailing an invoice" :1771, "emailing a statement
  or a service report" :1837, "a copy to the office" :1927 (Pass 55); §17 :2341.
- Permissions: shared/permissions.ts - FINALIZE_TICKET, SEND_INVOICE, MANAGE_SETTINGS; 33 permissions; a later-added one
  is granted to the seeded built-ins ONCE through SEEDED_PROFILE_GRANTS (server/role-profile-bootstrap.ts).
- DB (run the SQL; 2026-12-22 UTC, read-only): 64 public tables; one app_settings row of the email / payment kind -
  returned_check_fee_cents = 3500; no email_* or auto_charge* row - every switch is off, no wording and no office copy
  is stored; 84 service_records - 74 FINALIZED, 10 OFFICE_REVIEW_PENDING (the column is ticket_status; a smoke test
  posts and finalizes its own ticket - the fixture recipe in the memory notes); INV-000269, INV-000271 and INV-000272
  are OPEN billing-run invoices nobody sent (my nightly job issues more each night it runs, at 08:00 UTC);
  agreements d314e8e7, 6730fab6 and d86223f6 are billing periods behind. **The test redirect was ON**, with
  customer addresses that look real: never send from my database, and make the Resend and Stripe rows inactive on the
  copy BEFORE booting on it. Never run the billing run or the nightly job against my database. After the Pass 55 merge
  my first restart adds email_messages.bcc_addresses.
- An older finding, not fixed: an invoice that is PAID with no application behind it (INV-002 and INV-000015 at
  location 687b485c) is paid on the ledger and owed on a statement.
- Docs versus code, left as found: server/seed.ts :67-70 (template descriptions); V1 §1.4 lists payments.accountId /
  serviceRecordId / providerPaymentId; shared/email.ts still exports invoiceEmailSubject, which nothing calls. Fix what
  your pass touches; list the rest.
- What no session has seen: Passes 44 to 55 were never rendered in a browser by a session.

Environment: my SECOND dev machine unless I say otherwise - C:\dev\PestFlow-main, Node 26.13.1, PowerShell 5.1
only (no Bash tool; write .ps1 / .cjs / .mts files with the Write tool and run them). Pass 55's kit is in its
session's scratchpad on this machine - find it by searching for smoke55.ps1 under
C:\Users\solar\AppData\Local\Temp\claude: copy.ps1 (drops and re-creates pestflow_verify from my database and makes both
provider rows inactive - run it before every smoke run), boot.ps1 (-Name bootN, -BaseUrl http://localhost:5001 when a
pay link is made; DATABASE_URL rewritten to pestflow_verify, PORT=5001, both fake providers allowed,
EMAIL_FAKE_OUTBOX_DIR=<scratchpad>\outbox; run it with run_in_background - a foreground call hangs on the detached
server's handles), stop.ps1 (-Name bootN is REQUIRED; it refuses the 5000 owner's tree; never start the next boot in the
same step as a stop), counts.ps1 (-Name; every public table's count by name - diff with Compare-Object), smoke55.ps1
(-Boot bootN names the log it reads; 85 checks: the copy's defaults, gates and refusals, eleven messages with no address
and no bcc key, each tick by itself, the doors of an invoice - DoorSend / DoorBatch / DoorUnsent / DoorNight answer the
message id(s) -, SendStatement / SendReport / SendReceipt / SendRefund / SendReturn, Decline (the automatic notice), Bcc
(the row's copy and the vendor's), HasBccKey, AuditCopy, Info, the redirect, a queued message, a retry, Hook (a signed
vendor delivery about the office's or the customer's address)), regress.ps1 (runs smoke54 to smoke49, each on a fresh
copy with its adjustments, in ONE background call; boots are named bootNN; add 55 to its list), smoke54.ps1 (72),
compare54.mts + email-old.mts (the old and the new invoice template side by side - copy origin/main's shared/email.ts
over email-old.mts first if a pass touches a template again), smoke53.ps1 (58), smoke52.ps1 (79), smoke51.ps1 (126),
smoke50.ps1 (59) and smoke49.ps1 (86) (helpers: Check, Login / Api per role, Pub, Sql, WaitMsg, VendorId / Outbox,
NewInvoice, Pay, Confirmed, Ret; Live / Says read a PDF's text through pdftext.cjs; Night, RunNow / WaitRun, HeldCode,
Age, AlertCount, FreeTry; never send a Connection header, PowerShell 5.1 refuses it), night.ps1 + night.mts (the
nightly entry points no route exposes, run with tsx against the copy; the script refuses any other database),
patch.cjs (a spec of === FILE / OLD / NEW / END with paths relative to the repo, all or nothing, keeps CRLF), crlf.cjs
(--fix turns a file the Write tool made into CRLF), docsops.cjs (for the docs: @@LINE / @@BEFORE / @@RANGE / @@APPEND by
a line's first words), splice55.cjs (puts a "Shipped in Pass N" record before Part E and the decisions table at the end
of the roadmap - rename its two inputs), lines56.cjs (prints the line of each name the handoff cites - edit its list and
run it AFTER the docs are applied), splice-handoff.cjs (reads handoff56.md - rename and re-date its intro).
Re-point the $S line of each .ps1 and the paths inside night.ps1, splice-handoff.cjs, splice55.cjs and compare54.mts at
the new scratchpad (replace the session id in every .ps1 / .mts / .cjs byte for byte), and create the `pdf` and `outbox`
folders there (smoke50 and smoke51 write PDFs into `pdf`). Drop pestflow_verify and /tmp/verify.sql in the container at
the end. Traps met so far: PowerShell variables are case-insensitive ($s and $S are one variable, and so are two hash
keys that differ only in case - a parse error); a helper function must not be named after a built-in alias (`H` is
Get-History, `Copy` is Copy-Item - the function is never called and answers nothing); `(a; b) | ...` is a parse error,
use @(a)+@(b); a function that returns one row returns a string, so index it as @(F x)[0], never (F x)[0]; $pid is
PowerShell's own; do not put Remove-Item in a command with other work; a double quote inside a SQL string passed to
docker exec is lost - write to_jsonb(''::text), not '""'; never rewrite a patch spec through Get-Content / Set-Content
(a BOM, and "·" becomes two characters) - use node; audit_logs' columns are before_json / after_json / user_id /
actor_label; a new column on a table that an EARLIER bootstrap selects whole must be added by the bootstrap that owns
the table; the fakes' state lives in one process (a tsx script that queues jobs must not kick the worker - let the
server's five-second tick take them); a failed job waits 30 seconds - set outbox_events.available_at = now() instead of
waiting; to hold a job back, give outbox_events.available_at a later DEFAULT for the moment it is queued and put the
default back; a fake send's outcome is the first recipient's mailbox name (refuse / throw / flaky); a fake charge's is
the amount's last two digits (05 declined, 55 3-D Secure, 77 pending, 33 never attempted, 99 fails); the Bill To address
on the dev data is the location's primary contact (contacts.email), not customers.email; invoices has no description
column; a ticket's state is service_records.ticket_status, not status; an invoice made through POST /api/invoices
has no due date; email_messages.to_addresses and bcc_addresses are jsonb (two addresses print as ["a", "b"]); the
request log prints the Process card intent's answer (a vendor id, by design of Pass 43) - leave that line out of a log
check; make fixtures before a "wrote nothing" count; a partly refunded
payment cannot be voided; a PENDING cash / check payment cannot be refunded (confirm it first) and a refund of applied
money must name the invoice; the UTC day rolls over in the evening here, so read "today" as a UTC day; the dev data's
own unsent run invoices are swept in by any check that turns the nightly send on, moves its floor date back or lists
unsent invoices - count them first and expect them; before smoke52, on the COPY, bring any agreement that is a billing
period behind up to date AND move any unsent invoice issued today back a day; before smoke49, on the COPY, delete the
returned_check_fee_cents row from app_settings and its audit_logs row (regress.ps1 does both); a settings-only pass
prints nothing at either boot. My own `npm run dev:full` holds port 5000 when it is running - never stop it.

Verify as every pass: npm run check; double boot on the copy (boot 1 prints each new column / table / grant, boot 2
only "serving on port 5001" with every table count unchanged by name); the pass's API smoke test as all four roles
(with the switch off, a finalization sends nothing and writes no message row; with it on, exactly one report message per
finalization I chose, to the address I chose, with the PDF of the ticket as it stands; no address; a reopen and a second
finalization; Generate & Send beside it; the office copy when its tick is on; the test redirect; that a vendor failure
never blocks or undoes a finalization; the line on the ticket and in History; the gates; the audit rows; no vendor id or
key in any answer, audit row or log; never commit a key); Pass 55's 85 checks, Pass 54's 72 and compare54.mts (0
different), Pass 53's 58, Pass 52's 79, Pass 51's 126, Pass 50's 59 and Pass 49's 86 on fresh copies; a Vite 200 on
every touched client module; state plainly what was not rendered. Docs to carry: the C6.3i row (part 3 as built,
decision by decision - the row is then done), a "Shipped in Pass 56" record, Part E (my answers under their numbers),
the canon sections the pass touches ("the service report", §13 "emailing a statement or a service report", §17),
PLAN_BILLING_V1_1.md, PROJECT_MAP.md, DEV_NOTES.md, OWNER_FEEDBACK.md, CURRENT_FOCUS's Pass 56 entry and "Next up".

Working agreement as always: one pass, one branch, update CURRENT_FOCUS and the roadmap's pass table at the end,
replace the handoff prompt at the end of CURRENT_FOCUS.md with the one for the next pass, push, open the PR and
stop. I merge.
```
