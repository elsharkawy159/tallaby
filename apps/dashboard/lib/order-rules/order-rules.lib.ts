/**
 * Apps › Order rules (ROADMAP.md F-212): the seller's rules put a label on the
 * orders that match. Worked out when orders are shown: no order is changed and
 * no message is sent. Saved in `stores.settings.orderRules` (other keys kept);
 * no migration. Every field is checked again on read and save. Pure.
 */

export const ORDER_RULES_MAX = 5;
export const ORDER_RULE_LABEL_MAX = 24;
export const ORDER_RULE_PRODUCT_MAX = 60;
const TOTAL_MAX = 10_000_000;
const ITEMS_MAX = 1000;

export const ORDER_RULE_TONES = ["info", "success", "warning", "danger"] as const;
export type OrderRuleTone = (typeof ORDER_RULE_TONES)[number];
export const ORDER_RULE_PAYMENTS = ["cash", "online"] as const;
export type OrderRulePayment = (typeof ORDER_RULE_PAYMENTS)[number];

/** Every condition set must hold; null = not a condition. A saved rule has at least one. */
export type OrderRule = {
  label: string;
  tone: OrderRuleTone;
  /** Order total at least this, in the order's currency. */
  minTotal: number | null;
  /** At least this many units. */
  minItems: number | null;
  payment: OrderRulePayment | null;
  /** Part of a product's name. */
  product: string | null;
};
export type OrderRuleLabel = Pick<OrderRule, "label" | "tone">;

const clean = (value: unknown, max: number) =>
  typeof value === "string" ? value.replace(/[\u0000-\u001F\u007F]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim() : "";
const atLeast = (value: unknown, min: number, max: number) => (typeof value === "number" && value >= min && value <= max ? value : null);
const oneOf = <T extends string>(list: readonly T[], value: unknown): T | null => list.find((item) => item === value) ?? null;

function cleanRule(value: unknown): OrderRule {
  const raw = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const minItems = atLeast(raw.minItems, 1, ITEMS_MAX);
  return {
    label: clean(raw.label, ORDER_RULE_LABEL_MAX),
    tone: oneOf(ORDER_RULE_TONES, raw.tone) ?? "info",
    minTotal: atLeast(raw.minTotal, 0.01, TOTAL_MAX),
    minItems: minItems === null ? null : Math.trunc(minItems),
    payment: oneOf(ORDER_RULE_PAYMENTS, raw.payment),
    product: clean(raw.product, ORDER_RULE_PRODUCT_MAX) || null,
  };
}
const hasCondition = (rule: OrderRule) => rule.minTotal !== null || rule.minItems !== null || rule.payment !== null || rule.product !== null;

/** The rules saved in `stores.settings`; anything broken is left out. */
export function readOrderRules(settings: unknown): OrderRule[] {
  const saved = settings && typeof settings === "object" ? (settings as Record<string, unknown>).orderRules : null;
  if (!Array.isArray(saved)) return [];
  return saved.slice(0, ORDER_RULES_MAX).map(cleanRule).filter((rule) => rule.label && hasCondition(rule));
}

export type OrderRulesError = "needsLabel" | "needsCondition" | "tooMany";

export function normalizeOrderRules(input: unknown): { success: true; rules: OrderRule[] } | { success: false; error: OrderRulesError } {
  const list = Array.isArray(input) ? input : [];
  if (list.length > ORDER_RULES_MAX) return { success: false, error: "tooMany" };
  const rules = list.map(cleanRule);
  if (rules.some((rule) => !rule.label)) return { success: false, error: "needsLabel" };
  if (!rules.every(hasCondition)) return { success: false, error: "needsCondition" };
  return { success: true, rules };
}

/** The labels of the rules this order matches, in the seller's order. */
export function orderRuleLabels(
  rules: readonly OrderRule[],
  order: { total: string | number; items: number; paymentMethod: string | null; products: readonly string[] },
): OrderRuleLabel[] {
  const payment: OrderRulePayment | null = order.paymentMethod ? (["cash_on_delivery", "cash"].includes(order.paymentMethod) ? "cash" : "online") : null;
  return rules
    .filter(
      (rule) =>
        (rule.minTotal === null || Number(order.total) >= rule.minTotal) &&
        (rule.minItems === null || order.items >= rule.minItems) &&
        (rule.payment === null || payment === rule.payment) &&
        (rule.product === null || order.products.some((name) => name.toLocaleLowerCase().includes(rule.product!.toLocaleLowerCase()))),
    )
    .map(({ label, tone }) => ({ label, tone }));
}
