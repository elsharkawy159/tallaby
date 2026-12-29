import { coupons, db, eq } from "@workspace/db";
import type { StaffPermission } from "@workspace/lib/staff";
import { resolveStaffStore, type RequireSellerOptions, type StoreAccessContext } from "@/lib/auth/require-seller.server";

/**
 * Coupons of a store shared with the session user (F-09d, F-196: `marketing.*`).
 * Each answers null when the owner code should run unchanged (one of the
 * user's own stores, or a store they aren't a member of while they have a
 * seller account); otherwise the member's access, with the OWNER's account in
 * `seller`. A staff member acts on that one store only: never on an "All
 * stores" coupon (store_id null), which reaches the owner's other stores.
 */

type CouponPermission = Extract<StaffPermission, `marketing.${string}`>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The coupons page or a coupon save naming `storeId`. */
export async function resolveCouponStore(
  storeId: unknown,
  permission: CouponPermission,
  options: RequireSellerOptions = {},
): Promise<StoreAccessContext | null> {
  return resolveStaffStore(storeId, permission, options);
}

/**
 * A coupon given only by id: its store is read in SQL (never from the client)
 * and authorized with `permission` for a write. A coupon with no store
 * ("All stores") or no row runs the owner code, which filters by the
 * session's own account as before.
 */
export async function resolveCouponById(couponId: unknown, permission: CouponPermission): Promise<StoreAccessContext | null> {
  if (typeof couponId !== "string" || !UUID.test(couponId)) return null;
  const [row] = await db.select({ storeId: coupons.storeId }).from(coupons).where(eq(coupons.id, couponId)).limit(1);
  if (!row?.storeId) return null;
  return resolveStaffStore(row.storeId, permission, { forWrite: true });
}
