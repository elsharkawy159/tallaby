import { beforeEach, describe, expect, it, vi } from "vitest";

const findMany = vi.fn(async () => [] as unknown[]);
const cachedCalls: unknown[][] = [];
const selectRows = vi.fn(async (_limit: number): Promise<{ id: string }[]> => []);
const sqlCalls: unknown[][] = [];
const eqCalls: unknown[][] = [];
const shownInStore = vi.fn((_scope: unknown) => ({}));

vi.mock("@workspace/db", () => {
  const fragment = { as: () => ({}) };
  const sql = Object.assign(
    (strings: TemplateStringsArray, ...values: unknown[]) => {
      sqlCalls.push([strings.join("?"), ...values]);
      return fragment;
    },
    { raw: () => ({}) },
  );
  const op = () => ({});
  return {
    db: { query: { products: { findMany } }, select: () => ({ from: () => ({ where: () => ({ limit: selectRows }) }) }) },
    products: { id: "p.id", status: "p.status", hideFromListings: "p.hidden", sellerId: "p.seller", createdAt: "p.created", reviewCount: "p.reviews", averageRating: "p.rating" },
    productVariants: {},
    categories: {},
    brands: {},
    sellerCategoryProductPositions: {},
    eq: (...args: unknown[]) => void eqCalls.push(args),
    and: op,
    or: op,
    gte: op,
    sql,
    desc: (column: unknown) => ["desc", column],
    asc: (column: unknown) => ["asc", column],
    isNull: op,
    inArray: op,
  };
});
vi.mock("@workspace/lib/stores/scope/server", () => ({ productShownInStore: shownInStore }));
vi.mock("@/lib/platform-switches.server", () => ({ readRenderSwitch: async () => true }));
vi.mock("@/lib/product-translations", () => ({ mergeProductWithTranslation: (p: unknown) => p, pickTranslationFromArray: () => null }));
vi.mock("@workspace/cache", () => ({
  cacheProfiles: { listing: 60 },
  productTags: { listing: () => "l", category: () => "c", brand: () => "b", seller: () => "s", store: () => "st", featured: () => "f", trending: () => "t", seasonal: () => "se", sponsored: () => "sp" },
  storeTags: { catalog: () => "cat" },
  createCachedQuery:
    (cfg: { query: (...args: unknown[]) => Promise<unknown> }) =>
    (...args: unknown[]) => {
      cachedCalls.push(args);
      return cfg.query(...args);
    },
}));

const { getProducts, searchStoreProductIds } = await import("./product-list.server");

describe("getProducts", () => {
  beforeEach(() => {
    cachedCalls.length = 0;
    findMany.mockClear();
  });

  it("reads a store search straight from the database, with the store's scope", async () => {
    const result = await getProducts({ sellerId: "seller", storeId: "store", searchQuery: "red shoes" });
    expect(cachedCalls).toHaveLength(0);
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ success: true, data: [], totalCount: 0 });
  });

  it("keeps a store list without search, and every cross-store list, cached", async () => {
    await getProducts({ sellerId: "seller", storeId: "store", sortBy: "newest" });
    await getProducts({ searchQuery: "red shoes" });
    expect(cachedCalls).toHaveLength(2);
    expect(cachedCalls[0]).toEqual([{ sellerId: "seller", storeId: "store", sortBy: "newest" }, true]);
    expect(cachedCalls[1]).toEqual([{ searchQuery: "red shoes" }, false]);
  });

  it("breaks ties the same way in every sort, so no product repeats or goes missing between pages", async () => {
    for (const sortBy of ["popular", "rating", "price_asc", "price_desc", "newest", "featured", undefined] as const) {
      await getProducts({ sellerId: "seller", storeId: "store", sortBy });
      const [{ orderBy }] = findMany.mock.lastCall as unknown as [{ orderBy: unknown[] }];
      expect(orderBy.slice(-2)).toEqual([["desc", "p.created"], ["asc", "p.id"]]);
    }
  });

  it("reads an uncached list straight from the database", async () => {
    await getProducts({ sellerId: "seller", storeId: "store", productIds: ["a"], uncached: true });
    expect(cachedCalls).toHaveLength(0);
    expect(findMany).toHaveBeenCalledTimes(1);
  });

  it("never puts `uncached` in a cache key", async () => {
    await getProducts({ sellerId: "seller", storeId: "store", uncached: false });
    expect(Object.keys(cachedCalls[0]![0] as object)).toEqual(["sellerId", "storeId"]);
  });

  it("lists nothing for an empty id list, without a read", async () => {
    expect(await getProducts({ sellerId: "seller", storeId: "store", productIds: [], uncached: true })).toEqual({ success: true, data: [], totalCount: 0, hasMore: false });
    expect(findMany).not.toHaveBeenCalled();
    expect(cachedCalls).toHaveLength(0);
  });
});

describe("searchStoreProductIds", () => {
  beforeEach(() => {
    cachedCalls.length = 0;
    sqlCalls.length = 0;
    eqCalls.length = 0;
    selectRows.mockReset();
    selectRows.mockResolvedValue([]);
    shownInStore.mockClear();
  });

  const searchSql = () => sqlCalls.filter(([text]) => String(text).includes("product_translations"));

  it("searches as a store list does, in the same scope, uncached and capped", async () => {
    await getProducts({ sellerId: "seller", storeId: "store", searchQuery: "mug", locale: "fr" });
    const listed = { search: searchSql(), scope: [...eqCalls], shown: shownInStore.mock.calls[0] };
    sqlCalls.length = 0;
    eqCalls.length = 0;
    shownInStore.mockClear();
    selectRows.mockResolvedValue([{ id: "a" }, { id: "b" }]);

    expect(await searchStoreProductIds("seller", "store", "mug", "fr")).toEqual(["a", "b"]);
    expect(searchSql()).toEqual(listed.search);
    expect(listed.search).toHaveLength(1);
    expect(eqCalls).toEqual(listed.scope);
    expect(eqCalls).toEqual([["p.status", "active"], ["p.hidden", false], ["p.seller", "seller"]]);
    expect(shownInStore.mock.calls[0]).toEqual(listed.shown);
    expect(selectRows).toHaveBeenCalledWith(5000);
    expect(cachedCalls).toHaveLength(0);
  });

  it("looks for the product code in a store only, never across stores (F-173)", async () => {
    const skuSql = () => sqlCalls.filter(([text]) => String(text).includes("product_variants"));
    await getProducts({ sellerId: "seller", storeId: "store", searchQuery: "BP-1234" });
    await searchStoreProductIds("seller", "store", "BP-1234", "en");
    expect(skuSql()).toHaveLength(2);
    sqlCalls.length = 0;
    await getProducts({ searchQuery: "BP-1234" });
    await getProducts({ sellerId: "seller", storeId: "store", searchQuery: "12" });
    expect(searchSql()).toHaveLength(2);
    expect(skuSql()).toEqual([]);
  });

  it("reads at most 100 characters of the search", async () => {
    await searchStoreProductIds("seller", "store", "x".repeat(300), "ar");
    expect(searchSql()[0]).toContain(`%${"x".repeat(100)}%`);
  });
});
