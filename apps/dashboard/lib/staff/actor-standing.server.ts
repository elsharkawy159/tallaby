import { cache } from "react";
import { db, eq, sellers, users } from "@workspace/db";
import { checkStaffActor, type StaffActorStanding } from "@/lib/auth/access.lib";

/**
 * The signed-in staff member's OWN standing (users.is_suspended and their own
 * sellers.status, if any), one primary-key read per request (React cache(),
 * never across requests: CLAUDE.md rule 8). Null when the users row is missing.
 */
export const loadActorStanding = cache(async (userId: string): Promise<StaffActorStanding | null> => {
  const [row] = await db
    .select({ suspended: users.isSuspended, sellerId: sellers.id, sellerStatus: sellers.status })
    .from(users)
    .leftJoin(sellers, eq(sellers.id, users.id))
    .where(eq(users.id, userId))
    .limit(1);
  if (!row) return null;
  return { suspended: row.suspended === true, ownSellerStatus: row.sellerId ? (row.sellerStatus ?? "pending") : null };
});

/** True when this user may act as staff in a shared store (checkStaffActor). */
export async function staffActorAllowed(userId: string): Promise<boolean> {
  return checkStaffActor(await loadActorStanding(userId)).ok;
}
