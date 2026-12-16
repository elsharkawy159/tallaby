/**
 * Store shipping rules evaluator (ROADMAP.md F-150, spec §5.2–5.4). Pure and
 * client-safe: the server quote and the dashboard "Try a cart" tester run
 * the same function. Prices are integer piastres; rule amounts, the subtotal
 * and the min/max limits are in the store's currency.
 */
import type { ShippingRule, ShippingRuleAction, ShippingRuleCondition, ShippingRulesSettings } from "./rules.dto";

export type RuleCartLine = {
  productId: string;
  quantity: number;
  unitPrice: number;
  /** The item's store category and its ancestors. */
  categoryChain: string[];
  brandId: string | null;
  /** Grams for one unit; null uses the store default weight. */
  weightGrams: number | null;
  digital: boolean;
};

export type RuleContext = {
  lines: RuleCartLine[];
  subtotal: number;
  zoneId: string;
  paymentMethod: "cod" | "other" | null;
  defaultWeightGrams: number;
};

export type AppliedRule = { ruleId: string; deltaPiastres: number };
export type RulesResult = { amountPiastres: number; applied: AppliedRule[]; clamped: "min" | "max" | null };

type ContainsCondition = Extract<
  ShippingRuleCondition,
  { type: "contains_category" | "contains_product" | "contains_brand" }
>;

const toPiastres = (amount: number) => Math.round(amount * 100);

/**
 * Half-up to the piastre: an exact half always rounds toward +∞, negatives
 * too (−166.5 → −166, 3.5 → 4). The 1e-9 absorbs float noise.
 */
function roundHalfUp(value: number): number {
  return Math.floor(value + 0.5 + 1e-9);
}

const physical = (lines: RuleCartLine[]) => lines.filter((l) => !l.digital && l.quantity > 0);

function totalsOf(lines: RuleCartLine[], defaultWeightGrams: number) {
  let items = 0;
  let grams = 0;
  for (const l of lines) {
    items += l.quantity;
    grams += (l.weightGrams ?? defaultWeightGrams) * l.quantity;
  }
  return { items, grams };
}

/** Item count and grams of the physical lines (default weight where missing). */
export function cartTotals(ctx: RuleContext): { items: number; grams: number } {
  return totalsOf(physical(ctx.lines), ctx.defaultWeightGrams);
}

function lineHasId(line: RuleCartLine, cond: ContainsCondition, id: string): boolean {
  if (cond.type === "contains_category") return line.categoryChain.includes(id);
  if (cond.type === "contains_product") return line.productId === id;
  return line.brandId === id;
}

const lineMatches = (line: RuleCartLine, cond: ContainsCondition) => cond.ids.some((id) => lineHasId(line, cond, id));

function inRange(value: number, min: number | null, max: number | null): boolean {
  return (min === null || value >= min) && (max === null || value <= max);
}

function conditionMatches(
  cond: ShippingRuleCondition,
  ctx: RuleContext,
  lines: RuleCartLine[],
  totals: { items: number; grams: number },
): boolean {
  switch (cond.type) {
    case "item_count":
      return inRange(totals.items, cond.min, cond.max);
    case "total_weight":
      return inRange(totals.grams, cond.min, cond.max);
    case "subtotal":
      return inRange(
        toPiastres(ctx.subtotal),
        cond.min === null ? null : toPiastres(cond.min),
        cond.max === null ? null : toPiastres(cond.max),
      );
    case "contains_category":
    case "contains_product":
    case "contains_brand":
      if (cond.mode === "any") return lines.some((l) => lineMatches(l, cond));
      if (cond.mode === "all") return cond.ids.every((id) => lines.some((l) => lineHasId(l, cond, id)));
      return lines.length > 0 && lines.every((l) => lineMatches(l, cond));
    case "zone":
      return cond.zoneIds.includes(ctx.zoneId);
    case "payment_cod":
      return ctx.paymentMethod === "cod";
    default:
      // A condition type this code doesn't know never matches.
      return false;
  }
}

const isContains = (c: ShippingRuleCondition): c is ContainsCondition =>
  c.type === "contains_category" || c.type === "contains_product" || c.type === "contains_brand";

function perUnitDelta(
  action: Extract<ShippingRuleAction, { type: "per_unit_over" }>,
  rule: ShippingRule,
  ctx: RuleContext,
  lines: RuleCartLine[],
): number {
  let scoped = lines;
  if (action.scope === "matching") {
    const contains = rule.conditions.filter(isContains);
    scoped = lines.filter((l) => contains.every((c) => lineMatches(l, c)));
  }
  const totals = totalsOf(scoped, ctx.defaultWeightGrams);
  // Kilograms are compared in grams to avoid float noise (5200 g over 3 kg → 3).
  const excess =
    action.unit === "kg"
      ? (totals.grams - Math.round(action.over * 1000)) / 1000
      : totals.items - action.over;
  if (excess <= 0) return 0;
  return toPiastres(action.amount) * Math.ceil(excess - 1e-9);
}

function applyAction(price: number, rule: ShippingRule, ctx: RuleContext, lines: RuleCartLine[]): number {
  const action = rule.action;
  switch (action.type) {
    case "add_fixed":
      return price + toPiastres(action.amount);
    case "add_percent_shipping":
      return price + roundHalfUp((price * action.percent) / 100);
    case "add_percent_subtotal":
      return price + roundHalfUp((toPiastres(ctx.subtotal) * action.percent) / 100);
    case "per_unit_over":
      return price + perUnitDelta(action, rule, ctx, lines);
    case "set_price":
      return toPiastres(action.amount);
    case "free":
      return 0;
    default:
      return price;
  }
}

/**
 * Runs the enabled rules in `position` order on the zone price. A rule applies
 * when all its conditions match (none = always). The price never goes below 0;
 * `free` and `stopAfter` stop later rules. Min/max limits clamp the result.
 */
export function evaluateShippingRules(
  basePiastres: number,
  rules: ShippingRule[],
  ctx: RuleContext,
  limits: Pick<ShippingRulesSettings, "minPrice" | "maxPrice">,
): RulesResult {
  const lines = physical(ctx.lines);
  const totals = totalsOf(lines, ctx.defaultWeightGrams);
  const ordered = [...rules].sort((a, b) => a.position - b.position);
  const applied: AppliedRule[] = [];
  let price = Math.max(0, Math.round(basePiastres));
  let freeByRule = false;

  for (const rule of ordered) {
    if (!rule.enabled) continue;
    if (!rule.conditions.every((c) => conditionMatches(c, ctx, lines, totals))) continue;
    const next = Math.max(0, applyAction(price, rule, ctx, lines));
    applied.push({ ruleId: rule.id, deltaPiastres: next - price });
    price = next;
    if (rule.action.type === "free") {
      freeByRule = true;
      break;
    }
    if (rule.stopAfter) break;
  }

  let clamped: RulesResult["clamped"] = null;
  // A `free` rule is never raised by minPrice (max is irrelevant at 0).
  if (freeByRule) return { amountPiastres: price, applied, clamped };
  if (limits.minPrice !== null && price < toPiastres(limits.minPrice)) {
    price = toPiastres(limits.minPrice);
    clamped = "min";
  } else if (limits.maxPrice !== null && price > toPiastres(limits.maxPrice)) {
    price = toPiastres(limits.maxPrice);
    clamped = "max";
  }

  return { amountPiastres: price, applied, clamped };
}

/** True when the rule reads cart weight (a weight condition or a per-kg charge). */
export function ruleUsesWeight(rule: Pick<ShippingRule, "conditions" | "action">): boolean {
  return (
    rule.conditions.some((c) => c.type === "total_weight") ||
    (rule.action.type === "per_unit_over" && rule.action.unit === "kg")
  );
}

/** True when any enabled rule reads cart weight. */
export function storeRequiresWeight(rules: Pick<ShippingRule, "enabled" | "conditions" | "action">[]): boolean {
  return rules.some((r) => r.enabled && ruleUsesWeight(r));
}
