import { describe, expect, it } from "vitest";
import { landingSubCategories, listsAllOfMainCategory, subCategoriesOf } from "./category-landing.lib";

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
    expect(landingSubCategories(categories, { category: "rough", all: true })).toEqual([]);
  });
});
