/**
 * Pure access rules for the seller account and its stores (PLAN.md P1-03,
 * CLAUDE.md rule 5). No I/O: `require-seller.server.ts` loads the rows and
 * calls these. Kept separate so every rule is unit-tested.
 */
import { isStaffRole, type StaffPermission } from "@workspace/lib/staff";

export type AccessCode =
  | "unauthorized"      // no session
  | "no_seller"         // signed in, but no sellers row
  | "seller_blocked"    // pending / suspended account
  | "not_found"         // missing, deleted or someone else's store (never reveal which)
  | "store_read_only"   // archived or admin-suspended store
  | "publish_blocked"   // restricted seller trying to publish (A5)
  | "orders_locked"     // not activated and the grace window is over, so orders stay hidden (F-68, F-84)
  | "forbidden";        // a staff member of this store without the permission (F-09c)

export type AccessResult = { ok: true } | { ok: false; code: AccessCode };

export type AccessOptions = {
  forWrite?: boolean;
  forPublish?: boolean;
};

export type StoreRecord = {
  id: string;
  sellerId: string;
  status: string;
  deletedAt: string | null;
};

const ALLOWED_SELLER_STATUSES = new Set(["approved", "restricted"]);

export function checkSellerAccess(status: string | null | undefined, _options: AccessOptions): AccessResult {
  if (status === null || status === undefined) return { ok: false, code: "no_seller" };
  // "restricted" keeps the dashboard (e.g. to ship open orders); see seller-access.ts.
  return ALLOWED_SELLER_STATUSES.has(status) ? { ok: true } : { ok: false, code: "seller_blocked" };
}

export function checkStoreAccess(
  store: StoreRecord | null,
  sellerId: string,
  sellerStatus: string,
  options: AccessOptions,
): AccessResult {
  if (!store || store.sellerId !== sellerId || store.deletedAt !== null) {
    return { ok: false, code: "not_found" };
  }
  const writing = options.forWrite || options.forPublish;
  if (writing && store.status !== "active") return { ok: false, code: "store_read_only" };
  if (options.forPublish && sellerStatus !== "approved") return { ok: false, code: "publish_blocked" };
  return { ok: true };
}

/**
 * A staff member's access to one store they were added to (F-09c,
 * docs/superpowers/specs/2026-10-30-staff-accounts-design.md §0.5). The caller
 * loaded the session user's active membership in that store (or null) after
 * finding the user is NOT the store's owner; the owner path is checkStoreAccess.
 *
 * - No membership (none, removed, left, another store, a deleted store, or the
 *   owner's seller row missing) → `not_found`: existence is never revealed.
 * - The store isn't active (archived or suspended) → `not_found` too, for
 *   reading and writing: staff only work in live stores (the owner keeps a
 *   read-only view through checkStoreAccess).
 * - The owner is pending or suspended → `seller_blocked`, as for the owner
 *   (a blocked owner blocks their staff in that store too).
 * - The member lacks the permission (their role's, or their own switches, F-196) → `forbidden`. `"member"` asks only for an
 *   active membership (the shared store's landing page).
 * - Publishing while the owner is restricted → `publish_blocked`, as for the owner.
 */
export type StaffStoreRecord = {
  role: string;
  /** What this member may do here: `permissionsFor(role, their switches)`. */
  permissions: readonly StaffPermission[];
  /** sellers.status of the store's owner; null when the owner row is missing. */
  ownerStatus: string | null;
  /** stores.status: active | archived | suspended */
  storeStatus: string;
};

export function checkStaffStoreAccess(
  membership: StaffStoreRecord | null,
  permission: StaffPermission | "member",
  options: AccessOptions,
): AccessResult {
  if (!membership || !isStaffRole(membership.role)) return { ok: false, code: "not_found" };
  if (membership.storeStatus !== "active") return { ok: false, code: "not_found" };
  const owner = checkSellerAccess(membership.ownerStatus, options);
  if (!owner.ok) return owner.code === "no_seller" ? { ok: false, code: "not_found" } : owner;
  if (permission !== "member" && !membership.permissions.includes(permission)) return { ok: false, code: "forbidden" };
  if (options.forPublish && membership.ownerStatus !== "approved") return { ok: false, code: "publish_blocked" };
  return { ok: true };
}

/**
 * The staff member's OWN standing (not the owner's): an admin-suspended user
 * (`users.is_suspended`) or a user whose own seller account is blocked (what
 * checkSellerAccess refuses: pending or suspended) acts in no shared store.
 * No own seller row is fine (most staff have none). No users row is fine too:
 * a suspension can only be recorded on that row, and refusing would lock out a
 * real member whose row was never made.
 */
export type StaffActorStanding = {
  /** users.is_suspended */
  suspended: boolean;
  /** The actor's own sellers.status; null when they have no seller account. */
  ownSellerStatus: string | null;
};

export function checkStaffActor(standing: StaffActorStanding | null): AccessResult {
  if (!standing) return { ok: true };
  if (standing.suspended) return { ok: false, code: "seller_blocked" };
  if (standing.ownSellerStatus !== null && !checkSellerAccess(standing.ownSellerStatus, {}).ok) {
    return { ok: false, code: "seller_blocked" };
  }
  return { ok: true };
}

const UUID_RE =/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Store ids arrive from URLs and client calls: reject anything that is not a uuid before querying. */
export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}
