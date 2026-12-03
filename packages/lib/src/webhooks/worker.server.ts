/**
 * The webhook worker (ROADMAP.md F-17c), run by apps/backend/src/server.ts when
 * WEBHOOKS_WORKER=1, one pass at a time. Same shape as the WhatsApp dispatcher:
 *
 * 1. Rows left in `sending` for 5 minutes (the process died) go back to the
 *    queue. Receivers get the same delivery id, so a repeat is recognisable.
 * 2. Claim: due rows → `sending` with attempts + 1, FOR UPDATE SKIP LOCKED, at
 *    most 5 per webhook in a pass, so one dead address can't hold up the rest.
 * 3. The payload is built through the API's services, signed and posted. 2xx is
 *    delivered; anything else waits 1 m, 5 m, 30 m, 2 h, 12 h, 24 h, then fails.
 * 4. A webhook with only failures for 3 days is turned off.
 *
 * A result is written only while the row is still this claim's (status and
 * attempt number). Before migration 0198 a pass does nothing.
 */
import { and, db, eq, sql, storeWebhookEvents, storeWebhooks } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { AGENT_ALLOWED_SELLER_STATUSES } from "../agents/actor.lib";
import { buildWebhookData } from "./payload.server";
import type { WebhookSendResult, WebhookTransport } from "./send.server";
import {
  shouldTurnOff,
  WEBHOOK_MAX_ATTEMPTS,
  WEBHOOK_RETENTION_DAYS,
  webhookRetryDelay,
  type WebhookDeliveryType,
} from "./webhooks.lib";
import { isMissingWebhookTable, sendSignedWebhook, skipWaitingEvents } from "./webhooks.server";

export const WEBHOOK_BATCH = 50;
export const WEBHOOK_PER_WEBHOOK = 5;
export const WEBHOOK_CONCURRENCY = 10;
export const WEBHOOK_STALE_MINUTES = 5;
const PURGE_BATCH = 5_000;

export type WebhookPass = {
  /** False before 0198. */
  available: boolean;
  requeued: number;
  claimed: number;
  delivered: number;
  retried: number;
  failed: number;
  skipped: number;
};

export type ClaimedWebhookEvent = {
  id: string;
  webhook_id: string;
  seller_id: string;
  store_id: string;
  type: WebhookDeliveryType;
  resource_id: string | null;
  data: Record<string, unknown> | null;
  attempts: number;
  created_at: string;
  url: string;
  secret_encrypted: string;
  include_customer: boolean;
  store_deleted: boolean;
  seller_status: string | null;
};

const rowsOf = <T>(result: unknown): T[] => [...(result as Iterable<T>)];

/** Rows a dead process left in `sending`: back to the queue, or failed when that was the last try. */
export async function requeueStaleWebhookEvents(): Promise<number> {
  const rows = rowsOf<{ id: string }>(
    await db.execute(sql`
      UPDATE store_webhook_events
         SET status = CASE WHEN attempts >= ${WEBHOOK_MAX_ATTEMPTS} THEN 'failed' ELSE 'pending' END,
             next_attempt_at = now(), claimed_at = NULL, error = 'interrupted'
       WHERE status = 'sending' AND claimed_at < now() - make_interval(mins => ${WEBHOOK_STALE_MINUTES})
      RETURNING id
    `),
  );
  return rows.length;
}

export async function claimWebhookEvents(limit = WEBHOOK_BATCH): Promise<ClaimedWebhookEvent[]> {
  return rowsOf<ClaimedWebhookEvent>(
    await db.execute(sql`
      WITH due AS (
        SELECT x.id
          FROM store_webhooks w
         CROSS JOIN LATERAL (
           SELECT e.id, e.next_attempt_at
             FROM store_webhook_events e
            WHERE e.webhook_id = w.id AND e.status = 'pending' AND e.next_attempt_at <= now()
            ORDER BY e.next_attempt_at
            LIMIT ${WEBHOOK_PER_WEBHOOK}
            FOR UPDATE SKIP LOCKED
         ) x
         WHERE w.disabled_at IS NULL
         ORDER BY x.next_attempt_at
         LIMIT ${Math.max(1, Math.min(WEBHOOK_BATCH, Math.floor(limit)))}
      )
      UPDATE store_webhook_events e
         SET status = 'sending', claimed_at = now(), attempts = e.attempts + 1
        FROM due, store_webhooks w, stores s, sellers se
       WHERE e.id = due.id AND e.status = 'pending'
         AND w.id = e.webhook_id AND s.id = w.store_id AND se.id = w.seller_id
      RETURNING e.id, e.webhook_id, e.seller_id, e.store_id, e.type, e.resource_id, e.data, e.attempts, e.created_at,
                w.url, w.secret_encrypted, w.include_customer,
                s.deleted_at IS NOT NULL AS store_deleted, se.status AS seller_status
    `),
  );
}

type Outcome = "delivered" | "retried" | "failed" | "skipped";

/** The row, while it is still this claim's. */
const claimOf = (row: ClaimedWebhookEvent) =>
  and(eq(storeWebhookEvents.id, row.id), eq(storeWebhookEvents.status, "sending"), eq(storeWebhookEvents.attempts, row.attempts));

async function markSkipped(row: ClaimedWebhookEvent, reason: string): Promise<Outcome> {
  await db.update(storeWebhookEvents).set({ status: "skipped", claimedAt: null, error: reason }).where(claimOf(row));
  return "skipped";
}

/** Waits for the next try, or fails for good; a webhook turned off meanwhile waits for nothing. */
async function markFailed(row: ClaimedWebhookEvent, values: Partial<typeof storeWebhookEvents.$inferInsert>): Promise<Outcome> {
  const delay = webhookRetryDelay(row.attempts);
  await db
    .update(storeWebhookEvents)
    .set({
      ...values,
      claimedAt: null,
      lastAttemptAt: new Date().toISOString(),
      ...(delay === null
        ? { status: "failed" }
        : {
            status: sql`CASE WHEN EXISTS (SELECT 1 FROM store_webhooks w WHERE w.id = ${row.webhook_id} AND w.disabled_at IS NOT NULL) THEN 'skipped' ELSE 'pending' END`,
            nextAttemptAt: sql`now() + make_interval(secs => ${delay})`,
          }),
    })
    .where(claimOf(row));
  return delay === null ? "failed" : "retried";
}

async function recordOnWebhook(webhookId: string, result: WebhookSendResult): Promise<void> {
  const now = new Date();
  const at = now.toISOString();
  if (result.ok) {
    await db
      .update(storeWebhooks)
      .set({ lastAttemptAt: at, lastSuccessAt: at, lastStatus: result.status, lastError: null, failingSince: null })
      .where(eq(storeWebhooks.id, webhookId));
    return;
  }
  const [row] = await db
    .update(storeWebhooks)
    .set({ lastAttemptAt: at, lastStatus: result.status, lastError: result.error, failingSince: sql`coalesce(${storeWebhooks.failingSince}, ${at}::timestamptz)` })
    .where(eq(storeWebhooks.id, webhookId))
    .returning({ failingSince: storeWebhooks.failingSince });
  if (!row || !shouldTurnOff(row.failingSince, now)) return;
  const turnedOff = await db
    .update(storeWebhooks)
    .set({ disabledAt: at, disabledReason: "failures", updatedAt: at })
    // A success in between clears failing_since: then it stays on.
    .where(and(eq(storeWebhooks.id, webhookId), sql`${storeWebhooks.disabledAt} IS NULL`, sql`${storeWebhooks.failingSince} IS NOT NULL`))
    .returning({ id: storeWebhooks.id });
  if (turnedOff.length) await skipWaitingEvents(db, webhookId);
}

async function sendOne(row: ClaimedWebhookEvent, transport: WebhookTransport): Promise<Outcome> {
  if (row.store_deleted || !AGENT_ALLOWED_SELLER_STATUSES.has(row.seller_status ?? "pending")) return markSkipped(row, "store_unavailable");

  let result: WebhookSendResult;
  try {
    const data = await buildWebhookData({
      type: row.type,
      sellerId: row.seller_id,
      storeId: row.store_id,
      resourceId: row.resource_id,
      data: row.data,
      includeCustomer: row.include_customer,
    });
    if (!data) return await markSkipped(row, "not_found");
    result = await sendSignedWebhook(
      { id: row.webhook_id, storeId: row.store_id, url: row.url, secretEncrypted: row.secret_encrypted },
      { id: row.id, type: row.type, createdAt: new Date(row.created_at).toISOString(), storeId: row.store_id, data },
      transport,
    );
  } catch (error) {
    // Our side, not the receiver's: try again later, and don't count it against the webhook.
    logServerError("integration", "webhook payload failed", { deliveryId: row.id, type: row.type }, error);
    return markFailed(row, { error: "internal" });
  }

  const outcomeValues = { responseStatus: result.status, responseBody: result.body, error: result.error, durationMs: result.durationMs };
  let outcome: Outcome;
  if (result.ok) {
    const at = new Date().toISOString();
    await db
      .update(storeWebhookEvents)
      .set({ ...outcomeValues, status: "delivered", claimedAt: null, lastAttemptAt: at, deliveredAt: at })
      .where(claimOf(row));
    outcome = "delivered";
  } else {
    outcome = await markFailed(row, outcomeValues);
  }
  await recordOnWebhook(row.webhook_id, result);
  return outcome;
}

async function inPool<T>(items: readonly T[], size: number, run: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const lane = async () => {
    while (next < items.length) await run(items[next++]!);
  };
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, lane));
}

/** One pass. Never throws. */
export async function dispatchWebhookEvents(transport: WebhookTransport = {}): Promise<WebhookPass> {
  const pass: WebhookPass = { available: true, requeued: 0, claimed: 0, delivered: 0, retried: 0, failed: 0, skipped: 0 };
  try {
    pass.requeued = await requeueStaleWebhookEvents();
    const rows = await claimWebhookEvents();
    pass.claimed = rows.length;
    await inPool(rows, WEBHOOK_CONCURRENCY, async (row) => {
      try {
        pass[await sendOne(row, transport)] += 1;
      } catch (error) {
        // A database error after the claim: the row stays `sending` until it is requeued.
        logServerError("integration", "webhook delivery failed", { deliveryId: row.id }, error);
      }
    });
  } catch (error) {
    if (isMissingWebhookTable(error)) return { ...pass, available: false };
    logServerError("integration", "webhook pass failed", {}, error);
  }
  return pass;
}

/** Deletes deliveries older than 30 days, in batches. Never throws. */
export async function purgeOldWebhookEvents(): Promise<number> {
  let deleted = 0;
  try {
    for (;;) {
      const rows = rowsOf<{ id: string }>(
        await db.execute(sql`
          DELETE FROM store_webhook_events
           WHERE id IN (
             SELECT id FROM store_webhook_events
              WHERE created_at < now() - make_interval(days => ${WEBHOOK_RETENTION_DAYS}) AND status <> 'sending'
              ORDER BY created_at
              LIMIT ${PURGE_BATCH}
           )
          RETURNING id
        `),
      );
      deleted += rows.length;
      if (rows.length < PURGE_BATCH) return deleted;
    }
  } catch (error) {
    if (!isMissingWebhookTable(error)) logServerError("integration", "webhook purge failed", {}, error);
    return deleted;
  }
}
