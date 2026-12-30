/**
 * A store's webhooks (ROADMAP.md F-17c): create, list, turn on and off, delete,
 * test, recent deliveries and "send again". Used by the dashboard and the REST
 * API. Server only, never cached. Every query is scoped by the seller and the
 * store in SQL (CLAUDE.md rule 5). Before migration 0198 every function
 * answers `not_available`.
 *
 * The signing secret is returned once, by `createWebhook`; stored encrypted.
 */
import { randomUUID } from "node:crypto";
import { agentGrants, and, db, desc, eq, isNull, sql, stores, storeWebhookEvents, storeWebhooks } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { isUuid } from "../agents/oauth.server";
import { sellerPlanAllows } from "../billing/plan-access.server";
import { decryptCredentials, encryptCredentials, IntegrationCryptoError } from "../integrations/crypto.server";
import type { IntegrationProvider } from "../integrations/registry";
import { checkWebhookUrl, postWebhook, type WebhookSendResult, type WebhookTransport } from "./send.server";
import { generateWebhookSecret, signWebhookBody } from "./signature.lib";
import {
  createWebhookSchema,
  type CreateWebhookInput,
  MAX_WEBHOOKS_PER_STORE,
  WEBHOOK_TEST_EVENT,
  WEBHOOK_TESTS_PER_MINUTE,
  type WebhookDelivery,
  type WebhookEvent,
  type WebhookPayload,
  type WebhookSendErrorCode,
  type WebhookSummary,
  type WebhookUrlProblem,
} from "./webhooks.lib";

export type WebhookOwner = { sellerId: string; storeId: string };

export type WebhookErrorCode =
  /** Migration 0198 isn't applied, or the server has no INTEGRATIONS_ENCRYPTION_KEY. */
  | "not_available"
  | "not_found"
  | "invalid_input"
  | "invalid_url"
  | "limit_reached"
  | "rate_limited"
  /** "Send again" on a webhook that is off. */
  | "webhook_off"
  /** "Send again" while it is being sent. */
  | "in_progress"
  /** The owner's plan has no webhooks (F-204). Listing, turning off and deleting work on every plan. */
  | "plan_required";

export type WebhookResult<T> =
  | { success: true; data: T }
  /** `problem` comes with `invalid_url`. */
  | { success: false; error: WebhookErrorCode; problem?: WebhookUrlProblem };

const fail = (error: WebhookErrorCode, problem?: WebhookUrlProblem) => ({ success: false as const, error, ...(problem && { problem }) });

/** Postgres `undefined_table`: 0198 isn't applied yet. */
export function isMissingWebhookTable(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } };
  return (e?.cause?.code ?? e?.code) === "42P01";
}

async function available<T>(run: () => Promise<WebhookResult<T>>): Promise<WebhookResult<T>> {
  try {
    return await run();
  } catch (error) {
    if (isMissingWebhookTable(error)) return fail("not_available");
    if (error instanceof IntegrationCryptoError && (error.code === "missing_key" || error.code === "invalid_key")) {
      logServerError("integration", "webhooks need INTEGRATIONS_ENCRYPTION_KEY", {}, error);
      return fail("not_available");
    }
    throw error;
  }
}

/**
 * The integrations' AES-256-GCM helper, bound to the store and this webhook: a
 * secret copied to another row doesn't decrypt. The provider is only part of
 * the authenticated text, so `webhook:<id>` can't meet a real provider's.
 */
const bindingOf = (storeId: string, webhookId: string) => ({ storeId, provider: `webhook:${webhookId}` as IntegrationProvider });

export function encryptWebhookSecret(secret: string, storeId: string, webhookId: string): string {
  return encryptCredentials({ secret }, bindingOf(storeId, webhookId));
}

export function decryptWebhookSecret(encrypted: string, storeId: string, webhookId: string): string {
  return decryptCredentials<{ secret: string }>(encrypted, bindingOf(storeId, webhookId)).secret;
}

const toIso = (value: string | null) => (value ? new Date(value).toISOString() : null);

type WebhookRow = typeof storeWebhooks.$inferSelect;

function toSummary(row: Omit<WebhookRow, "secretEncrypted" | "sellerId" | "storeId" | "createdBy" | "createdGrantId" | "updatedAt">): WebhookSummary {
  return {
    id: row.id,
    url: row.url,
    events: row.events as WebhookEvent[],
    includeCustomer: row.includeCustomer,
    enabled: row.disabledAt === null,
    disabledReason: row.disabledReason as WebhookSummary["disabledReason"],
    disabledAt: toIso(row.disabledAt),
    failingSince: toIso(row.failingSince),
    lastAttemptAt: toIso(row.lastAttemptAt),
    lastSuccessAt: toIso(row.lastSuccessAt),
    lastStatus: row.lastStatus,
    lastError: row.lastError as WebhookSendErrorCode | null,
    createdAt: toIso(row.createdAt)!,
  };
}

/** Every column but the secret. */
const summaryColumns = {
  id: storeWebhooks.id,
  url: storeWebhooks.url,
  events: storeWebhooks.events,
  includeCustomer: storeWebhooks.includeCustomer,
  createdAt: storeWebhooks.createdAt,
  disabledAt: storeWebhooks.disabledAt,
  disabledReason: storeWebhooks.disabledReason,
  failingSince: storeWebhooks.failingSince,
  lastAttemptAt: storeWebhooks.lastAttemptAt,
  lastSuccessAt: storeWebhooks.lastSuccessAt,
  lastStatus: storeWebhooks.lastStatus,
  lastError: storeWebhooks.lastError,
};

const ownedBy = ({ sellerId, storeId }: WebhookOwner) => and(eq(storeWebhooks.sellerId, sellerId), eq(storeWebhooks.storeId, storeId));
const validOwner = (owner: WebhookOwner) => isUuid(owner.sellerId) && isUuid(owner.storeId);

export async function listWebhooks(owner: WebhookOwner): Promise<WebhookResult<WebhookSummary[]>> {
  if (!validOwner(owner)) return fail("not_found");
  return available(async () => {
    const rows = await db.select(summaryColumns).from(storeWebhooks).where(ownedBy(owner)).orderBy(storeWebhooks.createdAt);
    return { success: true, data: rows.map(toSummary) };
  });
}

export async function getWebhook(owner: WebhookOwner, webhookId: string): Promise<WebhookResult<WebhookSummary>> {
  if (!validOwner(owner) || !isUuid(webhookId)) return fail("not_found");
  return available(async () => {
    const [row] = await db.select(summaryColumns).from(storeWebhooks).where(and(ownedBy(owner), eq(storeWebhooks.id, webhookId))).limit(1);
    return row ? { success: true, data: toSummary(row) } : fail("not_found");
  });
}

/**
 * Adds a webhook. `secret` is returned here once and never again. `grantId` is
 * the API key's grant when a key makes it: the webhook goes off when the key is
 * stopped.
 */
export async function createWebhook(
  owner: WebhookOwner & { userId: string | null; grantId?: string | null },
  rawInput: CreateWebhookInput,
  transport: WebhookTransport = {},
): Promise<WebhookResult<{ webhook: WebhookSummary; secret: string }>> {
  if (!validOwner(owner)) return fail("not_found");
  const parsed = createWebhookSchema.safeParse(rawInput);
  if (!parsed.success) return fail("invalid_input");
  const input = parsed.data;

  return available(async () => {
    if (!(await sellerPlanAllows(db, owner.sellerId, "developerApi"))) return fail("plan_required");
    // Before DNS, so a full or unavailable store answers at once.
    const [existing] = await db.select({ n: sql<number>`count(*)::int` }).from(storeWebhooks).where(ownedBy(owner));
    if ((existing?.n ?? 0) >= MAX_WEBHOOKS_PER_STORE) return fail("limit_reached");
    const checked = await checkWebhookUrl(input.url, transport);
    if (!checked.ok) return fail("invalid_url", checked.problem);

    const id = randomUUID();
    const secret = generateWebhookSecret();
    const secretEncrypted = encryptWebhookSecret(secret, owner.storeId, id);
    return db.transaction(async (tx): Promise<WebhookResult<{ webhook: WebhookSummary; secret: string }>> => {
      // One at a time per store, so two requests can't pass the limit together.
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`store_webhooks:${owner.storeId}`}, 0))`);
      const [store] = await tx
        .select({ id: stores.id })
        .from(stores)
        .where(and(eq(stores.id, owner.storeId), eq(stores.sellerId, owner.sellerId), isNull(stores.deletedAt)))
        .limit(1);
      if (!store) return fail("not_found");
      if (owner.grantId) {
        // Held until the insert: a key stopped at this moment takes the webhook with it, or it isn't made.
        const [grant] = await tx
          .select({ id: agentGrants.id })
          .from(agentGrants)
          .where(and(eq(agentGrants.id, owner.grantId), eq(agentGrants.sellerId, owner.sellerId), isNull(agentGrants.revokedAt)))
          .limit(1)
          .for("share");
        if (!grant) return fail("not_found");
      }
      const [counted] = await tx.select({ n: sql<number>`count(*)::int` }).from(storeWebhooks).where(ownedBy(owner));
      if ((counted?.n ?? 0) >= MAX_WEBHOOKS_PER_STORE) return fail("limit_reached");
      const [row] = await tx
        .insert(storeWebhooks)
        .values({
          id,
          sellerId: owner.sellerId,
          storeId: owner.storeId,
          url: checked.url,
          events: input.events,
          includeCustomer: input.includeCustomer,
          secretEncrypted,
          createdBy: owner.userId,
          createdGrantId: owner.grantId ?? null,
        })
        .returning(summaryColumns);
      return { success: true, data: { webhook: toSummary(row!), secret } };
    });
  });
}

export async function deleteWebhook(owner: WebhookOwner, webhookId: string): Promise<WebhookResult<{ id: string }>> {
  if (!validOwner(owner) || !isUuid(webhookId)) return fail("not_found");
  return available(async () => {
    const [row] = await db.delete(storeWebhooks).where(and(ownedBy(owner), eq(storeWebhooks.id, webhookId))).returning({ id: storeWebhooks.id });
    return row ? { success: true, data: row } : fail("not_found");
  });
}

/**
 * Turns a webhook off or on again. Off: waiting events are dropped (marked
 * `skipped`), so turning it on later never sends old news. On: the failure
 * count starts over, and an event that failed while it was being turned off is
 * dropped too.
 */
export async function setWebhookEnabled(owner: WebhookOwner, webhookId: string, enabled: boolean): Promise<WebhookResult<WebhookSummary>> {
  if (!validOwner(owner) || !isUuid(webhookId)) return fail("not_found");
  return available(async () => {
    const now = new Date().toISOString();
    return db.transaction(async (tx): Promise<WebhookResult<WebhookSummary>> => {
      const [before] = await tx
        .select({ disabledAt: storeWebhooks.disabledAt, createdAt: storeWebhooks.createdAt })
        .from(storeWebhooks)
        .where(and(ownedBy(owner), eq(storeWebhooks.id, webhookId)))
        .limit(1)
        .for("no key update");
      if (!before) return fail("not_found");
      if (enabled && !(await sellerPlanAllows(tx, owner.sellerId, "developerApi", before.createdAt))) return fail("plan_required");
      const [row] = await tx
        .update(storeWebhooks)
        .set(
          enabled
            ? { disabledAt: null, disabledReason: null, failingSince: null, updatedAt: now }
            : { disabledAt: now, disabledReason: "seller", updatedAt: now },
        )
        .where(and(ownedBy(owner), eq(storeWebhooks.id, webhookId)))
        .returning(summaryColumns);
      if (!enabled || before.disabledAt) await skipWaitingEvents(tx, webhookId);
      return { success: true, data: toSummary(row!) };
    });
  });
}

type Queryable = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function skipWaitingEvents(q: Queryable, webhookId: string, reason = "webhook_off"): Promise<void> {
  await q
    .update(storeWebhookEvents)
    .set({ status: "skipped", error: reason })
    .where(and(eq(storeWebhookEvents.webhookId, webhookId), eq(storeWebhookEvents.status, "pending")));
}

const deliveryColumns = {
  id: storeWebhookEvents.id,
  type: storeWebhookEvents.type,
  resourceId: storeWebhookEvents.resourceId,
  status: storeWebhookEvents.status,
  attempts: storeWebhookEvents.attempts,
  nextAttemptAt: storeWebhookEvents.nextAttemptAt,
  lastAttemptAt: storeWebhookEvents.lastAttemptAt,
  deliveredAt: storeWebhookEvents.deliveredAt,
  responseStatus: storeWebhookEvents.responseStatus,
  responseBody: storeWebhookEvents.responseBody,
  error: storeWebhookEvents.error,
  durationMs: storeWebhookEvents.durationMs,
  createdAt: storeWebhookEvents.createdAt,
};

function toDelivery(row: Pick<typeof storeWebhookEvents.$inferSelect, keyof typeof deliveryColumns>): WebhookDelivery {
  return {
    id: row.id,
    type: row.type as WebhookDelivery["type"],
    resourceId: row.resourceId,
    status: row.status as WebhookDelivery["status"],
    attempts: row.attempts,
    nextAttemptAt: row.status === "pending" ? toIso(row.nextAttemptAt) : null,
    lastAttemptAt: toIso(row.lastAttemptAt),
    deliveredAt: toIso(row.deliveredAt),
    responseStatus: row.responseStatus,
    responseBody: row.responseBody,
    error: row.error,
    durationMs: row.durationMs,
    createdAt: toIso(row.createdAt)!,
  };
}

const eventsOf = ({ sellerId, storeId }: WebhookOwner, webhookId: string) =>
  and(eq(storeWebhookEvents.webhookId, webhookId), eq(storeWebhookEvents.sellerId, sellerId), eq(storeWebhookEvents.storeId, storeId));

/** The webhook's last deliveries (30 days are kept), newest first. */
export async function listWebhookDeliveries(
  owner: WebhookOwner,
  webhookId: string,
  { limit = 50 }: { limit?: number } = {},
): Promise<WebhookResult<WebhookDelivery[]>> {
  const webhook = await getWebhook(owner, webhookId);
  if (!webhook.success) return webhook;
  return available(async () => {
    const rows = await db
      .select(deliveryColumns)
      .from(storeWebhookEvents)
      .where(eventsOf(owner, webhookId))
      .orderBy(desc(storeWebhookEvents.createdAt), desc(storeWebhookEvents.id))
      .limit(Math.min(100, Math.max(1, Math.floor(limit))));
    return { success: true, data: rows.map(toDelivery) };
  });
}

/**
 * "Send again": the worker sends the same event (same id, today's data) within
 * seconds, with a fresh set of retries. A waiting retry is brought forward.
 */
export async function resendWebhookDelivery(owner: WebhookOwner, webhookId: string, deliveryId: string): Promise<WebhookResult<WebhookDelivery>> {
  if (!isUuid(deliveryId)) return fail("not_found");
  const webhook = await getWebhook(owner, webhookId);
  if (!webhook.success) return webhook;
  return available(async () => {
    const mine = and(eventsOf(owner, webhookId), eq(storeWebhookEvents.id, deliveryId));
    const [current] = await db.select({ status: storeWebhookEvents.status, type: storeWebhookEvents.type }).from(storeWebhookEvents).where(mine).limit(1);
    // A test is sent again with a new test.
    if (!current || current.type === WEBHOOK_TEST_EVENT) return fail("not_found");
    if (!webhook.data.enabled) return fail("webhook_off");
    if (!(await sellerPlanAllows(db, owner.sellerId, "developerApi", webhook.data.createdAt))) return fail("plan_required");
    const [row] = await db
      .update(storeWebhookEvents)
      .set({ status: "pending", attempts: 0, nextAttemptAt: sql`now()`, claimedAt: null, deliveredAt: null, error: null })
      .where(and(mine, sql`${storeWebhookEvents.status} <> 'sending'`))
      .returning(deliveryColumns);
    return row ? { success: true, data: toDelivery(row) } : fail("in_progress");
  });
}

/** Signs and posts one payload. Never throws for a failed send; throws when the secret can't be read. */
export async function sendSignedWebhook(
  webhook: { id: string; storeId: string; url: string; secretEncrypted: string },
  payload: WebhookPayload,
  transport: WebhookTransport = {},
): Promise<WebhookSendResult> {
  const body = JSON.stringify(payload);
  const secret = decryptWebhookSecret(webhook.secretEncrypted, webhook.storeId, webhook.id);
  return postWebhook(
    webhook.url,
    {
      body,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "user-agent": "Tallaby-Webhooks/1.0 (+https://docs.tallaby.com)",
        "tallaby-event": payload.type,
        "tallaby-delivery": payload.id,
        "tallaby-signature": signWebhookBody(body, secret),
      },
    },
    transport,
  );
}

/**
 * Sends a `webhook.test` event now and waits for the answer (up to 10 s). Works
 * on a webhook that is off, is never retried, and doesn't count as a failure.
 */
export async function testWebhook(owner: WebhookOwner, webhookId: string, transport: WebhookTransport = {}): Promise<WebhookResult<WebhookDelivery>> {
  if (!validOwner(owner) || !isUuid(webhookId)) return fail("not_found");
  return available(async () => {
    const [webhook] = await db
      .select({ id: storeWebhooks.id, storeId: storeWebhooks.storeId, url: storeWebhooks.url, secretEncrypted: storeWebhooks.secretEncrypted, createdAt: storeWebhooks.createdAt })
      .from(storeWebhooks)
      .where(and(ownedBy(owner), eq(storeWebhooks.id, webhookId)))
      .limit(1);
    if (!webhook) return fail("not_found");
    if (!(await sellerPlanAllows(db, owner.sellerId, "developerApi", webhook.createdAt))) return fail("plan_required");

    const id = randomUUID();
    const createdAt = new Date().toISOString();
    const inserted = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`store_webhook_test:${webhookId}`}, 0))`);
      const [recent] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(storeWebhookEvents)
        .where(
          and(
            eventsOf(owner, webhookId),
            eq(storeWebhookEvents.type, WEBHOOK_TEST_EVENT),
            sql`${storeWebhookEvents.createdAt} > now() - interval '1 minute'`,
          ),
        );
      if ((recent?.n ?? 0) >= WEBHOOK_TESTS_PER_MINUTE) return false;
      // `failed` until it is sent: the worker never picks a test up, not even after a crash.
      await tx.insert(storeWebhookEvents).values({
        id,
        webhookId,
        sellerId: owner.sellerId,
        storeId: owner.storeId,
        type: WEBHOOK_TEST_EVENT,
        dedupeKey: `${WEBHOOK_TEST_EVENT}:${id}`,
        status: "failed",
        attempts: 1,
        createdAt,
      });
      return true;
    });
    if (!inserted) return fail("rate_limited");

    const result = await sendSignedWebhook(
      webhook,
      { id, type: WEBHOOK_TEST_EVENT, createdAt, storeId: owner.storeId, data: { message: "This is a test from Tallaby." } },
      transport,
    );
    const now = new Date().toISOString();
    const [row] = await db
      .update(storeWebhookEvents)
      .set({
        status: result.ok ? "delivered" : "failed",
        lastAttemptAt: now,
        deliveredAt: result.ok ? now : null,
        responseStatus: result.status,
        responseBody: result.body,
        error: result.error,
        durationMs: result.durationMs,
      })
      .where(eq(storeWebhookEvents.id, id))
      .returning(deliveryColumns);
    // Deleted while it was being sent.
    return row ? { success: true, data: toDelivery(row) } : fail("not_found");
  });
}
