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
- [x] **FB-002 — Widen viewport**
  - Currently requires horizontal scroll.
  > **Review (2026-10-07):** QUALIFIED — agreed in principle; not built in Pass 36, which touched this page for C5.4's links (the owner's word: build only FB-010). What exists today: the page is full width (`p-4 sm:p-6`, no max-width), the queue row is a five-column grid from `md` up (a `div[role=button]` since Pass 36), and the review modal is `sm:max-w-3xl` with vertical scroll only. Which element scrolls sideways has not been rendered by any session - the modal's billing table and the materials rows are the candidates - so the pass needs the surface named and your screen width. Roadmap: `PLAN_ROADMAP_V2.md` Phase 3 table, new row **C3.8**, unscheduled - you sequence it.
  > **Built in Pass 59** (`feature/phase-3-ticket-review`, 2026-12-27): the review window is as wide as the screen allows (up to 896 px), nothing in it is wider than it is, and its footer - the likely cause, eight buttons in a 768 px window - is one short row. Nobody has seen it on a screen yet: say if anything still scrolls, and at what width.
- [x] **FB-047 — Queue row: only the name and the location text should be links** (owner's field notes, 2026-12-26)
  - Today the name and location lines are clickable across the whole line. The clickable area should end where the text ends: the user must click the hyperlink text itself.
  > **Review (2026-12-26):** ACCEPTED — recorded, not built. Small and self-contained (the queue row's two link lines). Roadmap: `PLAN_ROADMAP_V2.md` Part C, "Owner's field notes of 2026-12-26", group A; it belongs with **C3.8** (FB-002) and FB-048 as one Ticket Review pass.
  > **Built in Pass 59** (`feature/phase-3-ticket-review`, 2026-12-27): the two links end with their text; the rest of the row opens the ticket.
- [x] **FB-048 — Ticket review modal: fewer footer buttons, and fit the content** (owner's field notes, 2026-12-26)
  - Too many buttons on the bottom. Remove the "Open location" button. Use icons where possible, with the detail on hover.
  - Make the modal adapt to the size of its content; today it forces a manual horizontal scroll.
  > **Review (2026-12-26):** QUALIFIED — recorded, not built. The second bullet names the surface FB-002's review asked for: it is the review MODAL that scrolls sideways. Open before building: which footer buttons become icons and which keep their words (Finalize and anything that moves money should keep a word - to be put to you as a numbered decision). Roadmap: Part C, "Owner's field notes of 2026-12-26", group A, with **C3.8**.
  > **Built in Pass 59** (`feature/phase-3-ticket-review`, 2026-12-27): "Open location" and "Close" are gone; open / download / email the report, Edit and Reopen are icons with hover text; Finalize keeps its word.

## Agreement Templates

- [ ] **FB-003 — Surcharge is not a configured initial charge**
  - Surcharge should not be strictly configured in agreement or service templates.
  - Template holds a simple boolean only: surcharge allowed, or not.
  - Applied at the technician's discretion based on unexpected or discovered conditions in the field.
- [ ] **FB-035 — "Force scheduling" checkbox on an agreement template** (owner's field notes, 2026-12-26)
  - Example: a 5-day trapping program forces all 5 trap checks to be scheduled.
  - Scheduling by hand: create all the visits as pending, tied to the agreement.
  - Auto-scheduling: check the scheduling parameters (time window, days of week, etc.) for availability for ALL the visits and schedule accordingly, with a dialog that lists at least 3 start dates meeting the criteria (5 sequential daily availabilities inside the constraints). The scheduler picks one; dates and times are visible - each option starts collapsed with its start date / time always showing.
  > **Review (2026-12-26):** QUALIFIED — recorded, not built. A large item in two parts that can ship separately: (1) the checkbox and "all visits created as pending, tied to the agreement"; (2) the availability search and its start-date dialog, which needs technician availability to be real first - time blocks (FB-037) and the scheduling constraints. Open: whether the visits must be consecutive days or follow the template's own cadence; one technician for the whole run or any available; what happens when fewer than 3 start dates exist. Roadmap: Part C, "Owner's field notes of 2026-12-26", group C.
- [ ] **FB-036 — Discount for multi-year agreements** (owner's field notes, 2026-12-26)
  > **Review (2026-12-26):** QUALIFIED — recorded, not built; the note is a heading only. Open: a percentage or a fixed amount; set on the template, on the agreement, or both; applied to every billing period or only up front; what a cancellation before the term ends does to a discount already given. Roadmap: Part C, "Owner's field notes of 2026-12-26", group B (Phase 9, agreements lifecycle).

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
- [ ] **FB-033 — Create an agreement's service directly from the Agreements tab** (owner's field notes, 2026-12-26)
  > **Review (2026-12-26):** QUALIFIED — recorded, not built. It overlaps FB-006 ("Schedule Now" next to "Next due", whose first state already creates a new service linked to the agreement): build the two as ONE pass. Open: whether a service made this way counts against the agreement's expected visits or is an extra. Roadmap: Part C, "Owner's field notes of 2026-12-26", group B.
- [ ] **FB-034 — Associate an existing service with an agreement** (owner's field notes, 2026-12-26)
  - Associate / assign an open service, or a closed one with manager approval.
  - When the agreement's default service (e.g. GPC) is being scheduled for that location as a stand-alone order, prompt the user to associate the order with the agreement.
  > **Review (2026-12-26):** QUALIFIED — recorded, not built. Open: what "closed" covers (a posted ticket, a finalized one, an invoiced one) - associating a visit that is already invoiced changes whose invoice it is and what the agreement has billed, so that case needs its own rule; which permission is "manager approval"; whether the prompt can be declined silently or is logged. Roadmap: Part C, "Owner's field notes of 2026-12-26", group B, with FB-006 and FB-033.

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

- [x] **FB-053 — Linear feet on termite work, with the requirement in Settings** (owner, in session, 2027-01-01)
  - "Linear feet is typically a more relavant measurement, as Sq ft only applies to pretreatments. ... Make sure a field exists for both measurents, but keep the requirement as an attributiom in settings for the user admin."
  > **Review (2027-01-01):** DONE — Pass 64, `feature/phase-3-termite-measurements` (roadmap C3.10). Both fields on every termite material but bait; each service type says which one its tickets ask for.

- [x] **FB-054 — Termite disclosure documents** (owner, in session, 2027-01-01)
  - "... along with tda compliant disclosure forms, including a graph, estimate, warranty and chemical details."
  - 2027-01-01: "Yes, add it to the MVP" (the form as one PDF to sign on paper).
  > **Review (2027-01-01, Pass 65):** ACCEPTED — the files it needs are built (`feature/phase-3-stored-files`); the form is Pass 66.
  > **Review (2027-01-01, Pass 66):** DONE — `feature/phase-3-termite-disclosure` (roadmap C3.11b): estimate, graph, warranty, chemical details, labels and the state's wording in one PDF to sign on paper. Emailing it and drawing the graph in PestFlow are for after MVP.
  > **Review (2027-01-01):** QUALIFIED — scoped, not built; the owner says whether it goes in MVP. Roadmap row C3.11 has the sizes. FB-017 (warranty information) belongs with it.

## Schedule Board

- [x] **FB-020 — Adjust time block to match visit duration**
  - The service/visit duration should be accurately reflected on the schedule board.
  - Adjust if duration is modified and apply conflict resolution prompt to this use case if a conflict exists.
  > **Review (2026-10-03):** QUALIFIED — agreed; not built in Pass 31. Today a card sits in its start slot and prints "N min"; spanning the slots the visit covers needs the minute-based slots Pass 31 (roadmap C4.5) just built, so it is its own rendering pass. Two qualifications: the span should be the planned window Pass 30b defined (the stored end, else the representative service's duration, else 60 minutes - `plannedWindow`), and the conflict prompt on a duration change is the lead-visit clash check Pass 30b noted as not built (today only a support add is checked). Roadmap: `PLAN_ROADMAP_V2.md` Phase 4 table, new row **C4.6**, unscheduled - the owner sequences it against Phase 5 (the next pass in phase order is Pass 32, C5.1a).
  > **Review (2026-12-31):** DONE — Pass 63, `feature/phase-4-visit-length-and-clash` (roadmap C4.6). A card covers the slots its visit takes, and placing, moving, reassigning or lengthening a visit onto booked time asks first. Not seen in a real browser.
- [ ] **FB-037 — Technician time blocks on the dispatch board** (owner's field notes, 2026-12-26)
  - Add a time block feature to the dispatch board.
  - Allow recurring blocks by day of week, day of month, etc.
  - Blocks are independent but linked: the user can change or remove a single block, or "all blocks in the sequence", and is asked which when changing one.
  > **Review (2026-12-26):** ACCEPTED — recorded, not built. Not FB-020 (that is a visit's card spanning its duration). Open: whether a block refuses a placement or only warns (the conflict prompt of Pass 30b is the model); who may add one (the office only, or a technician for themselves); "this and following" as a third choice beside "this one" and "all". Roadmap: Part C, "Owner's field notes of 2026-12-26", group B (Phase 4); FB-035's availability search depends on it.
- [ ] **FB-038 — Map view of a technician's workday** (owner's field notes, 2026-12-26)
  - The technician's home and their jobs (generated and scheduled) on a map.
  > **Review (2026-12-26):** QUALIFIED — recorded, not built. It needs two things that do not exist: a home / starting address on a user (FB022, roadmap **C5.9b**) and coordinates on a location (no latitude / longitude column today; "Confirm Address", FB-043, is where they would come from). A map also means a map vendor - its cost and key are yours to choose, put to you first. Roadmap: Part C, "Owner's field notes of 2026-12-26", group C (Phase 9, beside Smart Schedule).
- [ ] **FB-039 — Route mapping** (owner's field notes, 2026-12-26)
  > **Review (2026-12-26):** QUALIFIED — recorded, not built; the note is a heading only. Read as: a technician's day drawn as a route in visit order (and later re-ordered for drive time). The roadmap already holds Smart Schedule / route optimization in Phase 9 with its prerequisites (coordinates on locations, technician skills, time windows, zones); this is its first visible step and follows FB-038. Roadmap: Part C, "Owner's field notes of 2026-12-26", group C.

## Users

- [x] **FB-052 — A technician sees what a customer owes, by a toggle** (owner, 2026-12-31)
  - "I may push back here on the tech not seeing customer balances. This should probably be a toggle in settings."
  > **Review (2026-12-31):** DONE — Pass 61, `feature/phase-5-technician-balances`. Settings → Roles has "View customer balances", ticked for Technician. It shows the balance on the customer and on the visit's Appointment Details, and opens no invoice, payment or report. Reverses decision 4 of Pass 57 as far as balances go. Found on the way: that list had no box for the four permissions of Pass 57; it has now. Not seen in a real browser.

- [ ] **FB022 - Create/Edit Users**
  - User profiles should be editable (role gated)
  - Create new user (role gated)
  - User profiles should include personal and professional information
    - License # (technician) that is referenced automatically on service tickets; Home/starting address (all roles) ; other pertinent information
  > **Review (2026-10-08):** QUALIFIED — most of this exists since Pass 38 (PR #110, merged the day this was written): Settings → Users and technicians has Add / Edit for one person (name, email, phone, role, login status, the technician block) behind Manage Settings (`POST /api/users`, `PATCH /api/users/:id`), and the license number (`users.licenseId`) is copied onto every ticket the technician posts (the ticket's name / license snapshot, printed on the service report). Not built: a home / starting address on users (no column today; it is also Smart Schedule's prerequisite), and the login itself - a created user has no password until the invite / set-password flow lands. Both are roadmap **C5.9** (`PLAN_ROADMAP_V2.md` Phase 5 table), which now names the address; "other pertinent information" needs the fields named before it can be built. Not built in Pass 39 (C5.8, this session - a hygiene pass).
  > **Review (2026-12-24, Pass 56):** ACCEPTED, the login half DONE — `feature/phase-5-password-and-invites` (roadmap C5.9): a user you add gets an invite and picks their own password; Reset password, Forgot password? and Change password exist. The home / starting address is still open, now on roadmap **C5.9b**, unscheduled (Smart Schedule's prerequisite, not MVP).

## Refunds

- [ ] **FB-040 — A hierarchy for refund approval** (owner's field notes, 2026-12-26)
  - Example: an office manager submits a refund for approval by the right leader or division (GM, finance, AR, etc.).
  - A permission to REQUEST a refund, separate from the permission to APPROVE one; the admin configures it per user / role.
  > **Review (2026-12-26):** QUALIFIED — recorded, not built. Today there is one permission, Refund payment (`REFUND_PAYMENT`), and a refund happens the moment it is entered. This adds a requested refund that moves no money until approved - a new state, a second permission, a place where approvers see what waits (the opportunities / alerts list is the candidate; **C4.8**, a group as an assignee, is how "the AR department" would receive it). Open: whether a threshold lets small refunds skip approval; whether the requester may approve their own; what a rejection records. Roadmap: Part C, "Owner's field notes of 2026-12-26", group B (Phase 6, with C4.8).

## Location

- [x] **FB-041 — Construction type on a location: slab / pier & beam / partial** (owner's field notes, 2026-12-26)
  - A choice in the location's settings, used by the pricing calculator, reporting metrics, etc.
  > **Review (2026-12-26):** ACCEPTED — recorded, not built. One nullable field on the location and its form; nothing reads it until the pricing calculator or a report does. Open: one choice of three or more values later (crawl space, basement); blank allowed. Roadmap: Part C, "Owner's field notes of 2026-12-26", group A.
  > **Built in Pass 59** (`feature/phase-3-ticket-review`, 2026-12-27): slab, pier & beam, partial or not recorded, on both location forms and the location's facts line. Nothing reads it yet.
- [ ] **FB-042 — Square-footage look-up from an appraisal district or a data broker** (owner's field notes, 2026-12-26)
  - TAD or a similar source (a Zillow API; preferably another free option). Verify costs.
  > **Review (2026-12-26):** QUALIFIED — recorded, not built, and the first step is research, not code: which sources cover your service area, what each costs and what its terms allow (a county appraisal district covers one county; a national broker is paid per look-up). The location already has a square-footage field typed by hand. Nothing is chosen or signed up for without you. Roadmap: Part C, "Owner's field notes of 2026-12-26", group C - a research task first, then a vendor behind a port like payments and email.
- [ ] **FB-043 — "Confirm Address" button** (owner's field notes, 2026-12-26)
  - Automatic, or a prompt, when a location is created or edited?
  > **Review (2026-12-26):** QUALIFIED — recorded, not built. My recommendation for your open question: a prompt on create and on an address edit ("We found: ... Use this / Keep mine"), never a silent rewrite, plus the button for a location that already exists. It needs an address-validation vendor (cost and key yours to choose) and is the natural place to store coordinates for FB-038 / FB-039. Roadmap: Part C, "Owner's field notes of 2026-12-26", group C.

## Customers and Invoices lists

- [ ] **FB-044 — A card icon on a customer with a card on file** (owner's field notes, 2026-12-26)
  - On the Customers screen, an invoice's line on the Invoices screen, etc.
  > **Review (2026-12-26):** ACCEPTED — recorded, not built. Read "CC" as credit card (a card on file), not an email copy. Open: whether the icon means "any card on file on the account" or "this invoice would be charged to a card" (on an invoice line the second is the useful one), and whether an expired card shows differently. Roadmap: Part C, "Owner's field notes of 2026-12-26", group A.

## Material Settings

- [x] **FB-045 — "Consumable" checkbox on a material** (owner's field notes, 2026-12-26)
  - Is the material able / expected to be retrieved? Live traps, snap traps, tin cats, etc. are not consumable.
  - On by default (consumable).
  > **Review (2026-12-26):** ACCEPTED — recorded, not built. One boolean on the material and its settings form, default on. By itself it changes nothing; what it is for comes after - a list of equipment left at a location and still to be retrieved (it pairs with FB-035's trap checks). That list is its own item when you want it. Roadmap: Part C, "Owner's field notes of 2026-12-26", group A.
  > **Built in Pass 59** (`feature/phase-3-ticket-review`, 2026-12-27): a box on the material's form, on by default. The list of equipment still out is a later item.

## Compensation

- [ ] **FB-046 — Custom commission rules for technicians / users** (owner's field notes, 2026-12-26)
  - By service: a commission rate %; paid upon (collection, signature, etc.); recurring (yes / no - pays commission on future services / invoices of a specific agreement).
  > **Review (2026-12-26):** ACCEPTED — recorded, not built. This is Phase 7 (the compensation engine: plans, components, earnings with the rate snapshotted per earning); your three fields are a component's shape - what it is keyed on (the service), its rate, its trigger (collected / signed), and whether it recurs on an agreement's later invoices. Added to the Phase 7 notes so the plan doc starts from it. Roadmap: `PLAN_ROADMAP_V2.md` Phase 7, and Part C, "Owner's field notes of 2026-12-26", group C.

## Contacts

- [ ] **FB-049 — A salutation field on the contact card; more placeholder pills** (owner's field notes, 2026-12-26)
  > **Review (2026-12-26):** QUALIFIED — recorded, not built. Read as: a salutation on a contact (Mr. / Ms. / Dr., or free text), and more placeholders offered as chips in the invoice email's wording (Pass 54 has six: customer name, invoice number, total, balance, due date, company name) - the salutation among them. Open: which other placeholders you want (first name, last name, service address, technician?); a fixed list or free text for the salutation; what prints when a contact has none. Roadmap: Part C, "Owner's field notes of 2026-12-26", group A.

## Reporting

- [ ] **FB-050 — Audit report ledger** (owner's field notes, 2026-12-26)
  > **Review (2026-12-26):** QUALIFIED — recorded, not built; the note is a heading only and I have not guessed further. Two readings: (a) a screen over the audit log - every recorded change, filtered by date, user, action and record, exportable; or (b) a financial audit ledger - every payment, refund, credit and adjustment in order with who and when. The audit rows for both exist (History shows them per record; "Recent settings changes" per setting); what is missing is one place to search across them. Tell me which, when it comes up. Roadmap: Part C, "Owner's field notes of 2026-12-26", group C.

## Organization

- [ ] **FB-051 — Multi-branch** (owner's field notes, 2026-12-26)
  > **Review (2026-12-26):** QUALIFIED — recorded, not built; the note is a heading only. The largest item here: a branch on customers / locations, users, technicians, the dispatch board, invoice numbering, settings (each `app_settings` row is one per organization today), tax and reporting, and who may see across branches. It should graduate to its own plan doc before any code, and the earlier it is decided the cheaper it is - every settings pass since Pass 31 has assumed one organization. Roadmap: Part C, "Owner's field notes of 2026-12-26", group C.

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
