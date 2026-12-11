import { outboxEvents, type OutboxEvent } from "@shared/schema";
import { db } from "../../db";

export type OutboxPort = "payments" | "accounting" | "crm" | "inventory" | "email";

// Call inside the same db.transaction() as the domain change it's recording
// a side effect for, so the event can never be written without the change
// that caused it (or vice versa). The worker that drains PENDING rows is
// server/jobs/outbox-worker.ts (Pass 42, PLAN_ROADMAP_V2.md C6.2b); an event
// whose port + eventType has no handler registered there is marked FAILED.
//   idempotencyKey  the producer's key - unique per org, so the same key can
//                   never enqueue twice (a second insert throws 23505)
//   batchKey        groups the events one request enqueued
export async function recordOutboxEvent(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  input: { orgId: string; port: OutboxPort; eventType: string; payload: unknown; idempotencyKey?: string | null; batchKey?: string | null },
): Promise<OutboxEvent> {
  const [event] = await tx
    .insert(outboxEvents)
    .values({
      orgId: input.orgId,
      port: input.port,
      eventType: input.eventType,
      payload: input.payload,
      idempotencyKey: input.idempotencyKey ?? null,
      batchKey: input.batchKey ?? null,
    })
    .returning();

  return event;
}
