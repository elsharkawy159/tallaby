import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Orders › Delivery against a real database: the cash the courier collects, and that a delivery
 * still open is listed however many newer orders are finished.
 * Runs only when TEST_DATABASE_URL is set; never point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const at = vi.hoisted(() => ({ sellerId: "", storeId: "" }));
vi.mock("@/actions/auth", () => ({ getUser: async () => ({ user: { id: at.sellerId } }) }));
vi.mock("@/lib/auth/require-seller.server", () => ({ resolveSharedStore: async () => null, resolveSharedOrders: async () => null, isAccessError: () => false }));
vi.mock("@/lib/stores/current-store.server", () => ({ getSellerStores: async () => ({ stores: [{ id: at.storeId }], selected: { id: at.storeId } }) }));
vi.mock("@workspace/lib/billing/order-lock", () => ({ getOrderLock: async () => ({ ordersLocked: false }) }));
vi.mock("@workspace/db/supabase/service", () => ({ getServiceClient: () => ({}) }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: () => {} }));

describe.skipIf(!TEST_DATABASE_URL)("Delivery page (integration)", { timeout: 120_000 }, () => {
  const [sellerId, shopperId, storeId, productId] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const load = async () => ({ ...(await import("@workspace/db")), ...(await import("@/actions/shipping")) });

  async function order(number: string, over: { status?: string; total?: number; deposit?: number; depositStatus?: string; payment?: string; daysAgo?: number } = {}) {
    const { db, sql } = await load();
    const id = randomUUID();
    const total = over.total ?? 500;
    await db.execute(sql`
      INSERT INTO orders (id, order_number, user_id, store_id, subtotal, total_amount, status, payment_status, payment_method, deposit_amount, deposit_status, created_at)
      VALUES (${id}, ${number}, ${shopperId}, ${storeId}, ${total}, ${total}, ${over.status ?? "confirmed"}, ${over.payment ?? "pending"}, 'cash_on_delivery',
              ${over.deposit ?? null}, ${over.depositStatus ?? null}, now() - make_interval(days => ${over.daysAgo ?? 0}::int))`);
    await db.execute(sql`
      INSERT INTO order_items (order_id, product_id, seller_id, sku, product_name, price, quantity, subtotal, total, commission_amount, commission_rate, seller_earning, status)
      VALUES (${id}, ${productId}, ${sellerId}, 'SKU', 'Mug', ${total}, 1, ${total}, ${total}, 0, 0, ${total}, 'confirmed')`);
    return id;
  }

  const listed = async () => {
    const result = await (await load()).getShippingOverview(storeId);
    if (!result.success) throw new Error(result.error);
    return new Map(result.data!.orders.map((row) => [row.id, row]));
  };

  beforeAll(async () => {
    const { db, sql, products } = await load();
    Object.assign(at, { sellerId, storeId });
    for (const id of [sellerId, shopperId]) {
      await db.execute(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${id}, ${`qa-${id.slice(0, 8)}@example.test`}, 'authenticated', 'authenticated')`);
    }
    const sub = `dl-${sellerId.slice(0, 8)}`;
    await db.execute(sql`UPDATE users SET is_guest = false, role = 'seller' WHERE id = ${sellerId}`);
    await db.execute(sql`
      INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, status)
      VALUES (${sellerId}, ${sub}, ${sub}, ${sub}, ${sub}, 'dl@example.com', 'approved')`);
    await db.execute(sql`INSERT INTO stores (id, seller_id, name, subdomain) VALUES (${storeId}, ${sellerId}, ${`${sub}-2`}, ${`${sub}-2`})`);
    const [category] = [...(await db.execute(sql`SELECT id FROM categories LIMIT 1`))] as { id: string }[];
    await db.insert(products).values({ id: productId, sellerId, storeId, categoryId: category!.id, status: "active", quantity: "10", price: 100, images: [] });
  }, 120_000);

  afterAll(async () => {
    const { db, sql } = await load();
    await db.execute(sql`DELETE FROM orders WHERE user_id = ${shopperId}`);
    await db.execute(sql`DELETE FROM products WHERE seller_id = ${sellerId}`);
    await db.execute(sql`DELETE FROM stores WHERE seller_id = ${sellerId}`);
    await db.execute(sql`DELETE FROM sellers WHERE id = ${sellerId}`);
    for (const id of [sellerId, shopperId]) await db.execute(sql`DELETE FROM auth.users WHERE id = ${id}`);
  }, 120_000);

  it("asks the courier for the rest once the deposit is paid", async () => {
    const paid = await order("DL-1", { deposit: 100.5, depositStatus: "paid" });
    const reported = await order("DL-2", { deposit: 100, depositStatus: "reported" });
    const plain = await order("DL-3");
    const settled = await order("DL-4", { payment: "collected" });
    const rows = await listed();
    expect([paid, reported, plain, settled].map((id) => rows.get(id)?.codDue)).toEqual([399.5, 500, 500, 0]);
    // The order's own total doesn't change.
    expect(rows.get(paid)?.total).toBe(500);
  });

  it("keeps an old open delivery in the list after 300 newer finished orders", async () => {
    const { db, sql } = await load();
    const old = await order("DL-OLD", { daysAgo: 40 });
    await db.execute(sql`
      WITH added AS (
        INSERT INTO orders (order_number, user_id, store_id, subtotal, total_amount, status, payment_status, payment_method)
        SELECT 'DL-D' || n, ${shopperId}, ${storeId}, 10, 10, 'delivered', 'collected', 'cash_on_delivery' FROM generate_series(1, 300) n
        RETURNING id)
      INSERT INTO order_items (order_id, product_id, seller_id, sku, product_name, price, quantity, subtotal, total, commission_amount, commission_rate, seller_earning, status)
      SELECT id, ${productId}, ${sellerId}, 'SKU', 'Mug', 10, 1, 10, 10, 0, 0, 10, 'delivered' FROM added`);
    const rows = await listed();
    expect(rows.has(old)).toBe(true);
    expect(rows.size).toBe(300);
  });
});
