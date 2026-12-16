import { describe, expect, it } from "vitest";
import { shippingRuleInputSchema } from "@workspace/lib/shipping/rules-dto";
import { RULE_TEMPLATES } from "./rule-templates.lib";

const CATEGORY = "11111111-1111-4111-8111-111111111111";

describe("ready shipping rules", () => {
  it("has the five templates, in order", () => {
    expect(RULE_TEMPLATES.map((t) => t.key)).toEqual(["big_orders", "heavy_orders", "bulky_category", "free_over_amount", "cod_fee"]);
  });

  it("each build() passes shippingRuleInputSchema", () => {
    for (const t of RULE_TEMPLATES) {
      const parsed = shippingRuleInputSchema.safeParse(t.build({ categoryIds: [CATEGORY] }));
      expect(parsed.success, t.key).toBe(true);
    }
  });

  it("templates that need no category also build with no input", () => {
    for (const t of RULE_TEMPLATES.filter((x) => x.key !== "bulky_category")) {
      expect(shippingRuleInputSchema.safeParse(t.build()).success, t.key).toBe(true);
    }
  });

  it("builds the agreed values", () => {
    const by = Object.fromEntries(RULE_TEMPLATES.map((t) => [t.key, t.build({ categoryIds: [CATEGORY] })]));
    expect(by.big_orders).toMatchObject({ conditions: [{ type: "item_count", min: 5, max: null }], action: { type: "add_fixed", amount: 20 } });
    expect(by.heavy_orders).toMatchObject({ conditions: [], action: { type: "per_unit_over", unit: "kg", over: 3, amount: 10, scope: "cart" } });
    expect(by.bulky_category).toMatchObject({
      conditions: [{ type: "contains_category", ids: [CATEGORY], mode: "any" }],
      action: { type: "per_unit_over", unit: "item", over: 0, amount: 15, scope: "matching" },
    });
    expect(by.free_over_amount).toMatchObject({ conditions: [{ type: "subtotal", min: 1000, max: null }], action: { type: "free" } });
    expect(by.cod_fee).toMatchObject({ conditions: [{ type: "payment_cod" }], action: { type: "add_fixed", amount: 10 } });
  });

  it("build() returns a fresh object each time", () => {
    const t = RULE_TEMPLATES[0]!;
    expect(t.build()).not.toBe(t.build());
  });
});
