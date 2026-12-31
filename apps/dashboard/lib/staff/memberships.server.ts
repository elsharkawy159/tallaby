import { cache } from "react";
import { cookies } from "next/headers";
import type { StaffPermission, StaffRole } from "@workspace/lib/staff";
import type { ActiveMembership } from "@workspace/lib/staff";
import {
  getActiveMembership,
  linkPendingMemberships,
  listMembershipsForUser,
} from "@workspace/lib/staff/server";
import { getSessionUser } from "@/lib/auth/session.server";
import { SELECTED_STORE_COOKIE } from "@/lib/stores/selected-store-cookie.lib";
import { planBadgeFor } from "@/components/dashboard/plan-lock.lib";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { staffActorAllowed } from "./actor-standing.server";
import { isStaffTableMissing, pgCode, SHARED_OWNER_STATUSES } from "./staff-access.lib";

/**
 * The session user's store memberships (per-store staff, ROADMAP.md F-09c).
 * Every read is per request (React cache()), never across requests (CLAUDE.md
 * rule 8): a removal must stop access on the next request. Until migration
 * 0212 is applied every read behaves as "no staff" (Postgres 42P01).
 *
 * Presentation only: listing a shared store never authorizes anything. Pages
 * and actions check `requireStoreAccess` (lib/auth/require-seller.server.ts).
 */

/** The user's active membership in this live store, or null. For authorization; never cached across requests. */
export const loadActiveMembership = cache(async (userId: string, storeId: string): Promise<ActiveMembership | null> => {
  try {
    return await getActiveMembership(userId, storeId);
  } catch (error) {
    if (isStaffTableMissing(error)) return null;
    throw error;
  }
});

/**
 * Links the pending memberships of the session email, once per request. The
 * email must be CONFIRMED: `linkPendingMemberships` checks that again in
 * `auth.users` (the token's claims don't carry the confirmation), so an
 * unconfirmed or foreign address links nothing. When nothing is pending it is
 * one indexed read. Never throws to the page.
 */
const linkPendingOnce = cache(async (userId: string, email: string): Promise<void> => {
  try {
    await linkPendingMemberships(userId, email);
  } catch (error) {
    if (!isStaffTableMissing(error)) console.error("[staff] linking pending memberships failed", pgCode(error));
  }
});

export type SharedStore = {
  id: string;
  name: string;
  subdomain: string;
  /** stores.status: active | archived | suspended */
  status: string;
  role: StaffRole;
  permissions: readonly StaffPermission[];
  /** The website builder is rolled out to the store's owner (STORE_BUILDER_SELLER_IDS), for the Website menu (F-09d). */
  storeBuilder: boolean;
  /** The owner's plan lacks the paid reports (F-204). Never the plan itself. */
  reportsLocked: boolean;
};

/** A membership row staff may work in: the store is active and its owner may use the dashboard. */
const usableMembership = (row: { ownerSellerId: string; ownerStatus: string | null; storeStatus: string }, userId: string) =>
  row.ownerSellerId !== userId &&
  row.ownerStatus !== null &&
  SHARED_OWNER_STATUSES.has(row.ownerStatus) &&
  row.storeStatus === "active";

/**
 * The stores shared with the session user: active memberships in ACTIVE stores
 * (an archived or suspended store is not listed; staff can't open it) whose
 * owner may use the dashboard (approved or restricted), never the user's own.
 * None for a user whose own standing is blocked (checkStaffActor). Links
 * pending memberships first. An error reads as none (logged).
 */
export const getSharedStores = cache(async (): Promise<SharedStore[]> => {
  const user = await getSessionUser();
  if (!user || user.is_anonymous) return [];
  if (user.email) await linkPendingOnce(user.id, user.email);
  try {
    const rows = (await listMembershipsForUser(user.id)).filter((row) => usableMembership(row, user.id));
    // The actor's own standing is read only when something is shared (one PK read, per request).
    if (rows.length === 0 || !(await staffActorAllowed(user.id))) return [];
    return rows
      .map((row) => ({
        id: row.storeId,
        name: row.storeName,
        subdomain: row.subdomain,
        status: row.storeStatus,
        role: row.role,
        permissions: row.permissions,
        storeBuilder: storeBuilderEnabled(row.ownerSellerId),
        reportsLocked: planBadgeFor(row.ownerPlan, "advancedReports") !== null,
      }));
  } catch (error) {
    if (!isStaffTableMissing(error)) console.error("[staff] shared stores read failed", pgCode(error));
    return [];
  }
});

/**
 * The shared store the selected-store cookie points at (not archived), or
 * null. Kept apart from `getSellerStores().selected`, which stays one of the
 * seller's OWN stores, so no caller of it can ever query a shared store with
 * the session seller's id. Navigation only, never a write target.
 */
export const getSelectedSharedStore = cache(async (): Promise<SharedStore | null> => {
  const [shared, cookieStore] = await Promise.all([getSharedStores(), cookies()]);
  const wanted = cookieStore.get(SELECTED_STORE_COOKIE)?.value;
  return shared.find((store) => store.id === wanted && store.status !== "archived") ?? null;
});

/**
 * Whether this signed-in user (no seller account) has stores shared with them,
 * after linking the pending memberships of their email, for the sign-in
 * callback (which sends a user with neither to /signup). Not memoized: the
 * callback has its user, not the request's cached session. Errors read as no.
 */
export async function userHasSharedStores(userId: string, email: string | null | undefined): Promise<boolean> {
  try {
    if (email) await linkPendingMemberships(userId, email);
    const rows = await listMembershipsForUser(userId);
    return rows.some((row) => usableMembership(row, userId)) && (await staffActorAllowed(userId));
  } catch (error) {
    if (!isStaffTableMissing(error)) console.error("[staff] shared stores check failed", pgCode(error));
    return false;
  }
}
