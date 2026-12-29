/**
 * Plan prices (Basic plan design,
 * docs/superpowers/specs/2026-12-19-growth-plan-localized-pricing-design.md;
 * EGP pricing, docs/plans/egp-pricing.md). EGP is the price: Basic EGP 499 and
 * Pro EGP 1,199 a month; 3 months cost 3, 6 months cost 5 and a year costs 10
 * (owner, 2026-12-29), held in integer piastres (`planPiastres`). Pure.
 */

export type PaidPlanId = "basic" | "pro";
/** How often a plan is paid, shortest first. */
export const PLAN_INTERVALS = ["monthly", "quarterly", "half_yearly", "yearly"] as const;
export type PlanInterval = (typeof PLAN_INTERVALS)[number];

/** Monthly price in piastres (1 EGP = 100): Basic EGP 499, Pro EGP 1,199 (owner, 2026-12-29; Pro was EGP 1,499). */
export const PLAN_MONTHLY_PIASTRES: Record<PaidPlanId, number> = { basic: 49_900, pro: 119_900 };

/** The months a period lasts, and the months it costs. */
const PERIOD: Record<PlanInterval, { months: number; paid: number }> = {
  monthly: { months: 1, paid: 1 },
  quarterly: { months: 3, paid: 3 },
  half_yearly: { months: 6, paid: 5 },
  yearly: { months: 12, paid: 10 },
};

/** How many months a period lasts. */
export const intervalMonths = (interval: PlanInterval): number => PERIOD[interval].months;

/** The months of a period the seller doesn't pay for: 1 in six months, 2 in a year. */
export const intervalFreeMonths = (interval: PlanInterval): number => PERIOD[interval].months - PERIOD[interval].paid;

/** What the plan costs in piastres for one period. */
export function planPiastres(plan: PaidPlanId, interval: PlanInterval): number {
  return PLAN_MONTHLY_PIASTRES[plan] * PERIOD[interval].paid;
}

/**
 * What the payment page asks for a plan (F-161): the price, plus what the wallet
 * is below zero. A balance above zero never makes it cheaper.
 */
export function planCheckoutPiastres(pricePiastres: number, walletPiastres: number): number {
  return pricePiastres + Math.max(0, -walletPiastres);
}

/**
 * A period's price shown as a monthly figure ("about EGP 416 a month" for a year
 * of Basic): rounded to a whole pound, in piastres. Display only.
 */
export function monthlyEquivalentPiastres(plan: PaidPlanId, interval: PlanInterval): number {
  return Math.round(planPiastres(plan, interval) / intervalMonths(interval) / 100) * 100;
}
