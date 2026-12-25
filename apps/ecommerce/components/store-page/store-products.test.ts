import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/products/product-list.server", () => ({ getProducts: vi.fn() }));
vi.mock("@/components/product-page/ProductCard", () => ({ default: () => null }));
vi.mock("@/components/products-list/ProductsSorting", () => ({ default: () => null }));
vi.mock("@/components/home/products-grid.skeleton", () => ({ ProductsGridSkeleton: () => null }));
vi.mock("@/i18n/navigation", () => ({ Link: () => null }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));

const { storeHref, storeQueryHref } = await import("./store-products");
const { NO_SHOP_FILTERS, parseShopFilters, shopFormHref } = await import("@/lib/store-site/shop-filters.lib");

const B1 = "11111111-1111-4111-8111-111111111111";
const B2 = "22222222-2222-4222-8222-222222222222";

/** The address as Next hands it to a page. */
function searchParams(href: string): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const [key, value] of new URL(href, "https://s.test").searchParams) {
    const known = out[key];
    out[key] = known === undefined ? value : [...(Array.isArray(known) ? known : [known]), value];
  }
  return out;
}

describe("storeQueryHref", () => {
  it("writes the same address as before without filters", () => {
    const query = { category: "k", all: true, brand: "b1", search: "red mug", sort: "newest", page: 2 };
    const href = "/products?category=k&view=all&brand=b1&search=red+mug&sort=newest&page=2";
    expect(storeQueryHref("/products", query)).toBe(href);
    expect(storeQueryHref("/products", { ...query, filters: undefined })).toBe(href);
    expect(storeQueryHref("/products", { ...query, filters: NO_SHOP_FILTERS })).toBe(href);
    expect(storeQueryHref("/products", { all: true, page: 1 })).toBe("/products");
    expect(storeHref("shop", { tab: "about", category: "k" })).toBe("/stores/shop?tab=about&category=k");
  });

  it("repeats a filter's values", () => {
    expect(storeQueryHref("/products", { category: "k", filters: { ...NO_SHOP_FILTERS, colors: ["red", "blue"] }, page: 1 })).toBe("/products?category=k&color=red&color=blue");
  });

  it("round-trips every filter, with one brand or several", () => {
    const filters = { min: 10, max: 99.5, colors: ["red", "أزرق فاتح"], sizes: ["m", "2xl"], brands: [], rating: 4 as const, sale: true, stock: true };
    const one = storeQueryHref("/products", { brand: B1, filters, search: "a&b", page: 3 });
    expect(parseShopFilters(searchParams(one))).toEqual({ ...filters, brands: [B1] });
    const two = storeQueryHref("/products", { filters: { ...filters, brands: [B1, B2] } });
    expect(parseShopFilters(searchParams(two))).toEqual({ ...filters, brands: [B1, B2] });
  });
});

describe("shopFormHref", () => {
  it("writes the address the links write, from a filter form's fields", () => {
    const filters = { ...NO_SHOP_FILTERS, min: 100, colors: ["red", "navy blue"], sizes: ["xl"], stock: true };
    const rest: [string, string][] = [["category", "k"], ["view", "all"], ["search", "red mug"], ["sort", "newest"]];
    const fields: [string, string][] = [...rest, ["min", "100"], ["max", ""], ["color", "red"], ["color", "navy blue"], ["size", "xl"], ["rating", ""], ["stock", "1"]];
    const query = { category: "k", all: true, search: "red mug", sort: "newest" };
    expect(shopFormHref("/products", fields)).toBe(storeQueryHref("/products", { ...query, filters }));
    expect(shopFormHref("/products", [...fields, ["brand", B1]])).toBe(storeQueryHref("/products", { ...query, brand: B1, filters }));
    expect(shopFormHref("/products", [...fields, ["brand", B1], ["brand", B2]])).toBe(storeQueryHref("/products", { ...query, filters: { ...filters, brands: [B1, B2] } }));
    expect(shopFormHref("/products", [["min", " "], ["rating", ""]])).toBe("/products");
  });

  it("reads Arabic digits, and swaps a price range typed the wrong way round", () => {
    expect(shopFormHref("/products", [["min", "٥٠٠"], ["max", "100"]])).toBe("/products?min=100&max=500");
  });
});
