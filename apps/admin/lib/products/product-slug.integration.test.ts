import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createAuthUsers } from "../../../../packages/db/src/testing/auth-users";

/**
 * Admin's updateProduct on a real Postgres (docs/ops/test-database.md), with two
 * sellers of its own that are removed afterwards: a slug is checked among the
 * product's own seller. The admin session and cache broadcast are stubbed.
 * Skipped without TEST_DATABASE_URL.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

vi.mock("@/actions/auth", () => ({ getAdminUser: async () => ({ id: "admin" }) }));
// The audit row's actor must be a real user: the first seller stands in for the admin.
const actor = vi.hoisted(() => ({ id: "" }));
vi.mock("@/lib/auth/admin-auth", () => ({ validateAdminAccess: async () => actor }));
vi.mock("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {}, unstable_cache: (fn: unknown) => fn }));
vi.mock("@workspace/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/cache")>()),
  applyInvalidation: async () => {},
}));
vi.mock("@workspace/db/categories", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/db/categories")>()),
  syncCategoryProductCountForProductMutation: async () => {},
}));

describe.skipIf(!TEST_DATABASE_URL)("admin product slug (integration)", { timeout: 120_000 }, () => {
  const run = randomUUID().slice(0, 8);
  const sellerA = randomUUID();
  const sellerB = randomUUID();
  const productA1 = randomUUID();
  const productA2 = randomUUID();
  const productB = randomUUID();
  const categoryId = randomUUID();
  const slug = `admin-slug-${run}`;

  const load = async () => ({
    ...(await import("@workspace/db")),
    ...(await import("@/actions/products")),
  });

  const enSlug = async (productId: string) => {
    const { db, and, eq, productTranslations } = await load();
    const [row] = await db
      .select({ slug: productTranslations.slug })
      .from(productTranslations)
      .where(and(eq(productTranslations.productId, productId), eq(productTranslations.locale, "en")));
    return row?.slug;
  };

  beforeAll(async () => {
    const { db, inArray, users, sellers, stores: storesTable, products, productTranslations, categories } = await load();
    actor.id = sellerA;
    await createAuthUsers(sellerA, sellerB);
    await db.insert(users).values([sellerA, sellerB].map((id) => ({ id, isGuest: false, role: "seller" as const })));
    await db.insert(sellers).values(
      [sellerA, sellerB].map((id, index) => ({
        id,
        businessName: `Slug ${run} ${index}`,
        displayName: `Slug ${run} ${index}`,
        slug: `slugfix-${run}-${index}`,
        subdomain: `slugfix-${run}-${index}`,
        supportEmail: "slug@example.test",
        status: "approved" as const,
      })),
    );
    // The database makes each seller's first store itself (0050).
    const stores = await db.select({ id: storesTable.id, sellerId: storesTable.sellerId }).from(storesTable).where(inArray(storesTable.sellerId, [sellerA, sellerB]));
    const storeOf = (sellerId: string) => stores.find((store) => store.sellerId === sellerId)!.id;
    await db.insert(categories).values({ id: categoryId, name: `Slug ${run}`, slug: `slug-${run}`, level: 1 });
    const base = { categoryId, images: ["p/a.jpg"], quantity: "1", price: { base: 100, final: 100 }, status: "active" as const };
    await db.insert(products).values([
      { ...base, id: productA1, sellerId: sellerA, storeId: storeOf(sellerA) },
      { ...base, id: productA2, sellerId: sellerA, storeId: storeOf(sellerA) },
      { ...base, id: productB, sellerId: sellerB, storeId: storeOf(sellerB) },
    ]);
    await db.insert(productTranslations).values([
      { productId: productA1, locale: "en", title: "One", slug },
      { productId: productA2, locale: "en", title: "Two", slug: `admin-other-${run}` },
      { productId: productB, locale: "en", title: "Three", slug: `admin-third-${run}` },
    ]);
    // Loading the action for real takes a while.
  }, 120_000);

  afterAll(async () => {
    const { db, eq, inArray, categories, products } = await load();
    await db.delete(products).where(inArray(products.sellerId, [sellerA, sellerB]));
    await db.delete(categories).where(eq(categories.id, categoryId));
  });

  it("adds a suffix within the product's seller and returns the saved slug", async () => {
    const { updateProduct } = await load();
    const result = await updateProduct(productA2, { slug } as never);
    expect(result).toMatchObject({ success: true, slug: `${slug}-2` });
    expect(await enSlug(productA2)).toBe(`${slug}-2`);
  });

  it("does not add a suffix for another seller's slug", async () => {
    const { updateProduct } = await load();
    const result = await updateProduct(productB, { slug } as never);
    expect(result).toMatchObject({ success: true, slug });
  });

  it("never puts a product in the seller's trash back on sale", async () => {
    const { db, eq, products, updateProduct, updateProductStatus } = await load();
    await db.update(products).set({ status: "draft", trashedStatus: "active", deletedAt: new Date().toISOString() }).where(eq(products.id, productA2));
    const refused = { success: false, error: "This product is in the seller's trash. Only the seller can restore it." };
    expect(await updateProductStatus(productA2, "active")).toEqual(refused);
    expect(await updateProduct(productA2, { status: "active" } as never)).toEqual(refused);
    const [row] = await db.select({ status: products.status }).from(products).where(eq(products.id, productA2));
    expect(row?.status).toBe("draft");
    await db.update(products).set({ status: "active", trashedStatus: null, deletedAt: null }).where(eq(products.id, productA2));
  });

  it("keeps a slug the product already has", async () => {
    const { updateProduct } = await load();
    const result = await updateProduct(productA1, { slug } as never);
    expect(result).toMatchObject({ success: true, slug });
  });
});
