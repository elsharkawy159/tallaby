import { describe, expect, it } from "vitest";
import {
  effectiveStoreWhatsApp,
  formatWhatsAppAddress,
  formatWhatsAppItems,
  formatWhatsAppTotal,
  whatsAppOrderDetailsParams,
  isWhatsAppOptedOut,
  readWhatsAppOrderLocale,
  resolveWhatsAppLocale,
  whatsAppCarrierLabel,
  whatsAppGateFailure,
  whatsAppReplyText,
  type WhatsAppGateInput,
} from "./order-message.lib";
import { WHATSAPP_EVENTS, WHATSAPP_STATUS_EVENTS } from "./events.lib";

describe("readWhatsAppOrderLocale", () => {
  it("reads the checkout language, old orders with a ticked box too", () => {
    expect(readWhatsAppOrderLocale({ whatsapp: { locale: "en" } })).toBe("en");
    expect(readWhatsAppOrderLocale({ whatsapp: { optIn: true, locale: "ar", at: "2026-11-26T10:00:00Z" } })).toBe("ar");
  });
  it("is null for anything else", () => {
    for (const metadata of [null, undefined, [], "x", {}, { whatsapp: null }, { whatsapp: "yes" }, { whatsapp: { locale: "fr" } }]) {
      expect(readWhatsAppOrderLocale(metadata)).toBeNull();
    }
  });
});

describe("resolveWhatsAppLocale", () => {
  it("prefers checkout, then the store, then Arabic", () => {
    expect(resolveWhatsAppLocale("en", "ar")).toBe("en");
    expect(resolveWhatsAppLocale(null, "en")).toBe("en");
    expect(resolveWhatsAppLocale("fr", "de")).toBe("ar");
  });
});

describe("formatWhatsAppTotal", () => {
  it("formats in the order currency", () => {
    expect(formatWhatsAppTotal("450.00", "EGP", "en")).toMatch(/EGP\s?450/);
    expect(formatWhatsAppTotal("12.5", "SAR", "en")).toMatch(/SAR\s?12\.5/);
    expect(formatWhatsAppTotal("450", null, "ar")).toContain("٤٥٠");
  });
  it("never throws on bad input", () => {
    expect(formatWhatsAppTotal("abc", "egp", "en")).toMatch(/EGP\s?0/);
  });
});

describe("whatsAppCarrierLabel", () => {
  it("names Bosta and the store's own delivery", () => {
    expect(whatsAppCarrierLabel("bosta", "en")).toBe("Bosta");
    expect(whatsAppCarrierLabel("seller", "ar")).toBe("المتجر");
    expect(whatsAppCarrierLabel(null, "en")).toBe("The store");
    expect(whatsAppCarrierLabel("Aramex", "en")).toBe("Aramex");
  });
});

describe("effectiveStoreWhatsApp", () => {
  it("sends only the free confirmation by default (F-127)", () => {
    expect(effectiveStoreWhatsApp(null, { storesDefaultOn: true }, false)).toEqual({ enabled: true, events: ["order_placed"] });
    expect(effectiveStoreWhatsApp({ enabled: true, events: ["order_placed"] }, { storesDefaultOn: false }, false)).toEqual({
      enabled: true,
      events: ["order_placed"],
    });
  });

  it("takes the status events from the paid pack, never from an old row that lists them", () => {
    expect(effectiveStoreWhatsApp({ enabled: true, events: [...WHATSAPP_EVENTS] }, { storesDefaultOn: true }, false).events).toEqual(["order_placed"]);
    expect(effectiveStoreWhatsApp(null, { storesDefaultOn: true }, true).events).toEqual([...WHATSAPP_EVENTS]);
  });

  it("keeps the pack when the seller turned only the confirmation off", () => {
    expect(effectiveStoreWhatsApp({ enabled: true, events: [] }, { storesDefaultOn: true }, true).events).toEqual([...WHATSAPP_STATUS_EVENTS]);
    expect(effectiveStoreWhatsApp({ enabled: true, events: [] }, { storesDefaultOn: true }, false).events).toEqual([]);
  });

  it("is on for a store with no row under the default-on admin setting, and an uninstall row turns it off (owner, 2026-12-02)", () => {
    expect(effectiveStoreWhatsApp(null, { storesDefaultOn: true }, false).enabled).toBe(true);
    expect(effectiveStoreWhatsApp({ enabled: false, events: [...WHATSAPP_EVENTS] }, { storesDefaultOn: true }, true).enabled).toBe(false);
  });
});

describe("isWhatsAppOptedOut", () => {
  it("is global until the shopper replies START", () => {
    expect(isWhatsAppOptedOut(null)).toBe(false);
    expect(isWhatsAppOptedOut({ optedInAt: null, optedOutAt: "2026-11-02T00:00:00Z" })).toBe(true);
    expect(isWhatsAppOptedOut({ optedInAt: "2026-11-01T00:00:00Z", optedOutAt: "2026-11-02T00:00:00Z" })).toBe(true);
    expect(isWhatsAppOptedOut({ optedInAt: "2026-11-03T00:00:00Z", optedOutAt: "2026-11-02T00:00:00Z" })).toBe(false);
  });
});

describe("whatsAppGateFailure", () => {
  const ok: WhatsAppGateInput = {
    configured: true,
    settings: { enabled: true, storesDefaultOn: false, eventsEnabled: [...WHATSAPP_EVENTS], metaRateMicros: {}, sellerPriceUsdCents: 0 },
    event: "order_placed",
    order: { storeId: "s", isTest: false, status: "pending" },
    store: { enabled: true, events: [...WHATSAPP_EVENTS] },
    muted: false,
    phone: "201012345678",
    contact: null,
  };

  it("passes when every gate holds", () => {
    expect(whatsAppGateFailure(ok)).toBeNull();
  });

  it("never tells a pickup customer their order shipped (F-194)", () => {
    const pickup = { ...ok.order!, pickup: true };
    const events = ["order_placed", "order_confirmed", "order_shipped", "order_delivered", "order_cancelled"] as const;
    const allowed = events.filter(
      (event) =>
        whatsAppGateFailure({ ...ok, event, order: pickup, settings: { ...ok.settings!, eventsEnabled: [...events] }, store: { enabled: true, events: [...events] } }) === null,
    );
    expect(allowed).toEqual(["order_placed", "order_cancelled"]);
  });

  it("stops at each gate", () => {
    expect(whatsAppGateFailure({ ...ok, configured: false })).toBe("not_configured");
    expect(whatsAppGateFailure({ ...ok, settings: null })).toBe("disabled");
    expect(whatsAppGateFailure({ ...ok, settings: { ...ok.settings!, enabled: false } })).toBe("disabled");
    expect(whatsAppGateFailure({ ...ok, settings: { ...ok.settings!, eventsEnabled: [] } })).toBe("event_disabled");
    expect(whatsAppGateFailure({ ...ok, order: null })).toBe("order_not_found");
    expect(whatsAppGateFailure({ ...ok, order: { ...ok.order!, storeId: null } })).toBe("no_store");
    expect(whatsAppGateFailure({ ...ok, order: { ...ok.order!, isTest: true } })).toBe("test_order");
    expect(whatsAppGateFailure({ ...ok, order: { ...ok.order!, status: "payment_processing" } })).toBe("awaiting_payment");
    expect(whatsAppGateFailure({ ...ok, store: null })).toBe("store_disabled");
    expect(whatsAppGateFailure({ ...ok, store: { enabled: true, events: ["order_shipped"] } })).toBe("store_event_disabled");
    expect(whatsAppGateFailure({ ...ok, muted: true })).toBe("muted");
    expect(whatsAppGateFailure({ ...ok, phone: null })).toBe("invalid_phone");
    expect(whatsAppGateFailure({ ...ok, contact: { optedInAt: null, optedOutAt: "2026-01-01T00:00:00Z" } })).toBe("opted_out");
  });

  it("skips the confirmed and cancelled templates after a button tap only", () => {
    expect(whatsAppGateFailure({ ...ok, event: "order_confirmed", byCustomerButton: true })).toBe("by_customer");
    expect(whatsAppGateFailure({ ...ok, event: "order_cancelled", byCustomerButton: true })).toBe("by_customer");
    expect(whatsAppGateFailure({ ...ok, event: "order_shipped", byCustomerButton: true })).toBeNull();
  });
});

describe("whatsAppReplyText", () => {
  it("names the order and the store in both languages", () => {
    for (const locale of ["ar", "en"] as const) {
      for (const kind of ["confirmed", "cancelled", "already_confirmed", "already_cancelled", "deposit_due", "refused"] as const) {
        const text = whatsAppReplyText(kind, locale, { orderNumber: "TB-1", storeName: "Rose" });
        expect(text).toContain("TB-1");
        expect(text).toContain("Rose");
      }
      expect(whatsAppReplyText("opted_out", locale).length).toBeGreaterThan(10);
    }
  });
  it("flattens and caps store-supplied names", () => {
    const text = whatsAppReplyText("confirmed", "en", { orderNumber: "1", storeName: `A\n\nB${"x".repeat(100)}` });
    expect(text).not.toContain("\n");
    expect(text).toContain("A B");
  });
});

describe("formatWhatsAppItems", () => {
  const mug = { productName: "مج حراري استانلس", variantName: "وردي", quantity: 1 };
  const bag = { productName: "شنطة قماش", variantName: null, quantity: 2 };

  it("writes every line on one line, name - variant ×qty", () => {
    expect(formatWhatsAppItems([mug, bag], "ar")).toBe("مج حراري استانلس - وردي ×1، شنطة قماش ×2");
    expect(
      formatWhatsAppItems(
        [
          { productName: "Mug", variantName: "Pink", quantity: 1 },
          { productName: "Bag", variantName: " ", quantity: 2 },
        ],
        "en"
      )
    ).toBe("Mug - Pink ×1, Bag ×2");
  });

  it("never sends newlines, tabs, runs of spaces or an empty value", () => {
    const text = formatWhatsAppItems([{ productName: "Mug\n\tXL", variantName: "a     b", quantity: 0 }], "en");
    expect(text).toBe("Mug XL - a b ×1");
    expect(formatWhatsAppItems([], "ar")).toBe("-");
  });

  it("stops at a whole item and says how many are left", () => {
    const lines = Array.from({ length: 30 }, (_, i) => ({ productName: `Product number ${i + 1}`, variantName: "Large", quantity: 1 }));
    const en = formatWhatsAppItems(lines, "en");
    expect(en.length).toBeLessThanOrEqual(300);
    expect(en).toMatch(/^Product number 1 - Large ×1, .* - Large ×1 … and \d+ more$/);
    const shown = en.split(" … ")[0]!.split(", ").length;
    expect(en.endsWith(`and ${30 - shown} more`)).toBe(true);
    const ar = formatWhatsAppItems(lines, "ar");
    expect(ar.length).toBeLessThanOrEqual(300);
    expect(ar).toMatch(/ … و\d+ منتجات أخرى$/);
    expect(formatWhatsAppItems([mug, bag], "ar", 38)).toBe("مج حراري استانلس - وردي ×1 … ومنتج آخر");
  });

  it("shortens a single item that is too long", () => {
    const one = formatWhatsAppItems([{ productName: "x".repeat(400), variantName: null, quantity: 1 }], "en");
    expect(one.length).toBe(300);
    expect(one.endsWith("…")).toBe(true);
    const two = formatWhatsAppItems([{ productName: "x".repeat(400), variantName: null, quantity: 1 }, bag], "en");
    expect(two.length).toBeLessThanOrEqual(300);
    expect(two.endsWith("… and 1 more")).toBe(true);
  });
});

describe("formatWhatsAppAddress", () => {
  it("joins the parts on one line, skipping empty and repeated parts", () => {
    expect(formatWhatsAppAddress(["شارع إحسان عبد القدوس", null, "مصر الجديدة", "القاهرة"], "ar")).toBe(
      "شارع إحسان عبد القدوس، مصر الجديدة، القاهرة"
    );
    expect(formatWhatsAppAddress(["12 Nile St\nFlat 3", "", "Cairo", "cairo"], "en")).toBe("12 Nile St Flat 3, Cairo");
  });

  it("is `-` with no address and capped when long", () => {
    expect(formatWhatsAppAddress([], "ar")).toBe("-");
    expect(formatWhatsAppAddress([" ", null], "en")).toBe("-");
    expect(formatWhatsAppAddress(["y".repeat(500)], "en").length).toBe(200);
  });
});

describe("whatsAppOrderDetailsParams", () => {
  const source = {
    subtotal: "350.00",
    shippingCost: "60.00",
    discountAmount: "0.00",
    currency: "EGP",
    lines: [{ productName: "Mug", variantName: "Pink", quantity: 1 }],
    addressParts: ["12 Nile St", null, "Heliopolis", "Cairo"],
  };

  it("formats the amounts like the total, with the discount always present", () => {
    const money = (v: string | number, l: "ar" | "en") => formatWhatsAppTotal(v, "EGP", l).replace(/\s+/g, " ");
    const en = whatsAppOrderDetailsParams(source, "en");
    expect(en).toEqual({
      items: "Mug - Pink ×1",
      subtotal: money("350.00", "en"),
      shipping: money("60.00", "en"),
      discount: money(0, "en"),
      address: "12 Nile St, Heliopolis, Cairo",
    });
    const ar = whatsAppOrderDetailsParams({ ...source, discountAmount: "25.5" }, "ar");
    expect(ar.discount).toBe(money(25.5, "ar"));
    expect(whatsAppOrderDetailsParams({ ...source, discountAmount: null }, "ar").discount).toBe(money(0, "ar"));
  });

  it("never returns an empty or multi-line value", () => {
    const params = whatsAppOrderDetailsParams({ ...source, lines: [], addressParts: [] }, "ar");
    for (const value of Object.values(params)) {
      expect(value).toBeTruthy();
      expect(value).not.toMatch(/[\n\t]| {4,}/);
    }
    expect(params.items).toBe("-");
    expect(params.address).toBe("-");
  });
});
