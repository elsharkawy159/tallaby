"use server";

import { leaveStore } from "@workspace/lib/staff/server";
import { isUuid } from "@/lib/auth/access.lib";
import { getSessionUser } from "@/lib/auth/session.server";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { isStaffTableMissing, pgCode } from "@/lib/staff/staff-access.lib";
import type { LeaveSharedStoreResult } from "./stores.dto";

const leaveLimiter = createRateLimiter({ limit: 20, windowMs: 10 * 60_000 });

/**
 * The signed-in member leaves a store shared with them (ROADMAP.md F-09c).
 * Only the session user's own active row in that store changes (the service
 * filters by user id and store id in SQL); there is no other id to send.
 * Takes effect on the next request.
 */
export async function leaveSharedStore(storeId: unknown): Promise<LeaveSharedStoreResult> {
  const user = await getSessionUser();
  if (!user) return { success: false, error: "notFound" };
  if (typeof storeId !== "string" || !isUuid(storeId)) return { success: false, error: "notFound" };
  if (!leaveLimiter.check(`leave-store:${user.id}`)) return { success: false, error: "rateLimited" };
  try {
    const result = await leaveStore(user.id, storeId);
    if (!result.ok) return { success: false, error: "notFound" };
    revalidateDashboardPath("/stores");
    return { success: true };
  } catch (error) {
    if (isStaffTableMissing(error)) return { success: false, error: "unavailable" };
    console.error("[staff] leave store failed", pgCode(error));
    return { success: false, error: "generic" };
  }
}
