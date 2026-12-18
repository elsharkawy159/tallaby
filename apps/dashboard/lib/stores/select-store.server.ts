import { getStore } from "@workspace/lib/stores/server";
import { isUuid } from "@/lib/auth/access.lib";
import { loadActiveMembership } from "@/lib/staff/memberships.server";
import { SHARED_OWNER_STATUSES } from "@/lib/staff/staff-access.lib";

/**
 * The one check and cookie behind "select this store" (the store switcher's
 * selectStore action and the select-on-visit sync of `/stores/<id>/…` pages). Navigation preference
 * only (PLAN.md §7.1): never the target of a write.
 */

/** The `tallaby_store` cookie's options (SELECTED_STORE_COOKIE in current-store.server.ts). */
export function selectedStoreCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  };
}

/**
 * The store when it is one of `sellerId`'s own, not deleted and not archived;
 * else null. `sellerId` must come from the session; `storeId` is untrusted.
 */
export async function findSelectableStore(sellerId: string, storeId: unknown): Promise<{ id: string } | null> {
  // A non-uuid id would make Postgres throw on the uuid column; refuse it cleanly.
  if (typeof storeId !== "string" || !isUuid(storeId)) return null;
  const store = await getStore(sellerId, storeId);
  if (!store || store.sellerId !== sellerId || store.status === "archived") return null;
  return { id: store.id };
}

/**
 * A store shared with `userId` (F-09c): an active membership in an active
 * store (staff can't open an archived or suspended one), whose owner may use
 * the dashboard; else null. `userId`
 * must come from the session; `storeId` is untrusted. The cookie stays a
 * navigation preference: pages and actions still check requireStoreAccess.
 */
export async function findSelectableSharedStore(userId: string, storeId: unknown): Promise<{ id: string } | null> {
  if (typeof storeId !== "string" || !isUuid(storeId)) return null;
  const membership = await loadActiveMembership(userId, storeId);
  if (!membership || membership.storeStatus !== "active") return null;
  if (membership.ownerStatus === null || !SHARED_OWNER_STATUSES.has(membership.ownerStatus)) return null;
  return { id: storeId };
}
