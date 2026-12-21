import { sql } from "drizzle-orm";
import { db } from "../db";
import { CHARGE_INVOICE_EVENT_TYPE, type ChargeInvoiceJobPayload } from "@shared/auto-charge";
import { EMAIL_OUTBOX_PORT, EMAIL_SEND_EVENT_TYPE, type SendEmailJobPayload } from "@shared/email";
import { createOrgScopedStorage } from "../storage";

// Pass 42 (PLAN_ROADMAP_V2.md C6.2b; PLAN_BILLING_V1.md §0.4): the outbox
// worker. It drains outbox_events in this process - one event at a time,
// oldest first - and records what each handler answered.
//
//   claim     PENDING rows whose available_at has come (and PROCESSING rows
//             whose lock is stale - the process that claimed them died), by
//             UPDATE ... FOR UPDATE SKIP LOCKED, so two server processes on
//             one database never work the same event.
//   handled   the handler returned: status SENT, `result` = its answer. For a
//             card charge that covers a capture, a decline and a rule refusal
//             alike - each is a final answer.
//   threw     something worth trying again (the database, an unexpected
//             fault): back to PENDING with a growing delay, until
//             OUTBOX_MAX_ATTEMPTS, then FAILED with the last error.
//
// A handler must be safe to run twice for one event (a crash between the
// work and the SENT stamp replays it): the card charge is, because its
// request key is the event's id (storage.runChargeInvoiceJob).
//
// Overlap: one drain at a time per process (`draining`); a tick or a kick
// that arrives while one runs asks for another pass instead of starting a
// second.

export const OUTBOX_MAX_ATTEMPTS = 5;
const TICK_MS = 5_000;
const CLAIM_SIZE = 10;
const STALE_LOCK_MINUTES = 10;

interface ClaimedEvent {
  id: string;
  org_id: string;
  port: string;
  event_type: string;
  payload: unknown;
  attempts: number;
}

type OutboxHandler = (event: ClaimedEvent) => Promise<unknown>;

const handlers = new Map<string, OutboxHandler>([
  [
    `payments:${CHARGE_INVOICE_EVENT_TYPE}`,
    (event) => createOrgScopedStorage(event.org_id).runChargeInvoiceJob(event.id, event.payload as ChargeInvoiceJobPayload),
  ],
  // Pass 46 (C6.3): one email message. The handler is told when this is the
  // job's last attempt, so a message whose send keeps failing is given its
  // FAILED answer (and its History row) instead of being left QUEUED behind a
  // dead job. A retry cannot send twice: the vendor's request key is the
  // message's id.
  [
    `${EMAIL_OUTBOX_PORT}:${EMAIL_SEND_EVENT_TYPE}`,
    (event) => createOrgScopedStorage(event.org_id).runSendEmailJob(event.payload as SendEmailJobPayload, event.attempts >= OUTBOX_MAX_ATTEMPTS),
  ],
]);

async function claim(): Promise<ClaimedEvent[]> {
  const result = await db.execute(sql`
    UPDATE outbox_events
    SET status = 'PROCESSING', locked_at = now(), attempts = attempts + 1
    WHERE id IN (
      SELECT id FROM outbox_events
      WHERE attempts < ${OUTBOX_MAX_ATTEMPTS}
        AND (
          (status = 'PENDING' AND available_at <= now())
          OR (status = 'PROCESSING' AND locked_at < now() - make_interval(mins => ${STALE_LOCK_MINUTES}))
        )
      ORDER BY created_at, id
      LIMIT ${CLAIM_SIZE}
      FOR UPDATE SKIP LOCKED
    )
    RETURNING id, org_id, port, event_type, payload, attempts
  `);
  return result.rows as unknown as ClaimedEvent[];
}

// Pass 52 (PLAN_ROADMAP_V2.md C6.3d, decision 5c): email jobs are spaced, so
// a night or a button that queues several hundred messages stays under the
// vendor's requests-per-second limit instead of spending retries on its
// refusals - 300 messages take about three minutes. A constant, not a
// setting; a card charge is never slowed. A rate-limit answer that still
// comes is a retry like any other fault.
const EMAIL_MIN_GAP_MS = 600;
let lastEmailStartedAt = 0;

async function paceEmail(): Promise<void> {
  const wait = lastEmailStartedAt + EMAIL_MIN_GAP_MS - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastEmailStartedAt = Date.now();
}

async function processOne(event: ClaimedEvent): Promise<void> {
  const handler = handlers.get(`${event.port}:${event.event_type}`);
  if (!handler) {
    await db.execute(sql`
      UPDATE outbox_events
      SET status = 'FAILED', locked_at = NULL, processed_at = now(), last_error = ${`No handler is registered for ${event.port}:${event.event_type}`}
      WHERE id = ${event.id}
    `);
    return;
  }
  try {
    if (event.port === EMAIL_OUTBOX_PORT) await paceEmail();
    const answer = await handler(event);
    await db.execute(sql`
      UPDATE outbox_events
      SET status = 'SENT', locked_at = NULL, processed_at = now(), last_error = NULL, result = ${JSON.stringify(answer ?? null)}::jsonb
      WHERE id = ${event.id}
    `);
  } catch (error) {
    const message = (error instanceof Error ? error.message : String(error)).slice(0, 500);
    if (event.attempts >= OUTBOX_MAX_ATTEMPTS) {
      await db.execute(sql`
        UPDATE outbox_events
        SET status = 'FAILED', locked_at = NULL, processed_at = now(), last_error = ${message}
        WHERE id = ${event.id}
      `);
      console.error(`[outbox-worker] ${event.port}:${event.event_type} ${event.id} failed after ${event.attempts} attempts: ${message}`);
    } else {
      // 30 s, 2 min, 4.5 min, 8 min.
      const delaySeconds = event.attempts * event.attempts * 30;
      await db.execute(sql`
        UPDATE outbox_events
        SET status = 'PENDING', locked_at = NULL, last_error = ${message}, available_at = now() + make_interval(secs => ${delaySeconds})
        WHERE id = ${event.id}
      `);
    }
  }
}

// A claimed event whose process died on its last allowed attempt is never
// claimed again (attempts is at the limit); give it its FAILED answer.
async function failExhausted(): Promise<void> {
  await db.execute(sql`
    UPDATE outbox_events
    SET status = 'FAILED', locked_at = NULL, processed_at = now(), last_error = COALESCE(last_error, 'The worker stopped while handling this event')
    WHERE status = 'PROCESSING' AND attempts >= ${OUTBOX_MAX_ATTEMPTS} AND locked_at < now() - make_interval(mins => ${STALE_LOCK_MINUTES})
  `);
}

let draining = false;
let drainAgain = false;

/** Work every event that is due. Returns how many were handled; 0 at once when a drain is already running (it is asked to make another pass). */
export async function drainOutbox(): Promise<number> {
  if (draining) {
    drainAgain = true;
    return 0;
  }
  draining = true;
  let handled = 0;
  try {
    do {
      drainAgain = false;
      for (;;) {
        const claimed = await claim();
        if (!claimed.length) break;
        for (const event of claimed) {
          await processOne(event);
          handled += 1;
        }
      }
    } while (drainAgain);
    await failExhausted();
  } finally {
    draining = false;
  }
  return handled;
}

/** Start a drain now, without waiting for the next tick - called right after a request enqueues events. */
export function kickOutboxWorker(): void {
  setImmediate(() => {
    drainOutbox().catch((error) => console.error("[outbox-worker] drain failed:", error));
  });
}

/** The process's one poller. Silent unless something goes wrong. */
export function startOutboxWorker(): void {
  setInterval(() => {
    drainOutbox().catch((error) => console.error("[outbox-worker] drain failed:", error));
  }, TICK_MS);
}
