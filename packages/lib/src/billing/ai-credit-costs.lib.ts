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
} as const;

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
