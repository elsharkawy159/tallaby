/**
 * Test fixture (F-09d): an in-memory stand-in for the store and order guards
 * of `require-seller.server.ts`, for action tests that mock that module. The
 * rules are the real pure ones (`checkStaffStoreAccess`, role permissions);
 * the real helpers are tested against a fake database in
 * `order-access.server.test.ts` with the same cases. Never imported by app code.
 */
import { permissionsFor, STAFF_PERMISSIONS, type StaffPermission } from "@workspace/lib/staff";
import { checkStaffStoreAccess, type AccessCode, type AccessOptions } from "./access.lib";

export const OWNER = "11111111-1111-4111-8111-111111111111";
export const STAFF = "22222222-2222-4222-8222-222222222222";
export const OTHER_SELLER = "33333333-3333-4333-8333-333333333333";
export const STORE = "44444444-4444-4444-8444-444444444444";
export const OWNER_STORE_2 = "66666666-6666-4666-8666-666666666666";
export const OTHER_STORE = "55555555-5555-4555-8555-555555555555";
export const ORDER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const ORDER_2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
export const ORDER_OTHER_STORE = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
export const ORDER_OTHER_SELLER = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

export class AccessError extends Error {
  constructor(readonly code: AccessCode) {
    super(code);
  }
}
export const isAccessError = (error: unknown): error is AccessError => error instanceof AccessError;

export type World = {
  session: string | null;
  /** Users with a seller account. */
  sellers: string[];
  stores: { id: string; sellerId: string }[];
  orders: { id: string; storeId: string | null }[];
  memberships: { userId: string; storeId: string; role: string; status: string; switches?: string[] | null }[];
  /** Owners whose sellers.status is `restricted` (they and their staff may not publish). */
  restrictedOwners?: string[];
  /** Every guard call: what was asked for. */
  calls: { fn: string; target: unknown; permission?: string; options?: unknown }[];
};

export function defaultWorld(): World {
  return {
    session: OWNER,
    sellers: [OWNER, OTHER_SELLER],
    stores: [
      { id: STORE, sellerId: OWNER },
      { id: OWNER_STORE_2, sellerId: OWNER },
      { id: OTHER_STORE, sellerId: OTHER_SELLER },
    ],
    orders: [
      { id: ORDER, storeId: STORE },
      { id: ORDER_2, storeId: STORE },
      { id: ORDER_OTHER_STORE, storeId: OWNER_STORE_2 },
      { id: ORDER_OTHER_SELLER, storeId: OTHER_STORE },
    ],
    memberships: [],
    calls: [],
  };
}

const sellerCtx = (userId: string, sellerId: string) => ({ userId, sellerId, status: "approved", plan: "free", maxStoresOverride: null });
const storeCtx = (id: string, sellerId: string) => ({ id, sellerId, name: "Store", subdomain: "store", isPrimary: true, status: "active" });

/** The mocked module: `vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world))`. */
export function staffWorldModule(get: () => World) {
  const session = () => {
    const w = get();
    if (!w.session) throw new AccessError("unauthorized");
    return { w, userId: w.session, own: w.sellers.includes(w.session) ? w.session : null };
  };

  const storeAccess = (storeId: string, permission: StaffPermission | "member", options: AccessOptions = {}) => {
    const { w, userId, own } = session();
    const store = w.stores.find((s) => s.id === storeId);
    if (store && own && store.sellerId === own) {
      return { actor: { userId, kind: "owner" as const, role: null, permissions: STAFF_PERMISSIONS }, seller: sellerCtx(userId, own), store: storeCtx(store.id, own) };
    }
    const m = w.memberships.find((x) => x.userId === userId && x.storeId === storeId && x.status === "active");
    const ownerStatus = store && w.restrictedOwners?.includes(store.sellerId) ? "restricted" : "approved";
    const result = checkStaffStoreAccess(
      m && store ? { role: m.role, permissions: permissionsFor(m.role, m.switches), ownerStatus, storeStatus: "active" } : null,
      permission,
      options,
    );
    if (!result.ok) throw new AccessError(result.code);
    return {
      actor: { userId, kind: "staff" as const, role: m!.role, permissions: permissionsFor(m!.role, m!.switches) },
      seller: sellerCtx(userId, store!.sellerId),
      store: storeCtx(store!.id, store!.sellerId),
    };
  };

  const ownerSeller = () => {
    const { userId, own } = session();
    if (!own) throw new AccessError("no_seller");
    return sellerCtx(userId, own);
  };

  const resolveSharedOrders = async (ids: readonly unknown[], permission: StaffPermission, options: AccessOptions = {}) => {
    const { w, own } = session();
    w.calls.push({ fn: "resolveSharedOrders", target: ids, permission, options });
    const rows = w.orders.filter((o) => ids.includes(o.id));
    const foreign = [...new Set(rows.flatMap((r) => {
      const store = w.stores.find((s) => s.id === r.storeId);
      return store && store.sellerId !== own ? [store.id] : [];
    }))];
    const allowed = new Map<string, ReturnType<typeof storeAccess>>();
    let refused: AccessError | null = null;
    for (const storeId of foreign) {
      try {
        allowed.set(storeId, storeAccess(storeId, permission, options));
      } catch (error) {
        if (!(error instanceof AccessError)) throw error;
        if (!refused || refused.code === "not_found") refused = error;
      }
    }
    if (allowed.size === 0) {
      if (refused && refused.code !== "not_found") throw refused;
      if (own) return null;
      throw refused ?? new AccessError("not_found");
    }
    return new Map(rows.flatMap((r) => (r.storeId && allowed.has(r.storeId) ? [[r.id, allowed.get(r.storeId)!] as const] : [])));
  };

  return {
    AccessError,
    isAccessError,
    requireSeller: async () => ownerSeller(),
    requireOrdersSeller: async () => ownerSeller(),
    requireOrderSeller: async () => ownerSeller(),
    requireOrdersView: async () => ({ sellerId: ownerSeller().sellerId }),
    requireStore: async (storeId: string) => {
      const access = storeAccess(storeId, "member");
      if (access.actor.kind !== "owner") throw new AccessError("not_found");
      return { seller: access.seller, store: access.store };
    },
    requireStoreAccess: async (storeId: string, permission: StaffPermission | "member", options?: AccessOptions) => {
      get().calls.push({ fn: "requireStoreAccess", target: storeId, permission, options });
      return storeAccess(storeId, permission, options);
    },
    requireOrdersStoreAccess: async (storeId: string, permission: StaffPermission, options?: AccessOptions) => {
      get().calls.push({ fn: "requireOrdersStoreAccess", target: storeId, permission, options });
      return storeAccess(storeId, permission, options);
    },
    resolveStaffStore: async (storeId: unknown, permission: StaffPermission, options?: AccessOptions) => {
      const { w, own } = session();
      w.calls.push({ fn: "resolveStaffStore", target: storeId, permission, options });
      const store = w.stores.find((s) => s.id === storeId);
      if (store && own && store.sellerId === own) return null;
      if (typeof storeId !== "string" || !store) {
        if (own) return null;
        throw new AccessError("not_found");
      }
      try {
        return storeAccess(storeId, permission, options);
      } catch (error) {
        if (own && error instanceof AccessError && error.code === "not_found") return null;
        throw error;
      }
    },
    resolveSharedStore: async (storeId: unknown, permission: StaffPermission, options?: AccessOptions) => {
      const { w, own } = session();
      w.calls.push({ fn: "resolveSharedStore", target: storeId, permission, options });
      const store = w.stores.find((s) => s.id === storeId);
      if (store && own && store.sellerId === own) return null;
      try {
        return storeAccess(String(storeId), permission, options);
      } catch (error) {
        if (own && error instanceof AccessError && error.code === "not_found") return null;
        throw error;
      }
    },
    resolveSharedOrders,
    requireOrderAccess: async (orderId: unknown, permission: StaffPermission, options?: AccessOptions) => {
      const shared = await resolveSharedOrders([orderId], permission, options);
      const access = shared?.get(String(orderId));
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
      const seller = ownerSeller();
      return { sellerId: seller.sellerId, userId: seller.userId, storeId: null, staff: false, canRefund: true };
    },
  };
}

/** Makes the session user STAFF with `role` in `storeId` (or a removed/left member). */
export function asStaff(world: World, role: string, storeId = STORE, status = "active") {
  world.session = STAFF;
  world.memberships = [{ userId: STAFF, storeId, role, status }];
}

/** `asStaff` with the owner's own switches for this person (F-196) instead of a role's. */
export function asStaffWith(world: World, switches: string[], storeId = STORE) {
  world.session = STAFF;
  world.memberships = [{ userId: STAFF, storeId, role: "orders", status: "active", switches }];
}
