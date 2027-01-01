import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * The products a seller can hide from Tallaby Chat (F-206b), against a real database.
 * Runs only when TEST_DATABASE_URL is set; never point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("the products to hide (integration)", { timeout: 60_000 }, () => {
  const [mine, other] = [randomUUID(), randomUUID()].map((sellerId) => ({ sellerId, storeId: randomUUID(), productId: randomUUID() }));
  const stores = [mine!, other!];
  const load = async () => ({ ...(await import("@workspace/db")), ...(await import("./chat-products.data")) });

  beforeAll(async () => {
    const { db, sql, products, productTranslations } = await load();
    const [category] = [...(await db.execute(sql`SELECT id FROM categories LIMIT 1`))] as { id: string }[];
    for (const { sellerId, storeId, productId } of stores) {
      const tag = sellerId.slice(0, 8);
      await db.execute(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${sellerId}, ${`qa-${tag}@example.test`}, 'authenticated', 'authenticated')`);
      await db.execute(sql`INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, status) VALUES (${sellerId}, ${tag}, ${tag}, ${`qa-${tag}`}, ${`qa-${tag}`}, 'qa@example.test', 'approved')`);
      await db.execute(sql`INSERT INTO stores (id, seller_id, name, subdomain) VALUES (${storeId}, ${sellerId}, ${tag}, ${`qa-${tag}-2`})`);
      await db.insert(products).values({ id: productId, sellerId, storeId, categoryId: category!.id, status: "active", quantity: "10", price: 100, images: [] });
      await db.insert(productTranslations).values([
        { productId, locale: "ar", title: "شمعة 100%", slug: `ar-${tag}` },
        { productId, locale: "en", title: "Candle 100%", slug: `en-${tag}` },
      ]);
    }
  });

  afterAll(async () => {
    const { db, sql } = await load();
    for (const { sellerId } of stores) {
      await db.execute(sql`DELETE FROM products WHERE seller_id = ${sellerId}`);
      await db.execute(sql`DELETE FROM stores WHERE seller_id = ${sellerId}`);
      await db.execute(sql`DELETE FROM sellers WHERE id = ${sellerId}`);
      await db.execute(sql`DELETE FROM auth.users WHERE id = ${sellerId}`);
    }
  });

  const scope = () => ({ accountId: mine!.sellerId, siteId: mine!.storeId });

  it("are this store's own, named in the seller's language", async () => {
    const { chatProductOptions } = await load();
    const both = stores.map(({ productId }) => productId);
    expect(await chatProductOptions(scope(), "ar", {})).toEqual([{ id: mine!.productId, title: "شمعة 100%" }]);
    expect(await chatProductOptions(scope(), "en", { ids: both })).toEqual([{ id: mine!.productId, title: "Candle 100%" }]);
    // One account's store id with another's seller id finds nothing.
    expect(await chatProductOptions({ ...scope(), siteId: other!.storeId }, "ar", {})).toEqual([]);
  });

  it("are found by name in either language, with % as plain text", async () => {
    const { chatProductOptions } = await load();
    const found = async (query: string) => (await chatProductOptions(scope(), "ar", { query })).length;
    expect([await found("candle"), await found("شمعة"), await found("0%"), await found("%x%"), await found("_")]).toEqual([1, 1, 1, 0, 0]);
  });
});
