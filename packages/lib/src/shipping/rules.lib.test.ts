import { describe, expect, it } from "vitest";
import type { ShippingRule, ShippingRuleAction, ShippingRuleCondition } from "./rules.dto";
import {
  cartTotals,
  evaluateShippingRules,
  ruleUsesWeight,
  storeRequiresWeight,
  type RuleCartLine,
  type RuleContext,
} from "./rules.lib";

const C = "c0000000-0000-4000-8000-000000000001";
const PARENT = "c0000000-0000-4000-8000-000000000002";
const OTHER = "c0000000-0000-4000-8000-000000000003";
const ZONE = "a0000000-0000-4000-8000-000000000001";
const NO_LIMITS = { minPrice: null, maxPrice: null };

let seq = 0;
function rule(
  conditions: ShippingRuleCondition[],
  action: ShippingRuleAction,
  extra: Partial<ShippingRule> = {},
): ShippingRule {
  seq += 1;
  return {
    id: `rule-${seq}`,
    position: seq,
    enabled: true,
    name: { ar: null, en: null },
    conditions,
    action,
    stopAfter: false,
    ...extra,
  };
}

function line(over: Partial<RuleCartLine> = {}): RuleCartLine {
  return {
    productId: "p-1",
    quantity: 1,
    unitPrice: 100,
    categoryChain: [],
    brandId: null,
    weightGrams: 1000,
    digital: false,
    ...over,
  };
}

function ctx(over: Partial<RuleContext> = {}): RuleContext {
  return { lines: [line()], subtotal: 100, zoneId: ZONE, paymentMethod: null, defaultWeightGrams: 1000, ...over };
}

const run = (rules: ShippingRule[], c: RuleContext, base = 3000, limits = NO_LIMITS) =>
  evaluateShippingRules(base, rules, c, limits);

describe("evaluateShippingRules", () => {
  it("item ≥ 5 adds 20", () => {
    const r = rule([{ type: "item_count", min: 5, max: null }], { type: "add_fixed", amount: 20 });
    const res = run([r], ctx({ lines: [line({ quantity: 6 })] }));
    expect(res.amountPiastres).toBe(5000);
    expect(res.applied).toEqual([{ ruleId: r.id, deltaPiastres: 2000 }]);
    expect(run([r], ctx({ lines: [line({ quantity: 4 })] })).amountPiastres).toBe(3000);
  });

  it("percent of shipping", () => {
    const r = rule([], { type: "add_percent_shipping", percent: 10 });
    expect(run([r], ctx()).amountPiastres).toBe(3300);
  });

  it("percent of subtotal rounds half-up", () => {
    const r = rule([], { type: "add_percent_subtotal", percent: 1 });
    expect(run([r], ctx({ subtotal: 333.35 })).amountPiastres).toBe(3000 + 333);
    expect(run([r], ctx({ subtotal: 333.5 })).amountPiastres).toBe(3000 + 334);
  });

  it("per extra kg", () => {
    const r = rule([], { type: "per_unit_over", unit: "kg", over: 3, amount: 10, scope: "cart" });
    const lines = [line({ weightGrams: 2000 }), line({ weightGrams: 1600, quantity: 2 })]; // 5.2 kg
    expect(run([r], ctx({ lines })).amountPiastres).toBe(3000 + 3 * 1000);
    expect(run([r], ctx({ lines: [line({ weightGrams: 3000 })] })).amountPiastres).toBe(3000);
  });

  it("matching scope", () => {
    const r = rule([{ type: "contains_category", ids: [C], mode: "any" }], {
      type: "per_unit_over",
      unit: "item",
      over: 0,
      amount: 5,
      scope: "matching",
    });
    const lines = [line({ categoryChain: [C], quantity: 2 }), line({ categoryChain: [OTHER], quantity: 3 })];
    expect(run([r], ctx({ lines })).amountPiastres).toBe(3000 + 1000);
  });

  it("category covers sub-categories", () => {
    const r = rule([{ type: "contains_category", ids: [PARENT], mode: "any" }], { type: "add_fixed", amount: 5 });
    expect(run([r], ctx({ lines: [line({ categoryChain: [C, PARENT] })] })).amountPiastres).toBe(3500);
  });

  it("only mode", () => {
    const r = rule([{ type: "contains_category", ids: [C], mode: "only" }], { type: "add_fixed", amount: 5 });
    expect(run([r], ctx({ lines: [line({ categoryChain: [C] }), line({ categoryChain: [C] })] })).amountPiastres).toBe(3500);
    expect(run([r], ctx({ lines: [line({ categoryChain: [C] }), line({ categoryChain: [OTHER] })] })).amountPiastres).toBe(3000);
  });

  it("all mode", () => {
    const r = rule([{ type: "contains_product", ids: ["p-1", "p-2"], mode: "all" }], {
      type: "add_fixed",
      amount: 5,
    });
    expect(run([r], ctx({ lines: [line({ productId: "p-1" }), line({ productId: "p-2" })] })).amountPiastres).toBe(3500);
    expect(run([r], ctx({ lines: [line({ productId: "p-1" })] })).amountPiastres).toBe(3000);
  });

  it("brand condition", () => {
    const r = rule([{ type: "contains_brand", ids: [OTHER], mode: "any" }], { type: "add_fixed", amount: 5 });
    expect(run([r], ctx({ lines: [line({ brandId: OTHER })] })).amountPiastres).toBe(3500);
    expect(run([r], ctx({ lines: [line({ brandId: null })] })).amountPiastres).toBe(3000);
  });

  it("unknown ids never match", () => {
    const unknown = "deadbeef-0000-4000-8000-000000000000";
    const rules = (["any", "all", "only"] as const).flatMap((mode) => [
      rule([{ type: "contains_category", ids: [unknown], mode }], { type: "add_fixed", amount: 5 }),
      rule([{ type: "contains_product", ids: [unknown], mode }], { type: "add_fixed", amount: 5 }),
      rule([{ type: "contains_brand", ids: [unknown], mode }], { type: "add_fixed", amount: 5 }),
    ]);
    rules.push(rule([{ type: "zone", zoneIds: [unknown] }], { type: "add_fixed", amount: 5 }));
    const res = run(rules, ctx({ lines: [line({ categoryChain: [C], brandId: OTHER })] }));
    expect(res).toEqual({ amountPiastres: 3000, applied: [], clamped: null });
  });

  it("digital lines ignored (count, weight, category)", () => {
    const digital = line({ digital: true, quantity: 10, weightGrams: 9000, categoryChain: [C] });
    const physical = line({ quantity: 1, weightGrams: 500, categoryChain: [OTHER] });
    const c = ctx({ lines: [physical, digital] });
    expect(cartTotals(c)).toEqual({ items: 1, grams: 500 });
    const count = rule([{ type: "item_count", min: 2, max: null }], { type: "add_fixed", amount: 1 });
    const weight = rule([{ type: "total_weight", min: 1000, max: null }], { type: "add_fixed", amount: 1 });
    const cat = rule([{ type: "contains_category", ids: [C], mode: "any" }], { type: "add_fixed", amount: 1 });
    const only = rule([{ type: "contains_category", ids: [OTHER], mode: "only" }], { type: "add_fixed", amount: 1 });
    const res = run([count, weight, cat, only], c);
    expect(res.applied.map((a) => a.ruleId)).toEqual([only.id]);
  });

  it("only mode never matches a cart with no physical lines", () => {
    const r = rule([{ type: "contains_category", ids: [C], mode: "only" }], { type: "add_fixed", amount: 5 });
    expect(run([r], ctx({ lines: [line({ digital: true, categoryChain: [C] })] })).amountPiastres).toBe(3000);
  });

  it("default weight fills missing", () => {
    const c = ctx({ lines: [line({ weightGrams: null }), line({ weightGrams: null })], defaultWeightGrams: 1000 });
    expect(cartTotals(c)).toEqual({ items: 2, grams: 2000 });
  });

  it("payment_cod", () => {
    const r = rule([{ type: "payment_cod" }], { type: "add_fixed", amount: 5 });
    expect(run([r], ctx({ paymentMethod: "cod" })).amountPiastres).toBe(3500);
    expect(run([r], ctx({ paymentMethod: "other" })).amountPiastres).toBe(3000);
    expect(run([r], ctx({ paymentMethod: null })).amountPiastres).toBe(3000);
  });

  it("zone condition", () => {
    const r = rule([{ type: "zone", zoneIds: [ZONE] }], { type: "add_fixed", amount: 5 });
    expect(run([r], ctx()).amountPiastres).toBe(3500);
    expect(run([r], ctx({ zoneId: OTHER })).amountPiastres).toBe(3000);
  });

  it("subtotal and weight ranges", () => {
    const sub = rule([{ type: "subtotal", min: 100, max: 200 }], { type: "add_fixed", amount: 5 });
    expect(run([sub], ctx({ subtotal: 100 })).amountPiastres).toBe(3500);
    expect(run([sub], ctx({ subtotal: 200.01 })).amountPiastres).toBe(3000);
    const w = rule([{ type: "total_weight", min: null, max: 1000 }], { type: "add_fixed", amount: 5 });
    expect(run([w], ctx()).amountPiastres).toBe(3500);
  });

  it("never below zero", () => {
    const r = rule([], { type: "add_fixed", amount: -50 });
    const res = run([r], ctx());
    expect(res.amountPiastres).toBe(0);
    expect(res.applied).toEqual([{ ruleId: r.id, deltaPiastres: -3000 }]);
    const pct = rule([], { type: "add_percent_shipping", percent: -100 });
    expect(run([pct], ctx()).amountPiastres).toBe(0);
  });

  it("free stops", () => {
    const free = rule([], { type: "free" });
    const after = rule([], { type: "add_fixed", amount: 20 });
    const res = run([free, after], ctx());
    expect(res.amountPiastres).toBe(0);
    expect(res.applied).toEqual([{ ruleId: free.id, deltaPiastres: -3000 }]);
  });

  it("stopAfter stops", () => {
    const first = rule([], { type: "add_fixed", amount: 10 }, { stopAfter: true });
    const second = rule([], { type: "add_fixed", amount: 20 });
    const res = run([first, second], ctx());
    expect(res.amountPiastres).toBe(4000);
    expect(res.applied).toHaveLength(1);
  });

  it("stopAfter on a rule that does not match does not stop", () => {
    const first = rule([{ type: "payment_cod" }], { type: "add_fixed", amount: 10 }, { stopAfter: true });
    const second = rule([], { type: "add_fixed", amount: 20 });
    expect(run([first, second], ctx()).amountPiastres).toBe(5000);
  });

  it("runs rules in position order, not array order", () => {
    const setP = rule([], { type: "set_price", amount: 10 }, { position: 2 });
    const add = rule([], { type: "add_fixed", amount: 5 }, { position: 1 });
    expect(run([setP, add], ctx()).amountPiastres).toBe(1000);
  });

  it("set_price then clamp max", () => {
    const r = rule([], { type: "set_price", amount: 100 });
    const res = run([r], ctx(), 3000, { minPrice: null, maxPrice: 60 });
    expect(res.amountPiastres).toBe(6000);
    expect(res.clamped).toBe("max");
    expect(res.applied).toEqual([{ ruleId: r.id, deltaPiastres: 7000 }]);
  });

  it("free is not raised by minPrice", () => {
    const free = rule([], { type: "free" });
    const res = run([free], ctx(), 3000, { minPrice: 15, maxPrice: null });
    expect(res.amountPiastres).toBe(0);
    expect(res.clamped).toBeNull();
  });

  it("set_price 0 is still raised by minPrice", () => {
    const r = rule([], { type: "set_price", amount: 0 });
    const res = run([r], ctx(), 3000, { minPrice: 15, maxPrice: null });
    expect(res.amountPiastres).toBe(1500);
    expect(res.clamped).toBe("min");
  });

  it("negative percent rounds an exact half toward +∞", () => {
    const r = rule([], { type: "add_percent_shipping", percent: -50 });
    const res = run([r], ctx(), 333);
    expect(res.applied).toEqual([{ ruleId: r.id, deltaPiastres: -166 }]);
    expect(res.amountPiastres).toBe(167);
  });

  it("clamp min", () => {
    const r = rule([], { type: "add_fixed", amount: -25 });
    const res = run([r], ctx(), 3000, { minPrice: 15, maxPrice: null });
    expect(res.amountPiastres).toBe(1500);
    expect(res.clamped).toBe("min");
  });

  it("disabled rule skipped", () => {
    const r = rule([], { type: "add_fixed", amount: 20 }, { enabled: false });
    expect(run([r], ctx())).toEqual({ amountPiastres: 3000, applied: [], clamped: null });
  });

  it("no rules returns base", () => {
    expect(run([], ctx())).toEqual({ amountPiastres: 3000, applied: [], clamped: null });
  });
});

describe("weight helpers", () => {
  it("ruleUsesWeight", () => {
    expect(ruleUsesWeight(rule([{ type: "total_weight", min: 1, max: null }], { type: "free" }))).toBe(true);
    expect(
      ruleUsesWeight(rule([], { type: "per_unit_over", unit: "item", over: 1, amount: 1, scope: "cart" })),
    ).toBe(false);
  });

  it("storeRequiresWeight true for a kg rule, false when that rule is disabled", () => {
    const kg = rule([], { type: "per_unit_over", unit: "kg", over: 1, amount: 1, scope: "cart" });
    expect(storeRequiresWeight([kg])).toBe(true);
    expect(storeRequiresWeight([{ ...kg, enabled: false }])).toBe(false);
    expect(storeRequiresWeight([])).toBe(false);
  });
});
