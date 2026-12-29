import { describe, expect, it } from "vitest";
import {
  FULFILLMENT_DEFAULTS,
  PICKUP_PLACES_MAX,
  deliveryMethodsFor,
  normalizeFulfillmentInput,
  parseStoreFulfillment,
  readOrderPickup,
  whyGovernorateNeeded,
} from "./fulfillment-options.lib";

const place = (id: string, extra: object = {}) => ({ id, name: "Shop", address: "12 Tahrir St", note: "", ...extra });

describe("parseStoreFulfillment", () => {
  it("delivers and sends digital products when nothing is saved", () => {
    for (const settings of [null, {}, { fulfillment: [] }]) expect(parseStoreFulfillment(settings)).toEqual(FULFILLMENT_DEFAULTS);
    expect(deliveryMethodsFor(FULFILLMENT_DEFAULTS)).toEqual(["delivery"]);
  });
  it("turns pickup on only with a place", () => {
    expect(normalizeFulfillmentInput({ pickup: { enabled: true, places: [] } }).pickup.enabled).toBe(false);
    const saved = normalizeFulfillmentInput({ pickup: { enabled: true, places: [place("a"), place("a"), place("b", { address: " " }), place("B!")] } });
    expect(saved.pickup).toEqual({ enabled: true, places: [place("a")] });
    expect(deliveryMethodsFor(saved)).toEqual(["delivery", "pickup"]);
    expect(normalizeFulfillmentInput({ pickup: { places: Array.from({ length: 20 }, (_, i) => place(`p${i}`)) } }).pickup.places).toHaveLength(PICKUP_PLACES_MAX);
  });
  it("always leaves one way to get an order", () => {
    expect(normalizeFulfillmentInput({ delivery: false, digital: false }).delivery).toBe(true);
    expect(normalizeFulfillmentInput({ delivery: false, digital: false, pickup: { enabled: true, places: [place("a")] } }).delivery).toBe(false);
    expect(normalizeFulfillmentInput({ delivery: false }).delivery).toBe(false);
  });
});

it("reads the pickup place kept on an order", () => {
  expect(readOrderPickup({ pickup: { name: "Shop", address: "12 St", extra: 1 } })).toEqual({ name: "Shop", address: "12 St", note: "" });
  expect(readOrderPickup({ pickup: { name: "Shop" } })).toBeNull();
  expect(readOrderPickup(null)).toBeNull();
});

describe("whyGovernorateNeeded", () => {
  const base = { shipping: { method: "own" as const }, zones: [{ places: ["EG"], enabled: true }], courierConnected: false, deposit: null };
  it("lets it be hidden only when all of Egypt costs the same", () => {
    expect(whyGovernorateNeeded(base)).toBeNull();
    expect(whyGovernorateNeeded({ ...base, zones: [...base.zones, { places: ["EG/CAIRO"], enabled: false }] })).toBeNull();
    expect(whyGovernorateNeeded({ ...base, zones: [...base.zones, { places: ["EG/CAIRO"], enabled: true }] })).toBe("prices");
    expect(whyGovernorateNeeded({ ...base, zones: [{ places: ["EG", "SA"], enabled: true }] })).toBe("prices");
    expect(whyGovernorateNeeded({ ...base, zones: [] })).toBe("prices");
    expect(whyGovernorateNeeded({ ...base, shipping: { method: "tallaby" } })).toBe("prices");
  });
  it("keeps it for a courier and for a deposit asked by place", () => {
    expect(whyGovernorateNeeded({ ...base, courierConnected: true })).toBe("courier");
    expect(whyGovernorateNeeded({ ...base, deposit: { percent: 10 } })).toBeNull();
    expect(whyGovernorateNeeded({ ...base, deposit: { percent: 10, places: { mode: "only", keys: ["EG/CAIRO"] } } })).toBe("deposit");
  });
});
