import { STAFF_PERMISSIONS, type StaffPermission } from "@workspace/lib/staff";
import {
  requireSeller,
  requireStore,
  resolveStaffStore,
  type RequireSellerOptions,
  type SellerContext,
  type StoreAccessContext,
} from "./require-seller.server";

/**
 * `requireStore` for a store-scoped entry point a staff member may also use
 * (F-09d, website area). The permission is a literal in the calling code.
 *
 * - A store shared with the session user (`resolveStaffStore`): the OWNER's
 *   account in `seller` (`seller.sellerId` for every query, cache key and
 *   storage path; `seller.userId` is the actor) and the member in `actor`;
 *   `forbidden` for a role without the permission.
 * - Anything else runs exactly `requireStore(storeId, options)`, so the
 *   owner path (and its errors) is unchanged.
 */
export async function requireStoreOrStaff(
  storeId: string,
  permission: StaffPermission,
  options: RequireSellerOptions = {},
): Promise<StoreAccessContext> {
  const shared = await resolveStaffStore(storeId, permission, options);
  if (shared) return shared;
  const { seller, store } = await requireStore(storeId, options);
  return { actor: { userId: seller.userId, kind: "owner", role: null, permissions: STAFF_PERMISSIONS }, seller, store };
}

/**
 * For an action that is per account but called from a store page (signing an
 * upload into the account's folder): with the page's `storeId`, a staff
 * member of that shared store with `permission` gets the OWNER's account and
 * the store (`shared`); otherwise exactly `requireSeller(options)` and
 * `shared` is null.
 */
export async function requireSellerOrStaff(
  storeId: string | null | undefined,
  permission: StaffPermission,
  options: RequireSellerOptions = {},
): Promise<{ seller: SellerContext; shared: StoreAccessContext | null }> {
  const shared = storeId ? await resolveStaffStore(storeId, permission, options) : null;
  return shared ? { seller: shared.seller, shared } : { seller: await requireSeller(options), shared: null };
}
