import { describe, expect, it } from "vitest";
import { ORDER_RULES_MAX, normalizeOrderRules, orderRuleLabels, readOrderRules, type OrderRule } from "./order-rules.lib";

const rule = (over: Partial<OrderRule> = {}): OrderRule => ({ label: "Big", tone: "info", minTotal: null, minItems: null, payment: null, product: null, ...over });
const order = { total: "1000.00", items: 3, paymentMethod: "cash_on_delivery", products: ["Red Shirt", "قميص قطن"] };
const matches = (over: Partial<OrderRule>) => orderRuleLabels([rule(over)], order).length === 1;

describe("order rules", () => {
  it("matches each condition, and all of them together", () => {
    expect([matches({ minTotal: 1000 }), matches({ minTotal: 1000.01 })]).toEqual([true, false]);
    expect([matches({ minItems: 3 }), matches({ minItems: 4 })]).toEqual([true, false]);
    expect([matches({ payment: "cash" }), matches({ payment: "online" })]).toEqual([true, false]);
    expect([matches({ product: "shirt" }), matches({ product: "قطن" }), matches({ product: "bag" })]).toEqual([true, true, false]);
    expect([matches({ minTotal: 500, payment: "cash" }), matches({ minTotal: 500, payment: "online" })]).toEqual([true, false]);
  });

  it("gives every matching label in the seller's order", () => {
    expect(orderRuleLabels([rule({ label: "B", minItems: 1 }), rule({ label: "X", minItems: 9 }), rule({ label: "A", tone: "danger", minItems: 2 })], order)).toEqual([
      { label: "B", tone: "info" },
      { label: "A", tone: "danger" },
    ]);
  });

  it("an order with no payment method is neither cash nor online", () => {
    for (const payment of ["cash", "online"] as const) expect(orderRuleLabels([rule({ payment })], { ...order, paymentMethod: null })).toEqual([]);
  });

  it("cleans a save and refuses one that means nothing", () => {
    expect(normalizeOrderRules([{ label: "  Big \n order ", tone: "x", minTotal: 500, minItems: 2.9, product: " ", extra: 1 }])).toEqual({
      success: true,
      rules: [rule({ label: "Big order", minTotal: 500, minItems: 2 })],
    });
    expect(normalizeOrderRules([])).toEqual({ success: true, rules: [] });
    expect(normalizeOrderRules([rule({ label: " ", minItems: 1 })])).toEqual({ success: false, error: "needsLabel" });
    expect(normalizeOrderRules([rule({ minTotal: -5 })])).toEqual({ success: false, error: "needsCondition" });
    expect(normalizeOrderRules(Array.from({ length: ORDER_RULES_MAX + 1 }, () => rule({ minItems: 1 })))).toEqual({ success: false, error: "tooMany" });
  });

  it("reads broken settings as no rules, never as a rule that matches everything", () => {
    for (const settings of [null, {}, { orderRules: "x" }, { orderRules: [null, 5, { label: "All" }] }]) expect(readOrderRules(settings)).toEqual([]);
    expect(readOrderRules({ orderRules: [rule({ minItems: 1 })] })).toHaveLength(1);
  });
});
