import type { ShippingRule, ShippingRuleCondition, ShippingRuleInput } from "@workspace/lib/shipping/rules-dto";

/**
 * The rule sheet's values as edited in the browser (numbers as text, "" =
 * empty) and their conversion to the strict rule input (ROADMAP.md F-150e).
 * Weights are typed in kg and saved in grams; a negative change is typed as
 * "Take off" plus a positive number.
 */
export type ConditionType = ShippingRuleCondition["type"];
export type ContainsType = "contains_category" | "contains_product" | "contains_brand";
export type ContainsMode = "any" | "all" | "only";

export type ConditionDraft =
  | { type: "item_count" | "total_weight" | "subtotal"; min: string; max: string }
  | { type: ContainsType; ids: string[]; mode: ContainsMode }
  | { type: "zone"; ids: string[] }
  | { type: "payment_cod" };

export type ActionType = ShippingRuleInput["action"]["type"];

export type ActionDraft = {
  type: ActionType;
  direction: "increase" | "decrease";
  amount: string;
  percent: string;
  unit: "item" | "kg";
  over: string;
  scope: "cart" | "matching";
};

export type RuleDraft = {
  enabled: boolean;
  stopAfter: boolean;
  conditions: ConditionDraft[];
  action: ActionDraft;
};

/** Every condition type, in the order the "Add condition" menu lists them. */
export const CONDITION_TYPES: readonly ConditionType[] = [
  "item_count",
  "total_weight",
  "subtotal",
  "contains_category",
  "contains_product",
  "contains_brand",
  "zone",
  "payment_cod",
];

export const ACTION_TYPES: readonly ActionType[] = [
  "add_fixed",
  "add_percent_shipping",
  "add_percent_subtotal",
  "per_unit_over",
  "set_price",
  "free",
];

export const EMPTY_ACTION: ActionDraft = {
  type: "add_fixed",
  direction: "increase",
  amount: "",
  percent: "",
  unit: "item",
  over: "",
  scope: "cart",
};

export const EMPTY_RULE: RuleDraft = { enabled: true, stopAfter: false, conditions: [], action: EMPTY_ACTION };

export function emptyCondition(type: ConditionType): ConditionDraft {
  switch (type) {
    case "item_count":
    case "total_weight":
    case "subtotal":
      return { type, min: "", max: "" };
    case "contains_category":
    case "contains_product":
    case "contains_brand":
      return { type, ids: [], mode: "any" };
    case "zone":
      return { type, ids: [] };
    default:
      return { type: "payment_cod" };
  }
}

/** "" → null; anything else a number (NaN fails the schema, as the zone form does). */
const num = (v: string) => (v.trim() === "" ? NaN : Number(v.trim().replace(",", ".")));
const optional = (v: string) => (v.trim() === "" ? null : num(v));
const toGrams = (v: string) => {
  const kg = optional(v);
  return kg === null ? null : Math.round(kg * 1000);
};
const text = (n: number) => String(Math.round(n * 1000) / 1000);
const kgText = (grams: number | null) => (grams === null ? "" : text(grams / 1000));
const plain = (n: number | null) => (n === null ? "" : text(n));

function conditionInput(c: ConditionDraft): unknown {
  switch (c.type) {
    case "item_count":
    case "subtotal":
      return { type: c.type, min: optional(c.min), max: optional(c.max) };
    case "total_weight":
      return { type: c.type, min: toGrams(c.min), max: toGrams(c.max) };
    case "contains_category":
    case "contains_product":
    case "contains_brand":
      return { type: c.type, ids: c.ids, mode: c.mode };
    case "zone":
      return { type: "zone", zoneIds: c.ids };
    default:
      return { type: "payment_cod" };
  }
}

function actionInput(a: ActionDraft): unknown {
  const sign = a.direction === "decrease" ? -1 : 1;
  switch (a.type) {
    case "add_fixed":
      return { type: a.type, amount: sign * num(a.amount) };
    case "add_percent_shipping":
      return { type: a.type, percent: sign * num(a.percent) };
    case "add_percent_subtotal":
      return { type: a.type, percent: num(a.percent) };
    case "per_unit_over":
      return { type: a.type, unit: a.unit, over: a.over.trim() === "" ? 0 : num(a.over), amount: num(a.amount), scope: a.scope };
    case "set_price":
      return { type: a.type, amount: num(a.amount) };
    default:
      return { type: "free" };
  }
}

/** Draft → the object `shippingRuleInputSchema` checks (not yet checked). */
export function toRuleInput(d: RuleDraft): unknown {
  return {
    enabled: d.enabled,
    stopAfter: d.action.type === "free" ? false : d.stopAfter,
    conditions: d.conditions.map(conditionInput),
    action: actionInput(d.action),
  };
}

function conditionDraft(c: ShippingRuleCondition): ConditionDraft {
  switch (c.type) {
    case "item_count":
    case "subtotal":
      return { type: c.type, min: plain(c.min), max: plain(c.max) };
    case "total_weight":
      return { type: c.type, min: kgText(c.min), max: kgText(c.max) };
    case "contains_category":
    case "contains_product":
    case "contains_brand":
      return { type: c.type, ids: [...c.ids], mode: c.mode };
    case "zone":
      return { type: "zone", ids: [...c.zoneIds] };
    default:
      return { type: "payment_cod" };
  }
}

/** A saved rule (or a ready rule's input) → the sheet's values. */
export function toRuleDraft(rule: Pick<ShippingRule, "enabled" | "stopAfter" | "conditions" | "action">): RuleDraft {
  const a = rule.action;
  const action: ActionDraft = { ...EMPTY_ACTION, type: a.type };
  if (a.type === "add_fixed") {
    action.direction = a.amount < 0 ? "decrease" : "increase";
    action.amount = text(Math.abs(a.amount));
  } else if (a.type === "add_percent_shipping") {
    action.direction = a.percent < 0 ? "decrease" : "increase";
    action.percent = text(Math.abs(a.percent));
  } else if (a.type === "add_percent_subtotal") {
    action.percent = text(a.percent);
  } else if (a.type === "per_unit_over") {
    Object.assign(action, { unit: a.unit, over: text(a.over), amount: text(a.amount), scope: a.scope });
  } else if (a.type === "set_price") {
    action.amount = text(a.amount);
  }
  return { enabled: rule.enabled, stopAfter: rule.stopAfter, conditions: rule.conditions.map(conditionDraft), action };
}
