import { permissionsFor } from "@workspace/lib/staff";
import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The F-09d order helpers (resolveSharedStore, resolveSharedOrders,
 * requireOrderAccess) against a fake `@workspace/db`, as in
 * require-store-access.server.test.ts: seller and store rows are filtered by
 * the conditions the real queries build. Each order's store comes from
 * loadOrderStores (one SQL read, faked here), never from the client.
 */

type Row = Record<string, unknown>;
type Cond = { col: string; val: unknown };

const state = vi.hoisted(() => ({
  sessionUserId: null as string | null,
  rows: { sellers: [] as Record<string, unknown>[], stores: [] as Record<string, unknown>[] },
  orders: [] as { id: string; storeId: string | null; storeSellerId: string | null }[],
  memberships: [] as { userId: string; storeId: string; role: string; status: string }[],
  ordersLocked: false,
  blockedActors: [] as string[],
}));

vi.mock("@workspace/db", () => {
  const table = (name: string) => new Proxy({}, { get: (_t, prop) => `${name}.${String(prop)}` });
  const select = () => {
    let from = "";
    let conds: Cond[] = [];
    const chain = {
      from(t: Record<string, string>) {
        from = String(t.__name__ ?? "").split(".")[0]!;
        return chain;
      },
      where(c: Cond | Cond[]) {
        conds = Array.isArray(c) ? c : [c];
        return chain;
      },
      async limit() {
        const rows = (state.rows as Record<string, Row[]>)[from] ?? [];
        return rows.filter((row) => conds.every(({ col, val }) => (row[col.split(".")[1]!] ?? null) === val));
      },
    };
    return chain;
  };
  return {
    db: { select },
    sellers: table("sellers"),
    stores: table("stores"),
    eq: (col: string, val: unknown) => ({ col, val }),
    isNull: (col: string) => ({ col, val: null }),
    and: (...conds: Cond[]) => conds,
  };
});
vi.mock("./session.server", () => ({
  getSessionUser: async () => (state.sessionUserId ? { id: state.sessionUserId } : null),
  getVerifiedSessionUser: async () => (state.sessionUserId ? { id: state.sessionUserId } : null),
}));
vi.mock("./order-stores.server", () => ({
  loadOrderStores: async (ids: readonly string[]) => state.orders.filter((o) => ids.includes(o.id)),
}));
vi.mock("@/lib/staff/memberships.server", () => ({
  // Only an ACTIVE membership of this user in this store counts (removed and left ones never do).
  loadActiveMembership: async (userId: string, storeId: string) => {
    const m = state.memberships.find((x) => x.userId === userId && x.storeId === storeId && x.status === "active");
    if (!m) return null;
    const store = state.rows.stores.find((s) => s.id === storeId);
    const owner = state.rows.sellers.find((s) => s.id === store?.sellerId);
    return { id: "m", role: m.role, permissions: permissionsFor(m.role), sellerId: store?.sellerId, storeStatus: store?.status, ownerStatus: owner?.status ?? null };
  },
}));
// The staff member's own standing: blocked only when listed in state.blockedActors.
vi.mock("@/lib/staff/actor-standing.server", () => ({
  loadActorStanding: async (userId: string) => ({ suspended: state.blockedActors.includes(userId), ownSellerStatus: null }),
}));
vi.mock("@workspace/lib/billing/order-lock", () => ({ getOrderLock: async () => ({ ordersLocked: state.ordersLocked }) }));
vi.mock("@workspace/lib/billing/server", () => ({ getBillingState: vi.fn() }));
vi.mock("@/lib/billing/billing-state.server", () => ({ loadBillingState: vi.fn() }));

const { resolveSharedStore, resolveStaffStore, resolveSharedOrders, requireOrderAccess, isAccessError } = await import("./require-seller.server");

const OWNER = "11111111-1111-4111-8111-111111111111";
const STAFF = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const STORE = "44444444-4444-4444-8444-444444444444";
const OWNER_STORE_2 = "66666666-6666-4666-8666-666666666666";
const OTHER_STORE = "55555555-5555-4555-8555-555555555555";
const ORDER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ORDER_2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ORDER_OTHER_STORE = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const ORDER_OTHER_SELLER = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const ORDER_MARKETPLACE = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";

const sellerRow = (id: string, over: Row = {}) => ({
  id,
  status: "approved",
  plan: "free",
  planExpiresAt: null,
  planGraceUntil: null,
  maxStoresOverride: null,
  ...over,
});
const storeRow = (id: string, sellerId: string, over: Row = {}) => ({
  id,
  sellerId,
  name: "Store",
  subdomain: "store",
  isPrimary: true,
  status: "active",
  deletedAt: null,
  ...over,
});

async function codeOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
    return "ok";
  } catch (error) {
    if (isAccessError(error)) return error.code;
    throw error;
  }
}

const member = (role: string, storeId = STORE, status = "active") => {
  state.memberships = [{ userId: STAFF, storeId, role, status }];
};

beforeEach(() => {
  state.sessionUserId = null;
  state.rows.sellers = [sellerRow(OWNER), sellerRow(OTHER)];
  state.rows.stores = [storeRow(STORE, OWNER), storeRow(OWNER_STORE_2, OWNER), storeRow(OTHER_STORE, OTHER)];
  state.orders = [
    { id: ORDER, storeId: STORE, storeSellerId: OWNER },
    { id: ORDER_2, storeId: STORE, storeSellerId: OWNER },
    { id: ORDER_OTHER_STORE, storeId: OWNER_STORE_2, storeSellerId: OWNER },
    { id: ORDER_OTHER_SELLER, storeId: OTHER_STORE, storeSellerId: OTHER },
    { id: ORDER_MARKETPLACE, storeId: null, storeSellerId: null },
  ];
  state.memberships = [];
  state.ordersLocked = false;
  state.blockedActors = [];
});

describe("the owner path is unchanged", () => {
  beforeEach(() => {
    state.sessionUserId = OWNER;
  });

  it("returns null for the owner's own store, orders and marketplace orders", async () => {
    expect(await resolveSharedStore(STORE, "orders.view")).toBeNull();
    expect(await resolveSharedOrders([ORDER, ORDER_OTHER_STORE, ORDER_MARKETPLACE], "orders.manage")).toBeNull();
  });

  it("requireOrderAccess is requireOrderSeller: the owner's account, no store scope, refunds allowed", async () => {
    expect(await requireOrderAccess(ORDER, "orders.refund")).toEqual({
      sellerId: OWNER,
      userId: OWNER,
      storeId: null,
      staff: false,
      canRefund: true,
    });
  });

  it("keeps the old path for another seller's order (it then fails there, as before)", async () => {
    expect(await resolveSharedOrders([ORDER_OTHER_SELLER], "orders.manage")).toBeNull();
    expect(await resolveSharedStore(OTHER_STORE, "orders.view")).toBeNull();
  });

  it("keeps the order lock", async () => {
    state.ordersLocked = true;
    expect(await codeOf(() => requireOrderAccess(ORDER, "orders.view"))).toBe("orders_locked");
  });
});

describe("staff of THIS store", () => {
  beforeEach(() => {
    state.sessionUserId = STAFF;
  });

  it("the orders role gets the owner's account and the store scope, without refunds", async () => {
    member("orders");
    expect(await requireOrderAccess(ORDER, "orders.manage")).toEqual({
      sellerId: OWNER,
      userId: STAFF,
      storeId: STORE,
      staff: true,
      canRefund: false,
    });
    const shared = await resolveSharedStore(STORE, "customers.manage");
    expect(shared?.actor).toMatchObject({ kind: "staff", userId: STAFF, role: "orders" });
    expect(shared?.seller.sellerId).toBe(OWNER);
  });

  it("refund-level actions: refused for the orders role, allowed for a manager", async () => {
    member("orders");
    expect(await codeOf(() => requireOrderAccess(ORDER, "orders.refund"))).toBe("forbidden");
    member("manager");
    expect(await requireOrderAccess(ORDER, "orders.refund")).toMatchObject({ storeId: STORE, canRefund: true });
  });

  it("products and website staff are forbidden", async () => {
    for (const role of ["products", "website"]) {
      member(role);
      expect(await codeOf(() => requireOrderAccess(ORDER, "orders.view"))).toBe("forbidden");
      expect(await codeOf(() => resolveSharedStore(STORE, "orders.view"))).toBe("forbidden");
      expect(await codeOf(() => resolveSharedStore(STORE, "customers.view"))).toBe("forbidden");
      expect(await codeOf(() => resolveSharedOrders([ORDER, ORDER_2], "orders.manage"))).toBe("forbidden");
    }
  });

  it("is subject to the OWNER's order lock", async () => {
    member("manager");
    state.ordersLocked = true;
    expect(await codeOf(() => requireOrderAccess(ORDER, "orders.view"))).toBe("orders_locked");
  });

  it("a bulk call keeps only this store's orders: the owner's other store, another seller and marketplace ids are dropped", async () => {
    member("orders");
    const shared = await resolveSharedOrders(
      [ORDER, ORDER_2, ORDER_OTHER_STORE, ORDER_OTHER_SELLER, ORDER_MARKETPLACE, "not-a-uuid"],
      "orders.manage",
    );
    expect([...(shared?.keys() ?? [])].sort()).toEqual([ORDER, ORDER_2].sort());
    expect(shared?.get(ORDER)?.store.id).toBe(STORE);
  });
});

describe("staff of ANOTHER store and removed members", () => {
  beforeEach(() => {
    state.sessionUserId = STAFF;
  });

  it("a member of the owner's other store gets not_found for this store's orders", async () => {
    member("manager", OWNER_STORE_2);
    expect(await codeOf(() => requireOrderAccess(ORDER, "orders.view"))).toBe("not_found");
    expect(await codeOf(() => resolveSharedStore(STORE, "orders.view"))).toBe("not_found");
  });

  it("a removed or left member gets not_found", async () => {
    for (const status of ["removed", "left"]) {
      member("manager", STORE, status);
      expect(await codeOf(() => requireOrderAccess(ORDER, "orders.view"))).toBe("not_found");
      expect(await codeOf(() => resolveSharedOrders([ORDER, ORDER_2], "orders.manage"))).toBe("not_found");
      expect(await codeOf(() => resolveSharedStore(STORE, "orders.view"))).toBe("not_found");
    }
  });

  it("an archived or suspended store's orders are not_found for its staff (resolveSharedOrders, requireOrderAccess, resolveStaffStore)", async () => {
    member("manager");
    for (const status of ["archived", "suspended"]) {
      state.rows.stores[0] = storeRow(STORE, OWNER, { status });
      expect(await codeOf(() => requireOrderAccess(ORDER, "orders.view"))).toBe("not_found");
      expect(await codeOf(() => resolveSharedOrders([ORDER, ORDER_2], "orders.manage"))).toBe("not_found");
      expect(await codeOf(() => resolveSharedStore(STORE, "orders.view"))).toBe("not_found");
      expect(await codeOf(() => resolveStaffStore(STORE, "products.view"))).toBe("not_found");
    }
  });

  it("a member whose own account is suspended is blocked everywhere", async () => {
    member("manager");
    state.blockedActors = [STAFF];
    expect(await codeOf(() => requireOrderAccess(ORDER, "orders.view"))).toBe("seller_blocked");
    expect(await codeOf(() => resolveSharedOrders([ORDER], "orders.manage"))).toBe("seller_blocked");
    expect(await codeOf(() => resolveSharedStore(STORE, "orders.view"))).toBe("seller_blocked");
    expect(await codeOf(() => resolveStaffStore(STORE, "products.view"))).toBe("seller_blocked");
  });

  it("marketplace orders stay owner only", async () => {
    member("manager");
    expect(await codeOf(() => requireOrderAccess(ORDER_MARKETPLACE, "orders.view"))).toBe("not_found");
  });

  it("no session is unauthorized", async () => {
    state.sessionUserId = null;
    expect(await codeOf(() => resolveSharedOrders([ORDER], "orders.view"))).toBe("unauthorized");
    expect(await codeOf(() => resolveSharedStore(STORE, "orders.view"))).toBe("unauthorized");
  });
});

describe("a staff member who also has their own seller account", () => {
  beforeEach(() => {
    state.sessionUserId = STAFF;
    state.rows.sellers.push(sellerRow(STAFF));
  });

  it("acts in the shared store with the owner's account, not their own", async () => {
    member("orders");
    expect(await requireOrderAccess(ORDER, "orders.manage")).toMatchObject({ sellerId: OWNER, userId: STAFF, storeId: STORE });
  });

  it("falls back to their own (owner) path where they are no member", async () => {
    expect(await resolveSharedOrders([ORDER], "orders.manage")).toBeNull();
    expect(await resolveSharedStore(STORE, "orders.view")).toBeNull();
  });
});

describe("resolveStaffStore (F-09d, products): resolveSharedStore without the order lock", () => {
  it("is null for the owner's own store and for a non-uuid id, so the owner code runs unchanged", async () => {
    state.sessionUserId = OWNER;
    expect(await resolveStaffStore(STORE, "products.edit")).toBeNull();
    expect(await resolveStaffStore("nope", "products.edit")).toBeNull();
  });

  it("gives a products member of THIS store the owner's account and themself as actor, even while orders are locked", async () => {
    state.sessionUserId = STAFF;
    state.ordersLocked = true;
    member("products");
    const shared = await resolveStaffStore(STORE, "products.edit");
    expect(shared?.seller).toMatchObject({ sellerId: OWNER, userId: STAFF });
    expect(shared?.actor).toMatchObject({ kind: "staff", role: "products", userId: STAFF });
    expect(shared?.store.id).toBe(STORE);
  });

  it("refuses a role without the permission: orders and website may look products up, never open, edit or purge them", async () => {
    state.sessionUserId = STAFF;
    for (const role of ["orders", "website"]) {
      member(role);
      expect((await resolveStaffStore(STORE, "products.lookup"))?.seller.sellerId).toBe(OWNER);
      expect(await codeOf(() => resolveStaffStore(STORE, "products.edit"))).toBe("forbidden");
    }
    member("products");
    expect(await codeOf(() => resolveStaffStore(STORE, "products.purge"))).toBe("forbidden");
    member("manager");
    expect((await resolveStaffStore(STORE, "products.purge"))?.seller.sellerId).toBe(OWNER);
  });

  it("is not_found for staff of another store and for removed or left members", async () => {
    state.sessionUserId = STAFF;
    member("products", OWNER_STORE_2);
    expect(await codeOf(() => resolveStaffStore(STORE, "products.view"))).toBe("not_found");
    for (const status of ["removed", "left"]) {
      member("products", STORE, status);
      expect(await codeOf(() => resolveStaffStore(STORE, "products.view"))).toBe("not_found");
    }
  });
});
