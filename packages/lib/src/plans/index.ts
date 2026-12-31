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
  /**
   * Turning Tallaby Pay on (ROADMAP.md F-100, owner 2026-12-24): Basic and Pro
   * only. A store that already has Tallaby Pay keeps it on any plan; see
   * `enableTallabyPay` in payments/store-gateways.server.ts.
   */
  tallabyPay: boolean;
  /** The store's own affiliates (ROADMAP.md F-199, owner 2026-12-29): paid plans only. */
  affiliates: boolean;
  /**
   * ROADMAP.md F-204 (owner, 2026-12-31): only what loads the servers is locked.
   * Check them with `planAllows` (billing), which also keeps what a seller set up
   * before the locks started. API keys and webhooks; never the AI assistants (MCP).
   */
  developerApi: boolean;
  googleSheets: boolean;
  /** Reports › Products and Reports › Channels. */
  advancedReports: boolean;
};

export type PlanLimits = PlanFeatures & {
  maxStores: number;
  /** AI credits granted each Cairo week (Saturday start); no roll-over (owner, 2026-12-19). */
  aiCreditsWeekly: number;
  /** Campaign emails a month, shared across the seller's stores (owner, 2026-11-04). */
  emailsMonthly: number;
  /** Content languages per store (ROADMAP.md F-144, owner 2026-12-13); null = unlimited. */
  maxStoreLanguages: number | null;
  /**
   * Staff seats per owner account: distinct emails with a pending or active
   * membership in any of the owner's stores (ROADMAP.md F-09, owner
   * 2026-12-16). A downgrade removes nobody; it only blocks adding.
   */
  maxStaff: number;
  /**
   * AI replies of Tallaby Chat each Cairo month, shared by the seller's stores
   * (ROADMAP.md F-206, owner 2026-12-31). Separate from AI credits.
   */
  chatRepliesMonthly: number;
  /** AI replies of Tallaby Chat to try once, for a plan with none a month. */
  chatRepliesOnce: number;
  /** The seller's own questions and answers in Tallaby Chat, per store. */
  chatKnowledgeMax: number;
};

/**
 * The names people see. The id `basic` is stored on sellers, top-ups and ledger entries, so it stays;
 * the plan has been called Plus since 2026-12-30 (owner).
 */
export const PLAN_NAMES = { free: "Free", basic: "Plus", pro: "Pro" } as const satisfies Record<string, string>;

export const PLANS = {
  free: {
    maxStores: 1,
    aiCreditsWeekly: 30,
    emailsMonthly: 500,
    maxStoreLanguages: 2,
    maxStaff: 3,
    chatRepliesMonthly: 0,
    chatRepliesOnce: 100,
    chatKnowledgeMax: 20,
    ai: true,
    advancedSettings: false,
    // Custom domains are already available to every seller today.
    customDomain: true,
    removeTallabyBadge: false,
    tallabyPay: false,
    affiliates: false,
    developerApi: false,
    googleSheets: false,
    advancedReports: false,
  },
  // Between Free and Pro (owner, 2026-12-19): no order fee.
  basic: {
    maxStores: 5,
    aiCreditsWeekly: 150,
    emailsMonthly: 3000,
    maxStoreLanguages: 3,
    maxStaff: 5,
    chatRepliesMonthly: 1000,
    chatRepliesOnce: 0,
    chatKnowledgeMax: 100,
    ai: true,
    advancedSettings: false,
    customDomain: true,
    removeTallabyBadge: false,
    tallabyPay: true,
    affiliates: true,
    developerApi: false,
    googleSheets: true,
    advancedReports: true,
  },
  // More than Plus in: credits, campaign emails, staff seats, the store limit
  // (10 stores, owner 2026-11-18), languages per store (unlimited,
  // owner 2026-12-13) and the store API with webhooks (F-204).
  pro: {
    maxStores: 10,
    aiCreditsWeekly: 500,
    emailsMonthly: 10000,
    maxStoreLanguages: null,
    maxStaff: 15,
    chatRepliesMonthly: 4000,
    chatRepliesOnce: 0,
    chatKnowledgeMax: 500,
    ai: true,
    advancedSettings: false,
    customDomain: true,
    // The "Remove Tallaby badge" app is free with Pro (F-110).
    removeTallabyBadge: true,
    tallabyPay: true,
    affiliates: true,
    developerApi: true,
    googleSheets: true,
    advancedReports: true,
  },
} as const satisfies Record<string, PlanLimits>;

/**
 * AI requests a week for a Free seller who isn't activated yet (order lock,
 * ROADMAP.md F-68), in place of Free's `aiCreditsWeekly`. Pro is never locked.
 */
export const AI_CREDITS_WEEKLY_NOT_ACTIVATED = 3;

export type PlanId = keyof typeof PLANS;

/** The weekly grant shown as a monthly figure (weekly x 4), for pricing and plan pages. */
export function aiCreditsMonthlyShown(plan: string | null | undefined): number {
  return getPlanLimits(plan).aiCreditsWeekly * 4;
}

export const DEFAULT_PLAN: PlanId = "free";

/** Unknown, missing or retired plan ids fall back to Free (the safe default). */
export function resolvePlanId(plan: string | null | undefined): PlanId {
  const id = plan?.trim().toLowerCase();
  return id && Object.hasOwn(PLANS, id) ? (id as PlanId) : DEFAULT_PLAN;
}

/** The name people see for a stored plan id. */
export function planName(plan: string | null | undefined): string {
  return PLAN_NAMES[resolvePlanId(plan)];
}

export function getPlanLimits(plan: string | null | undefined): PlanLimits {
  return PLANS[resolvePlanId(plan)];
}

export function hasFeature(plan: string | null | undefined, feature: keyof PlanFeatures): boolean {
  return getPlanLimits(plan)[feature];
}

/** The cheapest plan that has a feature, for "Included in …" texts. */
export function cheapestPlanWith(feature: keyof PlanFeatures): PlanId {
  return (Object.keys(PLANS) as PlanId[]).find((plan) => PLANS[plan][feature]) ?? "pro";
}

export type StoreLimitOptions = {
  /** Audited per-seller admin override (D27). Ignored unless a non-negative integer. */
  maxStoresOverride?: number | null;
};

/**
 * Pass the plan that applies right now (`effectivePlanId(seller)` from
 * `@workspace/lib/billing`), not the raw `sellers.plan` column, so a lapsed
 * paid seller gets Free's limit before the renewal job runs.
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

/**
 * Content languages one store may have (ROADMAP.md F-144: Free 2, Pro
 * unlimited = null). Pass the plan that applies right now
 * (`effectivePlanId(seller)`), so a lapsed paid seller gets
 * Free's limit before the renewal job runs.
 */
export function getMaxStoreLanguages(plan: string | null | undefined): number | null {
  return getPlanLimits(plan).maxStoreLanguages;
}

/** True when a store may have `count` content languages on this plan. */
export function canUseStoreLanguages(plan: string | null | undefined, count: number): boolean {
  const max = getMaxStoreLanguages(plan);
  return max === null || count <= max;
}
