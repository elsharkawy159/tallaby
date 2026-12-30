"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { logServerError } from "@workspace/db/log";
import { requestPartnerPayout } from "@workspace/lib/partners/server";
import { isSwitchOn } from "@workspace/lib/stores/switches/server";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import type { WithdrawActionResult } from "./earn.dto";

/**
 * Affiliate program › Request withdrawal (F-37). The seller comes from the
 * session; the amount is always the whole available balance, computed on the
 * server. An admin pays it by hand (Admin › Referrals). Once `partners_open` is
 * on, withdrawals are on partners.tallaby.com and this refuses (F-202a).
 */

const withdrawLimiter = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });

export async function requestWithdrawal(input: unknown): Promise<WithdrawActionResult> {
  try {
    const seller = await requireSeller({ forWrite: true, verifiedSession: true });
    // Read fresh: a page opened before the switch still has its form.
    if (await isSwitchOn("partners_open")) return { success: false, error: "moved" };
    if (!withdrawLimiter.check(`referral-withdraw:${seller.sellerId}`)) return { success: false, error: "rateLimited" };
    const result = await requestPartnerPayout(seller.sellerId, input);
    if (!result.success) return { success: false, error: result.error };
    revalidateDashboardPath("/earn");
    return { success: true, amount: result.amount };
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: "suspended" };
    // Never the error itself: it repeats the query with the account number.
    logServerError("referrals", "withdrawal request failed", {}, error);
    return { success: false, error: "generic" };
  }
}
