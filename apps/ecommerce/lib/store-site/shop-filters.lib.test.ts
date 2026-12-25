import { describe, expect, it } from "vitest";
import {
  categoryMoveFilters,
  NO_SHOP_FILTERS,
  SHOP_FILTERS_MIN_PRODUCTS,
  SHOP_INDEX_MAX_PRODUCTS,
  colorKey,
  inStoreCategory,
  matchShopRows,
  parseShopFilters,
  shopFacets,
  shopFilterCount,
  shopFilterParams,
  sizeKey,
  type ShopFilters,
  type ShopIndex,
  type ShopIndexRow,
} from "./shop-filters.lib";

const UUID_A = "0b8f6f1e-6a38-4a3b-9c1d-2f5c7a1e9b01";
const UUID_B = "1c9a7a2f-7b49-4b4c-8d2e-3a6d8b2f0c02";

const base: ShopIndexRow = {
  id: "p0",
  price: 100,
  onSale: false,
  rating: null,
  inStock: true,
  brandId: null,
  sellerCategoryId: null,
  categoryId: null,
  variants: [],
};

function row(id: string, patch: Partial<ShopIndexRow> = {}): ShopIndexRow {
  return { ...base, id, ...patch };
}

const v = (colors: string[], sizes: string[], inStock = true) => ({ colors, sizes, inStock });

describe("constants", () => {
  it("exports the thresholds", () => {
    expect(SHOP_FILTERS_MIN_PRODUCTS).toBe(8);
    expect(SHOP_INDEX_MAX_PRODUCTS).toBe(5000);
  });
});

describe("keys", () => {
  it("merges known colours across languages and case", () => {
    expect(colorKey("أحمر")).toBe(colorKey(" RED "));
    expect(colorKey("أحمر")).toBe("red");
    expect(colorKey("رمادي")).toBe("grey");
  });
  it("collapses spaces and case for unknown colours", () => {
    expect(colorKey("Dusty  Rose")).toBe(colorKey("dusty rose"));
    expect(colorKey("Dusty  Rose")).toBe("dusty rose");
  });
  it("merges sizes ignoring case and spaces", () => {
    expect(sizeKey(" XL ")).toBe("xl");
    expect(sizeKey("One   Size")).toBe("one size");
  });
  it("reads XXL as 2XL and XXXL as 3XL", () => {
    expect(sizeKey("XXL")).toBe("2xl");
    expect(sizeKey("2XL")).toBe("2xl");
    expect(sizeKey(" xxxl ")).toBe("3xl");
    expect(sizeKey("3xl")).toBe("3xl");
    expect(parseShopFilters({ size: ["XXL", "2xl"] }).sizes).toEqual(["2xl"]);
  });
  it("treats object property names as plain text", () => {
    for (const name of ["constructor", "__proto__", "toString"]) {
      expect(colorKey(name)).toBe(name.toLowerCase());
      expect(sizeKey(name)).toBe(name.toLowerCase());
    }
  });
});

describe("parseShopFilters", () => {
  it("swaps min and max", () => {
    expect(parseShopFilters({ min: "900", max: "100" })).toMatchObject({ min: 100, max: 900 });
  });
  it("ignores junk", () => {
    expect(parseShopFilters({ min: "abc", rating: "5", sale: "yes" })).toEqual(NO_SHOP_FILTERS);
    expect(parseShopFilters({ min: "-5", max: "Infinity", stock: "0", brand: "not-a-uuid" })).toEqual(NO_SHOP_FILTERS);
  });
  it("caps repeated values", () => {
    expect(parseShopFilters({ color: Array(50).fill(0).map((_, i) => `c${i}`) }).colors).toHaveLength(20);
  });
  it("drops values over 60 characters", () => {
    expect(parseShopFilters({ color: "x".repeat(200) }).colors).toEqual([]);
    expect(parseShopFilters({ size: "x".repeat(61) }).sizes).toEqual([]);
  });
  it("dedupes and normalises", () => {
    expect(parseShopFilters({ color: ["RED", "أحمر", "red"], size: ["XL", "xl"] })).toMatchObject({ colors: ["red"], sizes: ["xl"] });
  });
  it("accepts rating 3 and 4, sale and stock", () => {
    expect(parseShopFilters({ rating: "4", sale: "1", stock: "1" })).toMatchObject({ rating: 4, sale: true, stock: true });
    expect(parseShopFilters({ rating: "3" }).rating).toBe(3);
  });
  it("accepts uuid brands only", () => {
    expect(parseShopFilters({ brand: [UUID_A.toUpperCase(), "nope", UUID_B] }).brands).toEqual([UUID_A, UUID_B]);
  });
  it("round-trips through shopFilterParams", () => {
    const f: ShopFilters = { min: 10, max: 500, colors: ["red", "dusty rose"], sizes: ["m", "38"], brands: [UUID_A], rating: 4, sale: true, stock: true };
    const query: Record<string, string[]> = {};
    for (const [k, val] of shopFilterParams(f)) (query[k] ??= []).push(val);
    expect(parseShopFilters(query)).toEqual(f);
    expect(shopFilterParams(NO_SHOP_FILTERS)).toEqual([]);
  });
  it("counts picks", () => {
    expect(shopFilterCount(NO_SHOP_FILTERS)).toBe(0);
    expect(shopFilterCount({ ...NO_SHOP_FILTERS, min: 1, max: 2, colors: ["a", "b"], sale: true })).toBe(4);
  });
});

describe("matchShopRows", () => {
  it("needs one variant to carry both colour and size", () => {
    const r = row("p1", { variants: [v(["red"], ["s"]), v(["blue"], ["l"])] });
    expect(matchShopRows([r], { ...NO_SHOP_FILTERS, colors: ["red"], sizes: ["l"] })).toEqual([]);
    expect(matchShopRows([r], { ...NO_SHOP_FILTERS, colors: ["red"], sizes: ["s"] })).toEqual([r]);
  });
  it("ORs within a group, ANDs between groups", () => {
    const a = row("a", { variants: [v(["red"], ["s"])], brandId: UUID_A });
    const b = row("b", { variants: [v(["blue"], ["s"])], brandId: UUID_B });
    expect(matchShopRows([a, b], { ...NO_SHOP_FILTERS, colors: ["red", "blue"] })).toHaveLength(2);
    expect(matchShopRows([a, b], { ...NO_SHOP_FILTERS, colors: ["red", "blue"], brands: [UUID_B] })).toEqual([b]);
  });
  it("in stock needs the same variant in stock", () => {
    const r = row("p", { variants: [v(["red"], ["s"], false), v(["blue"], ["s"], true)] });
    expect(matchShopRows([r], { ...NO_SHOP_FILTERS, colors: ["red"], stock: true })).toEqual([]);
    expect(matchShopRows([r], { ...NO_SHOP_FILTERS, colors: ["blue"], stock: true })).toEqual([r]);
  });
  it("in stock alone uses the product", () => {
    const out = row("o", { inStock: false });
    expect(matchShopRows([out, row("i")], { ...NO_SHOP_FILTERS, stock: true }).map((x) => x.id)).toEqual(["i"]);
  });
  it("filters price, rating and sale; a null price fails a price filter", () => {
    const rows = [row("a", { price: 50 }), row("b", { price: 150, rating: 4.5, onSale: true }), row("c", { price: null })];
    expect(matchShopRows(rows, { ...NO_SHOP_FILTERS, min: 100 }).map((x) => x.id)).toEqual(["b"]);
    expect(matchShopRows(rows, { ...NO_SHOP_FILTERS, max: 100 }).map((x) => x.id)).toEqual(["a"]);
    expect(matchShopRows(rows, { ...NO_SHOP_FILTERS, rating: 4 }).map((x) => x.id)).toEqual(["b"]);
    expect(matchShopRows(rows, { ...NO_SHOP_FILTERS, sale: true }).map((x) => x.id)).toEqual(["b"]);
    expect(matchShopRows(rows, NO_SHOP_FILTERS)).toHaveLength(3);
  });
});

function makeIndex(rows: ShopIndexRow[]): ShopIndex {
  return {
    rows,
    colors: {
      red: { label: "Red", hex: "#ef4444" },
      blue: { label: "Blue", hex: "#3b82f6" },
      green: { label: "Green", hex: "#22c55e" },
    },
    sizes: {
      xs: { label: "XS" }, s: { label: "S" }, m: { label: "M" }, xl: { label: "XL" }, "2xl": { label: "2XL" },
      "38": { label: "38" }, "40": { label: "40" }, "one size": { label: "One size" }, "a-b": { label: "A-B" },
    },
  };
}

describe("shopFacets", () => {
  const rows = [
    row("1", { price: 100, variants: [v(["red"], ["s"]), v(["blue"], ["l"])] , brandId: UUID_A, onSale: true, rating: 4 }),
    row("2", { price: 300, variants: [v(["blue"], ["m"], false)], brandId: UUID_B, inStock: false, rating: 3 }),
    row("3", { price: 500, variants: [v(["green"], ["s"]), v(["red"], ["xl"])], brandId: UUID_B }),
    row("4", { price: 250, variants: [v(["blue"], ["s"])], brandId: UUID_A }),
  ];
  const index = makeIndex(rows);

  it("every count equals the list picking it opens", () => {
    for (const f of [
      NO_SHOP_FILTERS,
      { ...NO_SHOP_FILTERS, colors: ["red"] },
      { ...NO_SHOP_FILTERS, sizes: ["s"], stock: true },
      { ...NO_SHOP_FILTERS, colors: ["blue"], sizes: ["s"], stock: true, min: 100 },
    ] as ShopFilters[]) {
      const facets = shopFacets(index, rows, f);
      for (const c of facets.colors) {
        expect(c.count).toBe(matchShopRows(rows, { ...f, colors: [c.key] }).length);
      }
      for (const s of facets.sizes) {
        expect(s.count).toBe(matchShopRows(rows, { ...f, sizes: [s.key] }).length);
      }
      for (const b of facets.brands) {
        expect(b.count).toBe(matchShopRows(rows, { ...f, brands: [b.key] }).length);
      }
      expect(facets.sale).toBe(matchShopRows(rows, { ...f, sale: true }).length);
      expect(facets.stock).toBe(matchShopRows(rows, { ...f, stock: true }).length);
      expect(facets.rating3).toBe(matchShopRows(rows, { ...f, rating: 3 }).length);
      expect(facets.rating4).toBe(matchShopRows(rows, { ...f, rating: 4 }).length);
    }
  });

  it("a group's counts ignore its own picks", () => {
    const facets = shopFacets(index, rows, { ...NO_SHOP_FILTERS, colors: ["red"] });
    expect(facets.colors.find((c) => c.key === "blue")!.count).toBe(3);
    expect(facets.colors.find((c) => c.key === "blue")!.count).toBe(matchShopRows(rows, { ...NO_SHOP_FILTERS, colors: ["blue"] }).length);
  });

  it("red + L lists nothing and the count agrees", () => {
    const f = { ...NO_SHOP_FILTERS, colors: ["red"], sizes: ["l"] };
    expect(matchShopRows(rows, f)).toEqual([]);
    const facets = shopFacets(index, rows, { ...NO_SHOP_FILTERS, colors: ["red"] });
    expect(facets.sizes.find((s) => s.key === "l")?.count ?? 0).toBe(0);
  });

  it("keeps a picked choice at count 0, with its label and hex", () => {
    const facets = shopFacets(index, rows, { ...NO_SHOP_FILTERS, colors: ["green"], sizes: ["m"] });
    const green = facets.colors.find((c) => c.key === "green")!;
    expect(green).toMatchObject({ label: "Green", hex: "#22c55e" });
    const picked = shopFacets(index, rows, { ...NO_SHOP_FILTERS, colors: ["green", "red"], sizes: ["m"] });
    expect(picked.colors.find((c) => c.key === "red")!.count).toBe(0);
  });

  it("orders sizes: letters, numbers, then the rest", () => {
    const sizeRows = [
      row("a", { variants: [v(["red"], ["one size"]), v(["red"], ["40"]), v(["red"], ["2xl"]), v(["red"], ["xs"])] }),
      row("b", { variants: [v(["red"], ["38"]), v(["red"], ["xl"]), v(["red"], ["s"]), v(["red"], ["m"])] }),
    ];
    const facets = shopFacets(makeIndex(sizeRows), sizeRows, NO_SHOP_FILTERS);
    expect(facets.sizes.map((s) => s.key)).toEqual(["xs", "s", "m", "xl", "2xl", "38", "40", "one size"]);
  });

  it("hides groups that cannot narrow the list", () => {
    const plain = [row("a"), row("b", { price: 120 })];
    const f = shopFacets(makeIndex(plain), plain, NO_SHOP_FILTERS);
    expect(f.colors).toEqual([]);
    expect(f.sizes).toEqual([]);
    expect(f.brands).toEqual([]);
    expect(f.price).toBeNull(); // 120 < 2 x 100
    expect(f.sale).toBe(0); // none on sale
    expect(f.stock).toBe(0); // none out of stock
    expect(f.rating3).toBe(0);
    expect(f.rating4).toBe(0);
  });

  it("hides sale when all are on sale, stock when none is in stock", () => {
    const all = [row("a", { onSale: true }), row("b", { onSale: true, inStock: false })];
    const f = shopFacets(makeIndex(all), all, NO_SHOP_FILTERS);
    expect(f.sale).toBe(0);
    expect(f.stock).toBeGreaterThan(0);
    const none = [row("a", { inStock: false }), row("b", { inStock: false })];
    expect(shopFacets(makeIndex(none), none, NO_SHOP_FILTERS).stock).toBe(0);
  });

  it("hides a group with fewer than 2 choices", () => {
    const one = [row("a", { variants: [v(["red"], ["s"])], brandId: UUID_A }), row("b", { variants: [v(["red"], ["s"])], brandId: UUID_A })];
    const f = shopFacets(makeIndex(one), one, NO_SHOP_FILTERS);
    expect(f.colors).toEqual([]);
    expect(f.sizes).toEqual([]);
    expect(f.brands).toEqual([]);
  });

  it("shows price when max >= 2 x min", () => {
    expect(shopFacets(index, rows, NO_SHOP_FILTERS).price).toEqual({ min: 100, max: 500 });
  });

  it("keeps the group shown while a pick narrows the list", () => {
    const facets = shopFacets(index, rows, { ...NO_SHOP_FILTERS, brands: [UUID_A] });
    expect(facets.brands.map((b) => b.key).sort()).toEqual([UUID_A, UUID_B].sort());
  });
});

describe("inStoreCategory", () => {
  const ids = { a: "11111111-1111-1111-1111-111111111111", b: "22222222-2222-2222-2222-222222222222", c: "33333333-3333-3333-3333-333333333333" };
  const category = {
    sellerCategoryId: "sc-main",
    sourceCategoryId: ids.a,
    categoryIds: [],
    children: [{ sellerCategoryId: "sc-child", sourceCategoryId: ids.b }],
  };
  it("matches its own and its children's products", () => {
    expect(inStoreCategory(row("1", { sellerCategoryId: "sc-main" }), category)).toBe(true);
    expect(inStoreCategory(row("2", { sellerCategoryId: "sc-child" }), category)).toBe(true);
    expect(inStoreCategory(row("3", { sellerCategoryId: "other" }), category)).toBe(false);
  });
  it("matches unlinked products of the source categories", () => {
    expect(inStoreCategory(row("4", { categoryId: ids.a }), category)).toBe(true);
    expect(inStoreCategory(row("5", { categoryId: ids.b }), category)).toBe(true);
    expect(inStoreCategory(row("6", { categoryId: ids.c }), category)).toBe(false);
    // linked to another seller category: the source does not pull it in
    expect(inStoreCategory(row("7", { sellerCategoryId: "other", categoryId: ids.a }), category)).toBe(false);
  });
  it("a category with no sources matches only its own rows", () => {
    const bare = { sellerCategoryId: "sc", sourceCategoryId: null, categoryIds: [], children: [] };
    expect(inStoreCategory(row("8", { sellerCategoryId: "sc" }), bare)).toBe(true);
    expect(inStoreCategory(row("9", { categoryId: ids.a }), bare)).toBe(false);
  });
  it("a Tallaby root holds only unlinked products of its categories", () => {
    const root = { sellerCategoryId: null, sourceCategoryId: null, categoryIds: [ids.a, ids.b], children: [] };
    expect(inStoreCategory(row("10", { categoryId: ids.a }), root)).toBe(true);
    expect(inStoreCategory(row("11", { categoryId: ids.c }), root)).toBe(false);
    expect(inStoreCategory(row("12", { categoryId: ids.a, sellerCategoryId: "x" }), root)).toBe(false);
    expect(inStoreCategory(row("13", { categoryId: null }), root)).toBe(false);
    expect(inStoreCategory(row("14", { categoryId: ids.a }), { ...root, categoryIds: [] })).toBe(false);
  });
  it("an unlinked product with no category matches nothing", () => {
    expect(inStoreCategory(row("15"), category)).toBe(false);
  });
});

describe("categoryMoveFilters", () => {
  it("drops the picks that belong to the category left, and keeps rating, sale and stock", () => {
    const all: ShopFilters = { min: 1, max: 2, colors: ["red"], sizes: ["m"], brands: ["b"], rating: 4, sale: true, stock: true };
    expect(categoryMoveFilters(all)).toEqual({ ...NO_SHOP_FILTERS, rating: 4, sale: true, stock: true });
  });

  it("is undefined when nothing is left", () => {
    expect(categoryMoveFilters(undefined)).toBeUndefined();
    expect(categoryMoveFilters({ ...NO_SHOP_FILTERS, colors: ["red"] })).toBeUndefined();
  });
});
