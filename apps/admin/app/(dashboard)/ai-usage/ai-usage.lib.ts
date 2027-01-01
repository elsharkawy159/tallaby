import type { AiChoice } from "@workspace/ai/choice";
import { aiCreditCost, pointsForCost, POINT_PRICE_USD } from "@workspace/lib/billing/credit-costs";
import type { AiMarginRow } from "./ai-usage.types";

/**
 * Admin › AI usage (PLAN.md AI-1): the date ranges, labels and number
 * formats shared by the platform page and the seller page's AI tab. The data
 * is `ai_usage_logs` (0110, one row per model call) and `products.ai_source`
 * (0112).
 */

export const AI_USAGE_RANGES = ["7d", "30d", "90d", "all"] as const;
export type AiUsageRange = (typeof AI_USAGE_RANGES)[number];

export const AI_USAGE_RANGE_LABELS: Record<AiUsageRange, string> = {
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  all: "All time",
};

export const AI_CHOICE_LABELS: Record<AiChoice, string> = {
  gemini: "Gemini",
  claude_haiku: "Claude Haiku",
  claude_sonnet: "Claude Sonnet",
};

/** Time for a change to reach every server (30 s), and for calls already running to end. */
const SWITCH_SETTLE_MS = 2 * 60 * 1000;

/** True when the last answer came from the other provider, and not just because the change is new. */
export function backupIsAnswering(choice: AiChoice, answeredByClaude: boolean, answeredAt: string, changedAt: string | null): boolean {
  if (answeredByClaude === (choice !== "gemini")) return false;
  return changedAt === null || new Date(answeredAt).getTime() > new Date(changedAt).getTime() + SWITCH_SETTLE_MS;
}

const RANGE_DAYS: Record<AiUsageRange, number | null> = { "7d": 7, "30d": 30, "90d": 90, all: null };

/** Start of the range, or null for all time. */
export function aiUsageRangeStart(range: AiUsageRange, now = new Date()): Date | null {
  const days = RANGE_DAYS[range];
  return days === null ? null : new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}

/** The AI features that log usage; an unknown one shows its raw key. */
export const AI_FEATURE_LABELS: Record<string, string> = {
  edit_with_ai: "Edit with AI (chat)",
  editor_agent: "Editor sidebar AI",
  code_editor_ai: "Code editor AI",
  site_translate: "Website translation",
  seo_write: "SEO texts",
  mate: "Tallaby Mate",
  store_chat: "Tallaby Chat (shoppers)",
  store_chat_document: "Tallaby Chat (documents)",
  store_chat_suggest: "Tallaby Chat (suggested questions)",
  product_autofill: "Product autofill",
  admin_product_autofill: "Product autofill (by Admin)",
  product_bulk_map: "Bulk products: columns",
  product_bulk_pdf: "Bulk products: PDF reading",
  product_bulk_copy: "Bulk products: copy",
  shipping_zones: "Delivery areas",
  store_builder_chat: "Store builder: chat",
  store_builder_brief: "Store builder: brief",
  store_builder_product: "Store builder: product copy",
  store_builder_site_copy: "Store builder: site copy",
  store_builder_shipping: "Store builder: shipping",
  store_builder_policies: "Store builder: policies",
  store_builder_review: "Store builder: final check",
  store_builder_intake: "Store builder: intake reading",
  storefront_ui_translate: "Storefront UI words (paid by Tallaby)",
};

export function aiFeatureLabel(feature: string): string {
  return AI_FEATURE_LABELS[feature] ?? feature;
}

/** Micro-USD (integer) → "$0.0123". Small sums keep 4 decimals so a few calls never show as $0.00. */
export function formatMicroUsd(micro: number): string {
  const usd = micro / 1_000_000;
  const digits = usd !== 0 && Math.abs(usd) < 1 ? 4 : 2;
  return `$${usd.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/**
 * The one way Admin shows an AI cost: "$0.50 (~25 EGP)". The EGP is an estimate
 * at the market rate (F-58); with no rate, or a zero cost, it shows USD only.
 */
export function formatAiCost(micro: number, marketRate: number | null): string {
  const usd = formatMicroUsd(micro);
  if (!marketRate || micro === 0) return usd;
  const egp = (micro / 1_000_000) * marketRate;
  const digits = Math.abs(egp) < 10 ? 2 : 0;
  return `${usd} (~${egp.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })} EGP)`;
}

/** Average cost of a successful call, in whole micro-USD; null with no calls. */
export function averageCostMicro(costMicroUsd: number, calls: number): number | null {
  return calls > 0 ? Math.round(costMicroUsd / calls) : null;
}

export function formatTokens(tokens: number): string {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1)}M`;
  if (tokens >= 10_000) return `${Math.round(tokens / 1_000)}k`;
  return tokens.toLocaleString("en-US");
}

/** Share of calls that failed (errors only; blocked calls hit the daily cap and never reached the model). */
export function errorRate(ok: number, errors: number): string {
  const total = ok + errors;
  return total === 0 ? "—" : `${((errors / total) * 100).toFixed(1)}%`;
}

export function toNumber(value: unknown): number {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}

/** Cost columns of one feature from ai_usage_logs (percentiles are over successful calls). */
export interface AiMarginUsageInput {
  feature: string;
  calls: number;
  p50: number | null;
  p90: number | null;
  max: number | null;
  costMicroUsd: number;
}

/** Revenue in micro-USD: bought points (net of refunds) at the price of one point. Monthly allowance points were never sold. */
export function pointsRevenueMicro(purchasedPoints: number): number {
  return Math.round(purchasedPoints * POINT_PRICE_USD * 1_000_000);
}

/** One feature's net points from the credit ledger (use minus refunds), split by the balance they came from. */
export interface AiMarginLedgerInput {
  feature: string;
  monthlyPoints: number;
  purchasedPoints: number;
}

/** Paid margin: bought-points revenue ÷ model cost; null with no cost (nothing to divide by). */
export function marginRatio(revenueMicroUsd: number, costMicroUsd: number): number | null {
  return costMicroUsd > 0 ? revenueMicroUsd / costMicroUsd : null;
}

export function formatMargin(ratio: number | null): string {
  return ratio === null ? "—" : `${ratio.toFixed(1)}x`;
}

/** Points the price rule needs for a per-call p90; null with no successful calls. */
export function neededPoints(p90MicroUsd: number | null): number | null {
  return p90MicroUsd === null ? null : pointsForCost(p90MicroUsd);
}

/** True when the rule needs more points than the feature charges now. */
export function isUnderpriced(needed: number | null, price: number): boolean {
  return needed !== null && needed > price;
}

/** Joins usage and ledger rows by feature name; a feature present on one side only still shows. Most costly first. */
export function buildMarginRows(usage: AiMarginUsageInput[], ledger: AiMarginLedgerInput[]): AiMarginRow[] {
  const points = new Map<string, { monthly: number; purchased: number }>();
  for (const row of ledger) {
    const sum = points.get(row.feature) ?? { monthly: 0, purchased: 0 };
    points.set(row.feature, { monthly: sum.monthly + row.monthlyPoints, purchased: sum.purchased + row.purchasedPoints });
  }
  const byFeature = new Map<string, AiMarginUsageInput>();
  for (const row of usage) byFeature.set(row.feature, row);
  const features = new Set([...byFeature.keys(), ...points.keys()]);
  const rows: AiMarginRow[] = [];
  for (const feature of features) {
    const u = byFeature.get(feature);
    const { monthly, purchased } = points.get(feature) ?? { monthly: 0, purchased: 0 };
    const costMicroUsd = u?.costMicroUsd ?? 0;
    const revenueMicroUsd = pointsRevenueMicro(purchased);
    const price = aiCreditCost(feature);
    const needed = neededPoints(u?.p90 ?? null);
    rows.push({
      feature,
      calls: u?.calls ?? 0,
      p50: u?.p50 ?? null,
      p90: u?.p90 ?? null,
      max: u?.max ?? null,
      costMicroUsd,
      netPoints: monthly + purchased,
      monthlyPoints: monthly,
      purchasedPoints: purchased,
      revenueMicroUsd,
      margin: marginRatio(revenueMicroUsd, costMicroUsd),
      price,
      needed,
      underpriced: isUnderpriced(needed, price),
    });
  }
  return rows.sort((a, b) => b.costMicroUsd - a.costMicroUsd || a.feature.localeCompare(b.feature));
}
