# OWNER_FEEDBACK

Product owner feedback from hands-on testing — notes for the dev to review, qualify, push back on, and roadmap. Each item has an ID so it can be referenced in commits, PRs, and the roadmap.

## How to use this file

**At the start and end of every session:**

1. Review open items below.
2. For each item you touch, add a review line directly beneath it:
   - `> **Review (YYYY-MM-DD):** ACCEPTED | QUALIFIED | PUSHBACK | DONE — short rationale`
   - **ACCEPTED** — agree, no changes to scope.
   - **QUALIFIED** — agree with caveats, scope changes, or open questions (state them).
   - **PUSHBACK** — disagree or recommend against; explain why and propose an alternative.
   - **DONE** — implemented; reference the commit/PR.
3. If an item is accepted or qualified, add it to the roadmap where appropriate and note the roadmap location in the review line.
4. Add new notes at the bottom of the relevant section with the next available ID.

**Status legend:** `[ ]` open · `[~]` in progress · `[x]` done · `[-]` rejected

---

## Ticket Review

- [ ] **FB-001 — Finalize: move Apply Payment ahead of Generate Invoice prompt**
  - Prevents generating/sending invoices with unapplied payments.
- [ ] **FB-002 — Widen viewport**
  - Currently requires horizontal scroll.
  > **Review (2026-10-07):** QUALIFIED — agreed in principle; not built in Pass 36, which touched this page for C5.4's links (the owner's word: build only FB-010). What exists today: the page is full width (`p-4 sm:p-6`, no max-width), the queue row is a five-column grid from `md` up (a `div[role=button]` since Pass 36), and the review modal is `sm:max-w-3xl` with vertical scroll only. Which element scrolls sideways has not been rendered by any session - the modal's billing table and the materials rows are the candidates - so the pass needs the surface named and your screen width. Roadmap: `PLAN_ROADMAP_V2.md` Phase 3 table, new row **C3.8**, unscheduled - you sequence it.

## Agreement Templates

- [ ] **FB-003 — Surcharge is not a configured initial charge**
  - Surcharge should not be strictly configured in agreement or service templates.
  - Template holds a simple boolean only: surcharge allowed, or not.
  - Applied at the technician's discretion based on unexpected or discovered conditions in the field.

### Tech View Modal

- [ ] **FB-004 — Show time window next to scheduled time**
  - Derived from the actual scheduled time.
- [ ] **FB-005 — "Add Surcharge" button**
  - Button on the ticket expands/shows/edits the surcharge line, rather than showing it by default.

## Agreements Tab

- [ ] **FB-006 — "Schedule Now" button next to "Next due"**
  - **Goal:** align services with agreements directly and easily, rather than relying on a counter.
  - Behavior by state:
    - **Not yet generated:** creates a NEW service linked to the agreement and forfeits the next (future) generated service that has not been created.
    - **Generated, not scheduled:** schedules the existing generated service.
    - **Generated and scheduled:** either show a "Scheduled" pill on the same line, or change the button to "Reschedule".
  - Optional: hyperlink the Next Due date to perform the same action.
  - Intent: avoid increasing the size/span of the current agreement unnecessarily.
- [ ] **FB-007 — Cancel agreement still requires manual reason input**

## New Service

- [ ] **FB-008 — Auto-update duration and cost on each service selection**
  - Currently the first service selected dictates duration and cost.
  - Default duration and cost should be pulled with each selection.
- [ ] **FB-009 — Require service type: Service / Callback / Follow-up**
  - Optionally applied through service templates.
  - Callback (and possibly Follow-up) should require service and insect attribution for reporting.
    - e.g. Callback report — analyze by service, insect, technician, and other key categories.

## Aging Report

- [ ] **FB-011 — Avoid double-printing balances on rows**
  - Currently shows customer balance on one row and location balance on the row below it.
  - **Recommended:** default to minimized view showing customer balance (already indicates when multiple properties have open balances); dropdown icon expands to show locations.
  - **Alternative:** show only location balance, grouping customer balances as they are currently.
    - Open question: display bill-to info instead of location info?

## Location — Invoices Tab

- [ ] **FB-012 — Collapsible sections**
  - Add minimize/expand arrows to "Payments and Credits" and "Balance by Days Invoiced".
  - Default view: minimized.
  > **Review (2026-12-10):** ACCEPTED — not built in Pass 45 (partial refunds, C6.2e), which worked in the "Payments and credits" card: a payment refunded in part now lists each refund on its own line under its row, so the card grows faster than before and the case for collapsing it is stronger. Small and self-contained (two cards, a remembered open / closed state is the one question). It has no roadmap row yet; noted under "Next up" in `CURRENT_FOCUS.md` as an unscheduled item for the owner to place.

## Cancel / Reschedule

- [ ] **FB-013 — Tag tech-canceled appointments**
  - Canceled-by-tech should carry a tag/pill on the `PENDING_SCHEDULING` line indicating it's a canceled appointment.
  - Increases visibility for support and prevents accidental reschedule.
  > **Review (2026-10-07):** ACCEPTED — not built in Pass 36, which touched the queue row for C5.4's links and humanized only the scheduling-mode badge beside the name (the owner's word: build only FB-010). The data exists: `services.lastAppointmentId` points at the placement the service came off, whose `rescheduleRequested` / `cancelRequestedByLabel` say whether it was a field reschedule or cancel, and the Services tab already reads "Rescheduling" from it; the queue still prints the raw `PENDING_SCHEDULING` badge. Roadmap: `PLAN_ROADMAP_V2.md` Phase 4 table, new row **C4.7** (with FB-014 and FB-015), unscheduled - you sequence it.

## Appointment Details

- [ ] **FB-014 — Remove (or lock) technician and date/time range**
  - These changes should go through the reschedule function.
  > **Review (2026-10-07):** ACCEPTED — not built in Pass 36, which touched the sheet's header for C5.4's links and left the technician select, Scheduled Start / End and the Lock switches as they were. Locking them behind Reschedule (the one disposition path since Pass 27) is roadmap **C4.7**; FB-019's note stands - the preferred-technician reminder moves with the technician change.
- [ ] **FB-015 — "Add Service" button**
  - Expands/shows the Add Service section (or opens a modal) rather than showing it by default.
  > **Review (2026-10-07):** ACCEPTED — not built in Pass 36 (same sheet, not the C5.4 row). The add block (`sheet-add-service`) is always open today; collapsing it behind an "Add Service" button is roadmap **C4.7** with FB-013 and FB-014.

## Target Pests

- [ ] **FB-016 — Target pests as a division of Material settings**
  - Each material/product has a specific list of selectable pests.
  - If NULL, allow any pest from the pest list.

## Service Report

- [ ] **FB-017 — Display warranty information**
  - Insects covered and warranty period.
  - Configured in the service template.

## Schedule Board

- [ ] **FB-020 — Adjust time block to match visit duration**
  - The service/visit duration should be accurately reflected on the schedule board.
  - Adjust if duration is modified and apply conflict resolution prompt to this use case if a conflict exists.
  > **Review (2026-10-03):** QUALIFIED — agreed; not built in Pass 31. Today a card sits in its start slot and prints "N min"; spanning the slots the visit covers needs the minute-based slots Pass 31 (roadmap C4.5) just built, so it is its own rendering pass. Two qualifications: the span should be the planned window Pass 30b defined (the stored end, else the representative service's duration, else 60 minutes - `plannedWindow`), and the conflict prompt on a duration change is the lead-visit clash check Pass 30b noted as not built (today only a support add is checked). Roadmap: `PLAN_ROADMAP_V2.md` Phase 4 table, new row **C4.6**, unscheduled - the owner sequences it against Phase 5 (the next pass in phase order is Pass 32, C5.1a).

## Users

- [ ] **FB022 - Create/Edit Users**
  - User profiles should be editable (role gated)
  - Create new user (role gated)
  - User profiles should include personal and professional information
    - License # (technician) that is referenced automatically on service tickets; Home/starting address (all roles) ; other pertinent information
  > **Review (2026-10-08):** QUALIFIED — most of this exists since Pass 38 (PR #110, merged the day this was written): Settings → Users and technicians has Add / Edit for one person (name, email, phone, role, login status, the technician block) behind Manage Settings (`POST /api/users`, `PATCH /api/users/:id`), and the license number (`users.licenseId`) is copied onto every ticket the technician posts (the ticket's name / license snapshot, printed on the service report). Not built: a home / starting address on users (no column today; it is also Smart Schedule's prerequisite), and the login itself - a created user has no password until the invite / set-password flow lands. Both are roadmap **C5.9** (`PLAN_ROADMAP_V2.md` Phase 5 table), which now names the address; "other pertinent information" needs the fields named before it can be built. Not built in Pass 39 (C5.8, this session - a hygiene pass).

## Archive

- [x] **FB-032 — The Send dialogs should open minimized, with Send and Cancel** (Send on an invoice, a statement, a service report; Receipt; Send notice; owner, in session, 2026-12-22, with his answers to Pass 55's decisions)
  - "When using 'send' 'send invoice' 'send notice' etc, the initial dialogue box should have 2 buttons, send and cancel. It should show a minimized box without the email details showing, with a dropdown marker to expand the dialogue box if needed."
  > **Review (2026-12-22, Pass 55):** DONE — `feature/phase-6-email-office-copy` (on the C6.3i row with part 2; `PLAN_ROADMAP_V2.md` "Shipped in Pass 55" and Part E, "Owner's decisions of 2026-12-22 for Pass 55", S1 to S4 - all as recommended). Every Send dialog - an invoice's, a statement's, a service report's, a payment's Receipt, a refund's and a returned payment's Send notice - opens as a small box: the title, "To <address>", the test-redirect or blocked warning when there is one, a **Details** marker, **Cancel** and **Send**. Details opens the fields that used to be there (To, CC, the note, the pay link box, the subject, the attachment line, "Already sent") and "Hide details" folds them. The invoice's "Mark as sent without emailing" moved inside Details so the small box has two buttons. It opens expanded only when no address is on file (To has to be typed), and it never remembers having been expanded. "Email all", "Email unsent invoices" and "Generate & Send" are not Send dialogs and are unchanged. **Not rendered in a browser** - please check each one after restarting (`DEV_NOTES.md`, "A copy to the office, and the smaller Send box - Pass 55 (C6.3i part 2)").

- [x] **FB-031 — The invoice email's wording should be customizable by the end user** (Settings - Email; owner, in session, 2026-12-20, on Pass 52's decision 7)
  - "I think for long-term multi-tenancy. The wording should be customizable by the end user. So maybe we add this for a future pass." Before Pass 54 every organization's invoice email was one fixed template (`buildInvoiceEmail`).
  > **Review (2026-12-20, Pass 52):** ACCEPTED — not built in Pass 52 (decision 0 kept the pass to the door for unsent invoices). On roadmap row **C6.3i** (`PLAN_ROADMAP_V2.md` Phase 6 table, part 1), unscheduled.
  > **Review (2026-12-21, Pass 54):** DONE — `feature/phase-6-invoice-email-wording` (roadmap C6.3i part 1; `PLAN_ROADMAP_V2.md` "Shipped in Pass 54" and Part E, "Owner's decisions of 2026-12-21 for Pass 54" - all as recommended). Settings → Email has a block **Invoice email wording** with **Edit wording**: the subject, the greeting, the opening paragraph and an optional closing paragraph can be reworded, with placeholders for the customer's name, the invoice number, the total, the balance, the due date and the company name (clicked in from chips; an unknown one is refused at save by name), a live preview in three cases, and a reset. The balance line, the pay button, the auto-charge sentence, the "Questions?" line and the company name stay fixed. One wording serves every door, and a queued message is written with the wording as it stands when it leaves. Until something is reworded nothing changes - checked to the character. The open question of the first review is answered: receipts, notices, statements and service reports stay fixed (decision 6); what is still the same for every organization (language, currency and date formats, the button's look) is listed under "Shipped in Pass 54". **Not rendered in a browser** - please check the dialog after restarting (`DEV_NOTES.md`, "The invoice email's wording - Pass 54 (C6.3i part 1)").
- [x] **FB-029 — Let the user configure which payments send an automatic receipt** (Settings - Email; owner, in session, 2026-12-17, on Pass 48's B1)
  - "This setting should be configurable in settings by the user." Before Pass 53 one switch covered a fixed rule: a payment recorded against an invoice, collected at a visit, or made by card / settled bank debit; money recorded straight on the account sent none.
  > **Review (2026-12-20, Pass 53):** DONE — `feature/phase-6-receipt-settings` (roadmap C6.3g; `PLAN_ROADMAP_V2.md` "Shipped in Pass 53" and Part E, "Owner's decisions of 2026-12-20 for Pass 53", decisions 1 and 2 - all as recommended). Under "Email a receipt when a payment is taken" on Settings → Email, shown while the switch is on, seven ticks: a card on file charged by the office, the nightly auto-charge (its own tick), a pay link payment, Process card, cash / check / other recorded against an invoice, collected at a visit, put straight on the account. The defaults are the old rule - all on but the last - so nothing changes until a tick is changed; each change is a settings row with its audit row. A receipt the payer asks for on the pay page is still sent whatever the tick says, and Receipt on the payment's row always works. **Not rendered in a browser** - please check the ticks after restarting (`DEV_NOTES.md`, "Which payments send a receipt, and who a refund notice goes to - Pass 53 (C6.3g)").
- [x] **FB-030 — Who a refund notice goes to when the payer typed an address on the pay-link page** (Settings - Email; owner, in session, 2026-12-17, on Pass 48's B4)
  - "I'm not sure how I feel about B4, maybe that should be a setting for the user too." Before Pass 53 an automatic notice always went to the Bill To address, never to the address typed for the receipt.
  > **Review (2026-12-20, Pass 53):** DONE — `feature/phase-6-receipt-settings` (roadmap C6.3g; Part E, decisions 3 to 5 - all as recommended). Under "Email a notice when a refund is made", a select for a pay link payment whose payer typed an address: the Bill To address (the default - today's behavior), the address the payer typed, or both in one message (each recipient sees the other's address). The same address is written to once; when nothing was typed the notice goes to the Bill To address. While the choice is not Bill To, the pay page says under its field that the address may be used for a refund notice. The typed address is still kept only on the receipt it was typed for and is never offered in a Send dialog. The returned-payment notice (sent by hand) and the decline notice (cards on file only) have no such setting. **Not rendered in a browser.**

- [x] **FB-023 — isolate payment type per agreement** (Agreements Tab; owner, 2026-10-09, with his answers of 2026-12-02 and 2026-12-03)
  - Example: a property manager pays for termites and rodents and leaves pest control to the tenant, who wants their own agreement with monthly billing. The pest control agreement should be able to isolate a specific card on file.
  - Owner's answers: collect the cardholder name (and an optional nickname, e.g. "Tenant") when a card is added - built in Pass 40b / 40c; the agreement charges a card picked from the cards on file; the card pointer only - no billing profile per agreement, the tenant's invoices stay addressed to the location's Bill To.
  > **Review (2026-12-07):** DONE — Pass 42, `feature/phase-6-agreement-card-auto-charge` (roadmap C6.2b; `PLAN_ROADMAP_V2.md` "Shipped in Pass 42"). The agreement form has **Card for this agreement** (the account's cards on file; "Use the billing profile's card" = none) and the agreement card shows it. An invoice that is wholly that agreement's - its monthly billing invoice, an up-front initial charge, or a visit where every charged line is that agreement's - is charged to that card ahead of the billing profile's, both in "Charge card on file" on the invoice and in the new **Charge cards on file** list on the Invoices screen, which offers the agreement's open invoices as soon as a card is named and charges them when the office confirms. A visit that mixes the agreement with other work uses the profile's card. Removing the card clears it from the agreement. As decided, Bill To is unchanged: the tenant's invoices are still addressed to the location's billing profile. **Not rendered in a browser** - please check the select on the agreement form and the list after restarting.

- [x] **FB-024 — Add card: the form is customer-facing, does not fit a laptop screen, and a declined card shows no clear error** (owner, in session, 2026-12-02, while PR #112 was open)
  - The Stripe modal looks built for the customer ("save my information for faster checkout", "secure, fast checkout with Link"); it needed a zoom-out to see whole; a declined card refused to save with no clear message (an invalid number showed one at once).
  > **Review (2026-12-02):** DONE — Pass 40b, on Pass 40's branch and PR (#112, `feature/phase-6-payment-provider-port`; roadmap C6.1b). (1) The dialog mounts Stripe's one-line **Card Element** (number, expiry, CVC, ZIP) with Link disabled, in place of the Payment Element - a customer checkout form. (2) The dialog is limited to 90% of the window height and scrolls inside it. (3) The cause of the missing decline message, found by reading the code: the card fields were a `<form>` rendered from inside Edit Location's own form, and React delivers a submit through a dialog portal to the outer form - Save card also saved the location and closed Edit Location, taking the Add card dialog and its message with it. The fields are no longer a form; a refusal now shows as a banner above the card field and as a toast, and Save stays disabled until the card field is complete. **Not rendered in a browser** - please check Add card with 4242 4242 4242 4242, the decline card 4000 0000 0000 0002 and the 3-D Secure card 4000 0025 0000 3155 after restarting. The bank's 3-D Secure prompt is the cardholder's by nature and stays; a phone-order (MOTO) exemption is a Stripe account feature to ask about in C6.2.
- [x] **FB-025 — Optional nickname on a card on file** (owner, in session, 2026-12-02; from the FB-023 answer)
  > **Review (2026-12-02):** DONE — Pass 40b (PR #112, roadmap C6.1b). `payment_methods.nickname` (nullable, 40 characters), typed in the Add card dialog and changed from the row's **Add nickname / Rename** (`PATCH /api/payment-methods/:id`, Manage cards on file; audited; a removed card is refused). Shown first wherever a card is listed: "Tenant · Visa •••• 4242 · exp 11/28" in Cards on file, the "Card for this profile" select and the location line; not on the header chip (FB-027). PestFlow's own field - nothing is sent to Stripe. The cardholder name is still open under FB-023.
- [x] **FB-026 — Billing profile label: fill it from the billing type instead of typing it** (owner, in session, 2026-12-02)
  > **Review (2026-12-02):** DONE — Pass 40b (PR #112, roadmap C6.1b), the owner's option 4a: filled in but editable. Choosing a Billing Type (or Invoice Terms) fills the label - "Card on file", "ACH", "Net 30 invoice" / "Invoice", "Cash", "Check" - and keeps following the type until the label is typed over; a typed label (or a template's name) is never replaced; a blank label is saved as the derived one, so an override no longer refuses for want of a label. Unchanged: on an account with no default profile, an untouched blank label still means "create none". Existing labels ("CC on File") are not rewritten. Not rendered in a browser.
- [x] **FB-027 — Customer screen billing pill is too long** (owner, in session, 2026-12-02)
  - "Billing: CC on File (account default) · Visa •••• 4242 · exp 11/28" - "account default" needs to go, probably the expiry as well.
  > **Review (2026-12-02):** DONE — Pass 40b (PR #112, roadmap C6.1b). The chip reads "Billing: CC on File · Visa •••• 4242"; where the profile comes from (account default / this location), its terms and the card's nickname and expiry moved to the chip's hover text, and the location line under the switcher still prints them in full. Qualified in one respect: "(this location)" went from the chip too, for one rule - the switcher's own override badge still marks an overriding location. Not rendered in a browser.
- [x] **FB-028 — Add card: return the Stripe dialog to the original, plus a cardholder name field** (owner, in session, 2026-12-03, while PR #112 was open)
  - "The size and format was fine once I turned Link off. The compact one line version isn't working and also is not intuitive."
  > **Review (2026-12-03):** DONE — Pass 40c, on Pass 40's branch and PR (#112; roadmap C6.1c). This reverses item (1) of FB-024: the dialog mounts Stripe's **Payment Element** again (the stacked card number / expiry / CVC / country form), with Link and the wallets also asked off in code, and a required **Cardholder name** field of PestFlow's own above it. The name goes to Stripe as the card's billing name and is stored on the card (`payment_methods.cardholder_name`, nullable, 100 characters; cards saved earlier have none) and shown beside the card in Cards on file; it cannot be edited afterwards (remove and re-add the card). Kept from Pass 40b: the nickname, the decline banner and toast, the fields not being a form (the cause of the lost decline message), and the dialog scrolling inside the window. Why the one-line field "wasn't working" was not diagnosed - it is gone. **Not rendered in a browser** - the owner's check after a restart. The leftover `technicians` table on the second machine's dev database was dropped the same day at the owner's word.
  - **Owner's follow-up (in session, 2026-12-03):** turning Apple Pay / Google Pay off in code was not asked for; he prefers the Stripe dashboard to control it, and technicians will need tap to pay in the field. Acceptable as long as it does not affect that; note it for the mobile platform's field test. Decisions like this are to be run by him first.
  > **Review (2026-12-03):** ACCEPTED — the option stays on the Add card dialog only (it hides the office browser's own wallet buttons there; tap to pay in the field is a separate card-present flow, not built). Recorded for field testing in `PLAN_ROADMAP_V2.md`, "Note for field payments / the mobile platform" under the Pass 40c addendum, and in the Pass 41 handoff: no payment method is hidden or forced in code on any other form without asking.

- [x] **FB-010 — Widen modal viewport** (New Service)
  > **Review (2026-10-07):** DONE — Pass 36, `feature/phase-5-ui-hygiene` (roadmap C5.4, its last item). The New Service dialog is `max-w-2xl` - the width of the customer screen's Service Details dialog - instead of the component's default `max-w-lg`; the same dialog serves Edit Service, so both widened. Not rendered in a browser - please check the form on your screen after `npm run dev:full` restarts.
- [x] **FB-021 - Schedule board view changes** (owner, 2026-10-04, while PR #103 was open)
  - User shouldbe able to view a full day without scrolling, even in smallest interview view. The view port is currently very narrow, and could easily been widened for functionality.
  - Move non-static reporting modals to the bottom, or completely remove them. The prev/next, today, jump to date, window, etc buttons should not move. This makes the scheduler difficult to use. Do the same for the CLEAR SELECTION box, it should reside below the dispatch board, not on top.
  > **Review (2026-10-04):** DONE — Pass 31b, on Pass 31's branch and PR (#103, `feature/phase-4-dispatch-board-settings`; roadmap C4.5b). (1) The page uses the full browser width and, on the 1-day view, the slot columns share it with no minimum - a day fits without horizontal scrolling at every view interval, the 30-minute view included (its cards are narrow: compact padding, and the hover card still carries the full detail); a 3-day or week view keeps a 96 px floor per column and scrolls instead. (2) Nothing variable sits above the navigation row any more (prev / next, Today, Jump to Date, the viewport label and Window are directly under the title); the in-view figures (Jobs In View, Scheduled Revenue, Board Window and the per-technician cards) moved to the bottom of the page under "In view" - moved, not removed, so the numbers stay available; the selection box ("Scheduling selected service" / "Move / reassign selected appointment" with Clear Selection) sits directly below the board, above the pending queue. Not rendered in a browser - please check the 30-minute day on your screen.
- [x] **FB-018 — Support technician: duplicate the job on their schedule; prompt on a conflict** (owner, in session, 2026-10-03)
  > **Review (2026-10-03):** DONE — Pass 30b, `feature/phase-4-crew-schedule-review` (roadmap C4.4b). Qualified in one respect: the copy is a second card on the same visit (dashed, "Support", on the support technician's row of the board), not a duplicate appointment - a second appointment would duplicate the services and the invoice. Adding a support technician with an overlapping visit (lead or support) is a 409 prompt listing the visits; "Add anyway" confirms and is logged. Not covered: moving a visit later does not re-check its support technicians, and a lead placement is still not checked for a clash.
- [x] **FB-019 — Preferred technician: prompt when scheduling a different technician** (owner, in session, 2026-10-03)
  > **Review (2026-10-03):** DONE — Pass 30b (roadmap C4.4b). Any role confirms ("The customer prefers X" / "Schedule Y"); the confirmation is logged on the visit (`placement_preference_bypassed`). A manager's exclusion override counts as the approval, so an excluded-and-not-preferred technician prompts once. Support technicians are not asked. Related open item FB-014 (lock the technician / time on Appointment Details behind Reschedule) is untouched; if it lands, the sheet's reminder moves with the technician change.
