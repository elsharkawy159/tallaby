import { describe, expect, it } from "vitest";
import type { TemplateDemo } from "@workspace/store-sections/templates";
import { demoShopCatalog, demoShopCategories, demoShopIndex } from "./demo-shop-index.lib";
import { NO_SHOP_FILTERS } from "./shop-filters.lib";

const product = (id: string, over: Partial<TemplateDemo["products"][number]> = {}): TemplateDemo["products"][number] => ({
  id,
  title: { ar: `منتج ${id}`, en: `Product ${id}` },
  slug: id,
  image: null,
  price: 100,
  compareAtPrice: null,
  isFeatured: false,
  categoryId: "bags",
  inStock: true,
  createdAt: "2026-01-01T00:00:00Z",
  rating: null,
  sold90: 0,
  sold14: 0,
  ...over,
});
const S = { ar: "S", en: "S" };
const N36 = { ar: "٣٦", en: "36" };
const demo: TemplateDemo = {
  store: { name: { ar: "متجر", en: "Store" }, description: { ar: "", en: "" } },
  // The demo's own counts are only for its cards: 99 is not what the page lists.
  categories: [
    { id: "bags", name: { ar: "حقائب", en: "Bags" }, image: "https://x.test/bags.jpg", productCount: 99 },
    { id: "shoes", name: { ar: "أحذية", en: "Shoes" }, image: null, productCount: 99 },
    { id: "empty", name: { ar: "فارغ", en: "Empty" }, image: null, productCount: 99 },
  ],
  products: [
    product("1", { price: 50, compareAtPrice: 80 }),
    product("2", { price: 400, rating: 4.5, variants: [S, N36] }),
    product("3", { inStock: false, variants: [S] }),
    product("4", { categoryId: "shoes", compareAtPrice: 90 }),
    ...["5", "6", "7", "8"].map((id) => product(id, { categoryId: "shoes" })),
  ],
};
const ids = (products: { id: string }[]) => products.map((p) => p.id);
const listed = (query: Partial<Parameters<typeof demoShopCatalog>[2]>, from = demo) => demoShopCatalog(from, "en", { page: 1, ...query }, 24);

describe("demoShopIndex", () => {
  it("covers every demo product and its category, without its made-up rating", () => {
    const { rows } = demoShopIndex(demo, "ar");
    expect(ids(rows)).toEqual(ids(demo.products));
    expect(rows.map((r) => r.sellerCategoryId)).toEqual(demo.products.map((p) => p.categoryId));
    expect(rows[0]).toMatchObject({ price: 50, onSale: true, inStock: true, rating: null, brandId: null, variants: [] });
    expect(rows[1]!.rating).toBeNull();
    // A compare-at price under the price is not a sale, as on the card.
    expect(rows[3]!.onSale).toBe(false);
  });

  it("reads the options as sizes, one key in both languages, and invents no colour", () => {
    const ar = demoShopIndex(demo, "ar");
    expect(Object.keys(ar.sizes)).toEqual(Object.keys(demoShopIndex(demo, "en").sizes));
    expect(ar.sizes["36"]).toEqual({ label: "٣٦" });
    expect(ar.rows[2]!.variants).toEqual([{ colors: [], sizes: ["s"], inStock: false }]);
    expect(ar.colors).toEqual({});
  });
});

describe("demoShopCategories", () => {
  it("counts the products it lists and leaves out an empty category", () => {
    expect(demoShopCategories(demo).map((c) => [c.key, c.productCount, c.name, c.nameAr])).toEqual([
      ["bags", 3, "Bags", "حقائب"],
      ["shoes", 5, "Shoes", "أحذية"],
    ]);
  });
});

describe("demoShopCatalog", () => {
  it("lists what a pick matches, with the counts to offer", () => {
    const { page, listing } = listed({ category: "bags", filters: { ...NO_SHOP_FILTERS, sale: true } });
    expect(ids(page.products as { id: string }[])).toEqual(["1"]);
    expect(page.total).toBe(1);
    expect(listing.facets).toMatchObject({ sale: 1, brands: [], colors: [] });
    expect(page.query.filters?.sale).toBe(true);
  });

  it("searches the title in either language", () => {
    expect(listed({ search: "منتج 7" }).page.total).toBe(1);
    expect(listed({ search: "PRODUCT 7" }).page.total).toBe(1);
  });

  it("ignores a colour, a size or a brand the demo store doesn't have", () => {
    const { page, listing } = listed({ filters: { ...NO_SHOP_FILTERS, colors: ["red"], sizes: ["99"], brands: ["11111111-1111-4111-8111-111111111111"] } });
    expect(page.total).toBe(8);
    expect(page.query.filters).toBeUndefined();
    expect(listing.applied).toEqual(NO_SHOP_FILTERS);
  });

  it("offers no filters under 8 products", () => {
    expect(listed({}, { ...demo, products: demo.products.slice(0, 7) }).listing.facets).toBeNull();
    expect(listed({}).listing.facets).not.toBeNull();
  });

  it("lists one page at a time, and nothing past the last", () => {
    const at = (page: number) => ids(demoShopCatalog(demo, "en", { page }, 3).page.products as { id: string }[]);
    expect(at(3)).toEqual(["7", "8"]);
    expect(at(4)).toEqual([]);
  });
});
