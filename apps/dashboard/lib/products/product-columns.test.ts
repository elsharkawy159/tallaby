import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * createProduct and updateProduct are public endpoints: a seller can send any
 * column of `products`. Only what the form and the imports really send is
 * written (security review, 2026-12-03).
 */
const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";
const PRODUCT = "44444444-4444-4444-8444-444444444444";

const fake = vi.hoisted(() => ({ writes: [] as Record<string, unknown>[], kinds: [] as unknown[] }));

vi.mock("@workspace/db", async () => {
  const drizzle = await import("drizzle-orm");
  const schema = await import("@workspace/db/schema");
  const row = { id: PRODUCT, sellerId: SELLER, storeId: STORE, categoryId: "c1", status: "active", images: ["a.jpg"], productType: "physical", price: null, productTranslations: [] };
  const write = () => {
    let values: Record<string, unknown> = {};
    const chain = {
      set: (v: Record<string, unknown>) => ((values = v), chain),
      values: (v: Record<string, unknown>) => ((values = v), chain),
      where: () => chain,
      onConflictDoNothing: () => chain,
      returning: async () => (fake.writes.push(values), [row]),
      then: (done: (v: unknown) => unknown) => done([]),
    };
    return chain;
  };
  const db = {
    query: { products: { findFirst: async () => row } },
    update: write,
    insert: write,
    transaction: async (fn: (tx: unknown) => unknown) => fn(db),
  };
  return { ...schema, ...drizzle, db };
});
vi.mock("@workspace/cache", () => ({ applyInvalidation: vi.fn(), invalidateProduct: vi.fn(() => ({ tags: [], paths: [] })) }));
vi.mock("@workspace/db/categories", () => ({
  syncCategoryProductCountForProductChange: vi.fn(),
  syncCategoryProductCountForProductMutation: vi.fn(),
  syncCategoryProductCountOnDelete: vi.fn(),
}));
vi.mock("@workspace/db/products", () => ({ syncProductVariants: vi.fn() }));
vi.mock("@workspace/db/inventory", () => ({ setStockContext: vi.fn() }));
vi.mock("@workspace/lib/products/slug/server", () => ({ resolveProductSlug: async () => "slug" }));
vi.mock("@/actions/auth", () => ({ getUser: async () => ({ user: { id: SELLER } }) }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@/lib/auth/seller-access", () => ({ getSellerAccess: async () => ({ allowed: true, status: "approved" }) }));
vi.mock("@/lib/products/category-kind.server", () => ({ assertCategoryKindForProduct: async (data: unknown) => void fake.kinds.push(data) }));
vi.mock("@/lib/products/price-rounding.server", () => ({
  loadProductStoreRounding: async () => null,
  loadStorePriceRounding: async () => null,
  resolveProductStoreRounding: async () => null,
  roundPricePayload: (price: unknown) => price,
  roundVariantPriceRow: (row: unknown) => row,
}));
vi.mock("@/lib/products/product-store.server", () => {
  const context = async () => ({ seller: { sellerId: SELLER, userId: SELLER }, store: { id: STORE } });
  return { assertProductTaxonomyInStore: vi.fn(), requireProductStore: context, requireStoreProduct: context };
});
vi.mock("@/lib/products/sheet-taxonomy.server", () => ({ sheetCategoryReader: vi.fn(), sheetTaxonomySaver: vi.fn() }));
vi.mock("@/lib/products/row-images.server", () => ({ importRowImages: vi.fn(), removeImages: vi.fn() }));
vi.mock("@/lib/stores/auto-publish-store.server", () => ({ autoPublishStoreIfReady: vi.fn() }));

const { createProduct, updateProduct } = await import("@/actions/products");

/** What the product form sends (toProductPayload), product columns only. */
const FORM = {
  categoryId: "c1",
  brandId: "b1",
  sellerCategoryId: "sc1",
  sellerBrandId: "sb1",
  sku: "SKU-1",
  quantity: "5",
  maxOrderQuantity: 3,
  images: ["a.jpg"],
  price: { base: 100, list: 100, final: 90 },
  condition: "new",
  conditionDescription: "Boxed",
  fulfillmentType: "seller_fulfilled",
  handlingTime: "2",
  isFeatured: true,
  isTrending: true,
  isSeasonal: true,
  freeDelivery: true,
  taxClass: "standard",
  dimensions: { length: 1 },
};
const WRITTEN = { ...FORM, price: expect.objectContaining({ final: 90 }) };

const FORBIDDEN = {
  id: "99999999-9999-4999-8999-999999999999",
  isPlatformChoice: true,
  isMostSelling: true,
  sponsored: true,
  averageRating: 5,
  reviewCount: 900,
  totalQuestions: 900,
  createdAt: "2020-01-01",
  deletedAt: "2020-01-01",
  deletedBy: "x",
  trashedStatus: "active",
  purgedAt: "2020-01-01",
  isBundle: true,
  productType: "digital",
  customerFields: [{}],
  preorderEnabled: true,
  preorderShipsAt: "2030-01-01",
  minOrderQuantity: 50,
  directCheckout: true,
  showLiveViews: true,
  showLowStockBadge: true,
  lowStockThreshold: 9,
};
const SENT = { ...FORM, ...FORBIDDEN, sellerId: "other", storeId: "other", status: "rejected", categoryKind: "digital" };

beforeEach(() => {
  fake.writes.length = 0;
  fake.kinds.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("product columns a seller can write", () => {
  it("a save writes the form's columns and nothing else", async () => {
    expect(await updateProduct(STORE, PRODUCT, SENT as never)).toMatchObject({ success: true });
    expect(fake.writes[0]).toEqual({ ...WRITTEN, status: undefined, updatedAt: expect.any(String) });
    // Not a column, but the category check needs it.
    expect(fake.kinds[0]).toMatchObject({ categoryId: "c1", categoryKind: "digital" });
  });

  it("a save of one field leaves the others alone", async () => {
    await updateProduct(STORE, PRODUCT, { images: ["b.jpg"] } as never);
    expect(Object.keys(fake.writes[0]!).sort()).toEqual(["images", "status", "updatedAt"]);
  });

  it("a new product gets the form's columns, its owner and its store", async () => {
    expect(await createProduct(STORE, { ...SENT, title: "Cup", slug: "cup" } as never)).toMatchObject({ success: true });
    expect(fake.writes[0]).toEqual({ ...WRITTEN, sellerId: SELLER, storeId: STORE, status: "active", addedVia: "manual" });
    expect(fake.kinds[0]).toMatchObject({ categoryId: "c1", categoryKind: "digital" });
  });

  it("a new product records how it was added, and an unknown value saves as manual", async () => {
    for (const [sent, saved] of [["url", "url"], ["ai", "ai"], ["file", "file"], ["hacked", "manual"], [null, "manual"], [{}, "manual"]]) {
      fake.writes.length = 0;
      await createProduct(STORE, { ...FORM, addedVia: sent, title: "Cup", slug: "cup" } as never);
      expect(fake.writes[0]).toMatchObject({ addedVia: saved });
    }
  });

  it("an edit never changes how it was added", async () => {
    await updateProduct(STORE, PRODUCT, { ...FORM, addedVia: "url" } as never);
    expect(fake.writes[0]).not.toHaveProperty("addedVia");
  });

  it("a product from a file keeps unlimited stock and its AI mark", async () => {
    const file = { trackStock: false, aiSource: "autofill_add", aiAssistedAt: "2026-12-03T00:00:00.000Z" };
    await createProduct(STORE, { ...FORM, ...file, title: "Cup", slug: "cup" } as never, { stockReason: "import" });
    expect(fake.writes[0]).toMatchObject(file);
  });

  it("a variant weight saves to weight_grams, and a caller without it leaves the column alone (F-150f)", async () => {
    const { syncProductVariants } = await import("@workspace/db/products");
    const sync = vi.mocked(syncProductVariants);
    sync.mockClear();
    const variant = { title: "Red", sku: "R", price: 90 };
    await updateProduct(STORE, PRODUCT, { ...FORM, variants: [{ ...variant, weightGrams: 750 }, { ...variant, sku: "B", weightGrams: null }] } as never);
    const rows = sync.mock.calls[0]![2] as Record<string, unknown>[];
    expect(rows[0]).toMatchObject({ weightGrams: 750 });
    expect(rows[1]).toMatchObject({ weightGrams: null });

    sync.mockClear();
    await updateProduct(STORE, PRODUCT, { ...FORM, variants: [variant] } as never);
    expect(sync.mock.calls[0]![2]![0]).not.toHaveProperty("weightGrams");
  });
});
