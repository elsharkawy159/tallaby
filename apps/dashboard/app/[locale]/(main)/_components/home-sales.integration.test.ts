import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Home's sales figures against a real database: an online order is a sale only once it is paid
 * (owner, 2026-12-25, the rule Admin counts by), in every card.
 * Runs only when TEST_DATABASE_URL is set; never point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const at = vi.hoisted(() => ({ sellerId: "", storeId: "" }));
vi.mock("@/lib/auth/session.server", () => ({ getSessionUser: async () => ({ id: at.sellerId }) }));
vi.mock("@/lib/stores/current-store.server", () => ({ getSellerStores: async () => ({ stores: [{ id: at.storeId }], selected: { id: at.storeId } }) }));
vi.mock("@/lib/stores/account-money.server", () => ({ loadAccountMoney: async () => ({ unit: { currency: "EGP" } }), loadStoreMoney: async () => ({}) }));
vi.mock("@/lib/analytics/home-traffic.server", () => ({ getHomeTraffic: async () => null }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ readRenderSwitch: async () => true, isSwitchOn: async () => true }));

describe.skipIf(!TEST_DATABASE_URL)("Home counts an online order once it is paid (integration)", { timeout: 120_000 }, () => {
  const [sellerId, payer, leaver, storeId] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const productId = randomUUID();
  const people = [sellerId, payer, leaver];
  const load = async () => ({ ...(await import("@workspace/db")), ...(await import("./home.queries")) });

  async function order(userId: string, total: number, status: string, payment: string) {
    const { db, sql } = await load();
    const id = randomUUID();
    await db.execute(sql`
      INSERT INTO orders (id, order_number, user_id, store_id, subtotal, total_amount, status, payment_status, payment_method)
      VALUES (${id}, ${`HS-${id.slice(0, 12)}`}, ${userId}, ${storeId}, ${total}, ${total}, ${status}, ${payment}, 'online_payment')`);
    await db.execute(sql`
      INSERT INTO order_items (order_id, product_id, seller_id, sku, product_name, price, quantity, subtotal, total, commission_amount, commission_rate, seller_earning, status)
      VALUES (${id}, ${productId}, ${sellerId}, 'SKU', 'Mug', ${total}, 1, ${total}, ${total}, 0, 0, ${total}, 'pending')`);
  }

  beforeAll(async () => {
    const { db, sql, products } = await load();
    Object.assign(at, { sellerId, storeId });
    for (const id of people) {
      await db.execute(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${id}, ${`qa-${id.slice(0, 8)}@example.test`}, 'authenticated', 'authenticated')`);
    }
    const sub = `hs-${sellerId.slice(0, 8)}`;
    await db.execute(sql`UPDATE users SET is_guest = false, role = 'seller' WHERE id = ${sellerId}`);
    await db.execute(sql`
      INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, status)
      VALUES (${sellerId}, ${sub}, ${sub}, ${sub}, ${sub}, 'hs@example.com', 'approved')`);
    await db.execute(sql`INSERT INTO stores (id, seller_id, name, subdomain) VALUES (${storeId}, ${sellerId}, ${`${sub}-2`}, ${`${sub}-2`})`);
    const [category] = [...(await db.execute(sql`SELECT id FROM categories LIMIT 1`))] as { id: string }[];
    await db.insert(products).values({ id: productId, sellerId, storeId, categoryId: category!.id, status: "active", quantity: "10", price: 100, images: [] });

    await order(payer, 100, "confirmed", "paid");
    // Paid, and not moved on yet.
    await order(payer, 40, "payment_processing", "paid");
    // Left the payment page, and a declined card.
    await order(leaver, 3000, "payment_processing", "pending");
    await order(leaver, 3000, "payment_processing", "failed");
  }, 120_000);

  afterAll(async () => {
    const { db, sql } = await load();
    await db.execute(sql`DELETE FROM orders WHERE user_id IN (${payer}, ${leaver})`);
    await db.execute(sql`DELETE FROM products WHERE seller_id = ${sellerId}`);
    await db.execute(sql`DELETE FROM stores WHERE seller_id = ${sellerId}`);
    await db.execute(sql`DELETE FROM sellers WHERE id = ${sellerId}`);
    for (const id of people) await db.execute(sql`DELETE FROM auth.users WHERE id = ${id}`);
  }, 120_000);

  it("in sales, orders, best products, the journey and new customers", async () => {
    const home = await load();
    for (const channel of ["all", storeId]) {
      expect(await home.getSalesOverview("7", channel)).toMatchObject({ revenue: 140, orders: 2, currencyOrders: 2 });
      expect(await home.getOrdersCount("7", channel)).toBe(2);
      expect(await home.getTopProducts("7", "ar", channel)).toMatchObject([{ productId, units: 2, revenue: 140 }]);
      expect(await home.getNewCustomers("7", channel)).toBe(1);
      expect(await home.getStoreFunnel("7", channel)).toMatchObject({ orders: 2 });
    }
  });
});
