"use server";

import { z } from "zod";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { buyAiCreditPacks } from "@workspace/lib/billing/credits";
import { PLAN_INTERVALS } from "@workspace/lib/billing/plan-prices";
import { renewPlanNow, scheduleDowngrade, startPaidPlan } from "@workspace/lib/billing/plans";
import { getBillingState } from "@workspace/lib/billing/server";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import type { PlanActionError } from "./plan.lib";

/**
 * Plan & usage actions (ROADMAP.md F-55e, F-57d; Basic plan design). The
 * account is the seller of the session, never an id from the client, and the
 * prices live on the server: the client only says which plan and interval it
 * wants, and `startPaidPlan` / `scheduleDowngrade` decide and charge.
 */

export type PlanActionState = { success: true } | { success: false; error: PlanActionError };

const paidPlanSchema = z.enum(["basic", "pro"]);
const planSchema = z.enum(["free", "basic", "pro"]);
const intervalSchema = z.enum(PLAN_INTERVALS);

async function run(action: (seller: { sellerId: string; userId: string }) => Promise<PlanActionState>): Promise<PlanActionState> {
  try {
    const seller = await requireSeller({ forWrite: true });
    if (!(await getBillingState()).billingLive) return { success: false, error: "not_live" };
    const result = await action(seller);
    if (result.success) {
      revalidateDashboardPath("/settings/plan");
      revalidateDashboardPath("/settings/billing");
      revalidateDashboardPath("/wallet");
    }
    return result;
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: "unauthorized" };
    console.error("[plan] action failed", error);
    return { success: false, error: "generic" };
  }
}

const invalid: PlanActionState = { success: false, error: "generic" };

/** Buy Basic or Pro, or move up (charged now, full price, new period from now). */
export async function startPlanAction(plan: unknown, interval: unknown): Promise<PlanActionState> {
  const parsedPlan = paidPlanSchema.safeParse(plan);
  const parsedInterval = intervalSchema.safeParse(interval);
  if (!parsedPlan.success || !parsedInterval.success) return invalid;
  return run(({ sellerId, userId }) => startPaidPlan(sellerId, userId, parsedPlan.data, parsedInterval.data));
}

/** Pay one more period of the current plan now, added after `periodEnd`, the end date the seller saw. */
export async function renewPlanAction(interval: unknown, periodEnd: unknown): Promise<PlanActionState> {
  const parsedInterval = intervalSchema.safeParse(interval);
  const parsedEnd = z.iso.datetime().safeParse(periodEnd);
  if (!parsedInterval.success || !parsedEnd.success) return invalid;
  return run(({ sellerId, userId }) => renewPlanNow(sellerId, userId, parsedInterval.data, new Date(parsedEnd.data)));
}

/**
 * Move down at the end of the paid period, no refund: a smaller plan, a shorter
 * interval, or Free (= cancel, `interval` ignored).
 */
export async function schedulePlanAction(plan: unknown, interval: unknown): Promise<PlanActionState> {
  const parsedPlan = planSchema.safeParse(plan);
  if (!parsedPlan.success) return invalid;
  if (parsedPlan.data === "free") return run(({ sellerId }) => scheduleDowngrade(sellerId, { plan: "free" }));
  const parsedInterval = intervalSchema.safeParse(interval);
  if (!parsedInterval.success) return invalid;
  return run(({ sellerId }) => scheduleDowngrade(sellerId, { plan: parsedPlan.data, interval: parsedInterval.data }));
}

/** Undo the scheduled change (or cancel): the plan keeps renewing. Never charges. */
export async function undoPlanChangeAction(): Promise<PlanActionState> {
  return run(({ sellerId }) => scheduleDowngrade(sellerId, null));
}

export async function buyCreditPacksAction(packs: number): Promise<PlanActionState> {
  return run(async ({ sellerId, userId }) => {
    const result = await buyAiCreditPacks(sellerId, userId, packs);
    if (result.success) return { success: true };
    return { success: false, error: result.error === "insufficient_balance" ? "insufficient_balance" : "generic" };
  });
}
