import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { categories, db, eq, inArray, products, productTranslations, stores } from "@workspace/db";
import type { StoreRow } from "@workspace/lib/stores/server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: async () => true }));

import { loadSeoAuditProducts } from "./seo-audit.query";

/** What the SEO audit reads (F-211) on a real database: docs/ops/test-database.md. */
const SELLER = process.env.TEST_SELLER_ID;

describe.skipIf(!process.env.TEST_DATABASE_URL || !SELLER)("loadSeoAuditProducts", () => {
  const [mine, other, category] = [randomUUID(), randomUUID(), randomUUID()];
  const ids: string[] = [];
  let store: StoreRow;

  const add = async (storeId: string, over: Partial<typeof products.$inferInsert>, texts: Omit<typeof productTranslations.$inferInsert, "productId">[]) => {
    const id = randomUUID();
    ids.push(id);
    await db.insert(products).values({ id, sellerId: SELLER!, storeId, categoryId: category, quantity: "5", price: { base: 100, list: 100, final: 100 }, status: "active", ...over });
    if (texts.length) await db.insert(productTranslations).values(texts.map((text) => ({ ...text, productId: id })));
    return id;
  };

  beforeAll(async () => {
    await db.insert(categories).values({ id: category, name: "SEO test", slug: `seo-${category}` });
    const rows = await db
      .insert(stores)
      .values([mine, other].map((id) => ({ id, sellerId: SELLER!, name: "SEO", subdomain: `seo-${id.slice(0, 13)}`, defaultLocale: "ar" })))
      .returning();
    store = rows.find((row) => row.id === mine)!;
  });
  afterAll(async () => {
    await db.delete(products).where(inArray(products.id, ids));
    await db.delete(stores).where(inArray(stores.id, [mine, other]));
    await db.delete(categories).where(eq(categories.id, category));
  });

  it("reads this store's published products in its main language", async () => {
    const full = await add(mine, { images: ["a.jpg"] }, [
      { locale: "en", title: "Shirt", description: "x".repeat(90) },
      { locale: "ar", title: "قميص", metaTitle: "قميص قطن", description: "<p>وصف&nbsp;</p>\n" },
    ]);
    const bare = await add(mine, { images: [], sku: "SKU-1" }, []);
    const own = await add(mine, { images: null }, [{ locale: "en", title: "Bag", metaDescription: "y".repeat(80), description: "short" }]);
    await add(mine, { status: "draft" }, [{ locale: "ar", title: "مسودة" }]);
    await add(mine, { deletedAt: new Date().toISOString() }, [{ locale: "ar", title: "محذوف" }]);
    await add(other, {}, [{ locale: "ar", title: "متجر آخر" }]);

    const found = await loadSeoAuditProducts(store, "owner");
    expect(new Map(found.map(({ id, ...row }) => [id, row]))).toEqual(
      new Map([
        [full, { title: "قميص", metaTitle: "قميص قطن", descriptionLength: 3, hasPhoto: true }],
        [bare, { title: "SKU-1", metaTitle: null, descriptionLength: 0, hasPhoto: false }],
        [own, { title: "Bag", metaTitle: null, descriptionLength: 80, hasPhoto: false }],
      ]),
    );
  });

  it("another seller's store finds nothing", async () => {
    expect(await loadSeoAuditProducts({ ...store, sellerId: randomUUID() }, "owner")).toEqual([]);
  });
});
