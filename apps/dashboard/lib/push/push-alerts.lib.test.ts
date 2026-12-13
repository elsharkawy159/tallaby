import { describe, expect, it } from "vitest";
import { RETIRED_SELLER_TYPES, SELLER_NOTIFICATION_TYPES } from "@workspace/lib/notifications";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { pushPrefsInputSchema, pushSubscriptionInputSchema } from "./push-alerts.dto";
import {
  ALWAYS_PUSHED_TYPES,
  BELL_TEXT_PUSH_TYPES,
  buildPushPayload,
  DEFAULT_PUSH_PREFS,
  isAllowedPushEndpoint,
  isGonePushStatus,
  lockedSafePushRows,
  normalizePushPrefs,
  orderIdsNeedingAmount,
  parseVapidConfig,
  ORDER_LOCKED_TYPES,
  planPushDeliveries,
  pushCategoryOf,
  pushDeliveryOptions,
  pushDeviceLabel,
  PUSH_TTL_SECONDS,
  PUSH_URGENT_TTL_SECONDS,
  withNotificationParam,
  PUSHED_NOTIFICATION_TYPES,
  safePushPath,
  sellersWithOrderRows,
  type PushCandidate,
  type PushDevice,
} from "./push-alerts.lib";

const SELLER_A = "11111111-1111-4111-8111-111111111111";
const SELLER_B = "22222222-2222-4222-8222-222222222222";
const ORDER = "33333333-3333-4333-8333-333333333333";
const STORE = "44444444-4444-4444-8444-444444444444";
const NOW = new Date("2026-10-30T12:00:00Z");

function row(over: Partial<PushCandidate> = {}): PushCandidate {
  return {
    id: "55555555-5555-4555-8555-555555555555",
    sellerId: SELLER_A,
    storeId: STORE,
    type: "order_created",
    data: { orderId: ORDER, orderNumber: "1042" },
    createdAt: "2026-10-30T11:58:00Z",
    ...over,
  };
}

describe("order alerts before activation (F-84, owner 2026-11-16)", () => {
  const locked = new Set([SELLER_A]);

  it("masks a locked seller's new order, drops the other order rows and nothing else", () => {
    const rows = [...ORDER_LOCKED_TYPES, "low_stock", "top_up_approved", "admin_message"].map((type) => row({ type }));
    const out = lockedSafePushRows(rows, locked);
    expect(out.map((r) => r.type)).toEqual(["order_created", "low_stock", "top_up_approved", "admin_message"]);
    expect(out[0]!.data).toEqual({ locked: true });
    expect(out[1]!.data).toEqual(row().data);
  });

  it("keeps the same order rows, in full, for an activated seller", () => {
    const rows = ORDER_LOCKED_TYPES.map((type) => row({ type, sellerId: SELLER_B }));
    expect(lockedSafePushRows(rows, locked)).toEqual(rows);
    expect(lockedSafePushRows(rows, new Set())).toEqual(rows);
  });

  it("never pushes the retired first-order row, locked or not", () => {
    const rows = [row({ type: "first_order_top_up" }), row({ type: "first_order_top_up", sellerId: SELLER_B })];
    expect(lockedSafePushRows(rows, locked)).toEqual([]);
    expect(pushCategoryOf("first_order_top_up")).toBeNull();
  });

  it("a masked new order says only that an order came, links to top-up and reads no amount", () => {
    const [masked] = lockedSafePushRows([row()], locked);
    expect(orderIdsNeedingAmount([masked!])).toEqual([]);
    // The stub echoes any value it is given: a masked row passes none.
    const t = (key: string, values?: Record<string, string | number>) => (values ? `${key}|${JSON.stringify(values)}` : key);
    const p = buildPushPayload(masked!, "ar", t, "EGP 250");
    expect([p.title, p.body, p.url]).toEqual(["order_created.lockedTitle", "order_created.lockedBody", `/wallet/top-up?n=${row().id}`]);
    expect(JSON.stringify(p)).not.toMatch(/1042|250|33333333/);
  });

  it("only checks sellers who have an order row, once each", () => {
    const rows = [row(), row({ type: "carrier_needs_attention" }), row({ sellerId: SELLER_B, type: "low_stock" })];
    expect(sellersWithOrderRows(rows)).toEqual([SELLER_A]);
  });
});

function device(sellerId: string, id = `dev-${sellerId.slice(0, 4)}`): PushDevice {
  return { id, sellerId, endpoint: "https://fcm.googleapis.com/fcm/send/abc", p256dh: "k", auth: "a", locale: "ar" };
}

describe("type → push category", () => {
  it("maps every bell type to a switch (0131), Tallaby messages to none", () => {
    expect(pushCategoryOf("order_created")).toBe("newOrder");
    expect(pushCategoryOf("carrier_needs_attention")).toBe("orderProblem");
    expect(pushCategoryOf("carrier_shipment_failed")).toBe("orderProblem");
    expect(pushCategoryOf("review_received")).toBe("account");
    expect(pushCategoryOf("welcome_gift_granted")).toBe("account");
    expect(pushCategoryOf("admin_message")).toBeNull();
    expect(pushCategoryOf("toString")).toBeNull();
  });

  it("pushes every seller bell type that is still shown", () => {
    for (const type of SELLER_NOTIFICATION_TYPES.filter((type) => !(RETIRED_SELLER_TYPES as readonly string[]).includes(type))) {
      expect(pushCategoryOf(type) !== null || ALWAYS_PUSHED_TYPES.has(type), type).toBe(true);
    }
  });

  it("says what the customer answered on WhatsApp, with the order number, in both languages", () => {
    for (const messages of [ar, en]) {
      const texts = messages.notifications.types;
      for (const type of ["whatsapp_order_confirmed", "whatsapp_order_cancelled"] as const) {
        expect(pushCategoryOf(type)).toBe("newOrder");
        expect(ORDER_LOCKED_TYPES).toContain(type);
        expect(texts[type].body).toContain("{orderNumber}");
      }
    }
  });

  it("types without a push text have bell text in both languages", () => {
    for (const messages of [ar, en]) {
      const texts = messages.notifications.types as Record<string, { title?: string; body?: string }>;
      for (const type of BELL_TEXT_PUSH_TYPES) {
        expect(texts[type]?.title, type).toBeTruthy();
        expect(texts[type]?.body, type).toBeTruthy();
      }
    }
  });

  it("the locked new-order text and the bell's masked row exist in both languages, with no order details", () => {
    for (const messages of [ar, en]) {
      const push = messages.pushAlerts.messages.order_created as Record<string, string>;
      const bell = (messages.notifications.types as Record<string, { title?: string; body?: string }>).order_locked;
      for (const text of [push.lockedTitle, push.lockedBody, bell?.title, bell?.body]) {
        expect(text).toBeTruthy();
        expect(text).not.toContain("{");
      }
    }
    expect(ar.notifications.types.order_locked.title).toBe("وصلك طلب جديد");
  });

  it("every pushed type has a title and body in both languages", () => {
    for (const messages of [ar, en]) {
      const texts = messages.pushAlerts.messages as Record<string, { title?: string; body?: string }>;
      for (const type of PUSHED_NOTIFICATION_TYPES) {
        expect(texts[type]?.title, type).toBeTruthy();
        expect(texts[type]?.body, type).toBeTruthy();
      }
    }
  });
});

describe("prefs", () => {
  it("defaults to all on and fills missing fields", () => {
    expect(normalizePushPrefs(null)).toEqual(DEFAULT_PUSH_PREFS);
    expect(normalizePushPrefs({ newOrder: false })).toEqual({ newOrder: false, orderProblem: true, lowStock: true, account: true });
  });

  it("the input schema is strict", () => {
    const all = { newOrder: true, orderProblem: false, lowStock: true, account: true };
    expect(pushPrefsInputSchema.safeParse(all).success).toBe(true);
    expect(pushPrefsInputSchema.safeParse({ newOrder: true, orderProblem: false, lowStock: true }).success).toBe(false);
    expect(pushPrefsInputSchema.safeParse({ ...all, x: 1 }).success).toBe(false);
  });
});

describe("planPushDeliveries (claim selection)", () => {
  const devices = new Map([
    [SELLER_A, [device(SELLER_A, "a1"), device(SELLER_A, "a2")]],
    [SELLER_B, [device(SELLER_B, "b1")]],
  ]);

  it("sends a recent new order to each of the seller's devices only", () => {
    const out = planPushDeliveries([row()], new Map(), devices, NOW);
    expect(out.map((d) => d.device.id)).toEqual(["a1", "a2"]);
    expect(out.every((d) => d.category === "newOrder")).toBe(true);
  });

  it("skips unknown types, old rows, switched-off types and sellers without devices", () => {
    const rows = [
      row({ type: "something_new" }),
      row({ createdAt: "2026-10-30T10:30:00Z" }),
      row({ sellerId: SELLER_B }),
      row({ sellerId: SELLER_B, type: "review_received" }),
      row({ sellerId: "66666666-6666-4666-8666-666666666666" }),
    ];
    const prefs = new Map([[SELLER_B, { ...DEFAULT_PUSH_PREFS, newOrder: false, account: false }]]);
    expect(planPushDeliveries(rows, prefs, devices, NOW)).toEqual([]);
  });

  it("pushes Tallaby messages even with every switch off", () => {
    const off = { newOrder: false, orderProblem: false, lowStock: false, account: false };
    const out = planPushDeliveries([row({ sellerId: SELLER_B, type: "admin_message" })], new Map([[SELLER_B, off]]), devices, NOW);
    expect(out.map((d) => [d.device.id, d.category])).toEqual([["b1", null]]);
  });

  it("never sends one seller's row to another seller's device", () => {
    const mixed = new Map([[SELLER_A, [device(SELLER_B, "b9")]]]);
    expect(planPushDeliveries([row()], new Map(), mixed, NOW)).toEqual([]);
  });

  it("only asks for amounts of store orders", () => {
    expect(orderIdsNeedingAmount([row(), row({ storeId: null }), row({ type: "carrier_needs_attention" })])).toEqual([ORDER]);
    expect(orderIdsNeedingAmount([row({ data: { orderId: "x" } })])).toEqual([]);
  });
});

describe("buildPushPayload", () => {
  const t = (key: string, values?: Record<string, string | number>) => `${key}|${values?.orderNumber}|${values?.amount}`;

  it("uses the amount body when an amount is known, and links to the order", () => {
    const p = buildPushPayload(row(), "ar", t, "EGP 250");
    expect(p.title).toBe("order_created.title|1042|EGP 250");
    expect(p.body).toBe("order_created.bodyWithAmount|1042|EGP 250");
    // The row's store opens that store's orders (F-145d).
    expect(p.url).toBe(`/stores/${STORE}/orders?order=${ORDER}&n=${row().id}`);
    expect(buildPushPayload(row({ storeId: null }), "ar", t).url).toBe(`/orders?order=${ORDER}&n=${row().id}`);
    expect(p.dir).toBe("rtl");
  });

  it("carries the bell row id as id and tag, and the unread count", () => {
    const p = buildPushPayload(row(), "en", t, null, undefined, 4);
    expect(p.id).toBe(row().id);
    expect(p.tag).toBe(row().id);
    expect(p.unread).toBe(4);
    expect(buildPushPayload(row(), "en", t).unread).toBeNull();
  });

  it("falls back to the plain body, and only reads the order number from data", () => {
    const p = buildPushPayload(row({ data: { orderNumber: "7", customerName: "X", phone: "010" } }), "en", t);
    expect(p.body).toBe("order_created.body|7|");
    expect(p.body).not.toContain("010");
    expect(p.url).toBe(`/stores/${STORE}/orders?n=${row().id}`);
    expect(p.dir).toBe("ltr");
  });

  it("low stock (F-10 type) maps to its switch and opens the products list", () => {
    expect(pushCategoryOf("low_stock")).toBe("lowStock");
    const p = buildPushPayload(row({ type: "low_stock", data: { name: "Mug", variantTitle: "Red" } }), "en", (key, v) => `${key}|${v?.productName}`);
    expect(p.body).toBe("low_stock.bodyWithProduct|Mug · Red");
    // The bell's own link when it has one (F-10: inventory page), else the products list.
    expect(p.url.startsWith("/products")).toBe(true);
    expect(buildPushPayload(row({ type: "low_stock", data: {} }), "en", (key) => key).body).toBe("low_stock.body");
    expect(p.url.startsWith("/")).toBe(true);
  });

  it("uses the bell text for account types", () => {
    const bell = { t: (key: string, v?: Record<string, string | number>) => `${key}|${v?.amount}`, values: { amount: "EGP 100" } };
    const p = buildPushPayload(row({ type: "top_up_approved", data: { amount: "100.00" } }), "en", t, null, bell);
    expect(p.title).toBe("top_up_approved.title|EGP 100");
    expect(p.body).toBe("top_up_approved.body|EGP 100");
    expect(p.url).toBe(`/wallet?n=${row().id}`);
  });

  it("shows a Tallaby message's own text and only an in-app link", () => {
    const p = buildPushPayload(row({ type: "admin_message", data: { title: "Hi", body: "Check this", link: "/wallet" } }), "en", t);
    expect([p.title, p.body, p.url]).toEqual(["Hi", "Check this", `/wallet?n=${row().id}`]);
    const evil = buildPushPayload(row({ type: "admin_message", data: { title: "", body: "x", link: "//evil.com" } }), "ar", t);
    expect(evil.url).toBe(`/?n=${row().id}`);
    expect(evil.title).toBe("طلبي");
  });

  it("clips long text", () => {
    const long = () => "x".repeat(500);
    const p = buildPushPayload(row(), "en", long);
    expect(p.title.length).toBeLessThanOrEqual(80);
    expect(p.body.length).toBeLessThanOrEqual(180);
  });
});

describe("real push text", () => {
  it("renders the Arabic and English messages with next-intl", async () => {
    const { createTranslator } = await import("next-intl");
    for (const [locale, messages] of [["ar", ar], ["en", en]] as const) {
      const t = createTranslator({ locale, messages, namespace: "pushAlerts.messages" } as never) as unknown as (
        key: string,
        values?: Record<string, string | number>,
      ) => string;
      const p = buildPushPayload(row(), locale, t, "250 EGP");
      expect(p.body).toContain("1042");
      expect(p.body).toContain("250 EGP");
    }
    // The first next-intl import can take over 5 s on a cold run.
  }, 30_000);
});

describe("push delivery options", () => {
  it("new orders are urgent and kept 12 h, everything else normal and 1 h", () => {
    expect(pushDeliveryOptions("newOrder")).toEqual({ urgent: true, ttl: PUSH_URGENT_TTL_SECONDS });
    expect(PUSH_URGENT_TTL_SECONDS).toBe(12 * 60 * 60);
    for (const category of ["orderProblem", "lowStock", "account", null] as const) {
      expect(pushDeliveryOptions(category)).toEqual({ urgent: false, ttl: PUSH_TTL_SECONDS });
    }
    expect(PUSH_TTL_SECONDS).toBe(60 * 60);
  });
});

describe("withNotificationParam", () => {
  const id = "55555555-5555-4555-8555-555555555555";
  it("adds n= and keeps the existing query and hash", () => {
    expect(withNotificationParam("/orders", id)).toBe(`/orders?n=${id}`);
    expect(withNotificationParam("/orders?order=1&tab=x", id)).toBe(`/orders?order=1&tab=x&n=${id}`);
    expect(withNotificationParam("/orders?n=old#top", id)).toBe(`/orders?n=${id}#top`);
  });
  it("never leaves the app", () => {
    expect(withNotificationParam("//evil.com/x", id)).toBe(`/?n=${id}`);
    expect(withNotificationParam("https://evil.com", id)).toBe(`/?n=${id}`);
  });
});

describe("pushDeviceLabel", () => {
  const cases: [string, string | null][] = [
    ["Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36", "Android · Chrome"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", "iPhone · Safari"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0", "Windows · Edge"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0", "Windows · Firefox"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15", "Mac · Safari"],
    ["Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36", "Android · Samsung Internet"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1", "iPhone · Chrome"],
    ["curl/8.0", null],
    ["", null],
  ];
  it.each(cases)("%s", (ua, label) => {
    expect(pushDeviceLabel(ua)).toBe(label);
  });
  it("handles null and stays within 80 characters", () => {
    expect(pushDeviceLabel(null)).toBeNull();
    expect((pushDeviceLabel(`Windows Chrome/1 ${"x".repeat(1000)}`) ?? "").length).toBeLessThanOrEqual(80);
  });
});

describe("safety helpers", () => {
  it("safePushPath keeps same-origin paths only", () => {
    expect(safePushPath("/orders?order=1")).toBe("/orders?order=1");
    expect(safePushPath("//evil.com")).toBe("/");
    expect(safePushPath("/\\evil.com")).toBe("/");
    expect(safePushPath("https://evil.com")).toBe("/");
    expect(safePushPath(null)).toBe("/");
  });

  it("accepts only known push services", () => {
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com/fcm/send/x")).toBe(true);
    expect(isAllowedPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x")).toBe(true);
    expect(isAllowedPushEndpoint("https://web.push.apple.com/x")).toBe(true);
    expect(isAllowedPushEndpoint("https://wns2-db5p.notify.windows.com/w/?token=x")).toBe(true);
    expect(isAllowedPushEndpoint("http://fcm.googleapis.com/x")).toBe(false);
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com.evil.com/x")).toBe(false);
    expect(isAllowedPushEndpoint("https://169.254.169.254/latest")).toBe(false);
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com:8443/x")).toBe(false);
  });

  it("validates the browser subscription", () => {
    const ok = { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh: "BOr_abc-123", auth: "xyz_0" }, expirationTime: null };
    expect(pushSubscriptionInputSchema.safeParse(ok).success).toBe(true);
    expect(pushSubscriptionInputSchema.safeParse({ ...ok, endpoint: "https://example.com/x" }).success).toBe(false);
    expect(pushSubscriptionInputSchema.safeParse({ ...ok, keys: { p256dh: "a b", auth: "x" } }).success).toBe(false);
  });

  it("deletes subscriptions on 404/410 only", () => {
    expect(isGonePushStatus(410)).toBe(true);
    expect(isGonePushStatus(404)).toBe(true);
    expect(isGonePushStatus(500)).toBe(false);
    expect(isGonePushStatus(undefined)).toBe(false);
  });

  it("parseVapidConfig needs all three valid values", () => {
    const env = {
      VAPID_PUBLIC_KEY: `B${"A".repeat(86)}`,
      VAPID_PRIVATE_KEY: "a".repeat(43),
      VAPID_SUBJECT: "mailto:support@tallaby.com",
    };
    expect(parseVapidConfig(env)).not.toBeNull();
    expect(parseVapidConfig({ ...env, VAPID_PRIVATE_KEY: undefined })).toBeNull();
    expect(parseVapidConfig({ ...env, VAPID_SUBJECT: "support@tallaby.com" })).toBeNull();
    expect(parseVapidConfig({ ...env, VAPID_PUBLIC_KEY: "short" })).toBeNull();
  });
});
