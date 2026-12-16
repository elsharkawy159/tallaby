import { describe, expect, it } from "vitest";
import { ruleSentence, type RuleNames } from "./rule-sentence.lib";

const CAT = "11111111-1111-4111-8111-111111111111";
const GONE = "22222222-2222-4222-8222-222222222222";
const ZONE = "33333333-3333-4333-8333-333333333333";

/** Echoes each key with its values, so the test sees which message and numbers a sentence uses. */
const t = (key: string, values?: Record<string, string | number>) => `[${key}${values ? ` ${JSON.stringify(values)}` : ""}]`;

const names: RuleNames = {
  zones: new Map([[ZONE, "Cairo"]]),
  categories: new Map([[CAT, "Sofas"]]),
  brands: new Map(),
  products: new Map(),
};

describe("ruleSentence", () => {
  it("items 5 or more → add 20", () => {
    const s = ruleSentence(
      { conditions: [{ type: "item_count", min: 5, max: null }], action: { type: "add_fixed", amount: 20 } },
      t,
      names,
      "EGP",
    );
    expect(s).toContain("sentence.rule");
    expect(s).toContain("sentence.cond.items.min");
    expect(s).toContain('\\"min\\":\\"5\\"');
    expect(s).toContain("sentence.action.addFixed");
    expect(s).toMatch(/sentence\.money[^\]]*20/);
  });

  it("no conditions reads as every order", () => {
    const s = ruleSentence({ conditions: [], action: { type: "free" } }, t, names, "EGP");
    expect(s).toContain("sentence.every");
    expect(s).toContain("sentence.action.free");
    expect(s).not.toContain("sentence.rule");
  });

  it("a negative fixed amount reads as a discount", () => {
    const s = ruleSentence({ conditions: [], action: { type: "add_fixed", amount: -15.5 } }, t, names, "EGP");
    expect(s).toContain("sentence.action.discountFixed");
    expect(s).toMatch(/sentence\.money[^\]]*15\.5/);
  });

  it("weight reads in kg and joins conditions", () => {
    const s = ruleSentence(
      {
        conditions: [
          { type: "total_weight", min: 2500, max: 10000 },
          { type: "zone", zoneIds: [ZONE] },
          { type: "payment_cod" },
        ],
        action: { type: "per_unit_over", unit: "kg", over: 3, amount: 10, scope: "cart" },
      },
      t,
      names,
      "EGP",
    );
    expect(s).toContain("sentence.cond.weight.between");
    expect(s).toContain('\\"min\\":\\"2.5\\"');
    expect(s).toContain('\\"max\\":\\"10\\"');
    expect(s).toContain("Cairo");
    expect(s).toContain("sentence.cond.cod");
    expect(s).toContain("sentence.action.perKg");
  });

  it("names known ids and counts unknown ones", () => {
    const s = ruleSentence(
      {
        conditions: [{ type: "contains_category", ids: [CAT, GONE], mode: "any" }],
        action: { type: "per_unit_over", unit: "item", over: 0, amount: 15, scope: "matching" },
      },
      t,
      names,
      "EGP",
    );
    expect(s).toContain("sentence.cond.category.any");
    expect(s).toContain("Sofas");
    expect(s).toContain("sentence.more");
    expect(s).toContain("sentence.action.perMatchingItem");
  });

  it("only unknown ids read as removed", () => {
    const s = ruleSentence(
      { conditions: [{ type: "contains_brand", ids: [GONE], mode: "only" }], action: { type: "set_price", amount: 50 } },
      t,
      names,
      "EGP",
    );
    expect(s).toContain("sentence.removed");
    expect(s).toContain("sentence.action.setPrice");
  });
});
