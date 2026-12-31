import { describe, expect, it } from "vitest";
import { readShipbluSettings, validateShipbluKeyInput, validateShipbluSettingsInput } from "../../integrations/shipblu.lib";
import {
  buildShipbluOrder,
  matchShipbluGovernorate,
  matchShipbluPlace,
  shipbluIdempotencyKey,
  shipbluPlaceLabel,
  shipbluShipBlocker,
  type ShipbluOrderInput,
} from "./shipblu-order.lib";
import { requestShipbluPickup } from "./shipblu.client.server";
import { canCancelShipbluState, SHIPBLU_WEBHOOK_EVENTS, shipbluStateCode, shipbluStateEffect } from "./shipblu-states.lib";

const ORDER: ShipbluOrderInput = {
  orderNumber: "TL-1",
  prepaid: false,
  cashDuePiastres: 30_050,
  itemsPiastres: 25_000,
  customerName: "منى  عادل",
  phone: "+201012345678",
  fallbackPhone: null,
  email: null,
  addressLine1: "12 شارع عباس العقاد",
  addressLine2: null,
  city: "مدينة نصر",
  deliveryInstructions: null,
  orderNote: null,
  items: [{ name: "كوب", quantity: 2 }],
};
const SETTINGS = { size: 2 as const, allowToOpenPackage: true, note: "سهل الكسر" };

describe("ShipBlu settings", () => {
  it("falls back to safe defaults and rejects unknown keys", () => {
    expect(readShipbluSettings({ size: 5, requestPickup: false, webhookId: "x" })).toEqual({
      size: 1, allowToOpenPackage: false, requestPickup: false, note: "", keyHint: null, webhookId: null,
    });
    expect(validateShipbluSettingsInput({ size: 4 }).success).toBe(true);
    expect(validateShipbluSettingsInput({ size: 5 }).success).toBe(false);
    expect(validateShipbluSettingsInput({ webhookId: 3 }).success).toBe(false);
  });

  it("takes the key with or without the word before it", () => {
    expect(validateShipbluKeyInput(" Api-Key abcdefghijklmnop1234 ")).toEqual({ success: true, apiKey: "abcdefghijklmnop1234" });
    expect(validateShipbluKeyInput("short").success).toBe(false);
    expect(validateShipbluKeyInput("abcdefgh ijklmnop1234").success).toBe(false);
  });
});

describe("ShipBlu order", () => {
  it("collects what is still due, in pounds, and always fills the second line", () => {
    const built = buildShipbluOrder(ORDER, 7, SETTINGS);
    expect(built).toMatchObject({
      ok: true,
      body: {
        customer: { full_name: "منى عادل", phone: "01012345678", address: { line_2: "مدينة نصر", zone: 7 } },
        packages: [{ package_size: 2, description: "2× كوب" }],
        cash_amount: 300.5,
        declared_value: 250,
        merchant_order_reference: "TL-1",
        order_notes: "سهل الكسر",
        is_customer_allowed_to_open_packages: true,
      },
    });
  });

  it("collects nothing when it is paid", () => {
    expect(buildShipbluOrder({ ...ORDER, prepaid: true }, 7, SETTINGS)).toMatchObject({ body: { cash_amount: 0 } });
  });

  it("says what is missing", () => {
    const error = (patch: Partial<ShipbluOrderInput>, zone: number | null = 7) => {
      const built = buildShipbluOrder({ ...ORDER, ...patch }, zone, SETTINGS);
      return built.ok ? null : built.error;
    };
    expect(error({}, null)).toBe("zone_needed");
    expect(error({}, 1.5)).toBe("zone_needed");
    expect(error({ phone: "123" })).toBe("invalid_phone");
    expect(error({ customerName: " " })).toBe("name_required");
    expect(error({ addressLine1: "" })).toBe("address_required");
    expect(error({ items: [] })).toBe("no_items");
  });

  it("keeps one key for the retries of a shipment and a new one after a cancel", () => {
    const id = "0b9b5f0e-1111-4222-8333-444455556666";
    const key = shipbluIdempotencyKey(id, 0);
    expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(shipbluIdempotencyKey(id, 0)).toBe(key);
    expect(shipbluIdempotencyKey(id, 1)).not.toBe(key);
  });

  it("may take over a failed Bosta try, never a real shipment", () => {
    const order = { status: "confirmed", paymentStatus: "pending", paymentMethod: "cash_on_delivery" };
    const shipment = { carrier: "bosta", status: "pending", externalId: null, riderId: null };
    expect(shipbluShipBlocker(order, shipment)).toBeNull();
    expect(shipbluShipBlocker(order, { ...shipment, carrier: "shipblu" })).toBeNull();
    expect(shipbluShipBlocker(order, { ...shipment, externalId: "x" })).toBe("already_shipped");
    expect(shipbluShipBlocker(order, { ...shipment, carrier: "taager" })).toBe("other_carrier");
    expect(shipbluShipBlocker({ ...order, paymentMethod: "card" }, null)).toBe("awaiting_payment");
  });
});

describe("ShipBlu places", () => {
  const places = [{ id: 1, name: "القاهرة - Cairo" }, { id: 2, name: "الاسكندرية - Alexandria" }];
  it("shows one language and matches either", () => {
    expect(shipbluPlaceLabel(places[0]!.name, "ar")).toBe("القاهرة");
    expect(shipbluPlaceLabel(places[0]!.name, "en")).toBe("Cairo");
    expect(matchShipbluGovernorate(places, "الإسكندرية")?.id).toBe(2);
    expect(matchShipbluGovernorate(places, "Atlantis")).toBeNull();
  });
  it("never guesses between two places", () => {
    const cities = [{ id: 5, name: "مدينة نصر - Nasr City" }, { id: 6, name: "المعادي - Maadi" }, { id: 7, name: "المعادي - Maadi" }];
    expect(matchShipbluPlace(cities, ["Nasr City"])?.id).toBe(5);
    expect(matchShipbluPlace(cities, ["المعادي"])).toBeNull();
    expect(matchShipbluPlace(cities, [null, ""])).toBeNull();
  });
});

describe("ShipBlu statuses", () => {
  it("moves the order only as far as the word says", () => {
    const effect = (state: string) => shipbluStateEffect(shipbluStateCode(state));
    expect(effect("picked_up")).toEqual({ status: "out_for_delivery", attention: false });
    expect(effect("delivered")).toEqual({ status: "delivered", attention: false });
    expect(effect("out_for_return")).toEqual({ status: "out_for_delivery", attention: true });
    expect(effect("a_new_word")).toEqual({ status: null, attention: false });
    expect(effect("constructor")).toEqual({ status: null, attention: false });
    expect(canCancelShipbluState("picked_up")).toBe(false);
  });
  it("has one code per word", () => {
    const codes = SHIPBLU_WEBHOOK_EVENTS.map(shipbluStateCode);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

it("never asks for pickup without a number: ShipBlu would collect every order", async () => {
  let calls = 0;
  const fetchImpl = (async () => ((calls += 1), Response.json([]))) as unknown as typeof fetch;
  expect((await requestShipbluPickup("k", "", { fetchImpl })).ok).toBe(false);
  expect(calls).toBe(0);
});
