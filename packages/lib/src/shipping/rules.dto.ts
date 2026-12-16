/**
 * Store shipping rules (ROADMAP.md F-150, spec
 * docs/superpowers/specs/2026-12-16-shipping-rules-design.md §5.2–5.3).
 * Pure and client-safe: shared by the dashboard (form, "Try a cart") and the
 * server. Money is in the store's currency with piastre precision.
 */
import { z } from "zod";

export const MAX_SHIPPING_RULES_PER_STORE = 20;
export const MAX_RULE_CONDITIONS = 10;
export const DEFAULT_WEIGHT_GRAMS = 1000;

const MAX_IDS = 50;
const MAX_ZONE_IDS = 30;

/** Same precision rule as `store-zones.ts` `money`, with a signed range. */
const money = (min: number, max: number) =>
  z
    .number()
    .min(min)
    .max(max)
    .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "money_precision");

type RangeValue = { min: number | null; max: number | null };
const rangeOk = (r: RangeValue) => r.min !== null || r.max !== null;
const rangeOrdered = (r: RangeValue) => r.min === null || r.max === null || r.min <= r.max;

function rangeCondition<T extends string>(type: T, value: z.ZodNumber | z.ZodType<number>) {
  return z
    .object({ type: z.literal(type), min: value.nullable(), max: value.nullable() })
    .strict()
    .refine(rangeOk, { message: "range_empty" })
    .refine(rangeOrdered, { message: "range_order", path: ["max"] });
}

const count = z.number().int().min(0).max(1_000_000);
const ids = (max: number) =>
  z
    .array(z.guid())
    .min(1)
    .max(max)
    .refine((list) => new Set(list).size === list.length, "duplicate_id");
const containsCondition = <T extends string>(type: T) =>
  z.object({ type: z.literal(type), ids: ids(MAX_IDS), mode: z.enum(["any", "all", "only"]) }).strict();

export const shippingRuleConditionSchema = z.discriminatedUnion("type", [
  rangeCondition("item_count", count),
  rangeCondition("total_weight", count),
  rangeCondition("subtotal", money(0, 1_000_000)),
  containsCondition("contains_category"),
  containsCondition("contains_product"),
  containsCondition("contains_brand"),
  z.object({ type: z.literal("zone"), zoneIds: ids(MAX_ZONE_IDS) }).strict(),
  z.object({ type: z.literal("payment_cod") }).strict(),
]);

export type ShippingRuleCondition = z.output<typeof shippingRuleConditionSchema>;

export const shippingRuleActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("add_fixed"), amount: money(-10_000, 10_000) }).strict(),
  z.object({ type: z.literal("add_percent_shipping"), percent: z.number().min(-100).max(500) }).strict(),
  z.object({ type: z.literal("add_percent_subtotal"), percent: z.number().min(0).max(100) }).strict(),
  z
    .object({
      type: z.literal("per_unit_over"),
      unit: z.enum(["item", "kg"]),
      over: z.number().min(0).max(1_000_000),
      amount: money(0, 10_000),
      scope: z.enum(["cart", "matching"]),
    })
    .strict(),
  z.object({ type: z.literal("set_price"), amount: money(0, 10_000) }).strict(),
  z.object({ type: z.literal("free") }).strict(),
]);

export type ShippingRuleAction = z.output<typeof shippingRuleActionSchema>;

export const shippingRuleInputSchema = z
  .object({
    nameAr: z.string().trim().max(60).optional(),
    nameEn: z.string().trim().max(60).optional(),
    enabled: z.boolean(),
    conditions: z
      .array(shippingRuleConditionSchema)
      // Defensive cap: only 8 condition types exist and each may appear once.
      .max(MAX_RULE_CONDITIONS)
      /** One condition per type (controller ruling): the dashboard form offers each type once. */
      .refine((list) => new Set(list.map((c) => c.type)).size === list.length, "duplicate_condition"),
    action: shippingRuleActionSchema,
    stopAfter: z.boolean(),
  })
  .strict();

export type ShippingRuleInput = z.output<typeof shippingRuleInputSchema>;

export type ShippingRule = Omit<ShippingRuleInput, "nameAr" | "nameEn"> & {
  id: string;
  position: number;
  name: { ar: string | null; en: string | null };
};

/** `stores.settings.shippingRules` (never `settings.shipping`, whose schema is strict). */
export const shippingRulesSettingsSchema = z
  .object({
    defaultWeightGrams: z.number().int().min(1).max(1_000_000).default(DEFAULT_WEIGHT_GRAMS),
    minPrice: money(0, 10_000).nullable().default(null),
    maxPrice: money(0, 10_000).nullable().default(null),
  })
  .strict()
  .refine((s) => s.minPrice === null || s.maxPrice === null || s.minPrice <= s.maxPrice, {
    message: "price_range_order",
    path: ["maxPrice"],
  });

export type ShippingRulesSettings = z.output<typeof shippingRulesSettingsSchema>;

const DEFAULT_SETTINGS: ShippingRulesSettings = {
  defaultWeightGrams: DEFAULT_WEIGHT_GRAMS,
  minPrice: null,
  maxPrice: null,
};

/** Invalid or absent stored settings read as the defaults. */
export function parseShippingRulesSettings(raw: unknown): ShippingRulesSettings {
  const parsed = shippingRulesSettingsSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : { ...DEFAULT_SETTINGS };
}

const storedName = z
  .object({ ar: z.string().nullish(), en: z.string().nullish() })
  .partial()
  .nullish()
  .catch(null);

/**
 * A stored row → rule; invalid stored JSON returns null so the rule is skipped.
 * The schemas are strict, so a row with unknown keys is skipped (not applied) by design.
 */
export function parseStoredRule(row: {
  id: string;
  position: number;
  enabled: boolean;
  name: unknown;
  conditions: unknown;
  action: unknown;
  stopAfter: boolean;
}): ShippingRule | null {
  const conditions = z.array(shippingRuleConditionSchema).max(MAX_RULE_CONDITIONS).safeParse(row.conditions);
  const action = shippingRuleActionSchema.safeParse(row.action);
  if (!conditions.success || !action.success) return null;
  const name = storedName.parse(row.name) ?? {};
  return {
    id: row.id,
    position: row.position,
    enabled: row.enabled,
    name: { ar: name.ar ?? null, en: name.en ?? null },
    conditions: conditions.data,
    action: action.data,
    stopAfter: row.stopAfter,
  };
}
