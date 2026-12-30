import { and, eq, sql } from "drizzle-orm";
import * as s from "@workspace/db/schema";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { WebhookTransport } from "./send.server";
import { fakeReceiver } from "./send.testing";
import { verifyWebhookSignature } from "./signature.lib";
import type { ApiTenant } from "./webhooks.fixtures";
import { WEBHOOK_EVENTS, WEBHOOK_MAX_ATTEMPTS, WEBHOOK_MAX_WAITING } from "./webhooks.lib";

/**
 * Webhooks end to end against a real database (ROADMAP.md F-17c): the triggers
 * of 0198, the claim, the payload, retries and tenant isolation. Nothing leaves
 * the process: DNS and TLS are replaced. Needs 0198; runs only when
 * TEST_DATABASE_URL is set.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("store webhooks (integration)", { timeout: 60_000 }, () => {
  let db: (typeof import("@workspace/db"))["db"];
  let hooks: typeof import("./webhooks.server");
  let worker: typeof import("./worker.server");
  let fixtures: typeof import("./webhooks.fixtures");
  let a: ApiTenant;
  let b: ApiTenant;
  let receiver: ReturnType<typeof fakeReceiver>;
  const dispatch = (transport: WebhookTransport = receiver.transport) => worker.dispatchWebhookEvents(transport);
  const owner = (t: ApiTenant) => ({ sellerId: t.sellerId, storeId: t.storeId });
  const add = async (t: ApiTenant, input: Partial<Parameters<typeof hooks.createWebhook>[1]> = {}) => {
    const made = await hooks.createWebhook(
      { ...owner(t), userId: t.sellerId },
      { url: "https://hooks.example.com/in?x=1", events: [...WEBHOOK_EVENTS], ...input },
      receiver.transport,
    );
    if (!made.success) throw new Error(made.error);
    return made.data;
  };
  const eventsOf = (webhookId: string) => db.select().from(s.storeWebhookEvents).where(eq(s.storeWebhookEvents.webhookId, webhookId));

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    process.env.INTEGRATIONS_ENCRYPTION_KEY = "ab".repeat(32);
    ({ db } = await import("@workspace/db"));
    hooks = await import("./webhooks.server");
    worker = await import("./worker.server");
    fixtures = await import("./webhooks.fixtures");
    a = await fixtures.createApiTenant("a");
    b = await fixtures.createApiTenant("b");
  }, 120_000);

  beforeEach(async () => {
    receiver = fakeReceiver();
    await db.delete(s.storeWebhooks).where(sql`${s.storeWebhooks.sellerId} IN (${a.sellerId}, ${b.sellerId})`);
  });

  it("sends a new order once, signed, masked, only to its own store", async () => {
    const { webhook, secret } = await add(a);
    const other = await add(b);
    const orderId = await fixtures.insertOrder(a);
    const pass = await dispatch();
    expect(pass).toMatchObject({ available: true, claimed: 1, delivered: 1 });

    const [request] = receiver.requests;
    expect(receiver.requests).toHaveLength(1);
    const body = JSON.parse(request!.body);
    expect(body).toMatchObject({ type: "order.created", storeId: a.storeId, data: { id: orderId, currency: "SAR", total: "250.00", itemCount: 2 } });
    expect(request!.headers["tallaby-event"]).toBe("order.created");
    expect(request!.headers["tallaby-delivery"]).toBe(body.id);
    expect(verifyWebhookSignature(request!.body, request!.headers["tallaby-signature"], secret)).toBe(true);
    expect(request!.body).not.toContain(a.buyerPhone);
    expect(request!.body).not.toContain("Secret St");
    expect(await eventsOf(other.webhook.id)).toHaveLength(0);

    const list = await hooks.listWebhookDeliveries(owner(a), webhook.id);
    expect(list.success && list.data[0]).toMatchObject({ status: "delivered", attempts: 1, responseStatus: 200, resourceId: orderId });
    // Nothing is left to send.
    expect(await dispatch()).toMatchObject({ claimed: 0 });
  });

  it("sends the customer only when the webhook was made with that choice", async () => {
    await add(a, { includeCustomer: true });
    await fixtures.insertOrder(a);
    await dispatch();
    expect(receiver.requests[0]!.body).toContain(a.buyerPhone);
  });

  it("sends order and product changes through the API's shapes", async () => {
    const { webhook } = await add(a);
    await db.update(s.orders).set({ status: "confirmed", createdAt: sql`now() - interval '1 day'` }).where(eq(s.orders.id, a.orderId));
    await db.update(s.productVariants).set({ stock: 4 }).where(eq(s.productVariants.id, a.variantId));
    await dispatch();
    const bodies = receiver.requests.map((r) => JSON.parse(r.body));
    expect(bodies.map((x) => x.type).sort()).toEqual(["order.updated", "product.updated"]);
    expect(bodies.find((x) => x.type === "product.updated").data).toMatchObject({ id: a.productId, currency: "SAR", price: "125.00", variants: [{ id: a.variantId, stock: 4 }] });
    expect(await eventsOf(webhook.id)).toHaveLength(2);
  });

  it("tells about an edited note, amount and address, and `updatedAt` moves with the address", async () => {
    const { webhook } = await add(a, { events: ["order.updated"], includeCustomer: true });
    const orderId = await fixtures.insertOrder(a);
    await db.update(s.orders).set({ notes: "Ring twice" }).where(eq(s.orders.id, orderId));
    await db.transaction(async (tx) => {
      await tx.update(s.orderItems).set({ price: "100.00", subtotal: "100.00", total: "100.00" }).where(eq(s.orderItems.orderId, orderId));
      await tx.update(s.orders).set({ subtotal: "200.00", totalAmount: "200.00" }).where(eq(s.orders.id, orderId));
    });
    // One waiting event carries both.
    expect(await eventsOf(webhook.id)).toHaveLength(1);
    while ((await dispatch()).claimed > 0);
    await db.update(s.orders).set({ updatedAt: sql`now() - interval '1 day'` }).where(eq(s.orders.id, orderId));
    const started = Date.now() - 1_000;
    await db.update(s.userAddresses).set({ addressLine1: "9 New St" }).where(eq(s.userAddresses.userId, a.buyerId));
    // The customer's other open orders got the event too: a few per pass.
    while ((await dispatch()).claimed > 0);
    const bodies = receiver.requests.map((r) => JSON.parse(r.body)).filter((b) => b.data.id === orderId);
    expect(bodies).toHaveLength(2);
    expect(bodies[0].data).toMatchObject({ customerNote: "Ring twice", total: "200.00" });
    expect(bodies[1].data).toMatchObject({ address: { line: expect.stringContaining("9 New St") } });
    expect(Date.parse(bodies[1].data.updatedAt)).toBeGreaterThan(started);
  });

  it("retries on the schedule, brings a delivery back by hand, and fails for good after the last try", async () => {
    const { webhook } = await add(a, { events: ["order.created"] });
    await fixtures.insertOrder(a);
    receiver.status = 500;
    expect(await dispatch()).toMatchObject({ retried: 1 });
    let [event] = await eventsOf(webhook.id);
    expect(event).toMatchObject({ status: "pending", attempts: 1, responseStatus: 500, error: "http_error" });
    const wait = new Date(event!.nextAttemptAt).getTime() - new Date(event!.lastAttemptAt!).getTime();
    expect(Math.abs(wait - 60_000)).toBeLessThan(5_000);
    expect(await dispatch()).toMatchObject({ claimed: 0 });

    await db.update(s.storeWebhookEvents).set({ attempts: WEBHOOK_MAX_ATTEMPTS - 1, nextAttemptAt: sql`now()` }).where(eq(s.storeWebhookEvents.id, event!.id));
    expect(await dispatch()).toMatchObject({ failed: 1 });
    [event] = await eventsOf(webhook.id);
    expect(event).toMatchObject({ status: "failed", attempts: WEBHOOK_MAX_ATTEMPTS });

    receiver.status = 204;
    expect((await hooks.resendWebhookDelivery(owner(b), webhook.id, event!.id)).success).toBe(false);
    expect((await hooks.resendWebhookDelivery(owner(a), webhook.id, event!.id)).success).toBe(true);
    expect(await dispatch()).toMatchObject({ delivered: 1 });
    const state = await hooks.getWebhook(owner(a), webhook.id);
    expect(state.success && state.data).toMatchObject({ failingSince: null, lastStatus: 204, lastError: null });
  });

  it("turns a webhook off after 3 days of only failures and drops what waits", async () => {
    const { webhook } = await add(a, { events: ["order.created"] });
    await fixtures.insertOrder(a);
    await fixtures.insertOrder(a);
    receiver.status = 503;
    await db.update(s.storeWebhooks).set({ failingSince: sql`now() - interval '73 hours'` }).where(eq(s.storeWebhooks.id, webhook.id));
    await dispatch();
    const state = await hooks.getWebhook(owner(a), webhook.id);
    expect(state.success && state.data).toMatchObject({ enabled: false, disabledReason: "failures" });
    // Off: new orders write nothing.
    await fixtures.insertOrder(a);
    expect(await eventsOf(webhook.id)).toHaveLength(2);
    const on = await hooks.setWebhookEnabled(owner(a), webhook.id, true);
    expect(on.success && on.data).toMatchObject({ enabled: true, failingSince: null });
    // What waited is not sent when it comes back.
    expect((await eventsOf(webhook.id)).map((e) => e.status)).toEqual(["skipped", "skipped"]);
    receiver.status = 200;
    await fixtures.insertOrder(a);
    expect(await dispatch()).toMatchObject({ claimed: 1, delivered: 1 });
  });

  it("gives every seller a place in the first pass, whatever the backlog of another", async () => {
    // Seller A: 15 webhooks with 2,000 old events each, all due. Seller B: one new order.
    const flood = await db
      .insert(s.storeWebhooks)
      .values(Array.from({ length: 15 }, (_, i) => ({ sellerId: a.sellerId, storeId: a.storeId, url: `https://a${i}.example.com`, events: ["product.updated"], secretEncrypted: "x" })))
      .returning({ id: s.storeWebhooks.id });
    for (const { id } of flood) {
      await db.execute(sql`
        INSERT INTO store_webhook_events (webhook_id, seller_id, store_id, type, resource_id, dedupe_key, next_attempt_at)
        SELECT ${id}, ${a.sellerId}, ${a.storeId}, 'product.updated', gen_random_uuid(), 'flood:' || n, now() - interval '1 day' FROM generate_series(1, 2000) n`);
    }
    await add(b, { events: ["order.created"] });
    const orderId = await fixtures.insertOrder(b);
    const claimed = await worker.claimWebhookEvents();
    expect(claimed.filter((row) => row.seller_id === b.sellerId).map((row) => row.resource_id)).toEqual([orderId]);
    expect(claimed.filter((row) => row.seller_id === a.sellerId)).toHaveLength(5);
  });

  it("sends orders before products", async () => {
    const { webhook } = await add(a, { events: ["order.created", "product.updated"] });
    await db.execute(sql`
      INSERT INTO store_webhook_events (webhook_id, seller_id, store_id, type, resource_id, dedupe_key, next_attempt_at)
      SELECT ${webhook.id}, ${a.sellerId}, ${a.storeId}, 'product.updated', gen_random_uuid(), 'p:' || n, now() - interval '1 day' FROM generate_series(1, 20) n`);
    const orderId = await fixtures.insertOrder(a);
    const claimed = await worker.claimWebhookEvents();
    expect(claimed).toHaveLength(5);
    expect(claimed.map((row) => row.resource_id)).toContain(orderId);
  });

  it("keeps one waiting event per changed order or product, and never loses the last change", async () => {
    const { webhook } = await add(a, { events: ["order.updated", "product.updated", "product.deleted"] });
    const orderId = await fixtures.insertOrder(a);
    const changes = (n: number) => db.update(s.orders).set({ notes: `note ${n}` }).where(eq(s.orders.id, orderId));
    for (let i = 0; i < 20; i++) await changes(i);
    expect(await eventsOf(webhook.id)).toHaveLength(1);

    // While this change isn't committed, the worker can't take the row and send the old state.
    let inside: unknown[] = [];
    await db.transaction(async (tx) => {
      await tx.update(s.orders).set({ notes: "last" }).where(eq(s.orders.id, orderId));
      inside = await worker.claimWebhookEvents();
    });
    expect(inside).toHaveLength(0);
    // Taken by the worker: the next change is a new event.
    await dispatch();
    expect(JSON.parse(receiver.requests.at(-1)!.body).data.id).toBe(orderId);
    await changes(99);
    expect(await eventsOf(webhook.id)).toHaveLength(2);
    await dispatch();

    // Out of Trash while "deleted" still waits: the last word is that it is back.
    await db.update(s.products).set({ price: { list: 126, base: 126, final: 126 } }).where(eq(s.products.id, a.productId));
    await db.update(s.products).set({ deletedAt: sql`now()` }).where(eq(s.products.id, a.productId));
    await db.update(s.products).set({ deletedAt: null }).where(eq(s.products.id, a.productId));
    const waiting = (await eventsOf(webhook.id)).filter((e) => e.status === "pending").sort((x, y) => Date.parse(x.createdAt) - Date.parse(y.createdAt));
    expect(waiting.map((e) => e.type)).toEqual(["product.updated", "product.deleted", "product.updated"]);
  });

  it("stops at 2,000 waiting events of a kind, and the other kind still gets in", async () => {
    const { webhook } = await add(a, { events: ["order.created", "product.updated"] });
    await db.execute(sql`
      INSERT INTO store_webhook_events (webhook_id, seller_id, store_id, type, resource_id, dedupe_key)
      SELECT ${webhook.id}, ${a.sellerId}, ${a.storeId}, 'product.updated', gen_random_uuid(), 'p:' || n FROM generate_series(1, ${WEBHOOK_MAX_WAITING - 1}) n`);
    const touch = () => db.update(s.products).set({ updatedAt: sql`clock_timestamp()` }).where(eq(s.products.storeId, a.storeId));
    await touch();
    expect(await eventsOf(webhook.id)).toHaveLength(WEBHOOK_MAX_WAITING);
    await db.delete(s.storeWebhookEvents).where(and(eq(s.storeWebhookEvents.webhookId, webhook.id), eq(s.storeWebhookEvents.resourceId, a.productId)));
    await db.execute(sql`
      INSERT INTO store_webhook_events (webhook_id, seller_id, store_id, type, resource_id, dedupe_key)
      VALUES (${webhook.id}, ${a.sellerId}, ${a.storeId}, 'product.updated', gen_random_uuid(), 'last')`);
    await touch();
    const orderId = await fixtures.insertOrder(a);
    const events = await eventsOf(webhook.id);
    expect(events.filter((e) => e.type === "product.updated")).toHaveLength(WEBHOOK_MAX_WAITING);
    expect(events.filter((e) => e.resourceId === orderId)).toHaveLength(1);
  });

  it("gives a row back after its process died, and never takes one twice", async () => {
    const { webhook } = await add(a, { events: ["order.created"] });
    await fixtures.insertOrder(a);
    const [first, second] = await Promise.all([worker.claimWebhookEvents(), worker.claimWebhookEvents()]);
    expect(first.length + second.length).toBe(1);
    expect(await dispatch()).toMatchObject({ requeued: 0, claimed: 0 });
    await db.update(s.storeWebhookEvents).set({ claimedAt: sql`now() - interval '6 minutes'` }).where(eq(s.storeWebhookEvents.webhookId, webhook.id));
    expect(await dispatch()).toMatchObject({ requeued: 1, claimed: 1, delivered: 1 });
  });

  it("skips an order that is gone and a store that was deleted", async () => {
    const { webhook } = await add(a, { events: ["order.created"] });
    const orderId = await fixtures.insertOrder(a);
    await db.delete(s.orders).where(eq(s.orders.id, orderId));
    await fixtures.insertOrder(a);
    await db.update(s.stores).set({ deletedAt: sql`now()` }).where(eq(s.stores.id, a.storeId));
    try {
      expect(await dispatch()).toMatchObject({ skipped: 2 });
    } finally {
      await db.update(s.stores).set({ deletedAt: null }).where(eq(s.stores.id, a.storeId));
    }
    expect((await eventsOf(webhook.id)).map((e) => e.error)).toEqual(["store_unavailable", "store_unavailable"]);
    expect(receiver.requests).toHaveLength(0);
  });

  it("needs Pro (F-204): on a lower plan nothing new, sent or turned on, but it can be turned off and deleted", async () => {
    const setPlan = (values: Partial<typeof s.sellers.$inferInsert>) => db.update(s.sellers).set(values).where(eq(s.sellers.id, a.sellerId));
    const { webhook } = await add(a);
    const refused = { success: false, error: "plan_required" };
    const made = (createdAt: string) => db.update(s.storeWebhooks).set({ createdAt }).where(eq(s.storeWebhooks.id, webhook.id));
    await made("2027-03-01T00:00:00Z");
    try {
      // The plan ended and so did its grace days.
      await setPlan({ planExpiresAt: "2020-01-01T00:00:00Z", planGraceUntil: "2020-01-08T00:00:00Z" });
      await fixtures.insertOrder(a);
      expect(await dispatch()).toMatchObject({ skipped: 1, delivered: 0 });
      const [event] = await eventsOf(webhook.id);
      expect(event).toMatchObject({ status: "skipped", error: "plan_required" });
      expect(await hooks.testWebhook(owner(a), webhook.id, receiver.transport)).toEqual(refused);
      expect(await hooks.resendWebhookDelivery(owner(a), webhook.id, event!.id)).toEqual(refused);
      expect(await hooks.createWebhook({ ...owner(a), userId: a.sellerId }, { url: "https://hooks.example.com/2", events: ["order.created"] }, receiver.transport)).toEqual(refused);
      expect((await hooks.setWebhookEnabled(owner(a), webhook.id, false)).success).toBe(true);
      expect(await hooks.setWebhookEnabled(owner(a), webhook.id, true)).toEqual(refused);
      expect((await hooks.listWebhooks(owner(a))).success).toBe(true);
      expect(receiver.requests).toHaveLength(0);

      // One seller's plan never opens another's store.
      expect(await add(b)).toBeTruthy();

      // From before the locks: it works on any plan, but a new one still doesn't.
      await setPlan({ plan: "free" });
      await made("2026-12-01T00:00:00Z");
      expect((await hooks.setWebhookEnabled(owner(a), webhook.id, true)).success).toBe(true);
      await fixtures.insertOrder(a);
      expect(await dispatch()).toMatchObject({ delivered: 1 });
      expect(await hooks.createWebhook({ ...owner(a), userId: a.sellerId }, { url: "https://hooks.example.com/2", events: ["order.created"] }, receiver.transport)).toEqual(refused);
      expect((await hooks.deleteWebhook(owner(a), webhook.id)).success).toBe(true);
    } finally {
      await setPlan({ plan: "pro", planExpiresAt: null, planGraceUntil: null });
    }
  });

  it("keeps stores apart: another store can't read, test, change or delete a webhook", async () => {
    const { webhook } = await add(a);
    const crossed = [
      { sellerId: b.sellerId, storeId: b.storeId },
      { sellerId: b.sellerId, storeId: a.storeId },
      { sellerId: a.sellerId, storeId: b.storeId },
    ];
    for (const who of crossed) {
      const answers = [
        await hooks.getWebhook(who, webhook.id),
        await hooks.deleteWebhook(who, webhook.id),
        await hooks.setWebhookEnabled(who, webhook.id, false),
        await hooks.testWebhook(who, webhook.id, receiver.transport),
        await hooks.listWebhookDeliveries(who, webhook.id),
      ];
      for (const answer of answers) expect(answer).toEqual({ success: false, error: "not_found" });
      const list = await hooks.listWebhooks(who);
      expect(list.success && list.data).toEqual([]);
    }
    const foreign = await hooks.createWebhook({ sellerId: b.sellerId, storeId: a.storeId, userId: b.sellerId }, { url: "https://hooks.example.com", events: ["order.created"] }, receiver.transport);
    expect(foreign).toEqual({ success: false, error: "not_found" });
    expect((await hooks.getWebhook(owner(a), webhook.id)).success).toBe(true);
  });

  it("allows 5 per store, tests with a limit, and never stores the secret in the clear", async () => {
    const made = [];
    for (let i = 0; i < 5; i++) made.push(await add(a));
    const sixth = await hooks.createWebhook({ ...owner(a), userId: a.sellerId }, { url: "https://hooks.example.com", events: ["order.created"] }, receiver.transport);
    expect(sixth).toEqual({ success: false, error: "limit_reached" });

    const { webhook, secret } = made[0]!;
    const [row] = await db.select().from(s.storeWebhooks).where(and(eq(s.storeWebhooks.id, webhook.id)));
    expect(row!.secretEncrypted).not.toContain(secret);
    expect(hooks.decryptWebhookSecret(row!.secretEncrypted, a.storeId, webhook.id)).toBe(secret);
    expect(() => hooks.decryptWebhookSecret(row!.secretEncrypted, a.storeId, made[1]!.webhook.id)).toThrow();

    receiver.status = 418;
    const test = await hooks.testWebhook(owner(a), webhook.id, receiver.transport);
    expect(test.success && test.data).toMatchObject({ type: "webhook.test", status: "failed", responseStatus: 418 });
    // Not retried, and not held against the webhook.
    expect(await dispatch()).toMatchObject({ claimed: 0 });
    const state = await hooks.getWebhook(owner(a), webhook.id);
    expect(state.success && state.data.failingSince).toBeNull();
    for (let i = 0; i < 4; i++) expect((await hooks.testWebhook(owner(a), webhook.id, receiver.transport)).success).toBe(true);
    expect(await hooks.testWebhook(owner(a), webhook.id, receiver.transport)).toEqual({ success: false, error: "rate_limited" });
  });

  it("deletes deliveries after 30 days", async () => {
    const { webhook } = await add(a, { events: ["order.created"] });
    await fixtures.insertOrder(a);
    await dispatch();
    expect(await worker.purgeOldWebhookEvents()).toBe(0);
    await db.update(s.storeWebhookEvents).set({ createdAt: sql`now() - interval '31 days'` }).where(eq(s.storeWebhookEvents.webhookId, webhook.id));
    expect(await worker.purgeOldWebhookEvents()).toBeGreaterThanOrEqual(1);
    expect(await eventsOf(webhook.id)).toHaveLength(0);
  });
});
