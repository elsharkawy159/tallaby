import type { ShippingRule, ShippingRuleAction, ShippingRuleCondition } from "@workspace/lib/shipping/rules-dto";

/**
 * One shipping rule as one plain sentence (ROADMAP.md F-150e, spec §3
 * anti-goals): "If items are 5 or more, add 20 EGP". Pure: `t` is the
 * `storeShippingRules` translator, so the sentence follows the page language.
 * Ids that are no longer in the store (a deleted category) are counted, not
 * named; such a condition never matches at checkout.
 */
export type RuleTranslate = (key: string, values?: Record<string, string | number>) => string;

export type RuleNames = {
  zones: Map<string, string>;
  categories: Map<string, string>;
  brands: Map<string, string>;
  products: Map<string, string>;
};

/** Up to two decimals, no trailing zeros, Latin digits (as the rest of the dashboard's amounts). */
export function formatRuleNumber(n: number): string {
  return String(Math.round(n * 100) / 100);
}

const kg = (grams: number) => formatRuleNumber(grams / 1000);

function rangeKey(min: number | null, max: number | null): "min" | "max" | "between" {
  if (min !== null && max !== null) return "between";
  return min !== null ? "min" : "max";
}

function nameList(ids: string[], known: Map<string, string>, t: RuleTranslate): string {
  const named = ids.flatMap((id) => known.get(id) ?? []);
  const unknown = ids.length - named.length;
  if (named.length === 0) return t("sentence.removed");
  const list = named.join(t("sentence.listSep"));
  return unknown > 0 ? `${list} ${t("sentence.more", { count: unknown })}` : list;
}

function conditionText(c: ShippingRuleCondition, t: RuleTranslate, names: RuleNames, money: (n: number) => string): string {
  switch (c.type) {
    case "item_count": {
      const key = rangeKey(c.min, c.max);
      return t(`sentence.cond.items.${key}`, { min: formatRuleNumber(c.min ?? 0), max: formatRuleNumber(c.max ?? 0) });
    }
    case "total_weight": {
      const key = rangeKey(c.min, c.max);
      return t(`sentence.cond.weight.${key}`, { min: kg(c.min ?? 0), max: kg(c.max ?? 0) });
    }
    case "subtotal": {
      const key = rangeKey(c.min, c.max);
      return t(`sentence.cond.subtotal.${key}`, { min: money(c.min ?? 0), max: money(c.max ?? 0) });
    }
    case "contains_category":
      return t(`sentence.cond.category.${c.mode}`, { names: nameList(c.ids, names.categories, t) });
    case "contains_brand":
      return t(`sentence.cond.brand.${c.mode}`, { names: nameList(c.ids, names.brands, t) });
    case "contains_product":
      return t(`sentence.cond.product.${c.mode}`, { names: nameList(c.ids, names.products, t) });
    case "zone":
      return t("sentence.cond.zone", { names: nameList(c.zoneIds, names.zones, t) });
    case "payment_cod":
      return t("sentence.cond.cod");
    default:
      return "";
  }
}

function actionText(a: ShippingRuleAction, t: RuleTranslate, money: (n: number) => string): string {
  switch (a.type) {
    case "add_fixed":
      return a.amount < 0
        ? t("sentence.action.discountFixed", { amount: money(-a.amount) })
        : t("sentence.action.addFixed", { amount: money(a.amount) });
    case "add_percent_shipping":
      return a.percent < 0
        ? t("sentence.action.discountPercentShipping", { percent: formatRuleNumber(-a.percent) })
        : t("sentence.action.addPercentShipping", { percent: formatRuleNumber(a.percent) });
    case "add_percent_subtotal":
      return t("sentence.action.addPercentSubtotal", { percent: formatRuleNumber(a.percent) });
    case "per_unit_over": {
      const unit = a.unit === "kg" ? "Kg" : "Item";
      const scope = a.scope === "matching" ? "perMatching" : "per";
      // "for each item" reads better than "for each item after the first 0".
      return t(`sentence.action.${scope}${unit}${a.over === 0 ? "Every" : ""}`, { amount: money(a.amount), over: formatRuleNumber(a.over) });
    }
    case "set_price":
      return t("sentence.action.setPrice", { amount: money(a.amount) });
    case "free":
      return t("sentence.action.free");
    default:
      return "";
  }
}

export function ruleSentence(
  rule: Pick<ShippingRule, "conditions" | "action">,
  t: RuleTranslate,
  names: RuleNames,
  currency: string,
): string {
  const money = (n: number) => t("sentence.money", { amount: formatRuleNumber(n), unit: currency });
  const action = actionText(rule.action, t, money);
  const conditions = rule.conditions.map((c) => conditionText(c, t, names, money)).filter(Boolean);
  if (conditions.length === 0) return t("sentence.every", { action });
  return t("sentence.rule", { conditions: conditions.join(t("sentence.and")), action });
}
