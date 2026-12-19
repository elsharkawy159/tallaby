/**
 * Plan change decisions (Growth plan design, "Plan change charging", owner
 * 2026-12-19). Pure: given the seller's plan columns and a time, says what to
 * charge and which state comes next. `plan-billing.server.ts` applies the
 * answer under the seller row lock and charges through `postStoreWalletEntry`.
 *
 * - Upgrade (Growth to Pro, monthly to yearly): now, full new price, new period
 *   from now, no proration and no credit for the old period.
 * - Downgrade or cancel: at period end (`planNext`), no refund.
 * - Failed renewal: `PLAN_GRACE_DAYS` of grace, then Free; yearly gets no more.
 */

import { resolvePlanId, type PlanId } from "../plans";
import { addPeriod, effectivePlanId, PLAN_GRACE_DAYS } from "./billing.lib";
import { planUsdCents, type PaidPlanId, type PlanInterval } from "./plan-prices.lib";

export type PlanSnapshot = {
  plan: string | null;
  planInterval: string | null;
  planExpiresAt: string | null;
  planGraceUntil: string | null;
  planCancelAtPeriodEnd: boolean;
  planAdminGranted: boolean;
  planNext: string | null;
  planNextInterval: string | null;
};

export function resolvePlanInterval(value: string | null | undefined): PlanInterval {
  return value === "yearly" ? "yearly" : "monthly";
}

const RANK: Record<PlanId, number> = { free: 0, growth: 1, pro: 2 };

/** The plan in force at `now`: the dates decide (grace included), as everywhere else. */
const activePlan = (seller: PlanSnapshot, now: Date): PlanId =>
  effectivePlanId({ plan: seller.plan, planExpiresAt: seller.planExpiresAt, planGraceUntil: seller.planGraceUntil }, now);

export type StartDecision =
  | { ok: true; plan: PaidPlanId; interval: PlanInterval; chargeCents: number; periodStart: Date; expiresAt: Date }
  | { ok: false; error: "already_on_plan" | "not_upgrade" };

/**
 * Buying a paid plan now. A Free or lapsed seller can buy any plan; a seller on
 * an active plan (paid, in grace or admin-granted) can only move up: a higher
 * plan, or the same plan from monthly to yearly.
 */
export function decideStart(seller: PlanSnapshot, plan: PaidPlanId, interval: PlanInterval, now: Date): StartDecision {
  const current = activePlan(seller, now);
  if (current !== "free") {
    const currentInterval = resolvePlanInterval(seller.planInterval);
    if (current === plan && currentInterval === interval) return { ok: false, error: "already_on_plan" };
    const up = RANK[plan] > RANK[current] || (plan === current && currentInterval === "monthly" && interval === "yearly");
    if (!up) return { ok: false, error: "not_upgrade" };
  }
  return { ok: true, plan, interval, chargeCents: planUsdCents(plan, interval), periodStart: now, expiresAt: addPeriod(now, interval) };
}

export type ScheduleDecision =
  | { ok: true; planNext: PlanId | null; planNextInterval: PlanInterval | null; planCancelAtPeriodEnd: boolean }
  | { ok: false; error: "not_paid" | "already_on_plan" };

/**
 * The plan that takes over when the paid period ends; `null` clears it. Only a
 * seller on an active, self-paid plan has a period end to schedule against.
 */
export function decideSchedule(
  seller: PlanSnapshot,
  next: { plan: PlanId; interval?: PlanInterval } | null,
  now: Date,
): ScheduleDecision {
  const current = activePlan(seller, now);
  if (current === "free" || seller.planAdminGranted) return { ok: false, error: "not_paid" };
  if (next === null) return { ok: true, planNext: null, planNextInterval: null, planCancelAtPeriodEnd: false };
  if (next.plan === "free") return { ok: true, planNext: "free", planNextInterval: null, planCancelAtPeriodEnd: true };
  const currentInterval = resolvePlanInterval(seller.planInterval);
  const nextInterval = next.interval ?? currentInterval;
  if (next.plan === current && nextInterval === currentInterval) return { ok: false, error: "already_on_plan" };
  return { ok: true, planNext: next.plan, planNextInterval: nextInterval, planCancelAtPeriodEnd: false };
}

export type RenewalDecision =
  | { kind: "skip" }
  | { kind: "end" }
  | { kind: "charge"; plan: PaidPlanId; interval: PlanInterval; chargeCents: number; periodStart: Date; expiresAt: Date };

/**
 * What a due renewal does. The new period starts at the old period end, which
 * is also the charge claim, so a replay after the dates moved is a skip and a
 * replay before they moved claims the same reference and charges nothing.
 */
export function decideRenewal(seller: PlanSnapshot, now: Date): RenewalDecision {
  const plan = resolvePlanId(seller.plan);
  if (plan === "free" || !seller.planExpiresAt) return { kind: "skip" };
  const periodStart = new Date(seller.planExpiresAt);
  if (periodStart > now) return { kind: "skip" };
  if (seller.planAdminGranted || seller.planCancelAtPeriodEnd) return { kind: "end" };

  const interval = resolvePlanInterval(seller.planInterval);
  let nextPlan: PaidPlanId = plan;
  let nextInterval = interval;
  if (seller.planNext != null) {
    const scheduled = resolvePlanId(seller.planNext);
    if (scheduled === "free") return { kind: "end" };
    nextPlan = scheduled;
    nextInterval = seller.planNextInterval ? resolvePlanInterval(seller.planNextInterval) : interval;
  }
  return {
    kind: "charge",
    plan: nextPlan,
    interval: nextInterval,
    chargeCents: planUsdCents(nextPlan, nextInterval),
    periodStart,
    expiresAt: addPeriod(periodStart, nextInterval),
  };
}

export type RenewalFailureDecision = { kind: "start_grace"; graceUntil: Date } | { kind: "in_grace" } | { kind: "end" };

/** The wallet couldn't pay: grace once, the same length for every interval, then Free. */
export function decideRenewalFailure(seller: Pick<PlanSnapshot, "planGraceUntil">, now: Date): RenewalFailureDecision {
  if (!seller.planGraceUntil) return { kind: "start_grace", graceUntil: new Date(now.getTime() + PLAN_GRACE_DAYS * 86_400_000) };
  return new Date(seller.planGraceUntil) <= now ? { kind: "end" } : { kind: "in_grace" };
}
