import { permissionsFor } from "@workspace/lib/staff";
import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * requireStoreAccess (F-09c) against a fake `@workspace/db`: rows are filtered
 * by the same conditions the real queries build, so a query that forgot its
 * seller filter would return a foreign store here too.
 */

type Row = Record<string, unknown>;
type Cond = { col: string; val: unknown };

const state = vi.hoisted(() => ({
  sessionUserId: null as string | null,
  rows: { sellers: [] as Record<string, unknown>[], stores: [] as Record<string, unknown>[] },
  loadActiveMembership: null as unknown as ReturnType<typeof vi.fn>,
  ordersLocked: false,
  lockSellerIds: [] as string[],
  /** The session user's own standing (loadActorStanding), by user id; missing = no row. */
  standing: {} as Record<string, { suspended: boolean; ownSellerStatus: string | null }>,
}));

vi.mock("@workspace/db", () => {
  const table = (name: string) => new Proxy({}, { get: (_t, prop) => `${name}.${String(prop)}` });
  const sellers = table("sellers");
  const stores = table("stores");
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
    sellers,
    stores,
    eq: (col: string, val: unknown) => ({ col, val }),
    isNull: (col: string) => ({ col, val: null }),
    and: (...conds: Cond[]) => conds,
  };
});
vi.mock("./session.server", () => ({
  getSessionUser: async () => (state.sessionUserId ? { id: state.sessionUserId } : null),
  getVerifiedSessionUser: async () => (state.sessionUserId ? { id: state.sessionUserId } : null),
}));
vi.mock("@/lib/staff/memberships.server", () => {
  state.loadActiveMembership = vi.fn();
  return { loadActiveMembership: (...args: unknown[]) => state.loadActiveMembership(...args) };
});
vi.mock("@/lib/staff/actor-standing.server", () => ({
  loadActorStanding: async (userId: string) => state.standing[userId] ?? null,
}));
vi.mock("@workspace/lib/billing/order-lock", () => ({
  getOrderLock: async (sellerId: string) => {
    state.lockSellerIds.push(sellerId);
    return { ordersLocked: state.ordersLocked };
  },
}));
vi.mock("@workspace/lib/billing/server", () => ({ getBillingState: vi.fn() }));
vi.mock("@/lib/billing/billing-state.server", () => ({ loadBillingState: vi.fn() }));

const { requireStore, requireStoreAccess, requireOrdersStoreAccess, isAccessError } = await import("./require-seller.server");

const OWNER = "11111111-1111-4111-8111-111111111111";
const STAFF = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const STORE = "44444444-4444-4444-8444-444444444444";
const OTHER_STORE = "55555555-5555-4555-8555-555555555555";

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
const membership = (over: Row = {}) => ({ id: "m1", role: "orders", permissions: permissionsFor(over.role ?? "orders"), sellerId: OWNER, storeStatus: "active", ownerStatus: "approved", ...over });

async function codeOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
    return "ok";
  } catch (error) {
    if (isAccessError(error)) return error.code;
    throw error;
  }
}

beforeEach(() => {
  state.sessionUserId = null;
  state.rows.sellers = [sellerRow(OWNER, { plan: "pro" }), sellerRow(OTHER)];
  state.rows.stores = [storeRow(STORE, OWNER), storeRow(OTHER_STORE, OTHER)];
  state.loadActiveMembership.mockReset().mockResolvedValue(null);
  state.ordersLocked = false;
  state.lockSellerIds = [];
  state.standing = { [STAFF]: { suspended: false, ownSellerStatus: null } };
});

describe("requireStoreAccess: the owner", () => {
  it("is requireStore with every permission", async () => {
    state.sessionUserId = OWNER;
    const result = await requireStoreAccess(STORE, "orders.refund", { forWrite: true });
    expect(result.actor).toMatchObject({ userId: OWNER, kind: "owner", role: null });
    expect(result.actor.permissions).toContain("website.publish");
    expect(result.seller).toEqual({ userId: OWNER, sellerId: OWNER, status: "approved", plan: "pro", maxStoresOverride: null });
    expect(result.store.id).toBe(STORE);
    expect(state.loadActiveMembership).not.toHaveBeenCalled();
  });

  it("keeps requireStore's errors for a blocked owner and an archived store", async () => {
    state.sessionUserId = OWNER;
    state.rows.sellers[0] = sellerRow(OWNER, { status: "suspended" });
    expect(await codeOf(() => requireStoreAccess(STORE, "orders.view"))).toBe("seller_blocked");
    state.rows.sellers[0] = sellerRow(OWNER);
    state.rows.stores[0] = storeRow(STORE, OWNER, { status: "archived" });
    expect(await codeOf(() => requireStoreAccess(STORE, "orders.view", { forWrite: true }))).toBe("store_read_only");
  });
});

describe("requireStoreAccess: staff", () => {
  beforeEach(() => {
    state.sessionUserId = STAFF;
  });

  it("opens a shared store with the role's permission, the owner's account and the actor's id", async () => {
    state.loadActiveMembership.mockResolvedValue(membership());
    const result = await requireStoreAccess(STORE, "orders.manage", { forWrite: true });
    expect(state.loadActiveMembership).toHaveBeenCalledWith(STAFF, STORE);
    expect(result.actor).toEqual({
      userId: STAFF,
      kind: "staff",
      role: "orders",
      permissions: permissionsFor("orders"),
    });
    // seller.userId is the ACTOR; seller.sellerId and the rest are the owner's account.
    expect(result.seller).toEqual({ userId: STAFF, sellerId: OWNER, status: "approved", plan: "pro", maxStoresOverride: null });
    expect(result.store).toMatchObject({ id: STORE, sellerId: OWNER });
  });

  it("refuses a permission the role lacks as forbidden", async () => {
    state.loadActiveMembership.mockResolvedValue(membership({ role: "products" }));
    expect(await codeOf(() => requireStoreAccess(STORE, "orders.view"))).toBe("forbidden");
    expect(await codeOf(() => requireStoreAccess(STORE, "member"))).toBe("ok");
  });

  it("follows the person's own switches, not the role (F-196)", async () => {
    state.sessionUserId = STAFF;
    state.loadActiveMembership.mockResolvedValue(membership({ role: "manager", permissions: permissionsFor("manager", ["orders.view"]) }));
    expect(await codeOf(() => requireStoreAccess(STORE, "orders.view"))).toBe("ok");
    expect(await codeOf(() => requireStoreAccess(STORE, "orders.manage"))).toBe("forbidden");
  });

  it("gives not_found with no membership: removed, left, another store, or a foreign store", async () => {
    expect(await codeOf(() => requireStoreAccess(STORE, "orders.view"))).toBe("not_found");
    expect(await codeOf(() => requireStoreAccess(OTHER_STORE, "member"))).toBe("not_found");
  });

  it("gives not_found for a staff member with their own seller account in a store they aren't a member of", async () => {
    state.rows.sellers.push(sellerRow(STAFF));
    expect(await codeOf(() => requireStoreAccess(OTHER_STORE, "orders.view"))).toBe("not_found");
  });

  it("blocks staff of a suspended owner, read from the owner's row", async () => {
    state.loadActiveMembership.mockResolvedValue(membership());
    state.rows.sellers[0] = sellerRow(OWNER, { status: "suspended" });
    expect(await codeOf(() => requireStoreAccess(STORE, "orders.view"))).toBe("seller_blocked");
  });

  it("denies staff an archived or suspended store, reads included (not_found), while the owner keeps read access", async () => {
    for (const status of ["archived", "suspended"]) {
      state.loadActiveMembership.mockResolvedValue(membership({ storeStatus: status }));
      state.rows.stores[0] = storeRow(STORE, OWNER, { status });
      expect(await codeOf(() => requireStoreAccess(STORE, "member"))).toBe("not_found");
      expect(await codeOf(() => requireStoreAccess(STORE, "orders.view"))).toBe("not_found");
      expect(await codeOf(() => requireStoreAccess(STORE, "orders.manage", { forWrite: true }))).toBe("not_found");
    }
    // The store row is re-read: a membership read as active but a store archived since is refused too.
    state.loadActiveMembership.mockResolvedValue(membership());
    expect(await codeOf(() => requireStoreAccess(STORE, "orders.view"))).toBe("not_found");
    state.sessionUserId = OWNER;
    expect(await codeOf(() => requireStoreAccess(STORE, "orders.view"))).toBe("ok");
  });

  it("blocks a member whose own account is suspended or whose own seller account is blocked", async () => {
    state.loadActiveMembership.mockResolvedValue(membership());
    state.standing[STAFF] = { suspended: true, ownSellerStatus: null };
    expect(await codeOf(() => requireStoreAccess(STORE, "orders.view"))).toBe("seller_blocked");
    state.standing[STAFF] = { suspended: false, ownSellerStatus: "suspended" };
    expect(await codeOf(() => requireStoreAccess(STORE, "orders.view"))).toBe("seller_blocked");
    // No users row: nothing records a suspension, so the member passes.
    delete state.standing[STAFF];
    expect(await codeOf(() => requireStoreAccess(STORE, "orders.view"))).toBe("ok");
    state.standing[STAFF] = { suspended: false, ownSellerStatus: "approved" };
    expect(await codeOf(() => requireStoreAccess(STORE, "orders.view"))).toBe("ok");
  });

  it("keeps not_found for a blocked user with no membership (standing is read only for members)", async () => {
    state.standing[STAFF] = { suspended: true, ownSellerStatus: null };
    expect(await codeOf(() => requireStoreAccess(STORE, "orders.view"))).toBe("not_found");
  });

  it("refuses a membership whose store isn't the owner's (mismatch) as not_found", async () => {
    state.loadActiveMembership.mockResolvedValue(membership({ sellerId: OTHER }));
    expect(await codeOf(() => requireStoreAccess(STORE, "orders.view"))).toBe("not_found");
  });

  it("refuses a bad id and no session", async () => {
    expect(await codeOf(() => requireStoreAccess("x' OR 1=1", "member"))).toBe("not_found");
    state.sessionUserId = null;
    expect(await codeOf(() => requireStoreAccess(STORE, "member"))).toBe("unauthorized");
  });

  it("applies the OWNER's order lock", async () => {
    state.loadActiveMembership.mockResolvedValue(membership());
    state.ordersLocked = true;
    expect(await codeOf(() => requireOrdersStoreAccess(STORE, "orders.view"))).toBe("orders_locked");
    expect(state.lockSellerIds).toEqual([OWNER]);
  });
});

describe("requireStore stays owner only", () => {
  it("refuses a staff member with no seller account (no_seller), even with a membership", async () => {
    state.sessionUserId = STAFF;
    state.loadActiveMembership.mockResolvedValue(membership({ role: "manager" }));
    expect(await codeOf(() => requireStore(STORE))).toBe("no_seller");
  });

  it("refuses a staff member who is also a seller (not_found), even with a membership", async () => {
    state.sessionUserId = STAFF;
    state.rows.sellers.push(sellerRow(STAFF));
    state.loadActiveMembership.mockResolvedValue(membership({ role: "manager" }));
    expect(await codeOf(() => requireStore(STORE))).toBe("not_found");
    expect(state.loadActiveMembership).not.toHaveBeenCalled();
  });
});
