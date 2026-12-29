import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { categoryTags, productTags, reviewTags, storeTags } from "@workspace/cache";

/**
 * Store catalog caches (ROADMAP.md F-87c slice 4): every storefront product,
 * category and review read is keyed by the store AND the `stores_catalog_split`
 * switch, which is read outside the cached function, and carries the store's
 * tags (plus the seller's, rule 8). No database: the cached function is
 * recorded, never run.
 */
const recorded = vi.hoisted(() => ({
  queries: [] as { name: string; args: unknown[]; tags: string[] }[],
  unstable: [] as { keyParts: string[]; tags: string[] }[],
  switchOn: false,
  switchReads: 0,
  failNext: false,
}));

vi.mock("@workspace/cache", async (original) => {
  const actual = await original<typeof import("@workspace/cache")>();
  return {
    ...actual,
    createCachedQuery:
      (cfg: { name: string; tags: (...args: unknown[]) => readonly string[] }) =>
      async (...args: unknown[]) => {
        recorded.queries.push({ name: cfg.name, args, tags: [...cfg.tags(...args)] });
        if (recorded.failNext) throw new Error("db down");
        return { success: true, data: [], totalCount: 0 };
      },
  };
});
vi.mock("next/cache", () => ({
  unstable_cache: (_fn: unknown, keyParts: string[], options?: { tags?: string[] }) => async () => {
    recorded.unstable.push({ keyParts, tags: options?.tags ?? [] });
    return false;
  },
  revalidateTag: () => {},
  revalidatePath: () => {},
}));
vi.mock("@/lib/platform-switches.server", () => ({
  readRenderSwitch: async (key: string) => {
    recorded.switchReads += 1;
    return key === "stores_catalog_split" && recorded.switchOn;
  },
}));
vi.mock("@/actions/auth", () => ({ getUser: async () => null }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined }) }));

const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE_A = "22222222-2222-4222-8222-222222222222";
const STORE_B = "33333333-3333-4333-8333-333333333333";

// The first load brings in every theme, which on a busy computer takes longer than a test may.
beforeAll(() => import("@/lib/storefront.server"), 120_000);

beforeEach(() => {
  recorded.queries.length = 0;
  recorded.unstable.length = 0;
  recorded.switchOn = false;
  recorded.switchReads = 0;
  recorded.failNext = false;
});

describe("getProducts on a store host", { timeout: 30_000 }, () => {
  it("puts the switch in the key, read outside the cached function", async () => {
    const { getProducts } = await import("@/lib/products/product-list.server");
    await getProducts({ sellerId: SELLER, storeId: STORE_A, limit: 4 });
    recorded.switchOn = true;
    await getProducts({ sellerId: SELLER, storeId: STORE_A, limit: 4 });
    const [off, on] = recorded.queries;
    expect(off!.args).toEqual([{ sellerId: SELLER, storeId: STORE_A, limit: 4 }, false]);
    expect(on!.args).toEqual([{ sellerId: SELLER, storeId: STORE_A, limit: 4 }, true]);
    expect(recorded.switchReads).toBe(2);
  });

  it("tags a store read with the seller, the store's products and its catalog, never another store", async () => {
    const { getProducts } = await import("@/lib/products/product-list.server");
    await getProducts({ sellerId: SELLER, storeId: STORE_B });
    const { tags } = recorded.queries[0]!;
    expect(tags).toEqual(
      expect.arrayContaining([productTags.seller(SELLER), productTags.store(SELLER, STORE_B), storeTags.catalog(SELLER, STORE_B)]),
    );
    expect(tags).not.toContain(productTags.store(SELLER, STORE_A));
    expect(tags).not.toContain(productTags.listing());
  });

  it("a read without a store (tallaby.com leftovers) doesn't read the switch", async () => {
    const { getProducts } = await import("@/lib/products/product-list.server");
    await getProducts({ limit: 2 });
    expect(recorded.switchReads).toBe(0);
    expect(recorded.queries[0]!.args[1]).toBe(false);
  });
});

describe("getProductBySlug", () => {
  it("is keyed by seller, store and switch, and tagged by seller, store and catalog", async () => {
    const { getProductBySlug } = await import("@/actions/products");
    recorded.switchOn = true;
    await getProductBySlug(SELLER, STORE_A, "lamp", "ar");
    const query = recorded.queries[0]!;
    expect(query.name).toBe("ecommerce:products:by-slug:v4");
    // Arabic and English never read the store default: its key part is empty.
    expect(query.args).toEqual([SELLER, STORE_A, "lamp", "ar", true, ""]);
    expect(query.tags).toEqual([productTags.seller(SELLER), productTags.store(SELLER, STORE_A), storeTags.catalog(SELLER, STORE_A)]);
  });

  it("a failed read is never \"not found\", which the product page answers with a 404 (F-185e)", async () => {
    const { getProductBySlug } = await import("@/actions/products");
    recorded.failNext = true;
    expect(await getProductBySlug(SELLER, STORE_A, "lamp", "ar")).toEqual({ success: false, error: "Failed to fetch product" });
  });

  it("a store language (F-144a) has the store default in its key", async () => {
    const { getProductBySlug } = await import("@/actions/products");
    recorded.switchOn = false;
    await getProductBySlug(SELLER, STORE_A, "lampe", "fr", "ar");
    expect(recorded.queries.at(-1)!.args).toEqual([SELLER, STORE_A, "lampe", "fr", false, "ar"]);
  });
});

describe("storeCategoryFilter", { timeout: 30_000 }, () => {
  const category = (key: string, parentKey: string | null, childKeys: string[] = [], sourceCategoryId: string | null = null) => ({
    key, parentKey, childKeys, sourceCategoryId, sellerCategoryId: key, name: key, nameAr: null, productCount: 1, categoryIds: [], coverImage: null,
  });

  it("covers every category inside it, at any level (F-125)", async () => {
    const { storeCategoryFilter } = await import("@/lib/storefront.server");
    const list = [category("a", null, ["b", "e"]), category("b", "a", ["c"], "t-b"), category("c", "b", ["d"]), category("d", "c"), category("e", "a"), category("f", null)];
    const covers = (key: string) => storeCategoryFilter(list.find((c) => c.key === key)!, list).children.map((c) => c.sellerCategoryId);
    expect(covers("a")).toEqual(["b", "c", "d", "e"]);
    expect(covers("b")).toEqual(["c", "d"]);
    expect(covers("d")).toEqual([]);
    expect(covers("f")).toEqual([]);
    expect(storeCategoryFilter(list[0]!, list).children[0]).toEqual({ sellerCategoryId: "b", sourceCategoryId: "t-b" });
  });

  it("is a main category's own sub-categories in a two-level store, as before", async () => {
    const { storeCategoryFilter } = await import("@/lib/storefront.server");
    const list = [category("a", null, ["b", "c"]), category("b", "a"), category("c", "a"), category("d", null)];
    expect(storeCategoryFilter(list[0]!, list)).toEqual({
      sellerCategoryId: "a",
      sourceCategoryId: null,
      categoryIds: [],
      children: [{ sellerCategoryId: "b", sourceCategoryId: null }, { sellerCategoryId: "c", sourceCategoryId: null }],
    });
  });
});

describe("storefront.server caches", { timeout: 30_000 }, () => {
  it("getStorefrontCategories keys by store and catalog mode", async () => {
    const { getStorefrontCategories } = await import("@/lib/storefront.server");
    await getStorefrontCategories(SELLER, STORE_A);
    recorded.switchOn = true;
    await getStorefrontCategories(SELLER, STORE_A);
    await getStorefrontCategories(SELLER, STORE_B);
    const keys = recorded.unstable.map((u) => u.keyParts.join("|"));
    expect(new Set(keys).size).toBe(3);
    expect(keys[0]).toContain(STORE_A);
    expect(keys[0]).toContain("shared");
    expect(keys[1]).toContain("split");
    expect(recorded.unstable[2]!.tags).toEqual(
      expect.arrayContaining([productTags.seller(SELLER), productTags.store(SELLER, STORE_B), storeTags.catalog(SELLER, STORE_B), categoryTags.taxonomy()]),
    );
    // Not the platform-wide tag every seller's product write purges.
    expect(recorded.unstable[2]!.tags).not.toContain(categoryTags.all());
    expect(recorded.unstable[2]!.tags).not.toContain(productTags.store(SELLER, STORE_A));
  });

  it("storeHasProducts keys by store and catalog mode", async () => {
    const { storeHasProducts } = await import("@/lib/storefront.server");
    await storeHasProducts({ id: SELLER, storeId: STORE_A });
    recorded.switchOn = true;
    await storeHasProducts({ id: SELLER, storeId: STORE_A });
    const [off, on] = recorded.unstable;
    expect(off!.keyParts.join()).not.toBe(on!.keyParts.join());
    expect(on!.tags).toContain(productTags.store(SELLER, STORE_A));
  });

  it("store reviews are keyed by store and switch and carry the store tags", async () => {
    const { getCachedStoreReviews, getCachedStoreReviewStats } = await import("@/lib/store-site/store-data.server");
    await getCachedStoreReviews(SELLER, STORE_A, 6, 0, true);
    await getCachedStoreReviewStats(SELLER, STORE_A, false);
    const [list, stats] = recorded.queries;
    expect(list!.args).toEqual([SELLER, STORE_A, 6, 0, true]);
    expect(stats!.args).toEqual([SELLER, STORE_A, false]);
    for (const q of [list!, stats!]) {
      expect(q.tags).toEqual(expect.arrayContaining([reviewTags.seller(SELLER), productTags.store(SELLER, STORE_A), storeTags.catalog(SELLER, STORE_A)]));
    }
  });

  it("the store's brand list (F-87d) is keyed by store and switch, tagged by seller and that store only", async () => {
    const { getCachedSellerBrands } = await import("@/lib/store-site/store-data.server");
    await getCachedSellerBrands(SELLER, STORE_A, false);
    await getCachedSellerBrands(SELLER, STORE_A, true);
    await getCachedSellerBrands(SELLER, STORE_B, true);
    const [off, on, other] = recorded.queries;
    expect(off!.name).toBe("storefront:seller-brands:v4");
    expect(off!.args).toEqual([SELLER, STORE_A, false]);
    expect(on!.args).toEqual([SELLER, STORE_A, true]);
    expect(on!.tags).toEqual([productTags.seller(SELLER), productTags.store(SELLER, STORE_A)]);
    expect(other!.tags).toContain(productTags.store(SELLER, STORE_B));
    expect(other!.tags).not.toContain(productTags.store(SELLER, STORE_A));
  });
});
