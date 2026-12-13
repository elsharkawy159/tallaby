export interface AiUsageTotals {
  /** Successful model calls. */
  ok: number;
  errors: number;
  /** Refused by the per-seller daily cap (no model call made). */
  blocked: number;
  inputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  costMicroUsd: number;
  /** Sellers with at least one call in the range. */
  sellers: number;
  /** Average latency of successful calls, ms. */
  avgLatencyMs: number | null;
}

export interface AiUsageSellerRow {
  sellerId: string;
  name: string;
  slug: string | null;
  ok: number;
  errors: number;
  blocked: number;
  /** Successful calls since Cairo midnight (what the daily cap counts). */
  okToday: number;
  tokens: number;
  costMicroUsd: number;
  lastUsedAt: string | null;
  /** Products saved with AI (all time, products.ai_source). */
  aiProducts: number;
}

export interface AiUsageFeatureRow {
  feature: string;
  model: string;
  ok: number;
  errors: number;
  blocked: number;
  tokens: number;
  costMicroUsd: number;
}

export interface AiUsageCallRow {
  id: string;
  feature: string;
  model: string;
  status: "ok" | "error" | "blocked";
  inputTokens: number | null;
  cachedInputTokens: number | null;
  outputTokens: number | null;
  costMicroUsd: number;
  latencyMs: number | null;
  errorCode: string | null;
  createdAt: string;
}

export interface AiProductCounts {
  added: number;
  edited: number;
}

export interface AiUsageOverview {
  totals: AiUsageTotals;
  sellers: AiUsageSellerRow[];
  features: AiUsageFeatureRow[];
  products: AiProductCounts;
}

export interface SellerAiUsage {
  totals: AiUsageTotals;
  okToday: number;
  features: AiUsageFeatureRow[];
  recent: AiUsageCallRow[];
  products: AiProductCounts;
}

/** One feature on the "Points and margin" table. Costs are micro-USD per successful call. */
export interface AiMarginRow {
  feature: string;
  calls: number;
  p50: number | null;
  p90: number | null;
  max: number | null;
  /** Model cost of every row of the feature, errors included. */
  costMicroUsd: number;
  /** Ledger use minus refunds, in points (monthly allowance plus bought). */
  netPoints: number;
  /** The part of `netPoints` paid from the monthly allowance (never sold, so no revenue). */
  monthlyPoints: number;
  /** The part of `netPoints` paid from bought points. */
  purchasedPoints: number;
  /** Bought points only, at $0.01 each. */
  revenueMicroUsd: number;
  /** Paid margin: bought-points revenue ÷ cost; null with no cost. */
  margin: number | null;
  /** Points charged now (`aiCreditCost`). */
  price: number;
  /** Points the price rule needs for the p90; null with no calls. */
  needed: number | null;
  underpriced: boolean;
}
