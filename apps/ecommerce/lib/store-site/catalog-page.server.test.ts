import { beforeEach, describe, expect, it, vi } from "vitest";
import { NO_SHOP_FILTERS } from "./shop-filters.lib";

const getProducts = vi.hoisted(() => vi.fn());
const loadShopListing = vi.hoisted(() => vi.fn());
vi.mock("@/lib/products/product-list.server", () => ({ getProducts }));
vi.mock("./shop-index.server", () => ({ loadShopListing }));

const { isPastLastCatalogPage, readCatalogPage } = await import("./catalog-page.server");

const found = (totalCount: number) => ({ success: true, data: [{ id: "a" }], totalCount, hasMore: false });
const storeCategory = { sellerCategoryId: "s1", sourceCategoryId: null, categoryIds: [], children: [] };
const base = { sellerId: "seller", storeId: "store", locale: "ar", storeDefault: "ar", pageSize: 24 };
const sale = { ...NO_SHOP_FILTERS, sale: true };
const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

describe("readCatalogPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getProducts.mockResolvedValue(found(30));
  });

  it("reads an unfiltered page exactly as before, without the index", async () => {
    const query = { category: "k", brand: "b1", page: 1 };
    const page = await readCatalogPage({ ...base, storeCategory, query });
    expect(loadShopListing).not.toHaveBeenCalled();
    expect(getProducts.mock.calls).toEqual([
      [{ sellerId: "seller", storeId: "store", storeCategory, sellerBrandId: "b1", searchQuery: undefined, sortBy: "featured", limit: 24, locale: "ar", offset: 0 }],
    ]);
    expect(page).toEqual({ products: [{ id: "a" }], total: 30, query });
    expect(page.query).toBe(query);
  });

  it("never reads an unfiltered page past the last one", async () => {
    expect(await readCatalogPage({ ...base, query: { page: 3 } })).toMatchObject({ products: [], total: 0 });
    expect(getProducts).toHaveBeenCalledTimes(1);
    expect(getProducts.mock.calls[0]![0]).toMatchObject({ offset: 0 });
  });

  it("reads a search's page directly, and passes the default language only to other store languages", async () => {
    await readCatalogPage({ ...base, locale: "fr", query: { search: "mug", page: 3 } });
    expect(getProducts).toHaveBeenCalledTimes(1);
    expect(getProducts.mock.calls[0]![0]).toMatchObject({ searchQuery: "mug", offset: 48, defaultLocale: "ar" });
  });

  it("lists the matched ids uncached, in the category's order, and counts what is listed", async () => {
    loadShopListing.mockResolvedValue({ ids: ids(40), facets: null, total: 40, applied: sale });
    getProducts.mockResolvedValue(found(39));
    const query = { category: "k", brand: "b1", search: "mug", page: 2, filters: sale };
    const page = await readCatalogPage({ ...base, storeCategory, query });
    expect(loadShopListing).toHaveBeenCalledWith({ sellerId: "seller", storeId: "store", locale: "ar", category: storeCategory, brandId: "b1", search: "mug", filters: sale });
    expect(getProducts).toHaveBeenCalledTimes(1);
    const read = getProducts.mock.calls[0]![0];
    expect(read).toMatchObject({ sellerId: "seller", storeId: "store", storeCategory, productIds: ids(40), sortBy: "featured", limit: 24, offset: 24, uncached: true });
    // The ids already carry them.
    expect(read.searchQuery).toBeUndefined();
    expect(read.sellerBrandId).toBeUndefined();
    expect(page).toEqual({ products: [{ id: "a" }], total: 39, query });
  });

  it("lists nothing, without a read, when no product matches or the page is past the last", async () => {
    loadShopListing.mockResolvedValue({ ids: [], facets: null, total: 0, applied: sale });
    expect(await readCatalogPage({ ...base, query: { page: 1, filters: sale } })).toMatchObject({ products: [], total: 0 });
    loadShopListing.mockResolvedValue({ ids: ids(24), facets: null, total: 24, applied: sale });
    expect(await readCatalogPage({ ...base, query: { page: 2, filters: sale } })).toMatchObject({ products: [], total: 0 });
    expect(getProducts).not.toHaveBeenCalled();
  });

  it("lists as unfiltered, with links that carry no filter, when filters can't be applied", async () => {
    loadShopListing.mockResolvedValue({ ids: null, facets: null, total: null, applied: NO_SHOP_FILTERS });
    const page = await readCatalogPage({ ...base, query: { sort: "newest", page: 1, filters: sale } });
    expect(getProducts.mock.calls[0]![0]).not.toHaveProperty("uncached");
    expect(getProducts.mock.calls[0]![0]).not.toHaveProperty("productIds");
    expect(page.total).toBe(30);
    expect(page.query).toEqual({ sort: "newest", page: 1, filters: undefined });
  });

  it("carries only the filters that were applied", async () => {
    loadShopListing.mockResolvedValue({ ids: ids(3), facets: null, total: 3, applied: sale });
    const page = await readCatalogPage({ ...base, query: { page: 1, filters: { ...sale, colors: ["zzz"] } } });
    expect(page.query.filters).toEqual(sale);
  });

  it("shares the listing the page already loads, and never waits for it without a filter", async () => {
    const listing = Promise.resolve({ ids: ids(3), facets: null, total: 3, applied: sale });
    const page = await readCatalogPage({ ...base, query: { page: 1, filters: sale }, listing });
    expect(loadShopListing).not.toHaveBeenCalled();
    expect(getProducts.mock.calls[0]![0]).toMatchObject({ productIds: ids(3) });
    expect(page.total).toBe(30);
    await readCatalogPage({ ...base, query: { page: 1 }, listing: new Promise(() => {}) });
    expect(getProducts).toHaveBeenCalledTimes(2);
  });
});

describe("isPastLastCatalogPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getProducts.mockResolvedValue(found(30));
  });

  it("is true only past the last page, from the first page's cached read", async () => {
    expect(await isPastLastCatalogPage({ ...base, query: { page: 2 } })).toBe(false);
    expect(await isPastLastCatalogPage({ ...base, query: { page: 25 } })).toBe(true);
    await readCatalogPage({ ...base, query: { page: 25 } });
    expect(getProducts.mock.calls[2]).toEqual(getProducts.mock.calls[1]);
  });

  it("reads nothing for a first page, a search or a filter, and never flags an empty or failed list", async () => {
    for (const query of [{ page: 1 }, { page: 9, search: "mug" }, { page: 9, filters: sale }]) expect(await isPastLastCatalogPage({ ...base, query })).toBe(false);
    expect(getProducts).not.toHaveBeenCalled();
    getProducts.mockResolvedValue({ success: false, data: [], totalCount: 0, hasMore: false });
    expect(await isPastLastCatalogPage({ ...base, query: { page: 9 } })).toBe(false);
  });
});
