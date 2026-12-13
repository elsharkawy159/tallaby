/**
 * AI credit prices per feature (ROADMAP.md F-136, docs/plans/ai-credit-costs.md,
 * owner 2026-12-08). One point covers up to $0.003 of model cost at p90 for one
 * action; a bought point sells at $0.01. Client-safe: no server imports.
 */

export const AI_CREDIT_COSTS = {
  product_autofill: 1,
  edit_with_ai: 1,
  editor_agent: 1,
  /** The Code Editor's AI: one change, fix or explanation of the open code section. */
  code_editor_ai: 1,
  seo_write: 1,
  shipping_zones: 1,
  /** Per model batch, not per run. */
  site_translate: 1,
  product_bulk_map: 0,
  store_builder_chat: 0,
  store_builder_intake: 0,
  store_builder_review: 0,
  store_builder_brief: 2,
  store_builder_site_copy: 2,
  store_builder_product: 1,
  store_builder_shipping: 1,
  store_builder_policies: 1,
  /** In-app agent, per message; confirmed changes are free. */
  agent_products: 3,
  agent_shipping: 1,
  agent_settings: 1,
  agent_design: 1,
  agent_brand: 1,
  agent_pages: 1,
  /**
   * "Try with the stronger AI" after a failed code turn (F-142i): one smart-tier
   * site edit, output capped at 6,000 tokens. gemini-3.6-flash worst case is about
   * $0.0345 (16k in, 6k out), so ceil(0.0345 / 0.003) = 12. Refunded on failure or no change.
   */
  site_edit_smart: 12,
  /**
   * The shared storefront UI words of a new store language (F-144a): platform
   * text Tallaby pays for, never claimed from a seller (the job claims no
   * points at all), and left out of the daily dollar cap (PLATFORM_AI_FEATURES
   * in @workspace/ai). Listed so it never falls back to aiCreditCost's 1.
   */
  storefront_ui_translate: 0,
} as const;

/** The most model cost, in USD, one point may cover at p90 (the price rule, F-142r). */
export const POINT_COST_CAP_USD = 0.003;
/** What a bought point sells for, in USD. */
export const POINT_PRICE_USD = 0.01;

const POINT_COST_CAP_MICRO_USD = Math.round(POINT_COST_CAP_USD * 1_000_000);

/** Points an action must cost so its p90 model cost (micro-USD) fits the rule: at least 1, rounded up. Integer math. */
export function pointsForCost(p90MicroUsd: number): number {
  if (!Number.isFinite(p90MicroUsd) || p90MicroUsd <= 0) return 1;
  return Math.max(1, Math.ceil(Math.round(p90MicroUsd) / POINT_COST_CAP_MICRO_USD));
}

export type AiCreditFeature = keyof typeof AI_CREDIT_COSTS;

/** Products from a file: 1 point per this many products, rounded up per run. */
export const BULK_PRODUCTS_PER_CREDIT = 5;
/** PDF reading: 1 point per this many pages, rounded up per file. */
export const PDF_PAGES_PER_CREDIT = 2;

/** The points one action of `feature` costs. An unknown feature costs 1, never 0. */
export function aiCreditCost(feature: string): number {
  return Object.hasOwn(AI_CREDIT_COSTS, feature) ? AI_CREDIT_COSTS[feature as AiCreditFeature] : 1;
}

/** Points for `count` items at `perCredit` items a point, rounded up. Throws on a non-integer or negative input. */
export function creditsForItems(count: number, perCredit: number): number {
  if (!Number.isInteger(count) || count < 0) throw new RangeError(`Invalid item count: ${count}`);
  if (!Number.isInteger(perCredit) || perCredit < 1) throw new RangeError(`Invalid items per credit: ${perCredit}`);
  return count === 0 ? 0 : Math.ceil(count / perCredit);
}
