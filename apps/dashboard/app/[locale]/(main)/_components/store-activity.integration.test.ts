import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Home › store activity against a real database: which checkouts, orders and
 * cross-sell lines count, on which Cairo day, and nothing from another seller.
 * Runs only when TEST_DATABASE_URL is set (it becomes DATABASE_URL for
 * @workspace/db); never point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("store activity (integration)", { timeout: 120_000 }, () => {
  const sellerId = randomUUID();
  const otherSellerId = randomUUID();
  const shopperId = randomUUID();
  const storeA = randomUUID();
  const storeB = randomUUID();
  const storeOther = randomUUID();
  const productId = randomUUID();
  const otherProductId = randomUUID();
  const offerId = randomUUID();
  const otherOfferId = randomUUID();
  const authUsers = [sellerId, otherSellerId, shopperId];

  // Cairo is UTC+2 in January, so 22:30 UTC on the 9th is already the 10th there.
  const PERIOD = { start: "2026-01-10", end: "2026-01-11" };
  const DAY_10 = "2026-01-09T22:30:00Z";
  const DAY_11 = "2026-01-11T12:00:00Z";
  const BEFORE = "2026-01-09T21:30:00Z";
  const AFTER = "2026-01-11T22:30:00Z";

  const load = async () => ({ ...(await import("@workspace/db")), ...(await import("./store-activity.query")) });

  type Owner = { storeId?: string; owner?: string; product?: string };

  async function order(at: string, over: Owner & { source?: string; test?: boolean; status?: string; crossSell?: boolean; unpaid?: boolean } = {}) {
    const { db, sql } = await load();
    const id = randomUUID();
    await db.execute(sql`
      INSERT INTO orders (id, order_number, user_id, store_id, subtotal, total_amount, order_source, is_test, status, created_at)
      VALUES (${id}, ${`SA-${id.slice(0, 12)}`}, ${shopperId}, ${over.storeId ?? storeA}, 100, 100, ${over.source ?? "storefront"}, ${over.test ?? false},
              ${over.unpaid ? "payment_processing" : "pending"}, ${at})
    `);
    await db.execute(sql`
      INSERT INTO order_items (order_id, product_id, seller_id, sku, product_name, price, quantity, subtotal, total, commission_amount, commission_rate,
                               seller_earning, status, metadata, created_at)
      VALUES (${id}, ${over.product ?? productId}, ${over.owner ?? sellerId}, 'SKU', 'Mug', 100, 1, 100, 100, 0, 0, 100, ${over.status ?? "pending"},
              ${over.crossSell ? JSON.stringify({ crossSell: { offerId, discountedUnits: 1 } }) : null}::jsonb, ${at})
    `);
    return id;
  }

  let leads = 0;
  async function lead(at: string, over: Owner & { orderId?: string } = {}) {
    const { db, sql } = await load();
    // A store keeps one open checkout per phone.
    leads += 1;
    await db.execute(sql`
      INSERT INTO store_checkout_leads (store_id, seller_id, full_name, phone, order_id, created_at)
      VALUES (${over.storeId ?? storeA}, ${over.owner ?? sellerId}, 'Shopper', ${`010${String(leads).padStart(8, "0")}`}, ${over.orderId ?? null}, ${at})
    `);
  }

  async function cart(at: string, lines: { crossSell?: boolean; saved?: boolean }[], over: Owner & { offer?: string } = {}) {
    const { db, sql } = await load();
    const id = randomUUID();
    await db.execute(sql`INSERT INTO carts (id, user_id, store_id, status, created_at) VALUES (${id}, ${shopperId}, ${over.storeId ?? storeA}, 'abandoned', ${at})`);
    for (const line of lines) {
      await db.execute(sql`
        INSERT INTO cart_items (cart_id, product_id, seller_id, quantity, price, saved_for_later, cross_sell_id, created_at)
        VALUES (${id}, ${over.product ?? productId}, ${over.owner ?? sellerId}, 1, 100, ${line.saved ?? false}, ${line.crossSell ? (over.offer ?? offerId) : null}, ${at})
      `);
    }
  }

  beforeAll(async () => {
    const { db, sql, products } = await load();
    for (const id of authUsers) {
      await db.execute(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${id}, ${`qa-${id.slice(0, 8)}@example.test`}, 'authenticated', 'authenticated')`);
    }
    for (const id of [sellerId, otherSellerId]) {
      const sub = `sa-${id.slice(0, 8)}`;
      await db.execute(sql`UPDATE users SET is_guest = false, role = 'seller' WHERE id = ${id}`);
      await db.execute(sql`
        INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, status)
        VALUES (${id}, ${sub}, ${sub}, ${sub}, ${sub}, 'sa@example.com', 'approved')
      `);
    }
    for (const [id, owner] of [[storeA, sellerId], [storeB, sellerId], [storeOther, otherSellerId]] as const) {
      await db.execute(sql`INSERT INTO stores (id, seller_id, name, subdomain) VALUES (${id}, ${owner}, ${`sa-${id.slice(0, 8)}`}, ${`sa-${id.slice(0, 8)}`})`);
    }
    const [category] = [...(await db.execute(sql`SELECT id FROM categories LIMIT 1`))] as { id: string }[];
    for (const [id, owner, store, offer] of [[productId, sellerId, storeA, offerId], [otherProductId, otherSellerId, storeOther, otherOfferId]] as const) {
      const offered = randomUUID();
      for (const product of [id, offered]) {
        await db.insert(products).values({ id: product, sellerId: owner, categoryId: category!.id, status: "active", quantity: "1000", price: 100, images: [] });
      }
      await db.execute(sql`
        INSERT INTO product_cross_sells (id, seller_id, store_id, product_id, offer_product_id, discount_type, discount_value)
        VALUES (${offer}, ${owner}, ${store}, ${id}, ${offered}, 'percent', 10)
      `);
    }

    // Store A, 10 January: one website order, one checkout not completed.
    const placed = await order(DAY_10);
    await lead(DAY_10);
    // A checkout that became an order is the order, not a second checkout.
    await lead(DAY_10, { orderId: placed });
    // 11 January: a cancelled order still started a checkout, and a cross-sell was ordered.
    await order(DAY_11, { status: "cancelled" });
    await order(DAY_11, { crossSell: true });
    // A card payment never finished: a checkout, not an order.
    await order(DAY_11, { unpaid: true });
    // One cart with two offers, one with an ordinary line and one kept for later.
    await cart(DAY_11, [{ crossSell: true }, { crossSell: true }]);
    await cart(DAY_11, [{}, { crossSell: true, saved: true }]);
    // Never checkouts on the website.
    await order(DAY_11, { source: "manual" });
    await order(DAY_11, { source: "external" });
    await order(DAY_11, { test: true, crossSell: true });
    // Outside the period, by an hour each side.
    await order(BEFORE);
    await lead(BEFORE);
    await order(AFTER);
    await lead(AFTER);
    await cart(AFTER, [{ crossSell: true }]);
    // Another store of the seller, and another seller.
    await lead(DAY_10, { storeId: storeB });
    const foreign = { storeId: storeOther, owner: otherSellerId, product: otherProductId };
    await order(DAY_10, { ...foreign, crossSell: true });
    await lead(DAY_10, foreign);
    await cart(DAY_10, [{ crossSell: true }], { ...foreign, offer: otherOfferId });
  }, 120_000);

  afterAll(async () => {
    const { db, sql } = await load();
    await db.execute(sql`DELETE FROM orders WHERE user_id = ${shopperId}`);
    for (const id of authUsers) await db.execute(sql`DELETE FROM auth.users WHERE id = ${id}`);
    const [left] = [...(await db.execute(sql`SELECT count(*)::int AS n FROM stores WHERE id IN (${storeA}, ${storeB}, ${storeOther})`))] as { n: number }[];
    expect(left!.n).toBe(0);
  }, 120_000);

  it("counts website checkouts and cross-sells once, on their Cairo day", async () => {
    const { loadStoreActivity } = await load();
    expect(await loadStoreActivity(sellerId, [storeA], PERIOD)).toEqual({
      checkouts: 5,
      missed: 1,
      crossSells: 3,
      crossSellCarts: 2,
      days: [
        { day: "2026-01-10", checkouts: 2, orders: 1 },
        // Manual and external orders are sales, so the conversion card counts them; they never started a checkout.
        { day: "2026-01-11", checkouts: 3, orders: 3 },
      ],
    });
  });

  it("adds up the seller's own stores", async () => {
    const { loadStoreActivity } = await load();
    expect(await loadStoreActivity(sellerId, [storeA, storeB], PERIOD)).toMatchObject({ checkouts: 6, missed: 2 });
  });

  it("counts nothing for another seller's store, or for no store", async () => {
    const { EMPTY_STORE_ACTIVITY, loadStoreActivity } = await load();
    expect(await loadStoreActivity(sellerId, [storeOther], PERIOD)).toEqual(EMPTY_STORE_ACTIVITY);
    expect(await loadStoreActivity(otherSellerId, [storeA], PERIOD)).toEqual(EMPTY_STORE_ACTIVITY);
    expect(await loadStoreActivity(sellerId, [], PERIOD)).toEqual(EMPTY_STORE_ACTIVITY);
  });
});
