import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The dashboard's order actions, step by step (ROADMAP.md F-17b). The trace
 * (every SQL write with its WHERE, stock call, cache purge, email, WhatsApp,
 * deferred task and page refresh, in order) was recorded with the code as it was
 * inside orders.server.ts, before it moved to @workspace/lib/store-api. A
 * changed snapshot means the buttons sellers press behave differently.
 */
const fake = vi.hoisted(() => {
  const trace: unknown[] = [];
  const state = {
    order: undefined as unknown,
    /** What another tab saved on the order after it was read; undefined = nothing. */
    metadataNow: undefined as unknown,
    selects: [] as unknown[][],
    updates: [] as unknown[][],
    openSales: 0,
    restore: [] as unknown[],
    decrementError: null as Error | null,
    shipmentError: null as Error | null,
  };
  return { trace, state };
});

const clean = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value ?? null).replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z/g, "<now>"));

vi.mock("@workspace/db", async () => {
  const drizzle = await import("drizzle-orm");
  const schema = await import("@workspace/db/schema");
  const { PgDialect } = await import("drizzle-orm/pg-core");
  const dialect = new PgDialect();
  const show = (value: unknown): unknown => {
    if (value instanceof drizzle.SQL) {
      const { sql, params } = dialect.sqlToQuery(value);
      return { sql, params };
    }
    return value;
  };
  const fields = (values: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(values).map(([key, value]) => [key, show(value)]));
  const write = (op: string, rows: () => unknown[]) => (table: never) => {
    const entry: Record<string, unknown> = { op: `${op} ${drizzle.getTableName(table)}` };
    const chain = {
      set: (v: Record<string, unknown>) => ((entry.set = fields(v)), chain),
      values: (v: Record<string, unknown>) => ((entry.values = fields(v)), chain),
      where: (w: unknown) => ((entry.where = show(w)), chain),
      returning: () => chain,
      then: (ok: (v: unknown) => unknown, fail: (e: unknown) => unknown) => {
        fake.trace.push(clean(entry));
        return Promise.resolve(rows()).then(ok, fail);
      },
    };
    return chain;
  };
  const read = () => {
    const chain: Record<string, unknown> = {};
    let rows = () => fake.state.selects.shift() ?? [];
    for (const method of ["from", "where", "leftJoin", "innerJoin", "orderBy", "limit"]) chain[method] = () => chain;
    // The order row, locked and read again inside the move.
    chain.for = (strength: string) => {
      fake.trace.push({ lockOrder: strength });
      const { metadata } = fake.state.order as { metadata: unknown };
      rows = () => [{ metadata: fake.state.metadataNow === undefined ? metadata : fake.state.metadataNow }];
      return chain;
    };
    chain.then = (ok: (v: unknown) => unknown, fail: (e: unknown) => unknown) => Promise.resolve(rows()).then(ok, fail);
    // Used as a subquery inside a WHERE.
    chain.getSQL = () => drizzle.sql`select_of_own_lines`;
    return chain;
  };
  const db = {
    select: read,
    update: write("update", () => fake.state.updates.shift() ?? [{ id: "row" }]),
    insert: write("insert", () => [{ id: "row" }]),
    execute: async () => [],
    query: {
      orders: {
        findFirst: async ({ where }: { where: unknown }) => {
          fake.trace.push(clean({ load: show(where) }));
          return fake.state.order;
        },
      },
    },
    transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      fake.trace.push("begin");
      try {
        const out = await fn(db);
        fake.trace.push("commit");
        return out;
      } catch (error) {
        fake.trace.push("rollback");
        throw error;
      }
    },
  };
  return { ...schema, ...drizzle, db };
});
vi.mock("@workspace/db/affiliates", () => ({
  cancelPendingAffiliateCommission: async (_tx: unknown, id: string) => void fake.trace.push({ cancelCommission: id }),
  reverseAffiliateCommission: async (_tx: unknown, id: string) => void fake.trace.push({ reverseCommission: id }),
}));
vi.mock("@workspace/db/inventory", async () => {
  const lines = await import("../../../../../../packages/db/src/inventory/order-lines");
  class InsufficientStockError extends Error {}
  const call = (name: string, run: () => unknown) => async (_tx: unknown, list: unknown, context: unknown) => {
    fake.trace.push(clean({ [name]: list, context }));
    return run();
  };
  return {
    ...lines,
    InsufficientStockError,
    restoreStock: call("restoreStock", () => fake.state.restore),
    ensureStockAtLeast: call("ensureStockAtLeast", () => undefined),
    decrementStock: call("decrementStock", () => {
      if (fake.state.decrementError) throw new InsufficientStockError("short");
      return fake.state.restore;
    }),
  };
});
vi.mock("@workspace/cache", () => ({
  applyInvalidation: async (invalidation: unknown, options: unknown) => void fake.trace.push({ purge: invalidation, options }),
  invalidateProductInventory: (items: unknown) => ({ items }),
}));
vi.mock("@workspace/cache/invalidate", () => ({ invalidateProductInventory: (items: unknown) => ({ items }) }));
vi.mock("@workspace/lib/orders", () => ({
  sendOrderEventEmail: async (...args: unknown[]) => void fake.trace.push({ email: args }),
  notifyOrderWhatsApp: async (...args: unknown[]) => void fake.trace.push({ whatsapp: args }),
}));
// No order here has supplier products (F-99); its own suites cover those.
vi.mock("@workspace/lib/suppliers/state/server", () => ({ loadSupplierStandings: async () => new Map(), isAtSupplier: async () => false }));
vi.mock("@workspace/lib/shipping/bosta-ship", () => ({
  autoShipOrderWithBosta: async (...args: unknown[]) => void fake.trace.push({ bosta: args }),
}));
vi.mock("@workspace/lib/tallaby-pay/server", () => ({
  countOpenTallabyPaySales: async () => fake.state.openSales,
  requestTallabyPayOrderRefund: async (_tx: unknown, input: unknown) => {
    fake.trace.push({ refundRequest: input });
    return ["sale"];
  },
}));
vi.mock("@workspace/lib/shipping/seller-shipment", () => ({
  applySellerShipmentStatus: async ({ inTransaction, ...input }: { inTransaction?: (tx: unknown) => Promise<void> }) => {
    fake.trace.push(clean({ shipment: input }));
    if (fake.state.shipmentError) throw fake.state.shipmentError;
    const { db } = await import("@workspace/db");
    if (inTransaction) await inTransaction(db);
  },
}));
vi.mock("next/server", () => ({ after: (task: () => Promise<unknown>) => void fake.trace.push({ after: task }) }));
vi.mock("next-intl/server", () => ({ getTranslations: async (ns: string) => (key: string) => `${ns}.${key}` }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({
  revalidateDashboardPath: (...args: unknown[]) => void fake.trace.push({ refresh: args }),
}));
vi.mock("@/lib/auth/require-seller.server", () => {
  class AccessError extends Error {}
  const seller = async () => {
    if (fake.state.order === "blocked") throw new AccessError("orders_locked");
    return { sellerId: SELLER, userId: SELLER };
  };
  // The owner path of F-09d's helpers: no order is in a store shared with the user.
  const requireOrderAccess = async () => ({ ...(await seller()), storeId: null, staff: false, canRefund: true });
  const resolveSharedOrders = async () => null;
  return { AccessError, requireOrderSeller: seller, requireOrdersSeller: seller, requireOrderAccess, resolveSharedOrders };
});

const SELLER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const ORDER = "33333333-3333-4333-8333-333333333333";
const STORE = "44444444-4444-4444-8444-444444444444";
const PRODUCT = "55555555-5555-4555-8555-555555555555";
const VARIANT = "66666666-6666-4666-8666-666666666666";

const { updateSellerOrder, restockReturnedOrder, bulkUpdateSellerOrders } = await import("./orders.server");

const line = (over: Record<string, unknown> = {}) => ({
  id: "line",
  sellerId: SELLER,
  productId: PRODUCT,
  variantId: null,
  quantity: 2,
  fulfillmentType: "seller_fulfilled",
  bundleItems: null,
  product: { storeId: STORE, categoryId: "category", brandId: null },
  ...over,
});
const order = (over: Record<string, unknown> = {}) => ({
  id: ORDER,
  status: "pending",
  paymentStatus: "pending",
  isDigitalOnly: false,
  storeId: STORE,
  metadata: null,
  isTest: false,
  depositStatus: null,
  shipments: [],
  orderItems: [line()],
  ...over,
});
const shipment = (status: string, over: Record<string, unknown> = {}) => ({ id: "shipment", status, sellerId: SELLER, externalId: null, ...over });

async function run(action: () => Promise<unknown>) {
  const result = await action();
  const trace: unknown[] = [];
  for (const entry of fake.trace.splice(0)) {
    // The tasks handed to next's after() run once the response is sent.
    if (entry && typeof entry === "object" && "after" in entry) {
      await (entry as { after: () => Promise<unknown> }).after();
      trace.push({ after: fake.trace.splice(0) });
    } else {
      trace.push(entry);
    }
  }
  return { result, trace };
}
const act = (action: string, over: Record<string, unknown> = {}) => run(() => updateSellerOrder({ orderId: ORDER, action, ...over }));

beforeEach(() => {
  fake.trace.length = 0;
  Object.assign(fake.state, {
    order: order(),
    metadataNow: undefined,
    selects: [],
    updates: [],
    openSales: 0,
    restore: [{ kind: "product", id: PRODUCT, quantity: 5, stockBoundaryCrossed: true }],
    decrementError: null,
    shipmentError: null,
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const out = { status: "out_for_delivery", shipments: [shipment("out_for_delivery")] };
const shortLine = {
  title: "Lamp",
  variantName: "Red",
  need: 2,
  variantId: VARIANT,
  productStock: "9",
  trackStock: true,
  variantStock: 1,
  productId: PRODUCT,
  bundleItems: null,
};

type Case = [
  name: string,
  order: Record<string, unknown> | string | undefined,
  action: string,
  input?: Record<string, unknown>,
  state?: Partial<typeof fake.state>,
];
const cases: Case[] = [
  ["confirm", {}, "confirm"],
  ["confirm without a store", { storeId: null }, "confirm"],
  ["confirm lost to another tab", {}, "confirm", {}, { updates: [[]] }],
  ["cancel", {}, "cancel"],
  ["cancel with a shipment", { status: "confirmed", shipments: [shipment("assigned")] }, "cancel"],
  ["cancel a paid order is refused", { paymentStatus: "paid" }, "cancel"],
  ["cancel after a wallet payment is refused", {}, "cancel", {}, { selects: [[{ id: "wallet" }]] }],
  ["cancel a Tallaby Pay order asks for a refund", { paymentStatus: "paid" }, "cancel", {}, { openSales: 1 }],
  ["cancel a shipped Tallaby Pay order is refused", { ...out, paymentStatus: "paid" }, "cancel", {}, { openSales: 1 }],
  ["ship without a shipment", { status: "confirmed" }, "ship"],
  ["deliver", out, "deliver"],
  ["deliver seen in an old state", out, "deliver", {}, { shipmentError: new Error("Shipment was already updated. Refresh and try again.") }],
  ["deliver with a database error", out, "deliver", {}, { shipmentError: new Error("connection lost") }],
  ["fail needs a reason", out, "fail"],
  ["fail", out, "fail", { reason: "No answer" }],
  ["return to stock", out, "return", { restock: true }],
  ["return damaged", out, "return"],
  ["reopen a cancelled order", { status: "cancelled", shipments: [shipment("cancelled")] }, "reopen"],
  ["reopen with missing stock added", { status: "cancelled" }, "reopen", { addMissingStock: true }],
  ["reopen without enough stock lists the shortage", { status: "cancelled" }, "reopen", {}, { decrementError: new Error("short"), selects: [[], [shortLine]] }],
  ["cancel a delivered order", { status: "delivered", shipments: [shipment("delivered")] }, "cancel"],
  ["another seller's line makes it view-only", { orderItems: [line(), line({ id: "other", sellerId: OTHER })] }, "confirm"],
  ["a test order is view-only", { isTest: true }, "confirm"],
  ["a carrier moves its own order", { status: "confirmed", shipments: [shipment("pending", { externalId: "bosta" })] }, "ship"],
  ["an order waiting for its deposit can't ship", { depositStatus: "awaiting" }, "ship"],
  ["a foreign order", undefined, "confirm"],
  ["a locked seller", "blocked", "confirm"],
  ["a bad action", {}, "explode"],
];

describe("updateSellerOrder", () => {
  it.each(cases)("%s", async (_name, over, action, input, state) => {
    Object.assign(fake.state, state);
    fake.state.order = over && typeof over === "object" ? order(over) : over;
    expect(await act(action, input)).toMatchSnapshot();
  });
});

describe("restockReturnedOrder", () => {
  const restocks: [string, Record<string, unknown>, Partial<typeof fake.state>][] = [
    ["puts a return back once", { status: "returned" }, {}],
    ["already restocked", { status: "returned", metadata: { returnRestockedAt: "2026-01-01" } }, {}],
    ["pressed twice at once", { status: "returned" }, { updates: [[]] }],
    ["not a return", { status: "delivered" }, {}],
  ];
  it.each(restocks)("%s", async (_name, over, state) => {
    Object.assign(fake.state, state);
    fake.state.order = order(over);
    expect(await run(() => restockReturnedOrder({ orderId: ORDER }))).toMatchSnapshot();
  });
});

describe("a return put back in stock while its order is moved", () => {
  const stockCalls = (trace: unknown[]) =>
    trace.flatMap((e) => (e && typeof e === "object" ? Object.keys(e).filter((k) => k === "decrementStock" || k === "restoreStock") : []));

  it("reopening after the other tab restocked takes the stock again", async () => {
    fake.state.order = order({ status: "returned" });
    fake.state.metadataNow = { returnRestockedAt: "2026-12-03" };
    const { result, trace } = await act("reopen");
    expect(result).toEqual({ success: true });
    expect(stockCalls(trace)).toEqual(["decrementStock"]);
  });

  it("cancelling after the other tab restocked doesn't add it twice", async () => {
    fake.state.order = order({ status: "returned" });
    fake.state.metadataNow = { returnRestockedAt: "2026-12-03" };
    expect(stockCalls((await act("cancel")).trace)).toEqual([]);
  });

  it("restocking only claims an order that is still returned", async () => {
    fake.state.order = order({ status: "returned" });
    const { trace } = await run(() => restockReturnedOrder({ orderId: ORDER }));
    const claim = trace.find((e) => (e as { op?: string }).op === "update orders") as { where: { sql: string; params: unknown[] } };
    expect(claim.where.sql).toContain('"orders"."status" = $');
    expect(claim.where.params).toContain("returned");
  });
});

describe("bulkUpdateSellerOrders", () => {
  it("runs each order once and counts the skipped ones", async () => {
    // Two writes for the first order, then the second order's claim finds it already moved.
    fake.state.updates = [[{ id: "a" }], [{ id: "a" }], []];
    expect(await run(() => bulkUpdateSellerOrders({ orderIds: [ORDER, ORDER, OTHER], action: "confirm" }))).toMatchSnapshot();
  });

  it("never reopens a closed order or asks for refunds", async () => {
    fake.state.order = order({ status: "delivered" });
    expect(await run(() => bulkUpdateSellerOrders({ orderIds: [ORDER], action: "cancel" }))).toMatchSnapshot();
    fake.state.order = order({ paymentStatus: "paid" });
    fake.state.openSales = 1;
    expect(await run(() => bulkUpdateSellerOrders({ orderIds: [ORDER], action: "cancel" }))).toMatchSnapshot();
  });

  it("refuses bad input and a locked seller", async () => {
    expect(await run(() => bulkUpdateSellerOrders({ orderIds: [ORDER], action: "return" }))).toMatchSnapshot();
    fake.state.order = "blocked";
    expect(await run(() => bulkUpdateSellerOrders({ orderIds: [ORDER], action: "confirm" }))).toMatchSnapshot();
  });
});
