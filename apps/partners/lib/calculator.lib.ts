import { PLAN_MONTHLY_PIASTRES, type PaidPlanId } from "@workspace/lib/billing/plan-prices";
import type { PartnerTerms } from "@workspace/lib/partners";
import { planName } from "@workspace/lib/plans";
import { commissionPiastres, fromPiastres } from "@workspace/lib/referrals";
import { asciiDigits } from "@workspace/lib/tallaby-pay";

export const CALCULATOR_MAX = 1_000;

/** `price` is what a month costs, in piastres. */
export type CalculatorPlan = { id: PaidPlanId; name: string; price: number };

export const calculatorPlans = (): CalculatorPlan[] =>
  (Object.keys(PLAN_MONTHLY_PIASTRES) as PaidPlanId[]).map((id) => ({ id, name: planName(id), price: PLAN_MONTHLY_PIASTRES[id] }));

/** What `merchants` who pay `price` every month bring: a month, and the whole earning time. Piastres. */
export function projectedEarnings(merchants: number, price: number, terms: PartnerTerms): { monthly: number; total: number } {
  const monthly = merchants * commissionPiastres(fromPiastres(price), terms.percent);
  return { monthly, total: monthly * terms.months };
}

/** The number someone typed, in Arabic or English digits. Nothing typed is 0. */
export const parseMerchantCount = (typed: string): number => Math.min(CALCULATOR_MAX, Number(asciiDigits(typed).replace(/\D/g, "")) || 0);
