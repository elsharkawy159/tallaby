import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WebhookDelivery } from "@workspace/lib/webhooks";
import { checkStoreAccess, isUuid, type AccessCode, type AccessOptions } from "@/lib/auth/access.lib";

/** Two sellers; `requireStore` is the real policy (access.lib) over these rows. */
const SELLER = "11111111-1111-4111-8111-111111111111";
const OTHER_SELLER = "22222222-2222-4222-8222-222222222222";
const STORE = "33333333-3333-4333-8333-333333333333";
const ARCHIVED = "44444444-4444-4444-8444-444444444444";
const OTHER_STORE = "55555555-5555-4555-8555-555555555555";
const ID = "66666666-6666-4666-8666-666666666666";
const DELIVERY = "77777777-7777-4777-8777-777777777777";
const TOKEN = "tby_pat_only_shown_once";
const SECRET = "tby_whsec_only_shown_once";

const mocks = vi.hoisted(() => ({
  agents: { createApiKey: vi.fn(), revokeApiKey: vi.fn(), listApiKeys: vi.fn() },
  webhooks: {
    createWebhook: vi.fn(),
    deleteWebhook: vi.fn(),
    listWebhookDeliveries: vi.fn(),
    listWebhooks: vi.fn(),
    resendWebhookDelivery: vi.fn(),
    setWebhookEnabled: vi.fn(),
    testWebhook: vi.fn(),
  },
  requireStore: vi.fn(),
  log: vi.fn(),
  revalidate: vi.fn(),
  allowSave: true,
  plan: "pro",
}));

class FakeAccessError extends Error {
  constructor(readonly code: AccessCode) {
    super(code);
  }
}

vi.mock("@workspace/db/log", () => ({ logServerError: mocks.log }));
vi.mock("@workspace/lib/agents/server", () => mocks.agents);
vi.mock("@workspace/lib/webhooks/server", () => mocks.webhooks);
vi.mock("@/lib/auth/require-seller.server", () => ({
  requireStore: mocks.requireStore,
  loadSeller: async () => ({ plan: mocks.plan, planExpiresAt: null, planGraceUntil: null }),
  isAccessError: (error: unknown) => error instanceof FakeAccessError,
}));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: mocks.revalidate }));
vi.mock("../../apps-action.lib", () => ({ appsSaveLimiter: { check: () => mocks.allowSave } }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));
vi.mock("./developer-api.client", () => ({ DeveloperApiApp: () => null }));

const actions = await import("./developer-api.server");
const { DeveloperApiSettings } = await import("./developer-api.data");

const STORES = [
  { id: STORE, sellerId: SELLER, status: "active", deletedAt: null },
  { id: ARCHIVED, sellerId: SELLER, status: "archived", deletedAt: null },
  { id: OTHER_STORE, sellerId: OTHER_SELLER, status: "active", deletedAt: null },
];

const KEY_INPUT = { name: "Reports", scopes: ["customers.read"], expiresInDays: 30 };
const WEBHOOK_INPUT = { url: "https://example.com/tallaby", events: ["order.created"], includeCustomer: false };
const KEY = { id: ID, name: "Reports", scopes: ["store.read"], createdAt: "2026-12-03T00:00:00.000Z", expiresAt: null, expired: false, lastUsedAt: null };
const delivery: WebhookDelivery = {
  id: DELIVERY,
  type: "webhook.test",
  resourceId: null,
  status: "failed",
  attempts: 1,
  nextAttemptAt: null,
  lastAttemptAt: null,
  deliveredAt: null,
  responseStatus: 500,
  responseBody: "<html>stack trace</html>",
  error: "http_error",
  durationMs: 12,
  createdAt: "2026-12-03T00:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.allowSave = true;
  mocks.requireStore.mockImplementation(async (storeId: string, options: AccessOptions = {}) => {
    const row = isUuid(storeId) ? (STORES.find((store) => store.id === storeId) ?? null) : null;
    const result = checkStoreAccess(row, SELLER, "approved", options);
    if (!result.ok) throw new FakeAccessError(result.code);
    return { seller: { sellerId: SELLER, userId: SELLER, status: "approved" }, store: row };
  });
  mocks.agents.createApiKey.mockResolvedValue({ success: true, data: { key: KEY, token: TOKEN } });
  mocks.agents.revokeApiKey.mockResolvedValue({ success: true, webhooksOff: 2 });
  mocks.agents.listApiKeys.mockResolvedValue([KEY]);
  mocks.webhooks.createWebhook.mockResolvedValue({ success: true, data: { webhook: { id: ID }, secret: SECRET } });
  mocks.webhooks.deleteWebhook.mockResolvedValue({ success: true, data: { id: ID } });
  mocks.webhooks.setWebhookEnabled.mockResolvedValue({ success: true, data: { id: ID } });
  mocks.webhooks.testWebhook.mockResolvedValue({ success: true, data: delivery });
  mocks.webhooks.listWebhookDeliveries.mockResolvedValue({ success: true, data: [delivery] });
  mocks.webhooks.resendWebhookDelivery.mockResolvedValue({ success: true, data: delivery });
  mocks.webhooks.listWebhooks.mockResolvedValue({ success: true, data: [] });
});

/** Every action, called on a store with valid input. */
const CALLS: Record<string, (storeId: string) => Promise<{ success: boolean; error?: string }>> = {
  createKey: (store) => actions.createStoreApiKey(store, KEY_INPUT),
  revokeKey: (store) => actions.revokeStoreApiKey(store, ID),
  createWebhook: (store) => actions.createStoreWebhook(store, WEBHOOK_INPUT),
  deleteWebhook: (store) => actions.deleteStoreWebhook(store, ID),
  turnOn: (store) => actions.setStoreWebhookEnabled(store, ID, true),
  turnOff: (store) => actions.setStoreWebhookEnabled(store, ID, false),
  test: (store) => actions.testStoreWebhook(store, ID),
  deliveries: (store) => actions.loadStoreWebhookDeliveries(store, ID),
  resend: (store) => actions.resendStoreWebhookDelivery(store, ID, DELIVERY),
};

const libCalls = () => [...Object.values(mocks.agents), ...Object.values(mocks.webhooks)].flatMap((fn) => fn.mock.calls);

describe("API and webhooks actions", () => {
  it.each(Object.keys(CALLS))("%s: refuses someone else's store, and an id that is no store", async (name) => {
    expect(await CALLS[name]!(OTHER_STORE)).toEqual({ success: false, error: "notFound" });
    expect(await CALLS[name]!("not-a-store")).toEqual({ success: false, error: "notFound" });
    expect(libCalls()).toEqual([]);
  });

  it.each(Object.keys(CALLS))("%s: passes the session's seller and the checked store", async (name) => {
    expect((await CALLS[name]!(STORE)).success).toBe(true);
    expect(libCalls()).toHaveLength(1);
    expect(libCalls()[0]![0]).toMatchObject({ sellerId: SELLER, storeId: STORE });
  });

  it("on an archived store, adds and sends nothing but still stops things", async () => {
    for (const name of ["createKey", "createWebhook", "turnOn", "test", "resend"]) {
      expect(await CALLS[name]!(ARCHIVED), name).toEqual({ success: false, error: "readOnly" });
    }
    expect(libCalls()).toEqual([]);
    for (const name of ["revokeKey", "deleteWebhook", "turnOff", "deliveries"]) {
      expect((await CALLS[name]!(ARCHIVED)).success, name).toBe(true);
    }
  });

  it("makes a key or a webhook only for a fully checked session", async () => {
    await CALLS.createKey!(STORE);
    await CALLS.createWebhook!(STORE);
    for (const [, options] of mocks.requireStore.mock.calls) expect(options).toEqual({ forWrite: true, verifiedSession: true });
  });

  it("refuses invalid input before the lib is called", async () => {
    const badKeys = [
      null,
      {},
      { ...KEY_INPUT, name: "   " },
      { ...KEY_INPUT, name: "x".repeat(101) },
      { ...KEY_INPUT, scopes: ["orders.refund"] },
      { ...KEY_INPUT, expiresInDays: 7 },
      { ...KEY_INPUT, expiresInDays: undefined },
      { ...KEY_INPUT, expiresAt: "2099-01-01T00:00:00Z" },
      { ...KEY_INPUT, sellerId: OTHER_SELLER },
    ];
    for (const input of badKeys) expect(await actions.createStoreApiKey(STORE, input), JSON.stringify(input)).toEqual({ success: false, error: "invalidInput" });

    const badWebhooks = [undefined, { ...WEBHOOK_INPUT, events: [] }, { ...WEBHOOK_INPUT, events: ["wallet.changed"] }, { ...WEBHOOK_INPUT, url: "" }, { ...WEBHOOK_INPUT, storeId: OTHER_STORE }];
    for (const input of badWebhooks) expect(await actions.createStoreWebhook(STORE, input)).toEqual({ success: false, error: "invalidInput" });

    expect(await actions.revokeStoreApiKey(STORE, "1 OR 1=1")).toEqual({ success: false, error: "notFound" });
    expect(await actions.deleteStoreWebhook(STORE, "")).toEqual({ success: false, error: "notFound" });
    expect(await actions.setStoreWebhookEnabled(STORE, ID, "yes" as never)).toEqual({ success: false, error: "invalidInput" });
    expect(await actions.resendStoreWebhookDelivery(STORE, ID, "x")).toEqual({ success: false, error: "notFound" });
    expect(libCalls()).toEqual([]);
  });

  it("always adds store.read and works out the expiry itself", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-03T10:00:00Z") });
    try {
      await actions.createStoreApiKey(STORE, KEY_INPUT);
      await actions.createStoreApiKey(STORE, { name: "Reports", scopes: [], expiresInDays: null });
    } finally {
      vi.useRealTimers();
    }
    expect(mocks.agents.createApiKey.mock.calls.map(([, input]) => input)).toEqual([
      { name: "Reports", scopes: ["store.read", "customers.read"], expiresAt: "2027-01-02T10:00:00.000Z" },
      { name: "Reports", scopes: ["store.read"], expiresAt: null },
    ]);
  });

  it("keeps a webhook's customer details off unless asked", async () => {
    await actions.createStoreWebhook(STORE, { url: WEBHOOK_INPUT.url, events: WEBHOOK_INPUT.events });
    expect(mocks.webhooks.createWebhook.mock.calls[0]![1]).toMatchObject({ includeCustomer: false });
  });

  it("shows a key or secret in its own answer only: not in lists, logs or revalidated paths", async () => {
    expect(await actions.createStoreApiKey(STORE, KEY_INPUT)).toMatchObject({ success: true, data: { token: TOKEN } });
    expect(await actions.createStoreWebhook(STORE, WEBHOOK_INPUT)).toMatchObject({ success: true, data: { secret: SECRET } });
    const screen = await DeveloperApiSettings({ store: { id: STORE, sellerId: SELLER, name: "Nile" } as never, readOnly: false });
    const deliveries = await actions.loadStoreWebhookDeliveries(STORE, ID);
    const seen = JSON.stringify([screen.props, deliveries, mocks.revalidate.mock.calls, mocks.log.mock.calls]);
    expect(seen).toContain("Reports");
    expect(seen).not.toContain(TOKEN);
    expect(seen).not.toContain(SECRET);
    // Nor what the receiver answered.
    expect(seen).not.toContain("stack trace");
  });

  it("says why, in the screen's words", async () => {
    mocks.agents.createApiKey.mockResolvedValue({ success: false, error: "limit_reached" });
    expect(await CALLS.createKey!(STORE)).toEqual({ success: false, error: "limitReached" });
    mocks.webhooks.createWebhook.mockResolvedValue({ success: false, error: "invalid_url", problem: "private_address" });
    expect(await CALLS.createWebhook!(STORE)).toEqual({ success: false, error: "invalidUrl", problem: "private_address" });
    mocks.webhooks.testWebhook.mockResolvedValue({ success: false, error: "rate_limited" });
    expect(await CALLS.test!(STORE)).toEqual({ success: false, error: "testLimit" });
    expect(await CALLS.revokeKey!(STORE)).toEqual({ success: true, data: { webhooksOff: 2 } });
    mocks.agents.revokeApiKey.mockResolvedValue({ success: false });
    expect(await CALLS.revokeKey!(STORE)).toEqual({ success: false, error: "notFound" });
    mocks.webhooks.listWebhookDeliveries.mockRejectedValue(new Error("db down"));
    expect(await CALLS.deliveries!(STORE)).toEqual({ success: false, error: "generic" });
    expect(mocks.log).toHaveBeenCalledOnce();
  });

  it("limits changes, but a seller at the limit can still stop a key", async () => {
    mocks.allowSave = false;
    expect(await CALLS.createKey!(STORE)).toEqual({ success: false, error: "rateLimited" });
    expect((await CALLS.revokeKey!(STORE)).success).toBe(true);
  });
});

describe("the screen's data", () => {
  const load = async () => (await DeveloperApiSettings({ store: { id: STORE, sellerId: SELLER, name: "Nile" } as never, readOnly: false })).props.screen;

  it("shows webhooks as not available before migration 0198, with the keys working", async () => {
    mocks.webhooks.listWebhooks.mockResolvedValue({ success: false, error: "not_available" });
    expect(await load()).toMatchObject({ keys: [KEY], webhooks: { state: "not_available" }, limits: { perMinute: 120, perDay: 20_000, changesPerMinute: 30 } });
  });

  it("locks adding on a plan without the API, and says when something stopped (F-204)", async () => {
    expect(await load()).toMatchObject({ locked: false });
    for (const plan of ["free", "basic"]) {
      mocks.plan = plan;
      try {
        // From before the locks: still listed and working.
        expect(await load()).toMatchObject({ keys: [KEY], locked: { paused: false } });
        mocks.agents.listApiKeys.mockResolvedValue([{ ...KEY, createdAt: "2027-03-01T00:00:00.000Z" }]);
        expect(await load()).toMatchObject({ locked: { paused: true } });
        mocks.agents.listApiKeys.mockResolvedValue([KEY]);
      } finally {
        mocks.plan = "pro";
      }
    }
    mocks.agents.createApiKey.mockResolvedValue({ success: false, error: "plan_required" });
    expect(await CALLS.createKey!(STORE)).toEqual({ success: false, error: "planRequired" });
    mocks.webhooks.createWebhook.mockResolvedValue({ success: false, error: "plan_required" });
    expect(await CALLS.createWebhook!(STORE)).toEqual({ success: false, error: "planRequired" });
  });

  it("keeps one list when the other can't be read", async () => {
    mocks.agents.listApiKeys.mockRejectedValue(new Error("db down"));
    expect(await load()).toMatchObject({ keys: null, webhooks: { state: "ready", list: [] } });
    mocks.agents.listApiKeys.mockResolvedValue([]);
    mocks.webhooks.listWebhooks.mockRejectedValue(new Error("db down"));
    expect(await load()).toMatchObject({ keys: [], webhooks: { state: "error" } });
  });
});
