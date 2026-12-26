import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * `storeCategoryGroups` reads each category's own `page_text` (0221, F-165)
 * from real rows: one with products, and one listed only through the
 * category inside it. Another store of another seller never shows up.
 * Runs only when TEST_DATABASE_URL is set (docs/ops/test-database.md).
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("category page text (integration)", { timeout: 60_000 }, () => {
  const sellers = [randomUUID(), randomUUID()] as const;
  const stores: string[] = [];
  /** The Tallaby category every product needs. */
  const platformCategory = randomUUID();
  const women = { ar: { description: "كل ما يخص النساء" } };
  const dresses = { en: { description: "Summer dresses", seoTitle: "Dresses" } };

  const id = (rows: unknown) => (rows as { id: string }[])[0]!.id;

  async function seed(sellerId: string) {
    const { db, sql } = await import("@workspace/db");
    const tag = sellerId.slice(0, 8);
    const email = `qa-cpt-${tag}@example.test`;
    await db.execute(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${sellerId}, ${email}, 'authenticated', 'authenticated')`);
    await db.execute(sql`INSERT INTO users (id, email, is_guest) VALUES (${sellerId}, ${email}, false) ON CONFLICT DO NOTHING`);
    await db.execute(sql`INSERT INTO sellers (id, business_name, display_name, slug, support_email, status) VALUES (${sellerId}, 'QA', 'QA', ${`qa-cpt-${tag}`}, ${email}, 'approved')`);
    const storeId = id(await db.execute(sql`SELECT id FROM stores WHERE seller_id = ${sellerId}`));
    const category = async (name: string, text: object, parentId: string | null) =>
      id(await db.execute(sql`
        INSERT INTO seller_product_categories (seller_id, store_id, name, parent_id, page_text)
        VALUES (${sellerId}, ${storeId}, ${name}, ${parentId}, ${JSON.stringify(text)}::jsonb) RETURNING id`));
    const inside = await category("Dresses", dresses, await category("Women", women, null));
    await db.execute(sql`
      INSERT INTO products (seller_id, store_id, category_id, seller_category_id, status, quantity, price, sku)
      VALUES (${sellerId}, ${storeId}, ${platformCategory}, ${inside}, 'active', 3, '{"base": 100, "list": 100, "final": 100}'::jsonb, ${`qa-cpt-${tag}`})`);
    return storeId;
  }

  beforeAll(async () => {
    const { db, sql } = await import("@workspace/db");
    await db.execute(sql`INSERT INTO categories (id, name, slug) VALUES (${platformCategory}, 'QA', ${`qa-cpt-${platformCategory}`})`);
    for (const seller of sellers) stores.push(await seed(seller));
  }, 60_000);

  afterAll(async () => {
    const { db, sql } = await import("@workspace/db");
    await db.execute(sql`DELETE FROM auth.users WHERE id IN (${sellers[0]}, ${sellers[1]})`);
    await db.execute(sql`DELETE FROM categories WHERE id = ${platformCategory}`);
  }, 60_000);

  it.each([true, false])("each category carries its own texts (stores_catalog_split %s)", async (catalogSplit) => {
    const { storeCategoryGroups } = await import("./catalog-data.server");
    const groups = await storeCategoryGroups(sellers[0], { storeId: stores[0]!, catalogSplit });
    expect(groups.map((g) => [g.name, g.productCount, g.pageText])).toEqual([
      ["Women", 1, women],
      ["Dresses", 1, dresses],
    ]);
  });
});
