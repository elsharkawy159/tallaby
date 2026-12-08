import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OrderLock } from "../billing/order-lock.lib";
import type { WhatsAppGlobalSettings } from "./order-message.lib";

/** A fake db: each execute / select answers the next queued result; inserts are recorded. */
const state = vi.hoisted(() => ({
  execute: [] as unknown[][],
  selects: [] as unknown[][],
  inserted: [] as Record<string, unknown>[],
  insertError: null as unknown,
}));

vi.mock("@workspace/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@workspace/db")>();
  const chain = () => {
    const result = () => state.selects.shift() ?? [];
    const c: Record<string, unknown> = {};
    c.from = () => c;
    c.where = () => c;
    c.limit = async () => result();
    c.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) => Promise.resolve(result()).then(resolve, reject);
    return c;
  };
  const db = {
    execute: vi.fn(async () => state.execute.shift() ?? []),
    select: vi.fn(() => chain()),
    insert: vi.fn(() => ({
      values: (values: Record<string, unknown>) => ({
        onConflictDoNothing: () => ({
          returning: async () => {
            if (state.insertError) throw state.insertError;
            state.inserted.push(values);
            return [{ id: `00000000-0000-0000-0000-00000000000${state.inserted.length}` }];
          },
        }),
      }),
    })),
  };
  return { ...actual, db };
});

const env = vi.hoisted(() => ({ any: true, provider: true }));
vi.mock("./config.server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./config.server")>()),
  anyWhatsAppProviderConfigured: () => env.any,
  isWhatsAppProviderConfigured: () => env.provider,
}));

const settings = vi.hoisted(() => ({ value: null as WhatsAppGlobalSettings | null }));
vi.mock("./settings.server", () => ({
  getWhatsAppSettings: async () => settings.value,
  getStoreWhatsAppSettings: async () => null,
}));

const locks = vi.hoisted(() => ({ bySeller: new Map<string, OrderLock | Error>() }));
vi.mock("../billing/order-lock.server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../billing/order-lock.server")>()),
  readOrderLockStrict: async (sellerId: string) => {
    const lock = locks.bySeller.get(sellerId);
    if (lock instanceof Error) throw lock;
    if (!lock) throw new Error("no lock");
    return lock;
  },
}));

const { runSellerStoreOfflineWhatsApp, sellerOfflineSendTimeSkip } = await import("./seller-offline.server");
const { sendTimeSkip } = await import("./dispatch.server");
const { ORDERS_UNLOCKED } = await import("../billing/order-lock.lib");

const OFFLINE: OrderLock = {
  activated: false,
  ordersLocked: false,
  firstOrderId: null,
  pendingReview: false,
  grace: { endsAt: "2026-12-01T00:00:00.000Z", firstOrderReceived: false, endedBy: "days", offlineAt: "2026-12-01T00:00:00.000Z" },
  storeOffline: true,
};

const ON: WhatsAppGlobalSettings = {
  enabled: true,
  storesDefaultOn: true,
  eventsEnabled: ["order_placed"],
  metaRateMicros: {},
  sellerPriceUsdCents: 0,
  provider: "twilio",
  twilioFeeMicros: 5000,
};

/** 12:00 Cairo. */
const NOON = new Date("2026-12-08T10:00:00Z");

const candidate = (id: string, userPhone: string | null, supportPhone: string | null = null) => ({
  seller_id: id,
  user_phone: userPhone,
  support_phone: supportPhone,
  store_name: `Store ${id}`,
});

beforeEach(() => {
  state.execute = [];
  state.selects = [];
  state.inserted = [];
  state.insertError = null;
  env.any = true;
  env.provider = true;
  settings.value = ON;
  locks.bySeller.clear();
});

describe("runSellerStoreOfflineWhatsApp early returns", () => {
  it("does nothing without any provider env", async () => {
    env.any = false;
    expect(await runSellerStoreOfflineWhatsApp({ now: NOON })).toEqual({ status: "not_configured" });
  });

  it("does nothing outside 10:00 to 21:00 Cairo", async () => {
    expect(await runSellerStoreOfflineWhatsApp({ now: new Date("2026-12-08T20:00:00Z") })).toEqual({ status: "outside_hours" });
  });

  it("does nothing while WhatsApp is off or its settings can't be read", async () => {
    settings.value = { ...ON, enabled: false };
    expect(await runSellerStoreOfflineWhatsApp({ now: NOON })).toEqual({ status: "disabled" });
    settings.value = null;
    expect(await runSellerStoreOfflineWhatsApp({ now: NOON })).toEqual({ status: "disabled" });
  });

  it("does nothing when the active provider has no env", async () => {
    env.provider = false;
    expect(await runSellerStoreOfflineWhatsApp({ now: NOON })).toEqual({ status: "not_configured" });
  });

  it("reports migration_missing while 0205 isn't applied", async () => {
    state.execute = [[{ n: 0 }]];
    expect(await runSellerStoreOfflineWhatsApp({ now: NOON })).toEqual({ status: "migration_missing" });
  });

  it("queues nothing until the template is approved", async () => {
    state.execute = [[{ n: 2 }]];
    state.selects = [[{ status: "pending", contentSid: "HX1" }]];
    expect(await runSellerStoreOfflineWhatsApp({ now: NOON })).toEqual({ status: "template_not_approved" });
    state.execute = [[{ n: 2 }]];
    state.selects = [[]];
    expect(await runSellerStoreOfflineWhatsApp({ now: NOON })).toEqual({ status: "template_not_approved" });
    expect(state.inserted).toEqual([]);
  });

  it("stops at the daily cap", async () => {
    state.execute = [[{ n: 2 }], [{ n: 40 }]];
    state.selects = [[{ status: "approved", contentSid: "HX1" }]];
    expect(await runSellerStoreOfflineWhatsApp({ now: NOON })).toEqual({ status: "daily_cap" });
  });
});

describe("runSellerStoreOfflineWhatsApp", () => {
  const ready = (candidates: unknown[], contacts: unknown[] = [], today = 0) => {
    state.execute = [[{ n: 2 }], [{ n: today }], candidates];
    state.selects = [[{ status: "approved", contentSid: "HX1" }], contacts];
  };

  it("queues offline sellers with a valid phone, and skips the rest", async () => {
    ready(
      [
        candidate("a", "01012345678"),
        candidate("b", "bad", "bad"),
        candidate("c", "01111111111"),
        candidate("d", null, "01222222222"),
        candidate("e", "01555555555"),
        candidate("f", "01066666666"),
      ],
      [{ phone: "201111111111", optedInAt: null, optedOutAt: "2026-12-01T00:00:00Z" }],
    );
    locks.bySeller.set("a", OFFLINE);
    locks.bySeller.set("d", ORDERS_UNLOCKED);
    locks.bySeller.set("e", new Error("db down"));
    locks.bySeller.set("f", OFFLINE);
    const result = await runSellerStoreOfflineWhatsApp({ now: NOON });
    expect(result).toMatchObject({
      status: "done",
      candidates: 6,
      queued: 2,
      skipped: { invalidPhone: 1, optedOut: 1, lockUnreadable: 1, notOffline: 1, duplicate: 0 },
    });
    expect(state.inserted).toHaveLength(2);
    expect(state.inserted[0]).toMatchObject({
      sellerId: "a",
      storeId: null,
      orderId: null,
      event: "seller_store_offline",
      dedupeKey: "seller:a:store_offline",
      toPhone: "201012345678",
      locale: "ar",
      kind: "template",
      templateName: "tallaby_seller_store_offline",
      templateLanguage: "ar",
      payload: { params: { store_name: "Store a" } },
      provider: "twilio",
    });
  });

  it("queues no more than the run's share of the day", async () => {
    const many = Array.from({ length: 15 }, (_, i) => candidate(`s${i}`, `0101234${String(i).padStart(4, "0")}`));
    ready(many, [], 35);
    for (let i = 0; i < 15; i += 1) locks.bySeller.set(`s${i}`, OFFLINE);
    const result = await runSellerStoreOfflineWhatsApp({ now: NOON });
    expect(result).toMatchObject({ status: "done", queued: 5 });
    expect(state.inserted).toHaveLength(5);
  });

  it("reports migration_missing when the insert hits the old check", async () => {
    ready([candidate("a", "01012345678")]);
    locks.bySeller.set("a", OFFLINE);
    state.insertError = Object.assign(new Error("check"), { cause: { code: "23514" } });
    expect(await runSellerStoreOfflineWhatsApp({ now: NOON })).toEqual({ status: "migration_missing" });
  });
});

describe("send-time gates of a seller row", () => {
  const row = {
    id: "00000000-0000-0000-0000-000000000001",
    seller_id: "a",
    store_id: null,
    order_id: null,
    event: "seller_store_offline",
    to_phone: "201012345678",
    locale: "ar",
    kind: "template",
    template_name: "tallaby_seller_store_offline",
    template_language: "ar",
    payload: { params: { store_name: "Rose" } },
    attempts: 1,
    provider: "twilio",
  };

  it("sends while the stores are still offline for the trial", async () => {
    locks.bySeller.set("a", OFFLINE);
    state.selects = [[]];
    expect(await sendTimeSkip(row, ON)).toBeNull();
  });

  it("skips a phone that opted out", async () => {
    locks.bySeller.set("a", OFFLINE);
    state.selects = [[{ optedInAt: null, optedOutAt: "2026-12-01T00:00:00Z" }]];
    expect(await sendTimeSkip(row, ON)).toBe("opted_out");
  });

  it("skips a seller who topped up since", async () => {
    locks.bySeller.set("a", ORDERS_UNLOCKED);
    state.selects = [[]];
    expect(await sendTimeSkip(row, ON)).toBe("seller_not_offline");
    locks.bySeller.set("a", { ...OFFLINE, pendingReview: true, storeOffline: false });
    state.selects = [[]];
    expect(await sendTimeSkip(row, ON)).toBe("seller_not_offline");
  });

  it("skips when the lock can't be read, and a row with no seller", async () => {
    locks.bySeller.set("a", new Error("db down"));
    state.selects = [[]];
    expect(await sellerOfflineSendTimeSkip(row)).toBe("lock_unreadable");
    expect(await sellerOfflineSendTimeSkip({ ...row, seller_id: null })).toBe("no_seller");
  });
});
