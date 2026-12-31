# PestFlow Agent Working Agreement

Applies to any coding agent working on this repo — Claude Code, Codex, or otherwise. Tool-specific
entry points (`CLAUDE.md`, etc.) point here rather than duplicating these rules.

## Working agreement (do not deviate)

- Execute ONE pass per session. A pass = one branch from the current plan doc
  (see CURRENT_FOCUS.md). Complete its verification steps, push the branch,
  **open its pull request** (owner, 2026-09-24: `gh pr create` against `main` with the pass's
  summary as the body; when `gh` is not authenticated on the machine, say so and put the PR
  title, body and compare link in the final message for the owner to open), then STOP. Never
  begin the next pass in the same session.
- Never run parallel write-agents on the same branch. Read-only Explore
  subagents may run freely.
- Every pass ends with: npm run check, double-boot (bootstrap idempotency),
  and the pass's smoke test, BEFORE the branch is pushed.
- Every pass ends by writing the **handoff prompt for the next pass** (owner, 2026-09-23): the
  owner's start-of-session message, in full - the pass and its roadmap row, the branch name and
  the merge to confirm on main, the recorded decisions and any open flag, the ground truth with
  file:line citations, what to build and what not to touch, the environment and verification
  steps, and this agreement's closing lines ("one pass, one branch, open the PR, merge it once its
  checks pass"). It goes in two places: replacing the "Handoff prompt
  for the next session" section at the end of `CURRENT_FOCUS.md`, in the same PR as the code, and
  as the last thing in the session's final message. The owner pastes it to start the next session.
- The agent opens the PR and merges it once the pass's checks have passed (owner, 2026-12-27: "You merge them"), with a merge
  commit, never by pushing to main. A PR with a failed check, a comment nobody answered or a step under "Still ask first" waits
  for the owner.

## Who decides (owner, 2026-12-24)

The owner wants the app at MVP sooner and no longer wants to validate every decision. In the owner's words: "let's remove
some of the friction of me needing to validate every decision.. By now CC should have an idea of how my decision are made,
so have it do it's best." So:

- **Decide, build, then list.** Make the pass's product and design decisions yourself and do not send numbered questions
  before writing code. This replaces the earlier rule (every handoff prompt up to Pass 55's).
- **Decide the way the owner has decided.** Go by the recorded answers first (`PLAN_ROADMAP_V2.md` Part E,
  `PLAN_BILLING_V1_1.md`, `OWNER_FEEDBACK.md`). Where none fits, take the option that keeps the screen simple, stays off until
  someone turns it on, and can be changed later.
- **List every choice in the PR**, numbered and one line each, so the owner can change any of them afterwards; record them
  in the roadmap's Part E as made by the session. A choice the owner changes later becomes a recorded answer.
- **Pick the next row yourself** when none is scheduled: what stands between the app and MVP comes before polish
  (`CURRENT_FOCUS.md`, "The way to MVP").
- **Still ask first** about: anything that spends money, or sends to or charges a real customer; deleting or rewriting stored
  customer or money records beyond the pass's own migration; reversing something the owner decided; overriding a vendor's
  dashboard setting in code.
- Merging: the owner merged until 2026-12-27; since then the session merges its own PR once its checks pass. Never push to main.

## Keeping docs current

`CURRENT_FOCUS.md` is updated at the end of every pass — mark the finished branch's status, state
what's next, and replace its handoff prompt with the next pass's. A plan doc that isn't updated after
the pass it described just shipped is worse than no plan doc: the next session will trust it and be
wrong. If a pass changes the domain model in a way
`CANONICAL_DOMAIN_RULES_V1.md` no longer reflects, or changes the stack/layout in a way `PROJECT_MAP.md`
no longer reflects, update those too, in the same PR as the code change — not as a follow-up.

## Canonical architecture rules

1. Location is the canonical customer record.
2. Account is a lightweight grouping context, not a competing rich CRM object.
3. Primary location is the customer identity in the UI.
4. Operational work happens at the location level.
5. Account-level data must survive primary-location changes.
6. Contacts are location-scoped.
7. Flags and Holds are separate concepts.
8. Billing defaults flow from account/primary-location context with location override support.
9. Creating a customer should feel like adding a location.
10. The model must support carefully transferring a location to another account/group later.

(Full detail, including the Service/Appointment/ServiceRecord/Invoice/Payment entity model, lives in
`CANONICAL_DOMAIN_RULES_V1.md` — this is the short version, restated here so it's visible without a
second file open.)

## Development behavior rules

1. Do not freestyle the domain model.
2. Do not introduce parallel abstractions that compete with canonical Location ownership.
3. Prefer additive, migration-safe refactors over destructive rewrites.
4. Keep transitional compatibility code clearly marked.
5. Remove or disable fake UI instead of leaving demo controls in place.
6. Never add a visible button, tab, modal, card, or widget that is dead or misleading. If a control
   isn't functional yet: remove it, disable it clearly, or label it truthfully as coming later.
7. Do not broaden scope within a task.
8. Do not silently redesign the product.
9. If architecture and UI conflict, fix the architecture first unless explicitly told otherwise.
10. Reuse existing helpers before writing new ones (e.g. `getLinkedServicesForAppointmentTx()` for any
    appointment↔services rollup — do not build a parallel join).

## Required task summary format

For any non-trivial task, state:
1. what changed
2. files changed
3. migration/backfill logic, if any
4. assumptions / edge cases
5. known follow-up work

## Definition of done

A task is not done unless:
- code compiles (`npm run check`)
- affected flows are functional (boot the server twice, exercise the change live — not just typecheck)
- dead/demo UI introduced by the task is not left behind
- changed files are listed
- known follow-up work is stated honestly
- the decisions the session made are listed in the PR and in the roadmap's Part E
- the handoff prompt for the next pass is written, in `CURRENT_FOCUS.md` and in the final message
- the branch is pushed and its PR is open (or, when `gh` cannot authenticate, the PR title, body
  and compare link are in the final message for the owner to open)
