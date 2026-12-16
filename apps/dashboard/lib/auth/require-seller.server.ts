import { getOrderLock, type OrderLock } from "@workspace/lib/billing/order-lock";
import { cache } from "react";
import { and, db, eq, isNull, sellers, stores } from "@workspace/db";
import { getSessionUser, getVerifiedSessionUser } from "./session.server";
import { getBillingState } from "@workspace/lib/billing/server";
import { loadBillingState } from "@/lib/billing/billing-state.server";
import { permissionsForRole, STAFF_PERMISSIONS, type StaffPermission, type StaffRole } from "@workspace/lib/staff";
import { loadActiveMembership } from "@/lib/staff/memberships.server";
import {
  type AccessCode,
  type AccessOptions,
  checkSellerAccess,
  checkStaffStoreAccess,
  checkStoreAccess,
  isUuid,
} from "./access.lib";

/**
 * Authorization for every dashboard server action and page (PLAN.md P1-03,
 * CLAUDE.md rule 5). Server code bypasses RLS, so this is the check:
 *   - the seller id comes only from the session, never from the client;
 *   - a store is loaded only together with its owner check, and any store that
 *     is not the caller's is reported as not found.
 * Loads are memoized per request with React cache(); the policy itself is pure
 * (access.lib.ts).
 */

export class AccessError extends Error {
  constructor(readonly code: AccessCode) {
    super(code);
    this.name = "AccessError";
  }
}

export type SellerContext = {
  userId: string;
  sellerId: string;
  status: string;
  plan: string;
  maxStoresOverride: number | null;
};

export type StoreContext = {
  id: string;
  sellerId: string;
  name: string;
  subdomain: string;
  isPrimary: boolean;
  status: string;
};

/**
 * `verifiedSession`: read the user with the full Auth check (`getUser()`), so a
 * revoked session is refused at once (money, consent and store deletion;
 * docs/plans/auth-calls-reduction.md step 2). Otherwise the token's claims.
 */
export type RequireSellerOptions = AccessOptions & { verifiedSession?: boolean };

const loadSession = async (verified: boolean): Promise<string | null> =>
  (await (verified ? getVerifiedSessionUser() : getSessionUser()))?.id ?? null;

/** One read of the seller row per request; seller-access.ts shares it. */
export const loadSeller = cache(async (userId: string) => {
  const [row] = await db
    .select({
      id: sellers.id,
      status: sellers.status,
      plan: sellers.plan,
      planExpiresAt: sellers.planExpiresAt,
      planGraceUntil: sellers.planGraceUntil,
      maxStoresOverride: sellers.maxStoresOverride,
      createdAt: sellers.createdAt,
      // The shell's seller summary (getSiteSellerSummary) reads these from this same row.
      businessName: sellers.businessName,
      logoUrl: sellers.logoUrl,
      subdomain: sellers.subdomain,
      // needsHeardAboutUs: an answered seller needs no further read.
      heardAboutUsAt: sellers.heardAboutUsAt,
    })
    .from(sellers)
    .where(eq(sellers.id, userId))
    .limit(1);
  return row ?? null;
});

// Scoped by seller in SQL as well as in checkStoreAccess: a foreign store is
// never even read.
const loadStore = cache(async (sellerId: string, storeId: string) => {
  const [row] = await db
    .select({
      id: stores.id,
      sellerId: stores.sellerId,
      name: stores.name,
      subdomain: stores.subdomain,
      isPrimary: stores.isPrimary,
      status: stores.status,
      deletedAt: stores.deletedAt,
    })
    .from(stores)
    .where(and(eq(stores.id, storeId), eq(stores.sellerId, sellerId), isNull(stores.deletedAt)))
    .limit(1);
  return row ?? null;
});

export async function requireSeller(options: RequireSellerOptions = {}): Promise<SellerContext> {
  const userId = await loadSession(options.verifiedSession === true);
  if (!userId) throw new AccessError("unauthorized");

  const seller = await loadSeller(userId);
  const result = checkSellerAccess(seller ? (seller.status ?? "pending") : null, options);
  if (!result.ok) throw new AccessError(result.code);

  return {
    userId,
    sellerId: seller!.id,
    status: seller!.status ?? "pending",
    plan: seller!.plan,
    maxStoresOverride: seller!.maxStoresOverride,
  };
}

export async function requireStore(
  storeId: string,
  options: RequireSellerOptions = {},
): Promise<{ seller: SellerContext; store: StoreContext }> {
  const seller = await requireSeller(options);
  if (typeof storeId !== "string" || !isUuid(storeId)) throw new AccessError("not_found");

  const row = await loadStore(seller.sellerId, storeId);
  const result = checkStoreAccess(row, seller.sellerId, seller.status, options);
  if (!result.ok) throw new AccessError(result.code);

  const { deletedAt: _deletedAt, ...store } = row!;
  return { seller, store };
}

// ── Per-store staff (ROADMAP.md F-09c) ─────────────────────────────────────

/** Who is acting in the store: its owner (every permission) or a staff member (the role's). */
export type StoreActor = {
  /** The signed-in user: goes into every actor and audit column. */
  userId: string;
  kind: "owner" | "staff";
  /** The staff role; null for the owner. */
  role: StaffRole | null;
  permissions: readonly StaffPermission[];
};

export type StoreAccessContext = {
  actor: StoreActor;
  /**
   * The store OWNER's account, with the same contract as requireSeller's:
   * `sellerId` is the account every query filters by (stores.seller_id), and
   * `userId` is the ACTOR (the signed-in user), which for staff is not the
   * account. So never read the account from `seller.userId` (e.g.
   * `loadSeller(seller.userId)`): use `seller.sellerId`. `status`, `plan` and
   * `maxStoresOverride` are the owner's.
   */
  seller: SellerContext;
  store: StoreContext;
};

/**
 * `requireStore` for a page or action a staff member may also use
 * (docs/superpowers/specs/2026-10-30-staff-accounts-design.md §0.5). The
 * permission is always a literal in the calling code; `"member"` asks only for
 * an active membership (the shared store's landing page).
 *
 * - The store is the session seller's own → exactly `requireStore` (same
 *   checks, same errors), with every permission.
 * - Otherwise an active membership of the session user in this live store is
 *   needed (read from the DB every request, never cached across requests),
 *   with the OWNER's status and the store's status checked like requireStore's
 *   (`checkStaffStoreAccess`): none → `not_found`, a role without the
 *   permission → `forbidden`.
 *
 * Until migration 0212 is applied there are no memberships: staff get `not_found`.
 */
export async function requireStoreAccess(
  storeId: string,
  permission: StaffPermission | "member",
  options: RequireSellerOptions = {},
): Promise<StoreAccessContext> {
  const userId = await loadSession(options.verifiedSession === true);
  if (!userId) throw new AccessError("unauthorized");
  if (typeof storeId !== "string" || !isUuid(storeId)) throw new AccessError("not_found");

  // The owner: one of the session seller's own (not deleted) stores. Then the
  // checks are requireStore's own; its reads are the same per-request memos.
  const own = await loadSeller(userId);
  if (own && (await loadStore(own.id, storeId))) {
    const { seller, store } = await requireStore(storeId, options);
    return { actor: { userId, kind: "owner", role: null, permissions: STAFF_PERMISSIONS }, seller, store };
  }

  const membership = await loadActiveMembership(userId, storeId);
  const result = checkStaffStoreAccess(membership, permission, options);
  if (!result.ok) throw new AccessError(result.code);

  // Read again scoped by the owner, so the store and the owner always match.
  const [owner, row] = await Promise.all([loadSeller(membership!.sellerId), loadStore(membership!.sellerId, storeId)]);
  if (!owner || !row) throw new AccessError("not_found");
  const ownerStatus = owner.status ?? "pending";
  const recheck = checkStaffStoreAccess({ role: membership!.role, ownerStatus, storeStatus: row.status }, permission, options);
  if (!recheck.ok) throw new AccessError(recheck.code);

  const { deletedAt: _deletedAt, ...store } = row;
  return {
    actor: { userId, kind: "staff", role: membership!.role, permissions: permissionsForRole(membership!.role) },
    seller: { userId, sellerId: owner.id, status: ownerStatus, plan: owner.plan, maxStoresOverride: owner.maxStoresOverride },
    store,
  };
}

/** `requireStoreAccess` for anything that reads or changes orders: the OWNER's order lock applies. */
export async function requireOrdersStoreAccess(
  storeId: string,
  permission: StaffPermission,
  options: RequireSellerOptions = {},
): Promise<StoreAccessContext> {
  const result = await requireStoreAccess(storeId, permission, options);
  if ((await loadOrderAccessLock(result.seller.sellerId)).ordersLocked) throw new AccessError("orders_locked");
  return result;
}

/**
 * This seller's activation and grace window, once per request (ROADMAP.md F-68,
 * F-84). `ordersLocked` hides orders; `activated` gates AI and campaign emails.
 * Never cached across requests.
 */
// Display settings are shared across renders. Seller activation is read per request.
export const loadOrderLock = cache((sellerId: string) =>
  getOrderLock(sellerId, { billing: loadBillingState, seller: () => loadSeller(sellerId) }),
);

/** Authorization uses the current billing switch. */
export const loadOrderAccessLock = cache((sellerId: string) =>
  getOrderLock(sellerId, { billing: getBillingState, seller: () => loadSeller(sellerId) }),
);

/** The session seller's lock, for a page deciding what to show. */
export async function currentOrderLock(): Promise<OrderLock> {
  const { sellerId } = await requireSeller();
  return loadOrderLock(sellerId);
}

/** `requireSeller` for anything that reads or changes orders: hiding a page isn't authorization. */
export async function requireOrdersSeller(options: AccessOptions = {}): Promise<SellerContext> {
  const seller = await requireSeller(options);
  if ((await loadOrderAccessLock(seller.sellerId)).ordersLocked) throw new AccessError("orders_locked");
  return seller;
}

/**
 * `requireOrdersSeller` for one order. No order opens while orders are locked,
 * the first one included (owner, 2026-11-16). The caller still checks the order
 * is this seller's.
 */
export async function requireOrderSeller(_orderId: string, options: AccessOptions = {}): Promise<SellerContext> {
  return requireOrdersSeller(options);
}

/**
 * Reading the orders list: every order of the seller while orders are open;
 * nothing while they are locked (not activated, F-84; owner 2026-11-16).
 * Changing orders still needs requireOrdersSeller or requireOrderSeller.
 */
export async function requireOrdersView(options: AccessOptions = {}): Promise<{ sellerId: string }> {
  const seller = await requireOrdersSeller(options);
  return { sellerId: seller.sellerId };
}

/** `requireStore` for anything that reads or changes orders. */
export async function requireOrdersStore(
  storeId: string,
  options: AccessOptions = {},
): Promise<{ seller: SellerContext; store: StoreContext }> {
  const result = await requireStore(storeId, options);
  if ((await loadOrderAccessLock(result.seller.sellerId)).ordersLocked) throw new AccessError("orders_locked");
  return result;
}

export function isAccessError(error: unknown): error is AccessError {
  return error instanceof AccessError;
}
