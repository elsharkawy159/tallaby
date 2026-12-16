import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  asStaff,
  defaultWorld,
  ORDER,
  ORDER_2,
  ORDER_OTHER_SELLER,
  ORDER_OTHER_STORE,
  OWNER,
  STORE,
  type World,
} from "@/lib/auth/staff-world.fixture";

/**
 * The whole-list actions for staff (ROADMAP.md F-09d): the list is read with
 * the OWNER's account and only the shared store, in the same SQL; ids of the
 * owner's other stores or of another seller never come back.
 */
const h = vi.hoisted(() => ({
  world: null as unknown as World,
  lists: [] as { sellerId: string; channel: string }[],
  loads: [] as { sellerId: string; ids: string[]; storeId?: string; stores: string[] }[],
}));

vi.mock("@/lib/auth/require-seller.server", async () => (await import("@/lib/auth/staff-world.fixture")).staffWorldModule(() => h.world));
vi.mock("@/lib/stores/current-store.server", () => ({
  getSellerStores: async () => ({ stores: [{ id: STORE }, { id: "66666666-6666-4666-8666-666666666666" }], selected: { id: STORE } }),
}));
vi.mock("./orders-list.query", () => ({
  listFilteredOrderIds: async (sellerId: string, filters: { channel: string }) => {
    h.lists.push({ sellerId, channel: filters.channel });
    return [ORDER, ORDER_2];
  },
}));
vi.mock("./orders-row-context.data", () => ({
  loadOrderRowContext: async () => ({ stores: [{ id: "all-owner-stores" }], bostaStores: new Map(), wassalhaStores: new Set() }),
  loadStoreOrderRowContext: async (_sellerId: string, store: { id: string }) => ({ stores: [{ id: store.id }], bostaStores: new Map(), wassalhaStores: new Set() }),
}));
vi.mock("./orders.query", () => {
  const load = async (sellerId: string, ids: string[], context: { stores: { id: string }[] }, options: { storeId?: string } = {}) => {
    h.loads.push({ sellerId, ids, storeId: options.storeId, stores: context.stores.map((s) => s.id) });
    return ids.map((id) => ({ id }));
  };
  return { loadSellerOrders: load, loadOrderSummaries: load };
});

const actions = await import("./orders-list.server");

beforeEach(() => {
  h.world = defaultWorld();
  h.lists = [];
  h.loads = [];
});

describe("listFilteredOrderIdsAction / selectFilteredOrdersAction", () => {
  it("owner: unchanged (own account, own store channel, all own stores in the context)", async () => {
    expect(await actions.listFilteredOrderIdsAction({ channel: STORE })).toEqual({ success: true, ids: [ORDER, ORDER_2] });
    await actions.selectFilteredOrdersAction({ channel: STORE });
    expect(h.lists).toEqual([{ sellerId: OWNER, channel: STORE }, { sellerId: OWNER, channel: STORE }]);
    expect(h.loads[0]).toMatchObject({ sellerId: OWNER, storeId: undefined, stores: ["all-owner-stores"] });
  });

  it("orders staff: the owner's account, only the shared store", async () => {
    asStaff(h.world, "orders");
    expect((await actions.selectFilteredOrdersAction({ channel: STORE })).success).toBe(true);
    expect(h.lists).toEqual([{ sellerId: OWNER, channel: STORE }]);
    expect(h.loads[0]).toMatchObject({ sellerId: OWNER, storeId: STORE, stores: [STORE] });
  });

  it("products staff, staff of another store and removed members get nothing", async () => {
    asStaff(h.world, "products");
    expect(await actions.listFilteredOrderIdsAction({ channel: STORE })).toEqual({ success: false });
    asStaff(h.world, "manager", "66666666-6666-4666-8666-666666666666");
    expect(await actions.listFilteredOrderIdsAction({ channel: STORE })).toEqual({ success: false });
    asStaff(h.world, "manager", STORE, "removed");
    expect(await actions.selectFilteredOrdersAction({ channel: STORE })).toEqual({ success: false });
    expect(h.lists).toEqual([]);
  });
});

describe("loadOrdersForExportAction / loadOrderRowAction", () => {
  it("staff export: only this store's ids, pinned to the store in the same SQL", async () => {
    asStaff(h.world, "orders");
    const result = await actions.loadOrdersForExportAction([ORDER, ORDER_OTHER_STORE, ORDER_OTHER_SELLER, ORDER_2]);
    expect(result).toEqual({ success: true, orders: [{ id: ORDER }, { id: ORDER_2 }] });
    expect(h.loads).toEqual([{ sellerId: OWNER, ids: [ORDER, ORDER_2], storeId: STORE, stores: [STORE] }]);
  });

  it("owner export unchanged", async () => {
    await actions.loadOrdersForExportAction([ORDER, ORDER_OTHER_STORE]);
    expect(h.loads).toEqual([{ sellerId: OWNER, ids: [ORDER, ORDER_OTHER_STORE], storeId: undefined, stores: ["all-owner-stores"] }]);
  });

  it("the open panel: staff read this store's order, never the owner's other store's", async () => {
    asStaff(h.world, "orders");
    expect(await actions.loadOrderRowAction(ORDER)).toEqual({ id: ORDER });
    expect(await actions.loadOrderRowAction(ORDER_OTHER_STORE)).toBeNull();
    expect(h.loads).toEqual([{ sellerId: OWNER, ids: [ORDER], storeId: STORE, stores: [STORE] }]);
  });

  it("website staff can't export", async () => {
    asStaff(h.world, "website");
    expect(await actions.loadOrdersForExportAction([ORDER])).toEqual({ success: false });
    expect(h.loads).toEqual([]);
  });
});
