import type { ShippingRuleInput } from "@workspace/lib/shipping/rules-dto";

/**
 * Ready shipping rules ("Use a ready rule", ROADMAP.md F-150, spec §5.6).
 * Amounts are in the store's currency. `bulky_category` needs the seller's
 * picked categories (`input.categoryIds`); without any it does not pass the
 * schema, so the form asks for them first.
 */
export type RuleTemplateKey = "big_orders" | "heavy_orders" | "bulky_category" | "free_over_amount" | "cod_fee";

export type RuleTemplate = {
  key: RuleTemplateKey;
  build(input?: { categoryIds?: string[] }): ShippingRuleInput;
};

const base = { enabled: true, stopAfter: false } as const;

export const RULE_TEMPLATES: readonly RuleTemplate[] = [
  {
    key: "big_orders",
    build: () => ({ ...base, conditions: [{ type: "item_count", min: 5, max: null }], action: { type: "add_fixed", amount: 20 } }),
  },
  {
    key: "heavy_orders",
    build: () => ({ ...base, conditions: [], action: { type: "per_unit_over", unit: "kg", over: 3, amount: 10, scope: "cart" } }),
  },
  {
    key: "bulky_category",
    build: (input) => ({
      ...base,
      conditions: [{ type: "contains_category", ids: [...(input?.categoryIds ?? [])], mode: "any" }],
      action: { type: "per_unit_over", unit: "item", over: 0, amount: 15, scope: "matching" },
    }),
  },
  {
    key: "free_over_amount",
    build: () => ({ ...base, conditions: [{ type: "subtotal", min: 1000, max: null }], action: { type: "free" } }),
  },
  {
    key: "cod_fee",
    build: () => ({ ...base, conditions: [{ type: "payment_cod" }], action: { type: "add_fixed", amount: 10 } }),
  },
];
