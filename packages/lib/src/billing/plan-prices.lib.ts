/**
 * Plan prices (Basic plan design,
 * docs/superpowers/specs/2026-12-19-growth-plan-localized-pricing-design.md;
 * EGP pricing, docs/plans/egp-pricing.md). EGP is the price: Basic EGP 499 and
 * Pro EGP 1,199 a month, yearly = 10 months, held in integer piastres
 * (`planPiastres`). Pure.
 */

export type PaidPlanId = "basic" | "pro";
export type PlanInterval = "monthly" | "yearly";

/** Monthly price in piastres (1 EGP = 100): Basic EGP 499, Pro EGP 1,199 (owner, 2026-12-29; Pro was EGP 1,499). */
export const PLAN_MONTHLY_PIASTRES: Record<PaidPlanId, number> = { basic: 49_900, pro: 119_900 };

/** Yearly costs this many months. */
const YEARLY_MONTHS = 10;

const intervalMultiplier = (interval: PlanInterval) => (interval === "yearly" ? YEARLY_MONTHS : 1);

/** What the plan costs in piastres for the interval: monthly, or 10 x monthly for a year. */
export function planPiastres(plan: PaidPlanId, interval: PlanInterval): number {
  return PLAN_MONTHLY_PIASTRES[plan] * intervalMultiplier(interval);
}

/**
 * What the payment page asks for a plan (F-161): the price, plus what the wallet
 * is below zero. A balance above zero never makes it cheaper.
 */
export function planCheckoutPiastres(pricePiastres: number, walletPiastres: number): number {
  return pricePiastres + Math.max(0, -walletPiastres);
}

/**
 * The yearly price shown as a monthly figure ("about EGP 416 a month" for Basic):
 * the yearly price over 12, rounded to a whole pound, in piastres. Display only.
 */
export function yearlyMonthlyEquivalentPiastres(plan: PaidPlanId): number {
  return Math.round(planPiastres(plan, "yearly") / 12 / 100) * 100;
}
