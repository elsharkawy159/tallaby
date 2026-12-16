import { describe, expect, it } from "vitest";
import {
  parseShippingRulesSettings,
  parseStoredRule,
  shippingRuleInputSchema,
} from "./rules.dto";

const ID = "11111111-1111-4111-8111-111111111111";
const base = {
  enabled: true,
  conditions: [] as unknown[],
  action: { type: "add_fixed", amount: 20 },
  stopAfter: false,
};
const ok = (over: Record<string, unknown>) => shippingRuleInputSchema.safeParse({ ...base, ...over }).success;

describe("shippingRuleInputSchema", () => {
  it("accepts a valid rule", () => {
    expect(
      ok({
        nameAr: "وزن",
        conditions: [
          { type: "item_count", min: 5, max: null },
          { type: "contains_category", ids: [ID], mode: "any" },
          { type: "payment_cod" },
        ],
        action: { type: "per_unit_over", unit: "kg", over: 3, amount: 10, scope: "cart" },
      }),
    ).toBe(true);
  });

  it("rejects two conditions of the same type", () => {
    const OTHER = "22222222-2222-4222-8222-222222222222";
    const conditions = [
      { type: "contains_category", ids: [ID], mode: "any" },
      { type: "contains_category", ids: [OTHER], mode: "all" },
    ];
    expect(ok({ conditions })).toBe(false);
  });

  it("rejects two item_count conditions", () => {
    expect(
      ok({
        conditions: [
          { type: "item_count", min: 1, max: null },
          { type: "item_count", min: null, max: 9 },
        ],
      }),
    ).toBe(false);
  });

  it("rejects min > max and an empty range", () => {
    expect(ok({ conditions: [{ type: "subtotal", min: 500, max: 100 }] })).toBe(false);
    expect(ok({ conditions: [{ type: "total_weight", min: null, max: null }] })).toBe(false);
  });

  it("rejects percent 600", () => {
    expect(ok({ action: { type: "add_percent_shipping", percent: 600 } })).toBe(false);
  });

  it("rejects non-uuid ids", () => {
    expect(ok({ conditions: [{ type: "contains_product", ids: ["abc"], mode: "any" }] })).toBe(false);
    expect(ok({ conditions: [{ type: "zone", zoneIds: ["abc"] }] })).toBe(false);
  });

  it("rejects unknown keys", () => {
    expect(ok({ extra: 1 })).toBe(false);
    expect(ok({ action: { type: "free", amount: 1 } })).toBe(false);
    expect(ok({ conditions: [{ type: "payment_cod", x: 1 }] })).toBe(false);
  });

  it("rejects sub-piastre money", () => {
    expect(ok({ action: { type: "add_fixed", amount: 1.234 } })).toBe(false);
    expect(ok({ action: { type: "add_fixed", amount: -1.25 } })).toBe(true);
  });
});

describe("parseShippingRulesSettings", () => {
  const defaults = { defaultWeightGrams: 1000, minPrice: null, maxPrice: null };
  it("returns defaults for absent or invalid input", () => {
    expect(parseShippingRulesSettings({})).toEqual(defaults);
    expect(parseShippingRulesSettings(undefined)).toEqual(defaults);
    expect(parseShippingRulesSettings({ defaultWeightGrams: 0 })).toEqual(defaults);
    expect(parseShippingRulesSettings({ minPrice: 50, maxPrice: 10 })).toEqual(defaults);
  });

  it("keeps valid values", () => {
    expect(parseShippingRulesSettings({ defaultWeightGrams: 250, minPrice: 10, maxPrice: 60 })).toEqual({
      defaultWeightGrams: 250,
      minPrice: 10,
      maxPrice: 60,
    });
  });
});

describe("parseStoredRule", () => {
  it("parses a stored row", () => {
    const rule = parseStoredRule({
      id: ID,
      position: 2,
      enabled: true,
      name: { ar: "قاعدة", en: null },
      conditions: [{ type: "payment_cod" }],
      action: { type: "free" },
      stopAfter: false,
    });
    expect(rule).toEqual({
      id: ID,
      position: 2,
      enabled: true,
      name: { ar: "قاعدة", en: null },
      conditions: [{ type: "payment_cod" }],
      action: { type: "free" },
      stopAfter: false,
    });
  });

  it("returns null for invalid stored JSON", () => {
    expect(
      parseStoredRule({
        id: ID,
        position: 0,
        enabled: true,
        name: null,
        conditions: [{ type: "nope" }],
        action: { type: "free" },
        stopAfter: false,
      }),
    ).toBeNull();
  });
});
