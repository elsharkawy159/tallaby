import { describe, expect, it } from "vitest";
import { categoryChips, categoryRows, categoryTrail, isCategoryLanding, landingSubCategories, listsAllOfMainCategory, subCategoriesOf } from "./category-landing.lib";
import { NO_SHOP_FILTERS } from "./shop-filters.lib";

const categories = [
  { key: "rough", childKeys: ["wires", "pipes", "gone"] },
  { key: "wires", childKeys: [] },
  { key: "pipes", childKeys: [] },
  { key: "lamps", childKeys: [] },
];
const keys = (list: { key: string }[]) => list.map((c) => c.key);

describe("main category page", () => {
  it("lists a main category's sub-categories in order, skipping ones the store doesn't show", () => {
    expect(keys(subCategoriesOf(categories[0], categories))).toEqual(["wires", "pipes"]);
    expect(keys(landingSubCategories(categories, { category: "rough" }))).toEqual(["wires", "pipes"]);
  });

  it("lists products for a sub-category, a category without sub-categories, and no category", () => {
    for (const category of ["wires", "lamps", undefined]) {
      expect(landingSubCategories(categories, { category })).toEqual([]);
      expect(listsAllOfMainCategory(categories, { category, page: 1 }, "all")).toBe(false);
    }
  });

  it("lists every product with view=all, a search, a brand, a sort or a later page", () => {
    const main = { category: "rough", page: 1 };
    expect(listsAllOfMainCategory(categories, main, undefined)).toBe(false);
    expect(listsAllOfMainCategory(categories, main, "grid")).toBe(false);
    expect(listsAllOfMainCategory(categories, main, "all")).toBe(true);
    expect(listsAllOfMainCategory(categories, { ...main, search: "wire" }, undefined)).toBe(true);
    expect(listsAllOfMainCategory(categories, { ...main, brand: "b1" }, undefined)).toBe(true);
    expect(listsAllOfMainCategory(categories, { ...main, sort: "newest" }, undefined)).toBe(true);
    expect(listsAllOfMainCategory(categories, { ...main, page: 2 }, undefined)).toBe(true);
    expect(listsAllOfMainCategory(categories, { ...main, filters: { ...NO_SHOP_FILTERS, stock: true } }, undefined)).toBe(true);
    expect(listsAllOfMainCategory(categories, { ...main, filters: NO_SHOP_FILTERS }, undefined)).toBe(false);
    expect(landingSubCategories(categories, { category: "rough", all: true })).toEqual([]);
  });
});

describe("category trail, chips and tiles at any level (F-125)", () => {
  // el › phones › cases › leather, and el › tvs; lamps alone.
  const tree = [
    { key: "el", parentKey: null, childKeys: ["phones", "tvs"] },
    { key: "phones", parentKey: "el", childKeys: ["cases", "chargers"] },
    { key: "cases", parentKey: "phones", childKeys: ["leather"] },
    { key: "leather", parentKey: "cases", childKeys: [] },
    { key: "chargers", parentKey: "phones", childKeys: [] },
    { key: "tvs", parentKey: "el", childKeys: [] },
    { key: "lamps", parentKey: null, childKeys: [] },
  ];
  const chips = (key: string | undefined) => {
    const found = categoryChips(key, tree);
    return found && [found.all.key, ...keys(found.categories)];
  };

  it("goes from the main category down to the open one", () => {
    expect(keys(categoryTrail("leather", tree))).toEqual(["el", "phones", "cases", "leather"]);
    expect(keys(categoryTrail("tvs", tree))).toEqual(["el", "tvs"]);
    expect(keys(categoryTrail("lamps", tree))).toEqual(["lamps"]);
    expect(categoryTrail("gone", tree)).toEqual([]);
    expect(categoryTrail(undefined, tree)).toEqual([]);
  });

  it("chips: a category that holds others and those, else the one it sits in and its siblings", () => {
    expect(chips("phones")).toEqual(["phones", "cases", "chargers"]);
    expect(chips("chargers")).toEqual(["phones", "cases", "chargers"]);
    expect(chips("leather")).toEqual(["cases", "leather"]);
    expect(chips("el")).toEqual(["el", "phones", "tvs"]);
    expect(chips("tvs")).toEqual(["el", "phones", "tvs"]);
    expect(chips("lamps")).toBeNull();
    expect(chips(undefined)).toBeNull();
  });

  it("opens on the ones directly in it at every level", () => {
    expect(keys(landingSubCategories(tree, { category: "phones" }))).toEqual(["cases", "chargers"]);
    expect(keys(landingSubCategories(tree, { category: "cases" }))).toEqual(["leather"]);
    expect(landingSubCategories(tree, { category: "leather" })).toEqual([]);
    expect(listsAllOfMainCategory(tree, { category: "cases", page: 1 }, "all")).toBe(true);
  });
});

describe("isCategoryLanding: the page that carries the category's description (F-165)", () => {
  it("is a category's first page, however it is sorted", () => {
    expect(isCategoryLanding({ category: "women", page: 1 })).toBe(true);
    expect(isCategoryLanding({ page: 1 })).toBe(false);
  });

  it("is not a narrowed list, a later page or view=all", () => {
    for (const more of [{ page: 2 }, { page: 1, all: true }, { page: 1, search: "x" }, { page: 1, brand: "b" }, { page: 1, filters: { ...NO_SHOP_FILTERS, stock: true } }])
      expect(isCategoryLanding({ category: "women", ...more })).toBe(false);
    expect(isCategoryLanding({ category: "women", page: 1, filters: NO_SHOP_FILTERS })).toBe(true);
  });
});

describe("the filter column's categories", () => {
  const tree = [
    { key: "women", parentKey: null, childKeys: ["dresses", "shoes"] },
    { key: "dresses", parentKey: "women", childKeys: ["long", "short"] },
    { key: "shoes", parentKey: "women", childKeys: [] },
    { key: "long", parentKey: "dresses", childKeys: [] },
    { key: "short", parentKey: "dresses", childKeys: [] },
    { key: "men", parentKey: null, childKeys: [] },
  ];
  const drawn = (key?: string) => categoryRows(key, tree).map((r) => `${"-".repeat(r.depth)}${r.category.key}${r.all ? " all" : ""}${r.current ? " *" : ""}`);

  it("lists the main categories until one with others inside is open", () => {
    expect(drawn()).toEqual(["women", "men"]);
    expect(drawn("men")).toEqual(["women", "men *"]);
  });

  it("lists the way down, then the open category's own, else its siblings", () => {
    expect(drawn("women")).toEqual(["women all *", "-dresses", "-shoes"]);
    expect(drawn("dresses")).toEqual(["women", "-dresses all *", "--long", "--short"]);
    expect(drawn("short")).toEqual(["women", "-dresses all", "--long", "--short *"]);
  });

  it("is empty when there is one category or none", () => {
    expect(categoryRows(undefined, [tree[5]!])).toEqual([]);
    expect(categoryRows(undefined, [])).toEqual([]);
  });
});
