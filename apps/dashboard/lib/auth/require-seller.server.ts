import { getOrderLock, type OrderLock } from "@workspace/lib/billing/order-lock";
import { cache } from "react";
import { and, db, eq, isNull, sellers, stores } from "@workspace/db";
import { getSessionUser, getVerifiedSessionUser } from "./session.server";
import { getBillingState } from "@workspace/lib/billing/server";
import { loadBillingState } from "@/lib/billing/billing-state.server";
import { STAFF_PERMISSIONS, type StaffPermission, type StaffRole } from "@workspace/lib/staff";
import { loadActiveMembership } from "@/lib/staff/memberships.server";
import { loadActorStanding } from "@/lib/staff/actor-standing.server";
import { loadOrderStores } from "./order-stores.server";
import {
  type AccessCode,
  type AccessOptions,
  checkSellerAccess,
  checkStaffActor,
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

/** Who is acting in the store: its owner (every permission) or a staff member (the role's, or their own switches). */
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
 *   (`checkStaffStoreAccess`): none, or a store that isn't active →
 *   `not_found`, a role without the permission → `forbidden`. The member's
 *   OWN standing is checked too (`checkStaffActor`): an admin-suspended user
 *   or one whose own seller account is blocked → `seller_blocked`.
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
  // Only once a membership exists, so a non-member's refusal stays exactly as before.
  const actor = checkStaffActor(await loadActorStanding(userId));
  if (!actor.ok) throw new AccessError(actor.code);

  // Read again scoped by the owner, so the store and the owner always match.
  const [owner, row] = await Promise.all([loadSeller(membership!.sellerId), loadStore(membership!.sellerId, storeId)]);
  if (!owner || !row) throw new AccessError("not_found");
  const ownerStatus = owner.status ?? "pending";
  const recheck = checkStaffStoreAccess({ role: membership!.role, permissions: membership!.permissions, ownerStatus, storeStatus: row.status }, permission, options);
  if (!recheck.ok) throw new AccessError(recheck.code);

  const { deletedAt: _deletedAt, ...store } = row;
  return {
    actor: { userId, kind: "staff", role: membership!.role, permissions: membership!.permissions },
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

// ── Orders of a store shared with the user (F-09d) ─────────────────────────

/**
 * For a store-scoped orders entry point whose owner path stays exactly as it
 * was (F-09d): the staff access when `storeId` is a store shared with the
 * session user, else null, and the caller runs its owner code unchanged.
 *
 * - One of the user's own stores, or an id that isn't a uuid → null.
 * - A store of another owner → `requireOrdersStoreAccess(storeId, permission)`:
 *   the OWNER's order lock applies; `forbidden` for a role without the
 *   permission. A user with a seller account who is no member there → null
 *   (the owner path then fails exactly as before); anyone else → `not_found`.
 */
export async function resolveSharedStore(
  storeId: unknown,
  permission: StaffPermission,
  options: RequireSellerOptions = {},
): Promise<StoreAccessContext | null> {
  return resolveShared(storeId, permission, options, requireOrdersStoreAccess);
}

/**
 * `resolveSharedStore` for a store-scoped entry point outside orders (F-09d,
 * products): the same rules with `requireStoreAccess`, so no order lock. Null
 * means "run the owner code unchanged".
 */
export async function resolveStaffStore(
  storeId: unknown,
  permission: StaffPermission,
  options: RequireSellerOptions = {},
): Promise<StoreAccessContext | null> {
  return resolveShared(storeId, permission, options, requireStoreAccess);
}

async function resolveShared(
  storeId: unknown,
  permission: StaffPermission,
  options: RequireSellerOptions,
  check: (storeId: string, permission: StaffPermission, options: RequireSellerOptions) => Promise<StoreAccessContext>,
): Promise<StoreAccessContext | null> {
  const userId = await loadSession(options.verifiedSession === true);
  if (!userId) throw new AccessError("unauthorized");
  const own = await loadSeller(userId);
  if (typeof storeId !== "string" || !isUuid(storeId)) {
    if (own) return null;
    throw new AccessError("not_found");
  }
  if (own && (await loadStore(own.id, storeId))) return null;
  try {
    return await check(storeId, permission, options);
  } catch (error) {
    if (own && isAccessError(error) && error.code === "not_found") return null;
    throw error;
  }
}

/**
 * Orders given only by id (F-09d): each order's store and that store's owner
 * are read in SQL (loadOrderStores), never taken from the client, and each
 * store of ANOTHER owner is authorized with `requireOrdersStoreAccess(store,
 * permission)` (the owner's order lock applies).
 *
 * Returns null when no id is in a store shared with the user: the caller runs
 * its owner code unchanged (same results, same errors). Otherwise a map of
 * order id → that store's staff access, holding only the orders of the stores
 * the user may act on; every other id is dropped (its caller skips it). The
 * caller must still scope every read and write by `seller.sellerId` AND
 * `store.id` in SQL. Marketplace orders (no store) are owner only.
 *
 * Throws `forbidden` (or another refusal) when a shared store refused and none
 * allowed, and `not_found` for a user with no seller account and nothing allowed.
 */
export async function resolveSharedOrders(
  orderIds: readonly unknown[],
  permission: StaffPermission,
  options: RequireSellerOptions = {},
): Promise<Map<string, StoreAccessContext> | null> {
  const userId = await loadSession(options.verifiedSession === true);
  if (!userId) throw new AccessError("unauthorized");
  const own = await loadSeller(userId);
  const ids = [...new Set(orderIds.filter((id): id is string => typeof id === "string" && isUuid(id)))];
  const rows = ids.length ? await loadOrderStores(ids) : [];

  const foreign = [
    ...new Set(rows.flatMap((r) => (r.storeId && r.storeSellerId !== (own?.id ?? null) ? [r.storeId] : []))),
  ];
  const allowed = new Map<string, StoreAccessContext>();
  let refused: AccessError | null = null;
  for (const storeId of foreign) {
    try {
      const access = await requireOrdersStoreAccess(storeId, permission, options);
      if (access.actor.kind === "staff") allowed.set(storeId, access);
    } catch (error) {
      if (!isAccessError(error)) throw error;
      // A refusal that says more than "not found" (forbidden, locked, read only) wins.
      if (!refused || refused.code === "not_found") refused = error;
    }
  }

  if (allowed.size === 0) {
    if (refused && refused.code !== "not_found") throw refused;
    if (own) return null;
    throw refused ?? new AccessError("not_found");
  }
  return new Map(rows.flatMap((r) => (r.storeId && allowed.has(r.storeId) ? [[r.id, allowed.get(r.storeId)!] as const] : [])));
}

/** Who acts on one order (F-09d) and within what. */
export type OrderAccess = {
  /** The account every query filters by: the store owner's. */
  sellerId: string;
  /** The signed-in user, for actor and audit columns. */
  userId: string;
  /** Set for staff: every read and write must also match `orders.store_id = storeId`. Null on the owner path. */
  storeId: string | null;
  staff: boolean;
  /** Cancelling a paid order or confirming money in: the owner, or staff with `orders.refund` (manager). */
  canRefund: boolean;
};

/**
 * `requireOrderSeller` for an order a staff member may also act on (F-09d).
 * The owner path is exactly `requireOrderSeller`; a staff member gets the
 * order's store scope (resolveSharedOrders). The permission is a literal in
 * the calling code.
 */
export async function requireOrderAccess(
  orderId: unknown,
  permission: StaffPermission,
  options: RequireSellerOptions = {},
): Promise<OrderAccess> {
  const shared = await resolveSharedOrders([orderId], permission, options);
  const access = typeof orderId === "string" ? shared?.get(orderId) : undefined;
  if (shared) {
    if (!access) throw new AccessError("not_found");
    return {
      sellerId: access.seller.sellerId,
      userId: access.actor.userId,
      storeId: access.store.id,
      staff: true,
      canRefund: access.actor.permissions.includes("orders.refund"),
    };
  }
  const seller = await requireOrderSeller(String(orderId), options);
  return { sellerId: seller.sellerId, userId: seller.userId, storeId: null, staff: false, canRefund: true };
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
