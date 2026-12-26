import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * A store's search on real rows (ROADMAP.md F-173): names as before, plus the
 * product's code and its options' codes, only in that store.
 * Runs only when TEST_DATABASE_URL is set (docs/ops/test-database.md).
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;
vi.mock("@/lib/platform-switches.server", () => ({ readRenderSwitch: async () => true }));

describe.skipIf(!TEST_DATABASE_URL)("store search (integration)", { timeout: 60_000 }, () => {
  const sellers = [randomUUID(), randomUUID()] as const;
  const stores: string[] = [];
  const categoryId = randomUUID();
  const names = new Map<string, string>();

  beforeAll(async () => {
    const { db, sql } = await import("@workspace/db");
    await db.execute(sql`INSERT INTO categories (id, name, slug) VALUES (${categoryId}, 'QA', ${`qa-ps-${categoryId}`})`);
    for (const [n, sellerId] of sellers.entries()) {
      const tag = `qa-ps-${sellerId.slice(0, 8)}`;
      const email = `${tag}@example.test`;
      await db.execute(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${sellerId}, ${email}, 'authenticated', 'authenticated')`);
      await db.execute(sql`INSERT INTO users (id, email, is_guest) VALUES (${sellerId}, ${email}, false) ON CONFLICT DO NOTHING`);
      await db.execute(sql`INSERT INTO sellers (id, business_name, display_name, slug, support_email, status) VALUES (${sellerId}, 'QA', 'QA', ${tag}, ${email}, 'approved')`);
      const [store] = (await db.execute(sql`SELECT id FROM stores WHERE seller_id = ${sellerId}`)) as unknown as { id: string }[];
      stores.push(store!.id);
      const product = async (title: string, sku: string, options: string[] = []) => {
        const id = randomUUID();
        names.set(id, title);
        await db.execute(sql`INSERT INTO products (id, seller_id, store_id, category_id, status, quantity, price, sku) VALUES (${id}, ${sellerId}, ${store!.id}, ${categoryId}, 'active', 3, '{"base": 100, "list": 100, "final": 100}'::jsonb, ${sku})`);
        await db.execute(sql`INSERT INTO product_translations (product_id, locale, title, slug) VALUES (${id}, 'en', ${title}, ${`${tag}-${id.slice(0, 8)}`})`);
        for (const code of options) await db.execute(sql`INSERT INTO product_variants (product_id, title, sku, stock) VALUES (${id}, ${code}, ${code}, 1)`);
      };
      if (n === 0) {
        await product("Brake pad", "BP-1234");
        await product("Oil filter", "SKU-512345-A1B2C3", ["OF.77/S", "OF.77/L"]);
        await product("Belt", "BT-٥٦٧٨");
        await product("Mug SKU-less", "mug_100%");
      } else await product("Other store pad", "BP-1234");
    }
  }, 60_000);

  afterAll(async () => {
    const { db, sql } = await import("@workspace/db");
    await db.execute(sql`DELETE FROM products WHERE seller_id IN (${sellers[0]}, ${sellers[1]})`);
    await db.execute(sql`DELETE FROM auth.users WHERE id IN (${sellers[0]}, ${sellers[1]})`);
    await db.execute(sql`DELETE FROM categories WHERE id = ${categoryId}`);
  }, 60_000);

  const find = async (text: string) => {
    const { searchStoreProductIds } = await import("./product-list.server");
    return (await searchStoreProductIds(sellers[0], stores[0]!, text, "en")).map((id) => names.get(id)).sort();
  };

  it("finds a product by its code, however it is typed, and never another store's", async () => {
    for (const typed of ["BP-1234", "bp 12", "BP-١٢٣٤"]) expect(await find(typed), typed).toEqual(["Brake pad"]);
  });

  it("finds a code the seller saved with Arabic digits", async () => {
    for (const typed of ["BT-٥٦٧٨", "bt5678"]) expect(await find(typed), typed).toEqual(["Belt"]);
  });

  it("finds a product by one of its options' codes", async () => {
    expect(await find("of77")).toEqual(["Oil filter"]);
    expect(await find("OF.77/L")).toEqual(["Oil filter"]);
  });

  it("keeps ordinary words to names: made codes never add products", async () => {
    expect(await find("sku")).toEqual(["Mug SKU-less"]);
    expect(await find("brake")).toEqual(["Brake pad"]);
    // Matches from the start, not the middle.
    expect(await find("12345")).toEqual([]);
    expect(await find("100%")).toEqual([]);
  });
});
