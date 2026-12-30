import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentActor, AgentScope } from "@workspace/lib/agents";

/**
 * The one wrapper every endpoint goes through (ROADMAP.md F-17a), without a
 * database: the services are replaced and record the context they were given.
 * rest.integration.test.ts runs the same routes against real rows.
 */
const h = vi.hoisted(() => ({
  actor: null as unknown,
  rate: { ok: true, limit: 120, remaining: 119, resetSeconds: 30 } as unknown,
  buckets: [] as string[][],
  begin: { kind: "run", callId: "call-1" } as unknown,
  begun: [] as Record<string, unknown>[],
  finished: [] as unknown[][],
  logs: [] as Record<string, unknown>[],
  calls: [] as { name: string; args: unknown[] }[],
  answers: {} as Record<string, unknown>,
  broadcasts: [] as unknown[],
  order: [] as string[],
  imports: [] as string[],
}));

vi.mock("@workspace/lib/agents/server", () => ({
  resolveAgentActor: async () => h.actor,
  hitAgentRateLimits: async (_grant: string, buckets: string[]) => {
    h.buckets.push(buckets);
    return h.rate;
  },
  recordAgentToolCall: async (call: Record<string, unknown>) => {
    h.logs.push(call);
    return true;
  },
  beginIdempotentCall: async (input: Record<string, unknown>) => {
    h.begun.push(input);
    return h.begin;
  },
  finishIdempotentCall: async (...args: unknown[]) => {
    h.order.push("finish");
    h.finished.push(args);
  },
}));
vi.mock("@workspace/cache/broadcast", () => ({
  broadcastInvalidation: async (...args: unknown[]) => {
    h.order.push("broadcast");
    h.broadcasts.push(args);
  },
}));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
vi.mock("../mcp/images", () => ({
  importProductImages: (sellerId: string, write: (upload: unknown) => unknown) => {
    h.imports.push(sellerId);
    return write(vi.fn());
  },
}));
vi.mock("@workspace/lib/store-api/context/server", () => ({ loadApiStore: async () => ({ currency: "SAR" }) }));

const service = (name: string) => async (...args: unknown[]) => {
  h.calls.push({ name, args });
  h.order.push(name);
  const answer = h.answers[name];
  if (answer instanceof Error) throw answer;
  return answer ?? {};
};
const mockAll = (names: string[]) => Object.fromEntries(names.map((name) => [name, service(name)]));

vi.mock("@workspace/lib/store-api/server", () =>
  mockAll(["getStoreInfo", "getOverview", "listOrders", "getOrder", "runOrderAction", "listCustomers", "listCoupons", "createCoupon", "updateCoupon", "deleteCoupon", "listInventory", "updateInventory"]),
);
vi.mock("@workspace/lib/products/agent/server", () => ({
  AgentProductError: class extends Error {
    constructor(
      readonly code: string,
      message: string,
      readonly details?: Record<string, unknown>,
    ) {
      super(message);
    }
  },
  ...mockAll([
    "agentListProducts",
    "agentGetProduct",
    "agentCreateProduct",
    "agentUpdateProduct",
    "agentSetProductStatus",
    "agentTrashProducts",
    "agentRestoreProducts",
    "agentListStoreCategories",
    "agentSearchCategories",
  ]),
}));
vi.mock("@workspace/lib/webhooks/server", () => ({
  toApiProduct: (product: object, currency: string) => ({ ...product, currency }),
  toApiProductRow: (row: object, currency: string) => ({ ...row, currency }),
  ...mockAll(["listWebhooks", "getWebhook", "createWebhook", "deleteWebhook", "testWebhook"]),
}));

const { restApp, isRestPath } = await import("./http");
const { routes } = await import("./registry");
const { StoreApiError } = await import("@workspace/lib/store-api");
const { AgentProductError } = await import("@workspace/lib/products/agent/server");

const STORE = "11111111-1111-4111-8111-111111111111";
const OTHER_STORE = "99999999-9999-4999-8999-999999999999";
const SELLER = "22222222-2222-4222-8222-222222222222";
const ID = "33333333-3333-4333-8333-333333333333";
const KEY = `tby_pat_${"a".repeat(43)}`;
const ALL: AgentScope[] = ["store.read", "customers.read", "products.write", "orders.write", "settings.write"];

const actor = (values: Partial<AgentActor> = {}): AgentActor => ({
  kind: "agent",
  grantId: "grant-1",
  tokenId: "token-1",
  tokenKind: "pat",
  sellerId: SELLER,
  userId: SELLER,
  sellerStatus: "approved",
  clientLabel: "My dashboard",
  scopes: ALL,
  allStores: false,
  storeIds: [STORE],
  planHasApi: true,
  ...values,
});

type Options = { method?: string; body?: unknown; raw?: BodyInit; headers?: Record<string, string>; key?: string | null };
function call(path: string, { method = "GET", body, raw, headers = {}, key = KEY }: Options = {}) {
  return restApp.fetch(
    new Request(`https://api.tallaby.com/v1${path}`, {
      method,
      headers: {
        ...(key ? { authorization: `Bearer ${key}` } : {}),
        ...(body !== undefined || raw !== undefined ? { "content-type": "application/json" } : {}),
        ...headers,
      },
      ...(raw !== undefined ? { body: raw } : body !== undefined ? { body: JSON.stringify(body) } : {}),
    }),
  );
}
const json = async (response: Response) => (await response.json()) as { data?: never; error: { code: string; message: string; details?: Record<string, unknown> } };
/** A valid request of a route, from its own example. */
const request = (route: (typeof routes)[number], extra: Options = {}) =>
  call(route.path.replace("{id}", ID) + (route.operationId === "searchPlatformCategories" ? "?search=mugs" : ""), {
    method: route.method,
    ...(route.examples.request ? { body: route.examples.request } : {}),
    ...extra,
  });

beforeEach(() => {
  h.actor = actor();
  h.rate = { ok: true, limit: 120, remaining: 119, resetSeconds: 30 };
  h.begin = { kind: "run", callId: "call-1" };
  for (const list of [h.buckets, h.begun, h.finished, h.logs, h.calls, h.broadcasts, h.order, h.imports]) list.length = 0;
  h.answers = {
    agentListProducts: [],
    agentListStoreCategories: [],
    agentCreateProduct: { productId: ID, wentLive: false, invalidation: { tags: ["t"], paths: [] } },
    agentUpdateProduct: { productId: ID, wentLive: false, invalidation: { tags: ["t"], paths: [] } },
    agentSetProductStatus: { status: "draft", changed: false, invalidation: { tags: [], paths: [] } },
    agentTrashProducts: { trashed: [ID], invalidation: { tags: ["t"], paths: [] } },
    agentRestoreProducts: { restored: [ID], wentLive: false, invalidation: { tags: [], paths: [] } },
    agentGetProduct: { id: ID },
    runOrderAction: { data: { orderId: ID, action: "confirm", order: { customer: { name: "Mona Secret" } } }, invalidation: { tags: ["o"], paths: [] } },
    getOrder: { id: ID, customer: { name: "M***" } },
    createCoupon: { data: { id: ID } },
    updateCoupon: { data: { id: ID } },
    deleteCoupon: { data: { couponId: ID, result: "deleted" } },
    updateInventory: { data: { changed: 1, lines: [] } },
    listWebhooks: { success: true, data: [] },
    getWebhook: { success: true, data: { id: ID } },
    createWebhook: { success: true, data: { webhook: { id: ID }, secret: "tby_whsec_once" } },
    deleteWebhook: { success: true, data: { id: ID } },
    testWebhook: { success: true, data: { id: ID, status: "delivered" } },
  };
});

describe("routing and headers", () => {
  it("owns /v1 and nothing else", () => {
    expect(["/v1", "/v1/", "/v1/orders"].every(isRestPath)).toBe(true);
    expect(["/", "/v10", "/api/v1", "/mcp", "/v1orders"].some(isRestPath)).toBe(false);
  });

  it("answers unknown routes and methods in the same shape, without CORS", async () => {
    for (const [path, method] of [["/nope", "GET"], ["/store", "POST"], ["/orders", "OPTIONS"], ["/products", "PUT"]] as const) {
      const response = await call(path, { method, headers: { origin: "https://evil.example" } });
      expect(response.status).toBe(404);
      expect((await json(response)).error.code).toBe("not_found");
      expect(response.headers.get("access-control-allow-origin")).toBeNull();
    }
  });

  it("is never cached or sniffed", async () => {
    const response = await call("/store");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("strict-transport-security")).toBeTruthy();
    expect(response.headers.get("content-security-policy")).toContain("default-src 'none'");
  });
});

describe("the key", () => {
  it.each(routes.map((route) => [`${route.method} ${route.path}`, route] as const))("is needed for %s, and so is its permission", async (_name, route) => {
    const none = await request(route, { key: null });
    expect(none.status).toBe(401);
    expect(none.headers.get("www-authenticate")).toContain("Bearer");
    h.actor = null; // wrong, expired, revoked, or a blocked seller
    expect((await request(route)).status).toBe(401);
    h.actor = actor({ tokenKind: "access" }); // an assistant's token
    expect((await request(route)).status).toBe(401);

    h.actor = actor({ scopes: ALL.filter((scope) => scope !== route.scope) });
    const denied = await request(route);
    expect(denied.status).toBe(403);
    expect((await json(denied)).error).toMatchObject({ code: "scope_missing", details: { scope: route.scope } });
    expect(h.logs.at(-1)).toMatchObject({ status: "denied", errorCode: "scope_missing", source: "api" });
    expect(h.calls).toEqual([]);
  });

  it("stops when its store is gone, and is never a key to several stores", async () => {
    for (const values of [{ storeIds: [] }, { storeIds: [STORE, OTHER_STORE] }, { allStores: true }]) {
      h.actor = actor(values);
      const response = await call("/store");
      expect(response.status).toBe(403);
      expect((await json(response)).error.code).toBe("store_unavailable");
    }
    expect(h.calls).toEqual([]);
  });
});

describe("the plan (F-204)", () => {
  it.each(routes.map((route) => [`${route.method} ${route.path}`, route] as const))("without the API refuses %s before anything runs", async (_name, route) => {
    h.actor = actor({ planHasApi: false });
    const response = await request(route);
    expect(response.status).toBe(403);
    expect((await json(response)).error.code).toBe("plan_required");
    expect(h.logs.at(-1)).toMatchObject({ status: "denied", errorCode: "plan_required", source: "api" });
    expect(h.calls).toEqual([]);
    // It counts, so a refused key can't be used to flood us.
    expect(h.buckets).toHaveLength(1);
  });
});

describe("the store comes from the key", () => {
  it.each(routes.map((route) => [`${route.method} ${route.path}`, route] as const))("%s: from nowhere else", async (_name, route) => {
    const ok = await request(route);
    expect(ok.status).toBe(route.status ?? 200);
    expect(h.calls.length).toBeGreaterThan(0);
    for (const { args } of h.calls) {
      expect(args[0]).toMatchObject({ sellerId: SELLER, storeId: STORE });
      expect(JSON.stringify(args)).not.toContain(OTHER_STORE);
    }
    expect(h.logs.concat(h.finished as never[]).length).toBeGreaterThan(0);

    h.calls.length = 0;
    const separator = route.operationId === "searchPlatformCategories" ? "?search=mugs&" : "?";
    for (const field of ["storeId", "sellerId"]) {
      const viaQuery = await call(`${route.path.replace("{id}", ID)}${separator}${field}=${OTHER_STORE}`, {
        method: route.method,
        ...(route.examples.request ? { body: route.examples.request } : {}),
      });
      expect(viaQuery.status).toBe(422);
      if (route.method !== "GET") {
        const viaBody = await request(route, { body: { ...route.examples.request, [field]: OTHER_STORE } });
        expect(viaBody.status).toBe(422);
        expect((await json(viaBody)).error.details).toEqual({ issues: [{ path: field, message: "unknown field" }] });
      }
    }
    expect(h.calls).toEqual([]);
  });
});

describe("rate limits", () => {
  it("counts writes apart and says what is left", async () => {
    const response = await call("/store");
    expect(response.headers.get("ratelimit-limit")).toBe("120");
    expect(response.headers.get("ratelimit-remaining")).toBe("119");
    expect(response.headers.get("ratelimit-reset")).toBe("30");
    await call(`/products/${ID}`, { method: "DELETE" });
    expect(h.buckets).toEqual([["minute", "api_day"], ["minute", "api_day", "write_minute"]]);
  });

  it("answers 429 with Retry-After, runs nothing and logs the window once", async () => {
    h.rate = { ok: false, bucket: "minute", limit: 120, retryAfter: 42, first: true };
    const response = await call("/orders");
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("42");
    expect(response.headers.get("ratelimit-remaining")).toBe("0");
    expect((await json(response)).error).toMatchObject({ code: "rate_limited", details: { retryAfter: 42 } });
    expect(h.logs).toHaveLength(1);
    h.rate = { ok: false, bucket: "minute", limit: 120, retryAfter: 41, first: false };
    await call("/orders");
    expect(h.logs).toHaveLength(1);
    expect(h.calls).toEqual([]);
  });
});

describe("reading the request", () => {
  const post = (options: Options) => call("/coupons", { method: "POST", ...options });

  it("refuses a body over 1 MB, whatever Content-Length says", async () => {
    const big = JSON.stringify({ name: "x".repeat(1024 * 1024) });
    expect((await json(await post({ raw: big }))).error.code).toBe("body_too_large");
    const stream = new ReadableStream({
      start(controller) {
        for (let i = 0; i < 20; i++) controller.enqueue(new TextEncoder().encode("x".repeat(64 * 1024)));
        controller.close();
      },
    });
    const chunked = await restApp.fetch(
      new Request("https://api.tallaby.com/v1/coupons", {
        method: "POST",
        headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" },
        body: stream,
        duplex: "half",
      } as RequestInit),
    );
    expect(chunked.status).toBe(400);
    expect((await json(chunked)).error.code).toBe("body_too_large");
  });

  it("wants a JSON object in UTF-8", async () => {
    for (const raw of ["{", "[]", "null", '"text"', "{'a':1}"]) {
      const response = await post({ raw });
      expect(response.status).toBe(400);
      expect((await json(response)).error.code).toBe("invalid_json");
    }
    expect((await post({ raw: new Uint8Array([0x7b, 0xff, 0x7d]) })).status).toBe(400);
    expect((await json(await post({ raw: "a=1", headers: { "content-type": "application/x-www-form-urlencoded" } }))).error.code).toBe("invalid_content_type");
  });

  it("refuses unknown fields at any depth and says where", async () => {
    const response = await call("/inventory", { method: "POST", body: { lines: [{ productId: ID, set: 3, stock: 4 }], note: "x" } });
    expect(response.status).toBe(422);
    expect((await json(response)).error.details).toEqual({
      issues: [
        { path: "lines.0.stock", message: "unknown field" },
        { path: "note", message: "unknown field" },
      ],
    });
    expect(h.calls).toEqual([]);
  });

  it("types query values, and refuses wrong, unknown and repeated ones", async () => {
    expect((await call("/orders?includeTest=true&limit=7&status=new")).status).toBe(200);
    expect(h.calls[0]!.args[1]).toEqual({ includeTest: true, limit: 7, status: "new" });
    for (const query of ["limit=0", "limit=101", "limit=x", "status=nope", "includeTest=1", "page=2", "limit=5&limit=6", "__proto__=x"]) {
      expect((await call(`/orders?${query}`)).status).toBe(422);
    }
  });

  it("answers 404 for an id that isn't one, before any service", async () => {
    for (const id of ["1", "abc", `${ID}x`, "..%2F..%2Fstore", "%00"]) expect((await call(`/orders/${id}`)).status).toBe(404);
    expect(h.calls).toEqual([]);
  });

  it("takes money only as decimal strings, and gives the product services numbers", async () => {
    const example = routes.find((route) => route.operationId === "createProduct")!.examples.request!;
    for (const price of [349, "0", "-5", "12.345", "1e3", "349 EGP"]) {
      expect((await call("/products", { method: "POST", body: { ...example, price } })).status).toBe(422);
    }
    expect((await call("/products", { method: "POST", body: { ...example, price: "349.50" } })).status).toBe(201);
    expect(h.calls[0]!.args[1]).toMatchObject({ price: 349.5, compareAtPrice: 450, storeId: STORE });
    expect(h.calls[0]!.args[3]).toBe("api"); // products.added_via (0199)
  });

  it("pages products by what the last row sorts by, not by position", async () => {
    const key = "2026-12-03 09:30:00.123456+00";
    h.answers.agentListProducts = [{ row: { id: ID }, key }, { row: { id: OTHER_STORE }, key }];
    const first = (await (await call("/products?limit=1")).json()) as { data: { id: string }[]; nextCursor: string };
    expect(first.data.map((row) => row.id)).toEqual([ID]);
    h.answers.agentListProducts = [];
    const last = (await (await call(`/products?limit=1&cursor=${first.nextCursor}`)).json()) as { nextCursor: null };
    expect(last.nextCursor).toBeNull();
    expect(h.calls.at(-1)!.args[1]).toMatchObject({ after: { key, id: ID }, limit: 2 });
    // A cursor belongs to its own order.
    expect((await call(`/products?cursor=${first.nextCursor}&updatedSince=2026-12-01T00:00:00Z`)).status).toBe(422);
    expect((await call("/products?cursor=50")).status).toBe(422);
    expect((await call("/products?updatedSince=2026-12-01")).status).toBe(422);
  });

  it("changes a product's fields and status in one call, never in two", async () => {
    await call(`/products/${ID}`, { method: "PATCH", body: { price: "10.00", status: "active" } });
    expect(h.calls.filter((c) => c.name !== "agentGetProduct").map((c) => c.name)).toEqual(["agentUpdateProduct"]);
    expect(h.calls[0]!.args[3]).toEqual({ status: "active" });
    h.calls.length = 0;
    await call(`/products/${ID}`, { method: "PATCH", body: { status: "draft" } });
    expect(h.calls[0]).toMatchObject({ name: "agentSetProductStatus", args: [expect.anything(), ID, "draft"] });
    expect((await call(`/products/${ID}`, { method: "PATCH", body: {} })).status).toBe(422);
  });

  it("finds only categories the API can use", async () => {
    await call("/platform-categories?search=mugs");
    expect(h.calls[0]!.args.slice(1)).toEqual(["mugs", "physical"]);
    expect((await call("/platform-categories?search=mugs&productKind=digital")).status).toBe(422);
    h.answers.agentUpdateProduct = new AgentProductError("invalid_category", "That category is for digital products. Use search_categories with productKind.", { reason: "category_kind_mismatch" });
    const { error } = await json(await call(`/products/${ID}`, { method: "PATCH", body: { categoryId: ID } }));
    expect(error.message).toContain("in the dashboard");
    expect(error.message).not.toMatch(/search_categories|productKind/);
  });
});

describe("idempotency", () => {
  const options = { method: "POST", body: { action: "confirm" }, headers: { "idempotency-key": "key-1" } };
  const path = `/orders/${ID}/actions`;

  it("claims the key, closes it before the purge, and keeps no customer data under it", async () => {
    const response = await call(path, options);
    expect(response.status).toBe(200);
    expect(h.order).toEqual(["runOrderAction", "finish", "broadcast"]);
    expect(h.finished[0]![1]).toMatchObject({ status: "ok", resultRef: { orderId: ID, action: "confirm" } });
    expect(JSON.stringify([h.finished, h.begun, h.logs])).not.toContain("Mona Secret");
    // The claimed row is the log row.
    expect(h.logs).toEqual([]);
  });

  it("repeats the answer without doing it again", async () => {
    h.begin = { kind: "replay", resultRef: { orderId: ID, action: "confirm" } };
    const response = await call(path, options);
    expect(response.headers.get("idempotent-replayed")).toBe("true");
    expect(await response.json()).toEqual({ data: { orderId: ID, action: "confirm", order: h.answers.getOrder } });
    expect(h.calls.map((c) => c.name)).toEqual(["getOrder"]);
    expect(h.finished).toEqual([]);
  });

  it("never shows a webhook's secret twice, or stores it", async () => {
    const create = { method: "POST", body: { url: "https://a.example.com/x?token=abc", events: ["order.created"] }, headers: { "idempotency-key": "key-2" } };
    const first = (await (await call("/webhooks", create)).json()) as { data: { secret: string } };
    expect(first.data.secret).toBe("tby_whsec_once");
    expect(JSON.stringify([h.begun, h.finished, h.logs])).not.toMatch(/tby_whsec|token=abc/);
    h.begin = { kind: "replay", resultRef: { webhookId: ID } };
    const again = (await (await call("/webhooks", create)).json()) as { data: { secret: string | null } };
    expect(again.data.secret).toBeNull();
  });

  it("ties a key to one exact request", async () => {
    await call(path, options);
    await call(path, { ...options, body: { action: "cancel" } });
    await call(`/orders/${OTHER_STORE}/actions`, options);
    expect(new Set(h.begun.map((b) => b.requestHash)).size).toBe(3);
    for (const [kind, code] of [["mismatch", "idempotency_key_reused"], ["in_progress", "idempotency_in_progress"]]) {
      h.begin = { kind };
      h.calls.length = 0;
      const response = await call(path, options);
      expect(response.status).toBe(409);
      expect((await json(response)).error.code).toBe(code);
      expect(h.calls).toEqual([]);
    }
    expect((await json(await call(path, { ...options, headers: { "idempotency-key": "has space" } }))).error.code).toBe("invalid_idempotency_key");
  });

  it("lets go of the key after a refusal, and keeps it when nobody knows what happened", async () => {
    h.answers.runOrderAction = new StoreApiError("not_allowed", "The order can't be confirmed.");
    expect((await call(path, options)).status).toBe(409);
    expect(h.finished[0]![1]).toMatchObject({ status: "error", errorCode: "not_allowed", keepKey: false });
    h.answers.runOrderAction = new Error("connection lost");
    expect((await call(path, options)).status).toBe(500);
    expect(h.finished[1]![1]).toMatchObject({ errorCode: "internal_error", keepKey: true });
  });

  it("answers a saved change even when reading it back failed once", async () => {
    h.answers.agentGetProduct = new Error("read failed");
    const response = await call(`/products/${ID}`, { method: "PATCH", body: { quantity: 3 }, headers: { "idempotency-key": "key-3" } });
    expect(response.status).toBe(500);
    // Closed as done, so a retry replays instead of writing again.
    expect(h.finished).toHaveLength(1);
    expect(h.finished[0]![1]).toMatchObject({ status: "ok" });
  });
});

describe("errors", () => {
  it("maps the services' refusals", async () => {
    h.answers.getOrder = new StoreApiError("not_found", "Order not found.");
    expect((await call(`/orders/${ID}`)).status).toBe(404);
    h.answers.agentCreateProduct = new AgentProductError("category_required", "Pick a Tallaby category (search_categories) for the product.");
    const response = await request(routes.find((route) => route.operationId === "createProduct")!);
    expect(response.status).toBe(422);
    expect((await json(response)).error.message).toContain("GET /v1/platform-categories");
    h.answers.createWebhook = { success: false, error: "not_available" };
    const unavailable = await call("/webhooks", { method: "POST", body: { url: "https://a.example.com", events: ["order.created"] } });
    expect([unavailable.status, (await json(unavailable)).error.code]).toEqual([409, "not_available"]);
  });

  it("says nothing about a fault of ours", async () => {
    h.answers.listOrders = Object.assign(new Error('Failed query: select "phone" from users\nparams: 01012345678'), { stack: "at secret.ts:1" });
    const response = await call("/orders");
    const text = await response.text();
    expect(response.status).toBe(500);
    expect(text).not.toMatch(/select|phone|secret\.ts|010123/);
    expect(JSON.parse(text).error).toMatchObject({ code: "internal_error", details: { requestId: expect.any(String) } });
    expect(h.logs.at(-1)).toMatchObject({ status: "error", errorCode: "internal_error" });
  });

  it("logs no words that can name a customer: a search, or why a delivery failed", async () => {
    await call("/customers?search=01012345678");
    await call("/orders?search=01012345678&status=new");
    const body = { action: "fail", reason: "Mona 01012345678 didn't answer" };
    await call(`/orders/${ID}/actions`, { method: "POST", body });
    await call(`/orders/${ID}/actions`, { method: "POST", body, headers: { "idempotency-key": "k" } });
    expect(JSON.stringify([h.logs, h.begun])).not.toMatch(/01012345678|Mona/);
    expect(h.logs[1]).toMatchObject({ args: { status: "new", search: "…" } });
    expect(h.begun[0]).toMatchObject({ args: { action: "fail", reason: "…" } });
    // The service still gets them.
    expect(h.calls.map((c) => JSON.stringify(c.args)).filter((args) => args.includes("01012345678"))).toHaveLength(4);
  });

  it("ties a webhook to the key that makes it", async () => {
    await call("/webhooks", { method: "POST", body: { url: "https://a.example.com", events: ["order.created"] } });
    expect(h.calls[0]!.args[0]).toMatchObject({ grantId: "grant-1", storeId: STORE });
  });

  it("asks for customers.read before a webhook carries customers", async () => {
    h.actor = actor({ scopes: ["store.read", "settings.write"] });
    const response = await call("/webhooks", { method: "POST", body: { url: "https://a.example.com", events: ["order.created"], includeCustomer: true } });
    expect(response.status).toBe(403);
    expect(h.calls).toEqual([]);
  });
});
