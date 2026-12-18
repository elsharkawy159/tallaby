import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  asStaff,
  defaultWorld,
  ORDER,
  ORDER_2,
  ORDER_OTHER_SELLER,
  ORDER_OTHER_STORE,
  OWNER,
  STAFF,
  STORE,
  type World,
} from "@/lib/auth/staff-world.fixture";

/**
 * Order buttons, bulk moves and the COD deposit for staff (ROADMAP.md F-09d).
 * The owner's calls are the snapshot in orders.server.test.ts; here: who may
 * act, with which account, and in which store.
 */
const h = vi.hoisted(() => ({
  world: null as unknown as World,
  runs: [] as { sellerId: string; orderId: string; action: string; options: Record<string, unknown> }[],
  restocks: [] as unknown[][],
  deposits: [] as unknown[][],
}));

vi.mock("@/lib/auth/require-seller.server", async () => (await import("@/lib/auth/staff-world.fixture")).staffWorldModule(() => h.world));
vi.mock("@workspace/lib/store-api/order-actions/server", () => {
  class SellerOrderActionError extends Error {
    constructor(readonly key: string) {
      super(key);
    }
  }
  return {
    SellerOrderActionError,
    runSellerOrderAction: async (sellerId: string, orderId: string, action: string, _r: unknown, _e: unknown, options: Record<string, unknown> = {}) => {
      h.runs.push({ sellerId, orderId, action, options });
    },
    restockSellerReturn: async (...args: unknown[]) => void h.restocks.push(args.filter((a) => typeof a === "string")),
    loadStockShortage: async () => [],
  };
});
vi.mock("@workspace/lib/orders/cod-deposit/server", () => ({
  confirmOrderDeposit: async (...args: unknown[]) => (h.deposits.push(["received", ...args]), { success: true }),
  rejectOrderDeposit: async (...args: unknown[]) => (h.deposits.push(["not_received", ...args]), { success: true }),
}));
vi.mock("@workspace/cache", () => ({ applyInvalidation: async () => {} }));
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("next-intl/server", () => ({ getTranslations: async (ns: string) => (key: string) => `${ns}.${key}` }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: () => {} }));

const { updateSellerOrder, restockReturnedOrder, bulkUpdateSellerOrders } = await import("./orders.server");
const { decideOrderDeposit } = await import("./deposit.server");

beforeEach(() => {
  h.world = defaultWorld();
  h.runs = [];
  h.restocks = [];
  h.deposits = [];
});

describe("updateSellerOrder", () => {
  it("owner: unchanged (own account, no store scope, no refund guard)", async () => {
    expect(await updateSellerOrder({ orderId: ORDER, action: "cancel" })).toEqual({ success: true });
    expect(h.runs).toEqual([{ sellerId: OWNER, orderId: ORDER, action: "cancel", options: { allowCorrections: true, restock: undefined, addMissingStock: undefined } }]);
  });

  it("orders staff of this store: the owner's account, pinned to the store, paid cancels refused", async () => {
    asStaff(h.world, "orders");
    expect(await updateSellerOrder({ orderId: ORDER, action: "confirm" })).toEqual({ success: true });
    // The member is the actor of every stock and refund-request row; the owner's account stays the scope.
    expect(h.runs[0]).toMatchObject({ sellerId: OWNER, options: { storeId: STORE, refusePaidCancel: true, actorId: STAFF } });
    expect(h.world.calls[0]).toMatchObject({ fn: "resolveSharedOrders", permission: "orders.manage" });
  });

  it("a manager may cancel a paid order (orders.refund): no refund guard", async () => {
    asStaff(h.world, "manager");
    await updateSellerOrder({ orderId: ORDER, action: "cancel" });
    expect(h.runs[0]!.options).toMatchObject({ storeId: STORE });
    expect(h.runs[0]!.options).not.toHaveProperty("refusePaidCancel");
  });

  it("products and website staff are forbidden; nothing runs", async () => {
    for (const role of ["products", "website"]) {
      asStaff(h.world, role);
      expect(await updateSellerOrder({ orderId: ORDER, action: "confirm" })).toEqual({ success: false, error: "orders.errors.forbidden" });
    }
    expect(h.runs).toEqual([]);
  });

  it("staff of another store and removed members: not found, nothing runs", async () => {
    asStaff(h.world, "manager", "66666666-6666-4666-8666-666666666666");
    expect((await updateSellerOrder({ orderId: ORDER, action: "confirm" })).success).toBe(false);
    asStaff(h.world, "manager", STORE, "removed");
    expect((await updateSellerOrder({ orderId: ORDER, action: "confirm" })).success).toBe(false);
    expect(h.runs).toEqual([]);
  });
});

describe("restockReturnedOrder", () => {
  it("owner unchanged; staff pinned to their store", async () => {
    await restockReturnedOrder({ orderId: ORDER });
    asStaff(h.world, "orders");
    await restockReturnedOrder({ orderId: ORDER });
    // Staff: the stock moves are recorded as the member (actor), not the owner.
    expect(h.restocks).toEqual([[OWNER, ORDER], [OWNER, ORDER, STORE, STAFF]]);
  });

  it("products staff are refused", async () => {
    asStaff(h.world, "products");
    expect((await restockReturnedOrder({ orderId: ORDER })).success).toBe(false);
    expect(h.restocks).toEqual([]);
  });
});

describe("bulkUpdateSellerOrders", () => {
  it("owner: every id goes through the owner path", async () => {
    const result = await bulkUpdateSellerOrders({ orderIds: [ORDER, ORDER_OTHER_STORE], action: "confirm" });
    expect(result).toEqual({ success: true, done: 2, skipped: 0 });
    expect(h.runs.map((r) => [r.sellerId, r.options])).toEqual([[OWNER, {}], [OWNER, {}]]);
  });

  it("staff: only this store's orders change; the owner's other store and another seller's ids are skipped", async () => {
    asStaff(h.world, "orders");
    const result = await bulkUpdateSellerOrders({
      orderIds: [ORDER, ORDER_2, ORDER_OTHER_STORE, ORDER_OTHER_SELLER],
      action: "cancel",
    });
    expect(result).toEqual({ success: true, done: 2, skipped: 2 });
    expect(h.runs.map((r) => r.orderId)).toEqual([ORDER, ORDER_2]);
    for (const run of h.runs) expect(run).toMatchObject({ sellerId: OWNER, options: { storeId: STORE, refusePaidCancel: true, actorId: STAFF } });
  });

  it("products staff are refused and nothing changes", async () => {
    asStaff(h.world, "products");
    expect(await bulkUpdateSellerOrders({ orderIds: [ORDER], action: "confirm" })).toEqual({ success: false, error: "orders.errors.forbidden" });
    expect(h.runs).toEqual([]);
  });
});

describe("decideOrderDeposit (money: orders.refund)", () => {
  it("owner unchanged", async () => {
    expect(await decideOrderDeposit({ orderId: ORDER, decision: "received" })).toEqual({ success: true });
    expect(h.deposits).toEqual([["received", OWNER, ORDER]]);
  });

  it("refused for the orders role, allowed for a manager with the owner's account", async () => {
    asStaff(h.world, "orders");
    expect(await decideOrderDeposit({ orderId: ORDER, decision: "received" })).toEqual({ success: false, error: "orders.deposit.errors.forbidden" });
    expect(h.deposits).toEqual([]);
    asStaff(h.world, "manager");
    expect(await decideOrderDeposit({ orderId: ORDER, decision: "not_received" })).toEqual({ success: true });
    expect(h.deposits).toEqual([["not_received", OWNER, ORDER]]);
    expect(h.world.session).toBe(STAFF);
  });
});
