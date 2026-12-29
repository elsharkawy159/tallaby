import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Product cost and Home › net profit against a real database (0224): which cost an order takes, what
 * counts, and that neither another seller nor a shopper can read or change a cost.
 * Runs only when TEST_DATABASE_URL is set (it becomes DATABASE_URL for @workspace/db); never point
 * it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("product cost and net profit (integration)", { timeout: 120_000 }, () => {
  const sellerId = randomUUID();
  const otherSellerId = randomUUID();
  const shopperId = randomUUID();
  const storeA = randomUUID();
  const storeB = randomUUID();
  const storeOther = randomUUID();
  const authUsers = [sellerId, otherSellerId, shopperId];

  // Cairo is UTC+2 in January, so 22:30 UTC on the 9th is already the 10th there.
  const PERIOD = { start: "2026-01-10", end: "2026-01-12" };
  const DAY_10 = "2026-01-09T22:30:00Z";
  const DAY_11 = "2026-01-11T12:00:00Z";
  const DAY_12 = "2026-01-12T12:00:00Z";

  const load = async () => ({
    ...(await import("@workspace/db")),
    ...(await import("./net-profit.query")),
    ...(await import("../stores/[storeId]/products/cost/product-cost.query")),
  });

  async function product(owner = sellerId, store = storeA) {
    const { db, sql, products } = await load();
    const id = randomUUID();
    const [category] = [...(await db.execute(sql`SELECT id FROM categories LIMIT 1`))] as { id: string }[];
    await db.insert(products).values({ id, sellerId: owner, storeId: store, categoryId: category!.id, status: "active", quantity: "10", price: { list: 100, final: 100, base: 100 }, images: [] });
    return id;
  }

  async function order(
    at: string,
    lines: { product: string; total: number; quantity?: number; status?: string; refunded?: boolean; seller?: string }[],
    over: { store?: string | null; test?: boolean; currency?: string; status?: string; payment?: string } = {},
  ) {
    const { db, sql } = await load();
    const id = randomUUID();
    const currency = over.currency ?? "EGP";
    await db.execute(sql`
      INSERT INTO orders (id, order_number, user_id, store_id, subtotal, total_amount, order_source, is_test, currency, status, payment_status, created_at)
      VALUES (${id}, ${`NP-${id.slice(0, 12)}`}, ${shopperId}, ${over.store === undefined ? storeA : over.store}, 100, 100, 'storefront', ${over.test ?? false}, ${currency},
              ${over.status ?? "pending"}, ${over.payment ?? "pending"}, ${at})
    `);
    for (const line of lines) {
      await db.execute(sql`
        INSERT INTO order_items (order_id, product_id, seller_id, sku, product_name, price, quantity, subtotal, total, commission_amount, commission_rate,
                                 seller_earning, status, is_refunded, currency, created_at)
        VALUES (${id}, ${line.product}, ${line.seller ?? sellerId}, 'SKU', 'Mug', 100, ${line.quantity ?? 1}, ${line.total}, ${line.total}, 0, 0,
                ${line.total}, ${line.status ?? "pending"}, ${line.refunded ?? false}, ${currency}, ${at})
      `);
    }
  }

  async function setCost(productId: string, cost: number | null, day: string, over: { currency?: string; seller?: string; store?: string } = {}) {
    const { sql, writeProductCost, products } = await load();
    const inStore = sql`${products.storeId} = ${over.store ?? storeA}::uuid`;
    return writeProductCost({ sellerId: over.seller ?? sellerId, productId, inStore }, { cost, currency: over.currency ?? "EGP", day });
  }

  async function costRows(productId: string) {
    const { db, sql } = await load();
    return [...(await db.execute(sql`SELECT effective_from::text AS day, cost::float8 AS cost, currency FROM product_costs WHERE product_id = ${productId} ORDER BY 1`))];
  }

  /** The seller's net profit; each test starts by clearing the orders before it. */
  async function profit(channel = "all", currency = "EGP", seller = sellerId, period = PERIOD) {
    return (await load()).loadNetProfit(seller, channel, period, currency);
  }

  async function clearOrders() {
    const { db, sql } = await load();
    await db.execute(sql`DELETE FROM orders WHERE user_id = ${shopperId}`);
  }

  beforeAll(async () => {
    const { db, sql } = await load();
    for (const id of authUsers) {
      await db.execute(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${id}, ${`qa-${id.slice(0, 8)}@example.test`}, 'authenticated', 'authenticated')`);
    }
    for (const id of [sellerId, otherSellerId]) {
      const sub = `np-${id.slice(0, 8)}`;
      await db.execute(sql`UPDATE users SET is_guest = false, role = 'seller' WHERE id = ${id}`);
      await db.execute(sql`
        INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, status)
        VALUES (${id}, ${sub}, ${sub}, ${sub}, ${sub}, 'np@example.com', 'approved')
      `);
    }
    for (const [id, owner] of [[storeA, sellerId], [storeB, sellerId], [storeOther, otherSellerId]] as const) {
      await db.execute(sql`INSERT INTO stores (id, seller_id, name, subdomain) VALUES (${id}, ${owner}, ${`np-${id.slice(0, 8)}`}, ${`np-${id.slice(0, 8)}`})`);
    }
  }, 120_000);

  afterAll(async () => {
    const { db, sql } = await load();
    await clearOrders();
    for (const id of [sellerId, otherSellerId]) {
      await db.execute(sql`DELETE FROM products WHERE seller_id = ${id}`);
      await db.execute(sql`DELETE FROM stores WHERE seller_id = ${id}`);
      await db.execute(sql`DELETE FROM sellers WHERE id = ${id}`);
    }
    for (const id of authUsers) {
      await db.execute(sql`DELETE FROM users WHERE id = ${id}`);
      await db.execute(sql`DELETE FROM auth.users WHERE id = ${id}`);
    }
    const [left] = [...(await db.execute(sql`
      SELECT (SELECT count(*)::int FROM sellers WHERE id IN (${sellerId}, ${otherSellerId}))
           + (SELECT count(*)::int FROM product_costs pc WHERE NOT EXISTS (SELECT 1 FROM products p WHERE p.id = pc.product_id)) AS n
    `))] as { n: number }[];
    expect(left!.n).toBe(0);
  }, 120_000);

  it("takes each order's cost from its own day, and the first cost for older orders", async () => {
    await clearOrders();
    const mug = await product();
    await setCost(mug, 30, "2026-01-11");
    await setCost(mug, 50, "2026-01-12");
    await order(DAY_10, [{ product: mug, total: 100 }]);
    await order(DAY_11, [{ product: mug, total: 180, quantity: 2 }]);
    await order(DAY_12, [{ product: mug, total: 100 }]);
    // 100-30, 180-2×30, 100-50
    expect(await profit()).toMatchObject({ profit: 240, counted: 3, missingProducts: 0 });
    expect(await profit("all", "EGP", sellerId, { start: "2026-01-10", end: "2026-01-10" })).toMatchObject({ profit: 70, counted: 1, missingProducts: 0 });
  });

  it("can be a loss, takes a cost of 0, and keeps piastres exact", async () => {
    await clearOrders();
    const [loss, free, gift] = [await product(), await product(), await product()];
    await setCost(loss, 100.1, "2026-01-01");
    await setCost(free, 0, "2026-01-01");
    await setCost(gift, 20.25, "2026-01-01");
    await order(DAY_11, [{ product: loss, total: 50.3, quantity: 3 }, { product: free, total: 10 }, { product: gift, total: 0 }]);
    // 50.3 - 300.3 + 10 - 20.25: a free gift still costs the seller.
    expect(await profit()).toMatchObject({ profit: -260.25, counted: 3, missingProducts: 0 });
  });

  it("leaves out products with no cost and says how many", async () => {
    await clearOrders();
    const [priced, never, emptied] = [await product(), await product(), await product()];
    await setCost(priced, 40, "2026-01-01");
    await setCost(emptied, 40, "2026-01-01");
    await setCost(emptied, null, "2026-01-11");
    await order(DAY_11, [{ product: priced, total: 100 }, { product: never, total: 500 }, { product: never, total: 500 }, { product: emptied, total: 500 }]);
    expect(await profit()).toMatchObject({ profit: 60, counted: 1, missingProducts: 2 });
  });

  it("closes the gap once an emptied cost is entered again", async () => {
    await clearOrders();
    const [back, late] = [await product(), await product()];
    // Emptied by mistake on the 11th, entered again on the 12th.
    await setCost(back, 30, "2026-01-01");
    await setCost(back, null, "2026-01-11");
    await setCost(back, 50, "2026-01-12");
    // Typed and emptied on the first day, so its first real cost is the 12th's.
    await setCost(late, 5000, "2026-01-10");
    await setCost(late, null, "2026-01-10");
    await setCost(late, 20, "2026-01-12");
    await order(DAY_11, [{ product: back, total: 100 }, { product: late, total: 100 }]);
    // 100-30 (the cost before the gap) + 100-20 (the first cost)
    expect(await profit()).toMatchObject({ profit: 150, counted: 2, missingProducts: 0 });
  });

  it("counts the orders the Sales card counts, by store and currency", async () => {
    await clearOrders();
    const mug = await product();
    await setCost(mug, 10, "2026-01-01");
    await order(DAY_11, [{ product: mug, total: 100 }]);
    await order(DAY_11, [{ product: mug, total: 200 }], { store: storeB });
    await order(DAY_11, [{ product: mug, total: 400 }], { store: null });
    for (const status of ["cancelled", "refunded", "returned"]) await order(DAY_11, [{ product: mug, total: 9000, status }]);
    await order(DAY_11, [{ product: mug, total: 9000, refunded: true }]);
    await order(DAY_11, [{ product: mug, total: 9000 }], { test: true });
    // The shopper chose to pay by card and left the payment page.
    await order(DAY_11, [{ product: mug, total: 9000 }], { status: "payment_processing" });
    await order("2026-01-09T21:30:00Z", [{ product: mug, total: 9000 }]);
    await order("2026-01-12T22:30:00Z", [{ product: mug, total: 9000 }]);
    // The cost is in EGP: it can't be taken off a sale in riyals.
    await order(DAY_11, [{ product: mug, total: 50 }], { currency: "SAR" });

    expect((await profit()).profit).toBe(670);
    expect((await profit(storeA)).profit).toBe(90);
    expect((await profit(storeB)).profit).toBe(190);
    expect((await profit("marketplace")).profit).toBe(390);
    expect(await profit("all", "SAR")).toMatchObject({ profit: 0, counted: 0, missingProducts: 1 });
  });

  it("keeps one row a day, and writes nothing when the cost is the same", async () => {
    const { sql, products, readProductCost } = await load();
    const mug = await product();
    const read = (currency = "EGP") => readProductCost({ sellerId, productId: mug, inStore: sql`${products.storeId} = ${storeA}::uuid` }, currency);

    expect(await setCost(mug, null, "2026-01-01")).toBe(true);
    expect(await costRows(mug)).toEqual([]);
    expect(await read()).toBeNull();

    await setCost(mug, 5000, "2026-01-01");
    await setCost(mug, 50, "2026-01-01");
    await setCost(mug, 50, "2026-01-05");
    expect(await costRows(mug)).toEqual([{ day: "2026-01-01", cost: 50, currency: "EGP" }]);
    expect(await read()).toBe(50);

    // The store changed its currency: the old cost isn't shown as riyals, and the same number is a new cost.
    expect(await read("SAR")).toBeNull();
    await setCost(mug, 50, "2026-01-06", { currency: "SAR" });
    expect(await read("SAR")).toBe(50);
    await setCost(mug, null, "2026-01-07", { currency: "SAR" });
    expect(await read("SAR")).toBeNull();
    expect(await costRows(mug)).toHaveLength(3);
  });

  it("keeps a cost to its own seller and store", async () => {
    await clearOrders();
    const { sql, products, readProductCost } = await load();
    const mug = await product();
    await setCost(mug, 40, "2026-01-01");
    await order(DAY_11, [{ product: mug, total: 100 }]);

    expect(await setCost(mug, 1, "2026-01-02", { seller: otherSellerId, store: storeOther })).toBe(false);
    expect(await setCost(mug, 1, "2026-01-02", { seller: otherSellerId })).toBe(false);
    expect(await setCost(mug, 1, "2026-01-02", { store: storeB })).toBe(false);
    expect(await costRows(mug)).toEqual([{ day: "2026-01-01", cost: 40, currency: "EGP" }]);
    expect(await readProductCost({ sellerId: otherSellerId, productId: mug, inStore: sql`${products.storeId} = ${storeA}::uuid` }, "EGP")).toBeNull();
    expect(await profit("all", "EGP", otherSellerId)).toMatchObject({ profit: 0, counted: 0, missingProducts: 0 });
    expect(await profit(storeA, "EGP", otherSellerId)).toMatchObject({ profit: 0, counted: 0, missingProducts: 0 });
  });

  it("is hidden from shoppers and signed-in users of the public API", async () => {
    const { db, sql } = await load();
    const mug = await product();
    await setCost(mug, 40, "2026-01-01");
    for (const role of ["anon", "authenticated"]) {
      await db.transaction(async (tx) => {
        await tx.execute(sql.raw(`SET LOCAL ROLE ${role}`));
        const [seen] = [...(await tx.execute(sql`SELECT count(*)::int AS n FROM product_costs`))] as { n: number }[];
        expect(seen!.n).toBe(0);
      });
      await expect(
        db.transaction(async (tx) => {
          await tx.execute(sql.raw(`SET LOCAL ROLE ${role}`));
          await tx.execute(sql`INSERT INTO product_costs (product_id, effective_from, cost, currency) VALUES (${mug}, '2026-01-02', 1, 'EGP')`);
        }),
      ).rejects.toThrow();
    }
    expect(await costRows(mug)).toHaveLength(1);
  });

  it("goes when the product goes", async () => {
    const { db, sql } = await load();
    const mug = await product();
    await setCost(mug, 40, "2026-01-01");
    await db.execute(sql`DELETE FROM products WHERE id = ${mug}`);
    expect(await costRows(mug)).toEqual([]);
  });
});
