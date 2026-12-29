"use server";

import { z } from "zod";
import { PLAN_INTERVALS } from "@workspace/lib/billing/plan-prices";
import { CARD_TOP_UPS_ENABLED } from "@workspace/lib/store-wallet";
import { startPlanCheckout, type StartPlanCheckoutError } from "@workspace/lib/store-wallet/server";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { checkoutLimiter, loadCheckoutInput } from "./checkout-input.server";

export type PlanPaymentError = StartPlanCheckoutError | "rateLimited" | "notAllowed";
export type PlanPaymentResult = { success: true; sessionUrl: string } | { success: false; error: PlanPaymentError };

const inputSchema = z.object({ plan: z.enum(["basic", "pro"]), interval: z.enum(PLAN_INTERVALS) });

/**
 * Opens the payment page for Basic or Pro (ROADMAP.md F-161). The client only says
 * which plan and interval; the server works out the amount, and only the provider's
 * signed event starts the plan.
 */
export async function startPlanPayment(plan: unknown, interval: unknown): Promise<PlanPaymentResult> {
  try {
    const input = inputSchema.safeParse({ plan, interval });
    if (!input.success) return { success: false, error: "invalid" };
    if (!CARD_TOP_UPS_ENABLED) return { success: false, error: "not_configured" };
    const seller = await requireSeller({ forWrite: true, verifiedSession: true });
    if (!(await checkoutLimiter.consume(`top-up:${seller.sellerId}`)).ok) return { success: false, error: "rateLimited" };
    const result = await startPlanCheckout({ ...(await loadCheckoutInput(seller)), ...input.data });
    return result.success ? { success: true, sessionUrl: result.sessionUrl } : result;
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: "notAllowed" };
    console.error("[plan-checkout] start failed", (error as Error)?.message);
    return { success: false, error: "provider_error" };
  }
}
