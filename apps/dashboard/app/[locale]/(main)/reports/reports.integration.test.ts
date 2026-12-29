import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Reports against a real database (F-197, 0235): the numbers of one store, the period before it, and
 * expenses that no other seller or store can read, change or count.
 * Runs only when TEST_DATABASE_URL is set; never point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

vi.mock("@workspace/cache", async (original) => ({
  ...(await original<typeof import("@workspace/cache")>()),
  createCachedQuery: ({ query }: { query: (...args: unknown[]) => unknown }) => query,
}));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: async () => true }));
vi.mock("../_components/home.queries", () => ({ productImageUrl: (src: unknown) => src ?? null }));

describe.skipIf(!TEST_DATABASE_URL)("Reports (integration)", { timeout: 120_000 }, () => {
  const seller = randomUUID();
  const other = randomUUID();
  const shopper = randomUUID();
  const storeA = randomUUID();
  const storeB = randomUUID();
  const storeOther = randomUUID();
  const PERIOD = { start: "2026-01-10", end: "2026-01-12", days: 3 };
  const mug = randomUUID();
  const cup = randomUUID();
  const never = randomUUID();

  const load = async () => ({
    ...(await import("@workspace/db")),
    ...(await import("./reports.server")),
    ...(await import("../stores/[storeId]/reports/expenses/expenses.query")),
    ...(await import("../_components/net-profit.query")),
  });

  type Line = { product?: string; total: number; quantity?: number; status?: string };
  async function order(at: string, lines: Line[], over: { store?: string; seller?: string; source?: string; metadata?: object; status?: string; test?: boolean; currency?: string } = {}) {
    const { db, sql } = await load();
    const id = randomUUID();
    await db.execute(sql`
      INSERT INTO orders (id, order_number, user_id, store_id, subtotal, total_amount, order_source, is_test, currency, status, payment_status, payment_method, metadata, created_at)
      VALUES (${id}, ${`RP-${id.slice(0, 12)}`}, ${shopper}, ${over.store ?? storeA}, 100, 100, ${over.source ?? "storefront"}, ${over.test ?? false}, ${over.currency ?? "EGP"},
              ${over.status ?? "pending"}, 'pending', 'cod', ${JSON.stringify(over.metadata ?? {})}::jsonb, ${at})
    `);
    for (const line of lines) {
      await db.execute(sql`
        INSERT INTO order_items (order_id, product_id, seller_id, sku, product_name, price, quantity, subtotal, total, commission_amount, commission_rate, seller_earning, status, currency, created_at)
        VALUES (${id}, ${line.product ?? mug}, ${over.seller ?? seller}, 'SKU', 'Mug', 100, ${line.quantity ?? 1}, ${line.total}, ${line.total}, 0, 0, ${line.total}, ${line.status ?? "pending"}, ${over.currency ?? "EGP"}, ${at})
      `);
    }
  }

  beforeAll(async () => {
    const { db, sql, products } = await load();
    for (const id of [seller, other, shopper]) {
      await db.execute(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${id}, ${`rp-${id.slice(0, 8)}@example.test`}, 'authenticated', 'authenticated')`);
    }
    for (const id of [seller, other]) {
      const sub = `rp-${id.slice(0, 8)}`;
      await db.execute(sql`UPDATE users SET is_guest = false, role = 'seller' WHERE id = ${id}`);
      await db.execute(sql`INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, status) VALUES (${id}, ${sub}, ${sub}, ${sub}, ${sub}, 'rp@example.com', 'approved')`);
    }
    for (const [id, owner] of [[storeA, seller], [storeB, seller], [storeOther, other]] as const) {
      await db.execute(sql`INSERT INTO stores (id, seller_id, name, subdomain) VALUES (${id}, ${owner}, 'RP', ${`rp-${id.slice(0, 8)}`})`);
    }
    const [category] = [...(await db.execute(sql`SELECT id FROM categories LIMIT 1`))] as { id: string }[];
    for (const id of [mug, cup, never]) {
      await db.insert(products).values({ id, sellerId: seller, storeId: storeA, categoryId: category!.id, status: "active", quantity: "10", price: { list: 100, final: 100, base: 100 }, images: [] });
    }

    // 22:30 UTC on the 9th is already the 10th in Cairo; 21:30 UTC on the 12th is still the 12th.
    await order("2026-01-09T22:30:00Z", [{ total: 100, quantity: 2 }, { product: cup, total: 50.5 }], { metadata: { utm: { source: "instagram", medium: "social" } } });
    await order("2026-01-12T21:30:00Z", [{ total: 60 }], { metadata: { utm: { source: null, clickIds: ["gclid"] } } });
    await order("2026-01-11T12:00:00Z", [{ total: 40 }], { source: "manual", metadata: { manualOrder: { cameFrom: "phone" } } });
    // The period before.
    await order("2026-01-07T12:00:00Z", [{ total: 30 }]);
    // Never counted: cancelled, test, unpaid card, another currency, after the period, another store or seller.
    await order("2026-01-11T12:00:00Z", [{ total: 999, status: "cancelled" }]);
    await order("2026-01-11T12:00:00Z", [{ total: 999 }], { test: true });
    await order("2026-01-11T12:00:00Z", [{ total: 999 }], { status: "payment_processing" });
    await order("2026-01-11T12:00:00Z", [{ total: 999 }], { currency: "SAR" });
    await order("2026-01-12T22:30:00Z", [{ total: 999 }]);
    await order("2026-01-11T12:00:00Z", [{ total: 999 }], { store: storeB });
    await order("2026-01-11T12:00:00Z", [{ total: 999 }], { store: storeOther, seller: other });
  }, 120_000);

  afterAll(async () => {
    const { db, sql } = await load();
    await db.execute(sql`DELETE FROM orders WHERE user_id = ${shopper}`);
    for (const id of [seller, other]) {
      await db.execute(sql`DELETE FROM products WHERE seller_id = ${id}`);
      await db.execute(sql`DELETE FROM stores WHERE seller_id = ${id}`);
      await db.execute(sql`DELETE FROM sellers WHERE id = ${id}`);
    }
    const [left] = [...(await db.execute(sql`SELECT count(*)::int AS n FROM store_expenses WHERE seller_id IN (${seller}, ${other})`))] as { n: number }[];
    for (const id of [seller, other, shopper]) {
      await db.execute(sql`DELETE FROM users WHERE id = ${id}`);
      await db.execute(sql`DELETE FROM auth.users WHERE id = ${id}`);
    }
    // Deleting a store takes its expenses with it.
    expect(left!.n).toBe(0);
  });

  it("adds up a store's days, and the period before", async () => {
    const sales = await (await load()).getDailySales(seller, storeA, PERIOD, "EGP");
    expect(sales).toEqual({
      days: [
        { day: "2026-01-10", revenuePiastres: 15_050, orders: 1, webOrders: 1, units: 3 },
        { day: "2026-01-11", revenuePiastres: 4_000, orders: 1, webOrders: 0, units: 1 },
        { day: "2026-01-12", revenuePiastres: 6_000, orders: 1, webOrders: 1, units: 1 },
      ],
      previousDays: [{ day: "2026-01-07", revenuePiastres: 3_000, orders: 1, webOrders: 1, units: 1 }],
      totals: { revenuePiastres: 25_050, orders: 3, webOrders: 2, units: 5 },
      previousTotals: { revenuePiastres: 3_000, orders: 1, webOrders: 1, units: 1 },
    });
  });

  it("gives another seller nothing for this store", async () => {
    const m = await load();
    expect((await m.getDailySales(other, storeA, PERIOD, "EGP"))!.totals.orders).toBe(0);
    expect(await m.getSalesByChannel(other, storeA, PERIOD, "EGP")).toEqual([]);
    expect((await m.getStoreReport(other, storeA, PERIOD, "EGP"))!.governorates).toEqual([]);
    for (const view of ["best", "weakest"] as const) {
      expect((await m.getProductsReport(other, storeA, PERIOD, "EGP", { locale: "ar", view, sort: "sales", page: 1 }))!.total).toBe(0);
    }
    expect(await m.getProductCounts(other, storeA, PERIOD, "EGP")).toEqual({ sold: 0, unsold: 0 });
  });

  it("splits the same sales by channel and by payment method", async () => {
    const m = await load();
    const { channelRows } = await import("./report-channels.lib");
    const rows = channelRows((await m.getSalesByChannel(seller, storeA, PERIOD, "EGP"))!);
    expect(rows.map((r) => [r.channel, r.revenuePiastres])).toEqual([["social", 15_050], ["ads", 6_000], ["manual", 4_000]]);
    expect(rows[2]!.details[0]).toMatchObject({ label: "phone" });
    const report = await m.getStoreReport(seller, storeA, PERIOD, "EGP");
    expect(report!.paymentMethods).toEqual([{ method: "cod", orders: 3, revenuePiastres: 25_050 }]);
  });

  it("lists products both ways, and falls back to the first page past the end", async () => {
    const m = await load();
    const list = (view: "best" | "weakest", page = 1) => m.getProductsReport(seller, storeA, PERIOD, "EGP", { locale: "en", view, sort: "sales", page });
    const best = await list("best");
    expect(best!.rows.map((p) => [p.productId, p.revenuePiastres, p.units, p.orders])).toEqual([[mug, 20_000, 4, 3], [cup, 5_050, 1, 1]]);
    expect(await list("best", 9)).toEqual(best);
    expect((await list("weakest"))!.rows.map((p) => p.productId)).toEqual([never, cup, mug]);
    expect(await m.getProductCounts(seller, storeA, PERIOD, "EGP")).toEqual({ sold: 2, unsold: 1 });
  });

  it("keeps expenses inside their store, and counts them by type, month and currency", async () => {
    const m = await load();
    const ref = { sellerId: seller, storeId: storeA };
    const input = { amount: 100.25, spentOn: "2026-01-11", category: "ads" as const, note: "Boost" };
    expect(await m.addExpense(ref, input, "EGP")).toBe(true);
    expect(await m.addExpense(ref, { ...input, amount: 50, spentOn: "2026-01-12", category: "rent", note: null }, "EGP")).toBe(true);
    expect(await m.addExpense(ref, { ...input, amount: 7 }, "SAR")).toBe(true);
    expect(await m.addExpense(ref, { ...input, amount: 20, spentOn: "2025-12-31" }, "EGP")).toBe(true);
    expect(await m.addExpense({ sellerId: seller, storeId: storeB }, { ...input, amount: 10 }, "EGP")).toBe(true);
    // Another seller can't put one in this store.
    expect(await m.addExpense({ sellerId: other, storeId: storeA }, input, "EGP")).toBe(false);

    const list = await m.listExpenses(ref, PERIOD, 1);
    expect(list.total).toBe(3);
    expect(list.rows[0]).toMatchObject({ amount: 50, category: "rent", spentOn: "2026-01-12", note: null });
    expect(await m.expensesByCategory(ref, PERIOD, "EGP")).toEqual([{ category: "ads", piastres: 10_025 }, { category: "rent", piastres: 5_000 }]);
    expect(await m.sumExpenses({ sellerId: seller, storeId: storeA }, PERIOD, "EGP")).toBe(15_025);
    expect(await m.sumExpenses({ sellerId: seller, storeId: null }, PERIOD, "EGP")).toBe(16_025);
    expect(await m.sumExpenses({ sellerId: other, storeId: storeA }, PERIOD, "EGP")).toBe(0);
    const months = await m.monthlyExpenses(ref, "EGP", "2026-01-31");
    expect(months.map((x) => x.month)).toEqual(["2026-01", "2025-12", "2025-11", "2025-10", "2025-09", "2025-08"]);
    expect(months.slice(0, 3).map((x) => x.piastres)).toEqual([15_025, 2_000, 0]);

    const id = list.rows[0]!.id;
    for (const wrong of [{ sellerId: other, storeId: storeA }, { sellerId: seller, storeId: storeB }]) {
      expect(await m.updateExpense(wrong, id, input)).toBe(false);
      expect(await m.deleteExpense(wrong, id)).toBe(false);
    }
    expect(await m.updateExpense(ref, id, { ...input, amount: 60 })).toBe(true);
    expect(await m.sumExpenses({ sellerId: seller, storeId: storeA }, PERIOD, "EGP")).toBe(16_025);
    expect(await m.deleteExpense(ref, id)).toBe(true);
    expect((await m.listExpenses(ref, PERIOD, 9)).total).toBe(2);
  });

  it("breaks net profit down to the same sales", async () => {
    const m = await load();
    const { profitBreakdown } = await import("./report-profit.lib");
    await m.db.execute(m.sql`INSERT INTO product_costs (product_id, cost, currency, effective_from) VALUES (${mug}, 10, 'EGP', '2026-01-01')`);
    const p = profitBreakdown(await m.loadNetProfit(seller, storeA, PERIOD, "EGP"), 1_000);
    expect(p).toMatchObject({ sales: 25_050, uncosted: 5_050, costs: 4_000, expenses: 1_000, net: 15_000, missingProducts: 1, known: true });
  });

  it("hides the table from shoppers and signed-in users (RLS, no policy)", async () => {
    const { db, sql } = await load();
    const [table] = [...(await db.execute(sql`SELECT relrowsecurity AS rls, (SELECT count(*)::int FROM pg_policies WHERE tablename = 'store_expenses') AS policies FROM pg_class WHERE relname = 'store_expenses'`))];
    expect(table).toEqual({ rls: true, policies: 0 });
  });
});
