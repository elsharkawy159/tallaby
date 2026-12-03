import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as s from "@workspace/db/schema";
import type { ApiKeyScope } from "@workspace/lib/agents";
import type { ApiTenant } from "@workspace/lib/webhooks/testing";

/**
 * The public API against a real database (ROADMAP.md F-17a): keys, tenant
 * isolation on every endpoint, masking, idempotency and the rate limit. Needs
 * the 0133 and 0198 tables; runs only when TEST_DATABASE_URL is set.
 */
// No app is told to purge its cache: the addresses in .env are not a test's to call.
vi.mock("@workspace/cache/broadcast", () => ({ broadcastInvalidation: async () => undefined }));

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const ALL: ApiKeyScope[] = ["store.read", "customers.read", "products.write", "orders.write", "settings.write"];

describe.skipIf(!TEST_DATABASE_URL)("public API (integration)", { timeout: 60_000 }, () => {
  let db: (typeof import("@workspace/db"))["db"];
  let eq: (typeof import("@workspace/db"))["eq"];
  let sql: (typeof import("@workspace/db"))["sql"];
  let agents: typeof import("@workspace/lib/agents/server");
  let rest: typeof import("./http");
  let routes: (typeof import("./registry"))["routes"];
  let a: ApiTenant;
  let b: ApiTenant;
  let foreign: { couponId: string; webhookId: string };

  const ownerOf = (t: ApiTenant) => ({ sellerId: t.sellerId, storeId: t.storeId, userId: t.sellerId });
  async function keyOf(t: ApiTenant, scopes: ApiKeyScope[] = ALL, expiresAt?: string) {
    const made = await agents.createApiKey(ownerOf(t), { name: "Test", scopes, expiresAt });
    if (!made.success) throw new Error(made.error);
    return made.data;
  }
  async function call(key: string, path: string, { method = "GET", body, headers = {} }: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) {
    const response = await rest.restApp.fetch(
      new Request(`https://api.tallaby.com/v1${path}`, {
        method,
        headers: { authorization: `Bearer ${key}`, ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
    );
    const text = await response.text();
    return { status: response.status, headers: response.headers, text, json: JSON.parse(text) };
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    process.env.INTEGRATIONS_ENCRYPTION_KEY = "ab".repeat(32);
    ({ db, eq, sql } = await import("@workspace/db"));
    agents = await import("@workspace/lib/agents/server");
    rest = await import("./http");
    ({ routes } = await import("./registry"));
    const fixtures = await import("@workspace/lib/webhooks/testing");
    a = await fixtures.createApiTenant("ra");
    b = await fixtures.createApiTenant("rb");
    const [coupon] = await db
      .insert(s.coupons)
      .values({ code: `B${Date.now()}`, name: "B", discountType: "percentage", discountValue: "10", startsAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 864e5).toISOString(), sellerId: b.sellerId, storeId: b.storeId })
      .returning({ id: s.coupons.id });
    const [webhook] = await db
      .insert(s.storeWebhooks)
      .values({ sellerId: b.sellerId, storeId: b.storeId, url: "https://b.example.com", events: ["order.created"], secretEncrypted: "x" })
      .returning({ id: s.storeWebhooks.id });
    foreign = { couponId: coupon!.id, webhookId: webhook!.id };
  }, 120_000);

  beforeEach(async () => {
    await db.delete(s.agentGrants).where(sql`${s.agentGrants.sellerId} IN (${a.sellerId}, ${b.sellerId})`);
  });

  it("reads its own store, in the store's currency", async () => {
    const { token } = await keyOf(a);
    const store = await call(token, "/store");
    expect(store.status).toBe(200);
    expect(store.json.data).toMatchObject({ id: a.storeId, currency: "SAR" });
    const product = await call(token, `/products/${a.productId}`);
    expect(product.json.data).toMatchObject({ id: a.productId, currency: "SAR", price: "125.00", copy: { ar: { title: "قميص قطن" } } });
    expect((await call(token, "/products")).json).toMatchObject({ data: [{ id: a.productId, currency: "SAR", price: "125.00" }], nextCursor: null });
    expect((await call(token, "/overview")).status).toBe(200);
    expect((await call(token, "/categories")).json).toEqual({ data: [] });
    expect((await call(token, "/platform-categories?search=s")).status).toBe(200);
  });

  it("every answer matches the schema it documents", async () => {
    const { token } = await keyOf(a);
    for (const route of routes.filter((r) => r.method === "GET")) {
      const id = { orders: a.orderId, products: a.productId }[route.path.split("/")[1]!] ?? "";
      const path = route.path.replace("{id}", id) + (route.operationId === "searchPlatformCategories" ? "?search=s" : "");
      const { status, json } = await call(token, path);
      expect([route.operationId, status]).toEqual([route.operationId, 200]);
      expect([route.operationId, route.response.safeParse(json).error?.issues]).toEqual([route.operationId, undefined]);
    }
  });

  it("a key of store A can't read or change anything of store B, on any endpoint", async () => {
    const { token } = await keyOf(a);
    const before = await snapshot(b);
    const ids: Record<string, string> = { orders: b.orderId, products: b.productId, coupons: foreign.couponId, webhooks: foreign.webhookId };
    const secrets = [...Object.values(ids), b.storeId, b.sellerId, b.variantId, b.buyerName, b.buyerPhone];
    const bodies: Record<string, object> = {
      updateProduct: { price: "1.00", status: "draft" },
      runOrderAction: { action: "confirm" },
      updateCoupon: { isActive: false },
    };
    for (const route of routes) {
      if (!route.path.includes("{id}")) {
        if (route.method !== "GET") continue;
        const list = await call(token, `${route.path}${route.operationId === "searchPlatformCategories" ? "?search=s" : ""}`);
        for (const secret of secrets) expect([route.operationId, list.text.includes(secret)]).toEqual([route.operationId, false]);
        continue;
      }
      const path = route.path.replace("{id}", ids[route.path.split("/")[1]!]!);
      const answer = await call(token, path, { method: route.method, ...(route.body ? { body: bodies[route.operationId] } : {}) });
      expect([route.operationId, answer.status, answer.json.error?.code]).toEqual([route.operationId, 404, "not_found"]);
    }
    // Ids of B inside a body of A.
    const stock = await call(token, "/inventory", { method: "POST", body: { lines: [{ productId: b.productId, variantId: b.variantId, set: 0 }] } });
    expect(stock.status).toBe(404);
    const coupon = await call(token, "/coupons", {
      method: "POST",
      body: { code: `X${Date.now()}`, name: "X", discountType: "percentage", discountValue: "10", productIds: [b.productId], expiresAt: "2099-01-01T00:00:00Z" },
    });
    expect(coupon.status).toBeGreaterThanOrEqual(400);
    expect(coupon.status).toBeLessThan(500);
    expect(await snapshot(b)).toEqual(before);
  });

  async function snapshot(t: ApiTenant) {
    const [order] = await db.select().from(s.orders).where(eq(s.orders.id, t.orderId));
    const [product] = await db.select().from(s.products).where(eq(s.products.id, t.productId));
    const [variant] = await db.select().from(s.productVariants).where(eq(s.productVariants.id, t.variantId));
    const [coupon] = await db.select().from(s.coupons).where(eq(s.coupons.id, foreign.couponId));
    const [webhook] = await db.select().from(s.storeWebhooks).where(eq(s.storeWebhooks.id, foreign.webhookId));
    return { order, product, variant, coupon, webhook };
  }

  it("hides customers without customers.read", async () => {
    const masked = (await keyOf(a, ["store.read"])).token;
    const full = (await keyOf(a, ["customers.read"])).token;
    for (const path of ["/orders?includeItems=true", `/orders/${a.orderId}`]) {
      const hidden = await call(masked, path);
      expect(hidden.status).toBe(200);
      for (const secret of [a.buyerName, a.buyerPhone, "Secret St"]) expect(hidden.text).not.toContain(secret);
      expect((await call(full, path)).text).toContain(a.buyerPhone);
    }
    expect((await call(masked, "/customers")).status).toBe(403);
    expect((await call(full, "/customers")).text).toContain(a.buyerPhone);
  });

  it("does a repeated request once, even sent twice at the same moment", async () => {
    const { token } = await keyOf(a);
    const body = { lines: [{ productId: a.productId, variantId: a.variantId, adjust: 2 }] };
    const stockNow = async () => (await db.select({ stock: s.productVariants.stock }).from(s.productVariants).where(eq(s.productVariants.id, a.variantId)))[0]!.stock!;
    const start = await stockNow();
    const post = (key: string, data: object = body) => call(token, "/inventory", { method: "POST", body: data, headers: { "idempotency-key": key } });

    const together = await Promise.all([post("k1"), post("k1"), post("k1")]);
    expect(together.filter((r) => r.status === 200).length).toBeGreaterThanOrEqual(1);
    for (const r of together) expect([200, 409]).toContain(r.status);
    expect(await stockNow()).toBe(start + 2);

    const again = await post("k1");
    expect(again.status).toBe(200);
    expect(again.headers.get("idempotent-replayed")).toBe("true");
    expect(again.json).toEqual({ data: { changed: 1, lines: [{ productId: a.productId, variantId: a.variantId, before: start, after: start + 2 }] } });
    expect(await stockNow()).toBe(start + 2);
    expect((await post("k1", { lines: [{ productId: a.productId, variantId: a.variantId, adjust: 3 }] })).json.error.code).toBe("idempotency_key_reused");

    // A refusal lets go of the key.
    expect((await post("k2", { lines: [{ productId: b.productId, variantId: b.variantId, adjust: 1 }] })).status).toBe(404);
    expect((await post("k2")).status).toBe(200);
    // Another key's requests are its own.
    const other = (await keyOf(a)).token;
    const otherAnswer = await call(other, "/inventory", { method: "POST", body, headers: { "idempotency-key": "k1" } });
    expect(otherAnswer.headers.get("idempotent-replayed")).toBeNull();
  });

  it("changes a product and answers with it as it is now", async () => {
    const { token } = await keyOf(a);
    const patched = await call(token, `/products/${a.productId}`, { method: "PATCH", body: { price: "149.50", status: "draft" }, headers: { "idempotency-key": "p1" } });
    expect(patched.status).toBe(200);
    expect(patched.json.data).toMatchObject({ price: "149.50", status: "draft" });
    expect((await call(token, `/products/${a.productId}`, { method: "DELETE" })).json).toEqual({ data: { id: a.productId, inTrash: true } });
    expect((await call(token, "/products")).json.data).toEqual([]);
    expect((await call(token, `/products/${a.productId}/restore`, { method: "POST" })).json.data).toMatchObject({ id: a.productId, inTrash: false, status: "draft" });
    const back = await call(token, `/products/${a.productId}`, { method: "PATCH", body: { status: "active" } });
    expect(back.json.data.status).toBe("active");
  });

  it("stops at once for a revoked or expired key, a blocked seller and a deleted store", async () => {
    const { token, key } = await keyOf(a);
    expect((await call(token, "/store")).status).toBe(200);

    await db.update(s.sellers).set({ status: "suspended" }).where(eq(s.sellers.id, a.sellerId));
    expect((await call(token, "/store")).status).toBe(401);
    await db.update(s.sellers).set({ status: "approved" }).where(eq(s.sellers.id, a.sellerId));

    await db.update(s.stores).set({ deletedAt: sql`now()` }).where(eq(s.stores.id, a.storeId));
    expect((await call(token, "/store")).json.error.code).toBe("store_unavailable");
    await db.update(s.stores).set({ deletedAt: null }).where(eq(s.stores.id, a.storeId));

    await db.update(s.agentTokens).set({ expiresAt: sql`now() - interval '1 second'` }).where(eq(s.agentTokens.grantId, key.id));
    expect((await call(token, "/store")).status).toBe(401);
    await db.update(s.agentTokens).set({ expiresAt: null }).where(eq(s.agentTokens.grantId, key.id));
    expect((await call(token, "/store")).status).toBe(200);

    expect(await agents.revokeApiKey(ownerOf(b), key.id)).toBe(false);
    expect(await agents.revokeApiKey({ sellerId: b.sellerId, storeId: a.storeId }, key.id)).toBe(false);
    expect(await agents.revokeApiKey({ sellerId: a.sellerId, storeId: b.storeId }, key.id)).toBe(false);
    expect(await agents.revokeApiKey(ownerOf(a), key.id)).toBe(true);
    expect((await call(token, "/store")).status).toBe(401);
    expect(await agents.listApiKeys(ownerOf(a))).toEqual([]);
  });

  it("limits a key to 120 requests a minute, and logs the limit once", async () => {
    const { token, key } = await keyOf(a);
    const first = await call(token, "/store");
    expect(first.headers.get("ratelimit-remaining")).toBe("119");
    await db.update(s.agentRateWindows).set({ count: 120 }).where(eq(s.agentRateWindows.grantId, key.id));
    for (let i = 0; i < 3; i++) {
      const limited = await call(token, "/store");
      // A new minute may start under the test.
      if (limited.status === 200) return;
      expect(limited.status).toBe(429);
      expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
    }
    const rows = await db.select().from(s.agentToolCalls).where(eq(s.agentToolCalls.grantId, key.id));
    expect(rows.filter((row) => row.status === "rate_limited")).toHaveLength(1);
    expect(rows.find((row) => row.status === "ok")).toMatchObject({ source: "api", tool: "GET /v1/store", storeId: a.storeId, sellerId: a.sellerId });
  });

  it("makes at most 10 keys per store, for an owned store only, and stores no token", async () => {
    const made = await Promise.all(Array.from({ length: 12 }, (_, i) => agents.createApiKey(ownerOf(a), { name: `Key ${i}` })));
    expect(made.filter((m) => m.success)).toHaveLength(10);
    expect(made.filter((m) => !m.success).map((m) => !m.success && m.error)).toEqual(["limit_reached", "limit_reached"]);
    const keys = await agents.listApiKeys(ownerOf(a));
    expect(keys).toHaveLength(10);
    expect(keys.every((k) => k.scopes.join() === "store.read")).toBe(true);
    const rows = await db.select().from(s.agentTokens).where(eq(s.agentTokens.grantId, keys[0]!.id));
    expect(JSON.stringify([rows, keys])).not.toContain("tby_pat_");

    expect(await agents.createApiKey({ ...ownerOf(a), storeId: b.storeId }, { name: "x" })).toEqual({ success: false, error: "store_not_found" });
    expect(await agents.createApiKey(ownerOf(b), { name: "x", expiresAt: "2020-01-01T00:00:00Z" })).toEqual({ success: false, error: "invalid_input" });
    expect(await agents.createApiKey(ownerOf(b), { name: "x", scopes: ["orders.refund" as never] })).toEqual({ success: false, error: "invalid_input" });
  });

  it("keeps keys and assistants on their own lists", async () => {
    const { token, key } = await keyOf(a);
    await call(token, "/store");
    const client = await agents.registerDcrClient({ name: "Claude", redirectUris: ["https://claude.ai/api/mcp/auth_callback"], clientUri: null, logoUrl: null, softwareId: null });
    const [grant] = await db
      .insert(s.agentGrants)
      .values({ sellerId: a.sellerId, userId: a.sellerId, clientId: client.id, clientLabel: "Claude", storeIds: [a.storeId], scopes: ["store.read"] })
      .returning({ id: s.agentGrants.id });
    try {
      // "Allow" without a usable token is not a connection.
      expect(await agents.listAgentGrants(a.sellerId)).toEqual([]);
      await db.insert(s.agentTokens).values({ grantId: grant!.id, kind: "refresh", tokenHash: "f".repeat(64), familyId: grant!.id, expiresAt: sql`now() + interval '1 day'` });
      await agents.recordAgentToolCall({ grantId: grant!.id, sellerId: a.sellerId, storeId: a.storeId, tool: "search_products", status: "ok" });

      expect(await agents.listAgentGrants(a.sellerId)).toMatchObject([{ id: grant!.id, name: "Claude", stores: [{ id: a.storeId }] }]);
      expect((await agents.listApiKeys(ownerOf(a))).map((k) => k.id)).toEqual([key.id]);
      expect(await agents.listAgentActivity(a.sellerId)).toMatchObject([{ grantId: grant!.id, assistant: "Claude", tool: "search_products", store: { id: a.storeId } }]);
      expect(await agents.listAgentGrants(b.sellerId)).toEqual([]);
      expect(await agents.listAgentActivity(b.sellerId, { grantIds: [grant!.id] })).toEqual([]);

      expect(await agents.revokeApiKey(ownerOf(a), grant!.id)).toBe(false);
      expect(await agents.revokeAgentGrant(b.sellerId, grant!.id)).toBe(false);
      expect(await agents.revokeAgentGrant(a.sellerId, "not-a-uuid")).toBe(false);
      expect(await agents.revokeAgentGrant(a.sellerId, grant!.id)).toBe(true);
      expect(await agents.listAgentGrants(a.sellerId)).toEqual([]);
    } finally {
      await db.delete(s.oauthClients).where(eq(s.oauthClients.id, client.id));
    }
  });
});
