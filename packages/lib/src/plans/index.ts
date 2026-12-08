/**
 * Seller account plans (PLAN.md §11.2, P1-08).
 *
 * `sellers.plan` stores only the plan id; every limit lives here so future
 * subscriptions add plans without touching callers. Pure and edge-safe.
 */

export type PlanFeatures = {
  ai: boolean;
  advancedSettings: boolean;
  customDomain: boolean;
  removeTallabyBadge: boolean;
};

export type PlanLimits = PlanFeatures & {
  maxStores: number;
  aiCreditsMonthly: number;
  /** Campaign emails a month, shared across the seller's stores (owner, 2026-11-04). */
  emailsMonthly: number;
};

export const PLANS = {
  free: {
    maxStores: 3,
    aiCreditsMonthly: 100,
    emailsMonthly: 500,
    ai: true,
    advancedSettings: false,
    // Custom domains are already available to every seller today.
    customDomain: true,
    removeTallabyBadge: false,
  },
  // Owner: credits, campaign emails, the order fee and the store limit
  // (10 stores, owner 2026-11-18) are the only differences.
  pro: {
    maxStores: 10,
    aiCreditsMonthly: 2000,
    emailsMonthly: 10000,
    ai: true,
    advancedSettings: false,
    customDomain: true,
    removeTallabyBadge: false,
  },
} as const satisfies Record<string, PlanLimits>;

/**
 * AI requests a month for a Free seller who isn't activated yet (order lock,
 * ROADMAP.md F-68), in place of Free's `aiCreditsMonthly`. Pro is never locked.
 * 5 since 2026-12-02 (owner; it was 20).
 */
export const AI_CREDITS_MONTHLY_NOT_ACTIVATED = 10;

export type PlanId = keyof typeof PLANS;

export const DEFAULT_PLAN: PlanId = "free";

/** Unknown, missing or retired plan ids fall back to Free (the safe default). */
export function resolvePlanId(plan: string | null | undefined): PlanId {
  const id = plan?.trim().toLowerCase();
  return id && Object.hasOwn(PLANS, id) ? (id as PlanId) : DEFAULT_PLAN;
}

export function getPlanLimits(plan: string | null | undefined): PlanLimits {
  return PLANS[resolvePlanId(plan)];
}

export function hasFeature(plan: string | null | undefined, feature: keyof PlanFeatures): boolean {
  return getPlanLimits(plan)[feature];
}

export type StoreLimitOptions = {
  /** Audited per-seller admin override (D27). Ignored unless a non-negative integer. */
  maxStoresOverride?: number | null;
};

/**
 * Pass the plan that applies right now (`isProActive(seller) ? "pro" : "free"`
 * from `@workspace/lib/billing`), not the raw `sellers.plan` column, so a
 * lapsed Pro seller gets Free's limit before the renewal job runs.
 */
export function getMaxStores(plan: string | null | undefined, options: StoreLimitOptions = {}): number {
  const override = options.maxStoresOverride;
  if (typeof override === "number" && Number.isInteger(override) && override >= 0) {
    return override;
  }
  return getPlanLimits(plan).maxStores;
}

/**
 * `currentCount` counts every store that is not soft-deleted, archived ones
 * included (D26). The caller must lock the seller row while counting.
 */
export function canCreateStore(
  plan: string | null | undefined,
  currentCount: number,
  options: StoreLimitOptions = {},
): boolean {
  return currentCount < getMaxStores(plan, options);
}
