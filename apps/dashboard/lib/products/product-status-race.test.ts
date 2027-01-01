import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A seller's save or Publish must not undo an admin takedown made between
 * reading the product and writing it (security review, 2026-12-03): an
 * unchanged status isn't written, a changed one only over the status read.
 */
const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";
const PRODUCT = "44444444-4444-4444-8444-444444444444";

const fake = vi.hoisted(() => ({ status: "active", found: true, updates: [] as { set: Record<string, unknown>; sql: string; params: unknown[] }[], counts: [] as unknown[] }));

vi.mock("@workspace/db", async () => {
  const drizzle = await import("drizzle-orm");
  const schema = await import("@workspace/db/schema");
  const { PgDialect } = await import("drizzle-orm/pg-core");
  const dialect = new PgDialect();
  const row = () => ({ id: PRODUCT, sellerId: SELLER, storeId: STORE, categoryId: "c1", status: fake.status, images: ["a.jpg"], productType: "physical", price: null, productTranslations: [] });
  const db = {
    query: { products: { findFirst: async () => row() } },
    update: () => {
      const entry = { set: {} as Record<string, unknown>, sql: "", params: [] as unknown[] };
      const chain = {
        set: (v: Record<string, unknown>) => ((entry.set = v), chain),
        where: (w: never) => (Object.assign(entry, dialect.sqlToQuery(w)), chain),
        returning: async () => {
          fake.updates.push(entry);
          return fake.found ? [row()] : [];
        },
      };
      return chain;
    },
    transaction: async (fn: (tx: unknown) => unknown) => fn(db),
  };
  return { ...schema, ...drizzle, db };
});
vi.mock("@workspace/cache", () => ({ applyInvalidation: vi.fn(), invalidateProduct: vi.fn(() => ({ tags: [], paths: [] })) }));
vi.mock("@workspace/db/categories", () => ({
  syncCategoryProductCountForProductChange: async (p: unknown) => void fake.counts.push(p),
  syncCategoryProductCountForProductMutation: async (p: unknown) => void fake.counts.push(p),
  syncCategoryProductCountOnDelete: vi.fn(),
}));
vi.mock("@workspace/db/products", () => ({ syncProductVariants: vi.fn() }));
vi.mock("@workspace/db/inventory", () => ({ setStockContext: vi.fn() }));
vi.mock("@workspace/lib/products/slug/server", () => ({ resolveProductSlug: vi.fn() }));
vi.mock("@/actions/auth", () => ({ getUser: async () => ({ user: { id: SELLER } }) }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@/lib/auth/seller-access", () => ({ getSellerAccess: async () => ({ allowed: true, status: "approved" }) }));
vi.mock("@/lib/products/category-kind.server", () => ({ assertCategoryKindForProduct: vi.fn() }));
vi.mock("@/lib/products/product-store.server", () => ({
  assertProductTaxonomyInStore: vi.fn(),
  requireProductStore: async () => ({ actor: { kind: "owner", permissions: ["products.edit"] }, seller: { sellerId: SELLER, userId: SELLER }, store: { id: STORE } }),
  requireStoreProduct: async () => ({ seller: { sellerId: SELLER, userId: SELLER }, store: { id: STORE } }),
}));
vi.mock("@/lib/products/sheet-taxonomy.server", () => ({ sheetCategoryReader: vi.fn(), sheetTaxonomySaver: vi.fn() }));
vi.mock("@/lib/products/row-images.server", () => ({ importRowImages: vi.fn(), removeImages: vi.fn() }));
vi.mock("@/lib/stores/auto-publish-store.server", () => ({ autoPublishStoreIfReady: vi.fn() }));

const { setProductPublished, updateProduct } = await import("@/actions/products");

beforeEach(() => {
  Object.assign(fake, { status: "active", found: true });
  fake.updates.length = 0;
  fake.counts.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("a product taken down while the seller saves it", () => {
  it("a save leaves an unchanged status alone, whatever the client sends", async () => {
    expect(await updateProduct(STORE, PRODUCT, { sku: "NEW", status: "active" } as never)).toMatchObject({ success: true });
    expect(fake.updates[0]!.set).toMatchObject({ sku: "NEW" });
    expect(fake.updates[0]!.set.status).toBeUndefined();
    expect(fake.counts).toMatchObject([{ previousStatus: "active", nextStatus: "active" }]);
  });

  it("a save that changes the status does it only over the one it read", async () => {
    fake.status = "pending";
    await updateProduct(STORE, PRODUCT, { sku: "NEW" } as never);
    expect(fake.updates[0]!.set.status).toBe("active");
    expect(fake.updates[0]!.sql).toContain('"products"."status" = $');
    expect(fake.updates[0]!.params).toContain("pending");
    fake.found = false;
    expect(await updateProduct(STORE, PRODUCT, { sku: "NEW" } as never)).toMatchObject({ success: false });
  });

  it("Publish does the same", async () => {
    fake.status = "draft";
    expect(await setProductPublished(STORE, PRODUCT, true)).toMatchObject({ success: true });
    expect(fake.updates[0]!.sql).toContain('"products"."status" = $');
    expect(fake.updates[0]!.params).toContain("draft");
    fake.found = false;
    expect(await setProductPublished(STORE, PRODUCT, true)).toMatchObject({ success: false });
    expect(fake.counts).toHaveLength(1);
  });
});
