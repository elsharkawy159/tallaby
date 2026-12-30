import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, ORDER, ORDER_2, ORDER_OTHER_STORE, OTHER_SELLER, OWNER, STORE, type World } from "@/lib/auth/staff-world.fixture";

/**
 * Delivery tracking for staff (ROADMAP.md F-09d): status moves and rider
 * assignment run with the OWNER's account and the order's store in the same
 * SQL; a paid order can't be cancelled without orders.refund; riders are the
 * owner's. The owner keeps the session path (requireSellerId).
 */
type Cond = { col: string; val: unknown } | Cond[] | { sql: true } | null | undefined;
const h = vi.hoisted(() => ({
  world: null as unknown as World,
  /** What loadOwnedOrder's select returns, per order id. */
  orders: {} as Record<string, Record<string, unknown>>,
  rider: { id: "rider", isSuspended: false } as Record<string, unknown> | null,
  wheres: [] as unknown[],
  applied: [] as Record<string, unknown>[],
  inserted: [] as Record<string, unknown>[],
  ruleCalls: [] as { fn: string; args: unknown[] }[],
  /** Where orders stand with a supplier (F-99). */
  standings: new Map<string, string>(),
}));

const flat = (c: Cond): { col: string; val: unknown }[] =>
  Array.isArray(c) ? c.flatMap(flat) : c && "col" in c ? [c] : [];

vi.mock("@/lib/auth/require-seller.server", async () => (await import("@/lib/auth/staff-world.fixture")).staffWorldModule(() => h.world));
vi.mock("@workspace/db", () => {
  const table = (name: string) => new Proxy({}, { get: (_t, prop) => `${name}.${String(prop)}` });
  const select = () => {
    let from = "";
    let where: Cond = null;
    const chain = {
      from(t: Record<string, string>) {
        from = String(t.id).split(".")[0]!;
        return chain;
      },
      leftJoin: () => chain,
      innerJoin: () => chain,
      where(w: Cond) {
        where = w;
        h.wheres.push(w);
        return chain;
      },
      async limit() {
        if (from === "sellerRiders") {
          // The rider must be the account's own: sellerRiders.sellerId in the WHERE.
          const owner = flat(where).find((c) => c.col === "sellerRiders.sellerId")?.val;
          return owner === OWNER && h.rider ? [h.rider] : [];
        }
        const conds = flat(where);
        const id = conds.find((c) => c.col === "orders.id")?.val as string;
        const store = conds.find((c) => c.col === "orders.storeId")?.val;
        const row = h.orders[id];
        return row && (store === undefined || row.storeId === store) ? [row] : [];
      },
    };
    return chain;
  };
  const write = (op: string) => () => {
    const chain = {
      values: (v: Record<string, unknown>) => (h.inserted.push({ op, ...v }), chain),
      set: () => chain,
      where: () => chain,
      onConflictDoUpdate: () => chain,
      then: (ok: (v: unknown) => unknown) => Promise.resolve([]).then(ok),
    };
    return chain;
  };
  const tx = { insert: write("insert"), update: write("update") };
  const sql = Object.assign(() => ({ sql: true }), { join: () => ({ sql: true }) });
  return {
    db: { select, transaction: async (fn: (t: unknown) => unknown) => fn(tx) },
    and: (...c: Cond[]) => c,
    eq: (col: string, val: unknown) => ({ col, val }),
    inArray: (col: string, val: unknown) => ({ col: `${col}[]`, val }),
    desc: () => null,
    sql,
    orders: table("orders"),
    orderItems: table("orderItems"),
    sellerRiders: table("sellerRiders"),
    shipments: table("shipments"),
    users: table("users"),
  };
});
vi.mock("@workspace/lib/suppliers/state/server", () => ({ loadSupplierStandings: async () => h.standings }));
vi.mock("@workspace/db/supabase/service", () => ({ getServiceClient: () => ({}) }));
vi.mock("@workspace/lib/billing/order-lock", () => ({ getOrderLock: async () => ({ ordersLocked: false }) }));
vi.mock("@/lib/shipping/apply-seller-shipment", () => ({
  applySellerShipmentStatus: async (args: Record<string, unknown>) => void h.applied.push(args),
}));
vi.mock("@/lib/stores/current-store.server", () => ({ getSellerStores: async () => ({ stores: [], selected: null }) }));
vi.mock("@/actions/auth", () => ({ getUser: async () => ({ user: { id: h.world.session } }) }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: () => {} }));
vi.mock("next-intl/server", () => ({ getTranslations: async (ns: string) => (key: string) => `${ns}.${key}` }));
/** Shipping rules (F-150d): the library is mocked; these tests check who may call it. */
vi.mock("@workspace/lib/stores/shipping-rules/server", () => {
  const ok = (fn: string) => async (...args: unknown[]) => (h.ruleCalls.push({ fn, args }), fn === "saveShippingRule" ? { ok: true, id: "r1" } : { ok: true });
  return {
    saveShippingRule: ok("saveShippingRule"),
    deleteShippingRule: ok("deleteShippingRule"),
    reorderShippingRules: ok("reorderShippingRules"),
    saveShippingRulesSettings: ok("saveShippingRulesSettings"),
  };
});

const { updateShipmentStatus, bulkUpdateShipmentStatus, assignRider } = await import("@/actions/shipping");
const rules = await import("@/app/[locale]/(main)/stores/[storeId]/shipping/rules.server");

const orderRow = (id: string, storeId: string, over: Record<string, unknown> = {}) => ({
  id,
  storeId,
  status: "shipped",
  paymentStatus: "pending",
  depositStatus: null,
  shipmentId: `ship-${id}`,
  shipmentStatus: "assigned",
  shipmentSellerId: OWNER,
  ...over,
});

beforeEach(() => {
  h.world = defaultWorld();
  h.orders = {
    [ORDER]: orderRow(ORDER, STORE),
    [ORDER_2]: orderRow(ORDER_2, STORE),
    [ORDER_OTHER_STORE]: orderRow(ORDER_OTHER_STORE, "66666666-6666-4666-8666-666666666666"),
  };
  h.rider = { id: "rider", isSuspended: false };
  h.wheres = [];
  h.applied = [];
  h.inserted = [];
  h.ruleCalls = [];
  h.standings = new Map();
});

describe("updateShipmentStatus", () => {
  it("owner: unchanged, no store filter", async () => {
    expect((await updateShipmentStatus({ orderId: ORDER, status: "cancelled" })).success).toBe(true);
    expect(h.applied[0]).toMatchObject({ orderId: ORDER, sellerId: OWNER, status: "cancelled" });
    expect(flat(h.wheres[0] as Cond).some((c) => c.col === "orders.storeId")).toBe(false);
  });

  it("orders staff: the owner's account and the store in the same SQL", async () => {
    asStaff(h.world, "orders");
    expect((await updateShipmentStatus({ orderId: ORDER, status: "out_for_delivery" })).success).toBe(true);
    expect(h.applied[0]).toMatchObject({ orderId: ORDER, sellerId: OWNER });
    expect(flat(h.wheres[0] as Cond)).toContainEqual({ col: "orders.storeId", val: STORE });
  });

  it("orders staff can't cancel a paid order; a manager can", async () => {
    h.orders[ORDER] = orderRow(ORDER, STORE, { paymentStatus: "paid" });
    asStaff(h.world, "orders");
    expect(await updateShipmentStatus({ orderId: ORDER, status: "cancelled" })).toEqual({ success: false, error: "shipping.errors.paidCancel" });
    expect(h.applied).toEqual([]);
    asStaff(h.world, "manager");
    expect((await updateShipmentStatus({ orderId: ORDER, status: "cancelled" })).success).toBe(true);
  });

  it("products staff are forbidden; staff of another store and removed members get nothing", async () => {
    asStaff(h.world, "products");
    expect(await updateShipmentStatus({ orderId: ORDER, status: "out_for_delivery" })).toEqual({ success: false, error: "shipping.errors.forbidden" });
    asStaff(h.world, "manager", "66666666-6666-4666-8666-666666666666");
    expect((await updateShipmentStatus({ orderId: ORDER, status: "out_for_delivery" })).success).toBe(false);
    asStaff(h.world, "manager", STORE, "left");
    expect((await updateShipmentStatus({ orderId: ORDER, status: "out_for_delivery" })).success).toBe(false);
    expect(h.applied).toEqual([]);
  });
});

describe("bulkUpdateShipmentStatus", () => {
  it("staff: ids of the owner's other store are skipped, never moved", async () => {
    asStaff(h.world, "orders");
    const result = await bulkUpdateShipmentStatus({ orderIds: [ORDER, ORDER_2, ORDER_OTHER_STORE], status: "out_for_delivery" });
    expect(result.data).toEqual({ updated: 2, skipped: 1 });
    expect(h.applied.map((a) => a.orderId)).toEqual([ORDER, ORDER_2]);
  });
});

describe("assignRider", () => {
  it("staff assign the owner's rider to this store's orders", async () => {
    asStaff(h.world, "orders");
    h.orders[ORDER] = orderRow(ORDER, STORE, { status: "confirmed", shipmentId: null, shipmentStatus: null });
    expect((await assignRider({ orderIds: [ORDER], riderId: "77777777-7777-4777-8777-777777777777" })).success).toBe(true);
    expect(h.inserted[0]).toMatchObject({ orderId: ORDER, sellerId: OWNER });
  });

  it("refuses a batch that reaches into another store", async () => {
    asStaff(h.world, "orders");
    const result = await assignRider({ orderIds: [ORDER, ORDER_OTHER_STORE], riderId: "77777777-7777-4777-8777-777777777777" });
    expect(result.success).toBe(false);
    expect(h.inserted).toEqual([]);
  });
});

describe("supplier orders (F-99)", () => {
  const riderId = "77777777-7777-4777-8777-777777777777";

  it.each(["unsent", "held"])("an order that is %s gets no rider and no status change", async (standing) => {
    h.standings = new Map([[ORDER_2, standing]]);
    const refused = { success: false, error: "shipping.errors.supplierOrder" };
    expect(await assignRider({ orderIds: [ORDER, ORDER_2], riderId })).toEqual(refused);
    expect(await updateShipmentStatus({ orderId: ORDER_2, status: "out_for_delivery" })).toEqual(refused);
    expect([h.inserted, h.applied]).toEqual([[], []]);
  });

  it("an order the supplier let go of is the seller's again", async () => {
    h.standings = new Map([[ORDER, "released"]]);
    expect((await assignRider({ orderIds: [ORDER], riderId })).success).toBe(true);
  });
});

describe("shipping rules actions", () => {
  const RULE = "99999999-9999-4999-8999-999999999999";
  const input = { enabled: true, conditions: [], action: { type: "free" }, stopAfter: false };
  const settings = { defaultWeightGrams: 1000, minPrice: null, maxPrice: null };
  const calls = [
    ["saveShippingRule", () => rules.saveShippingRule(STORE, null, input)],
    ["deleteShippingRule", () => rules.deleteShippingRule(STORE, RULE)],
    ["reorderShippingRules", () => rules.reorderShippingRules(STORE, [RULE])],
    ["saveShippingRulesSettings", () => rules.saveShippingRulesSettings(STORE, settings)],
  ] as const;

  it("owner: each action runs with the owner's account and the explicit store", async () => {
    for (const [fn, call] of calls) expect((await call()).success, fn).toBe(true);
    expect(h.ruleCalls.map((c) => [c.fn, c.args[0], c.args[1]])).toEqual(calls.map(([fn]) => [fn, OWNER, STORE]));
  });

  it("a manager runs them with the owner's account", async () => {
    asStaff(h.world, "manager");
    for (const [fn, call] of calls) expect((await call()).success, fn).toBe(true);
    expect(h.ruleCalls.length).toBe(calls.length);
    expect(h.ruleCalls.every((c) => c.args[0] === OWNER && c.args[1] === STORE)).toBe(true);
  });

  it("a staff role without delivery permission is refused for each action", async () => {
    for (const role of ["orders", "products", "website"]) {
      asStaff(h.world, role);
      for (const [fn, call] of calls) expect((await call()).success, `${role} ${fn}`).toBe(false);
    }
    expect(h.ruleCalls).toEqual([]);
  });

  it("another seller's store is refused", async () => {
    h.world.session = OTHER_SELLER;
    for (const [fn, call] of calls) expect((await call()).success, fn).toBe(false);
    expect(h.ruleCalls).toEqual([]);
  });

  it("uppercase rule ids reach the library lowercase (Postgres returns lowercase uuids)", async () => {
    const upper = "ABCDEF12-3456-4ABC-8DEF-ABCDEF123456";
    expect((await rules.saveShippingRule(STORE, upper, input)).success).toBe(true);
    expect((await rules.deleteShippingRule(STORE, upper)).success).toBe(true);
    expect((await rules.reorderShippingRules(STORE, [upper])).success).toBe(true);
    expect(h.ruleCalls.map((c) => c.args[2])).toEqual([upper.toLowerCase(), upper.toLowerCase(), [upper.toLowerCase()]]);
  });

  it("invalid input never reaches the library", async () => {
    expect(await rules.saveShippingRule(STORE, null, { ...input, action: { type: "nope" } })).toEqual({ success: false, error: "invalidInput" });
    expect(await rules.saveShippingRule(STORE, "not-a-uuid", input)).toEqual({ success: false, error: "notFound" });
    expect(await rules.reorderShippingRules(STORE, ["x"])).toEqual({ success: false, error: "invalidInput" });
    expect(await rules.saveShippingRulesSettings(STORE, { ...settings, minPrice: 9, maxPrice: 1 })).toEqual({ success: false, error: "invalidInput" });
    expect(h.ruleCalls).toEqual([]);
  });
});
