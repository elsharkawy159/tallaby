import { CHAT_PLAN_IDS, CHAT_PLANS, type ChatPlanId } from "../accounts/chat-plans.lib";
import { addMonths, cairoDay, startOfDay } from "../accounts/paid-month.lib";

/**
 * What a plan payment costs and what it changes (F-206f). Pure, in piastres.
 * Nothing paid is ever lost: what can't become a month now stays as credit and
 * comes off the next plan payment.
 */

export type PaidState = { plan: ChatPlanId | null; paidFrom: string | null; paidUntil: Date | null; credit: number };

/** Paymob's page doesn't take less than this. What is paid on top of the price stays as credit. */
export const SMALLEST_PAYMENT = 10_00;

const DAY_MS = 86_400_000;
const days = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
const isPaid = (state: PaidState, now: Date): state is PaidState & { plan: ChatPlanId; paidFrom: string; paidUntil: Date } => state.plan !== null && state.paidFrom !== null && state.paidUntil !== null && now < state.paidUntil;
const rank = (plan: ChatPlanId) => CHAT_PLAN_IDS.indexOf(plan);

/** How many months are paid, counted from `paidFrom`. */
function paidMonths(paidFrom: string, paidUntil: Date): number {
  const last = cairoDay(paidUntil);
  let months = 1;
  while (addMonths(paidFrom, months) < last) months++;
  return months;
}

/** What the days that are left of the paid months cost, today included. */
export function unusedPiastres(state: PaidState, now: Date): number {
  if (!isPaid(state, now)) return 0;
  const today = cairoDay(now);
  let sum = 0;
  for (let month = paidMonths(state.paidFrom, state.paidUntil) - 1; month >= 0; month--) {
    const from = addMonths(state.paidFrom, month);
    const to = addMonths(state.paidFrom, month + 1);
    if (to <= today) break;
    sum += Math.floor((CHAT_PLANS[state.plan].pricePiastres * days(from > today ? from : today, to)) / days(from, to));
  }
  return sum;
}

export type PlanQuote =
  | { ok: true; kind: "start" | "renew" | "upgrade"; price: number; /** Off the price: days of the old plan, and credit. */ unused: number; credit: number; amount: number }
  /** A smaller plan starts after the paid one ends. */
  | { ok: false; error: "smaller_plan" };

export function quotePlan(state: PaidState, plan: ChatPlanId, now: Date): PlanQuote {
  const price = CHAT_PLANS[plan].pricePiastres;
  const paid = isPaid(state, now);
  if (paid && rank(plan) < rank(state.plan)) return { ok: false, error: "smaller_plan" };
  const kind = !paid ? "start" : plan === state.plan ? "renew" : "upgrade";
  const unused = kind === "upgrade" ? unusedPiastres(state, now) : 0;
  const rest = Math.max(0, price - unused - state.credit);
  return { ok: true, kind, price, unused, credit: state.credit, amount: rest > 0 ? Math.max(rest, SMALLEST_PAYMENT) : 0 };
}

/** What was agreed when the payment was started. */
export type AgreedPlan = { plan: ChatPlanId; price: number; unused: number; /** The account's plan and its end at that moment. */ fromPlan: ChatPlanId | null; fromUntil: Date | null };

/** The account after `paid` piastres came in for a plan. `started` is false when the money stays as credit. */
export function settlePlan(state: PaidState, agreed: AgreedPlan, paid: number, now: Date): { started: boolean; state: PaidState } {
  const keep = { started: false, state: { ...state, credit: state.credit + paid } };
  const active = isPaid(state, now);
  if (active && agreed.plan === state.plan) {
    const credit = state.credit + paid - agreed.price;
    if (credit < 0) return keep;
    const months = paidMonths(state.paidFrom, state.paidUntil) + 1;
    return { started: true, state: { ...state, paidUntil: startOfDay(addMonths(state.paidFrom, months)), credit } };
  }
  if (active && rank(agreed.plan) < rank(state.plan)) return keep;
  // Paid a day after it was worked out: the price agreed on holds, unless another payment changed the plan since.
  const unchanged = state.plan === agreed.fromPlan && state.paidUntil?.getTime() === agreed.fromUntil?.getTime();
  const unused = Math.max(unusedPiastres(state, now), unchanged ? agreed.unused : 0);
  const credit = state.credit + paid + unused - agreed.price;
  if (credit < 0) return keep;
  const today = cairoDay(now);
  return { started: true, state: { plan: agreed.plan, paidFrom: today, paidUntil: startOfDay(addMonths(today, 1)), credit } };
}
