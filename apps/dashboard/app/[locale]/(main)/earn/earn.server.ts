"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { requestPartnerPayout, type RequestPartnerPayoutError } from "@workspace/lib/partners/server";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import type { WithdrawActionError, WithdrawActionResult } from "./earn.dto";

/**
 * Affiliate program › Request withdrawal (F-37). The seller comes from the
 * session; the amount is always the whole available balance, computed on the
 * server. An admin pays it by hand (Admin › Referrals).
 */

/** This page has no ID check: it moves to Tallaby Partners when joining opens. Until then these can't happen. */
function pageError(error: RequestPartnerPayoutError): WithdrawActionError {
  switch (error) {
    case "id_required":
    case "id_pending":
    case "id_rejected":
      return "generic";
    case "name_mismatch":
      return "invalid_input";
    default:
      return error;
  }
}

const withdrawLimiter = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });

export async function requestWithdrawal(input: unknown): Promise<WithdrawActionResult> {
  try {
    const seller = await requireSeller({ forWrite: true, verifiedSession: true });
    if (!withdrawLimiter.check(`referral-withdraw:${seller.sellerId}`)) return { success: false, error: "rateLimited" };
    const result = await requestPartnerPayout(seller.sellerId, input);
    if (!result.success) return { success: false, error: pageError(result.error) };
    revalidateDashboardPath("/earn");
    return { success: true, amount: result.amount };
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: "suspended" };
    console.error("[earn] withdrawal request failed", error);
    return { success: false, error: "generic" };
  }
}
