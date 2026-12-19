"use server";

import { reportMediaBuyer } from "@workspace/lib/media-buyers/server";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import type { ReportMediaBuyerActionResult } from "./media-buyers.dto";

/**
 * Media Buyers › Report (ROADMAP.md F-151). The seller comes from the session,
 * never from the client; `reportMediaBuyer` validates the ids and the reason,
 * accepts approved buyers only, and keeps one open report per seller and buyer.
 */

const reportLimiter = createRateLimiter({ limit: 10, windowMs: 60 * 60_000 });

export async function reportMediaBuyerAction(buyerUserId: string, reason: string): Promise<ReportMediaBuyerActionResult> {
  try {
    const seller = await requireSeller({ forWrite: true, verifiedSession: true });
    if (!reportLimiter.check(`media-buyer-report:${seller.sellerId}`)) return { success: false, messageKey: "rateLimited" };
    const result = await reportMediaBuyer(seller.sellerId, String(buyerUserId), String(reason));
    if (!result.success) return { success: false, messageKey: result.error === "not_found" ? "notFound" : "invalidInput" };
    return { success: true, messageKey: result.created ? "reported" : "alreadyReported" };
  } catch (error) {
    if (isAccessError(error)) return { success: false, messageKey: "suspended" };
    console.error("[media-buyers] report failed", error);
    return { success: false, messageKey: "generic" };
  }
}
