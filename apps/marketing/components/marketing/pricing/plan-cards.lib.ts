import { FREE_ORDER_FEE_PIASTRES } from "@workspace/lib/billing";
import { type PaidPlanId, type PlanInterval, planPiastres, yearlyMonthlyEquivalentPiastres } from "@workspace/lib/billing/plan-prices";
import { PLANS, aiCreditsMonthlyShown } from "@workspace/lib/plans";

/**
 * The plan cards' data (/pricing and the home page). Prices come from the
 * EGP price table (`@workspace/lib/billing/plan-prices`, piastres), limits from
 * `@workspace/lib/plans`; nothing is typed here. Pure.
 */

export const PLAN_CARD_IDS = ["free", "basic", "pro"] as const;
export type PlanCardId = (typeof PLAN_CARD_IDS)[number];

/**
 * A paid plan's price in EGP. `total` is what one billing period costs
 * (yearly = 10 months); `perMonth` the per-month equivalent the card shows big
 * (yearly: total / 12, rounded to a whole pound for display).
 */
export function paidPlanPrice(plan: PaidPlanId, interval: PlanInterval): { total: number; perMonth: number } {
  const total = planPiastres(plan, interval) / 100;
  return { total, perMonth: interval === "yearly" ? yearlyMonthlyEquivalentPiastres(plan) / 100 : total };
}

/** "14,990", "499", "8.33", "7.50": Latin digits, en-US grouping, 2 decimals only when there is a fraction. */
export function formatPlanAmount(amount: number): string {
  const whole = Number.isInteger(amount);
  return amount.toLocaleString("en-US", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
}

export type PlanCardLimits = {
  stores: number;
  aiCreditsMonthly: number;
  emailsMonthly: number;
  /** null = unlimited. */
  storeLanguages: number | null;
  staff: number;
  /** null = no order fee. */
  orderFeePiastres: number | null;
};

/** The key limits a card lists, straight from the plans module. */
export function planCardLimits(plan: PlanCardId): PlanCardLimits {
  const limits = PLANS[plan];
  return {
    stores: limits.maxStores,
    aiCreditsMonthly: aiCreditsMonthlyShown(plan),
    emailsMonthly: limits.emailsMonthly,
    storeLanguages: limits.maxStoreLanguages,
    staff: limits.maxStaff,
    orderFeePiastres: plan === "free" ? FREE_ORDER_FEE_PIASTRES : null,
  };
}
