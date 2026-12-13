import { describe, expect, it } from "vitest";
import { buildCategoryOptions, categoryFilterValue, parseCategoryFilter } from "./product-category-filter.lib";
import { parseProductsFilters } from "./products-view.lib";

const A = "3f2b8c1e-7a4d-4e21-9b6a-0c5d8e7f1a2b";
const B = "11111111-1111-4111-8111-111111111111";

describe("category filter value", () => {
  it("reads a store category id (old links) and a Tallaby one", () => {
    expect(parseCategoryFilter(A)).toEqual({ kind: "store", id: A });
    expect(parseCategoryFilter(A.toUpperCase())).toEqual({ kind: "store", id: A });
    expect(parseCategoryFilter(`t:${A}`)).toEqual({ kind: "tallaby", id: A });
    expect(parseCategoryFilter(`T:${A.toUpperCase()}`)).toEqual({ kind: "tallaby", id: A });
  });

  it("rejects anything else", () => {
    for (const bad of ["", null, undefined, "t:", "t:1 OR 1=1", `x:${A}`, `${A}x`, `t:${A},${B}`]) {
      expect(parseCategoryFilter(bad)).toBeNull();
    }
  });

  it("round-trips through the list filters", () => {
    expect(categoryFilterValue(null)).toBe("");
    expect(parseProductsFilters({ category: A }).category).toBe(A);
    expect(parseProductsFilters({ category: `t:${A}` }).category).toBe(`t:${A}`);
    expect(parseProductsFilters({ category: "t:nope" }).category).toBe("");
  });
});

describe("category options", () => {
  const row = (id: string, name: string, parentId: string | null = null, nameAr: string | null = null) => ({ id, parentId, name, nameAr });

  it("lists every store category as a tree with paths, siblings by name, then Tallaby ones", () => {
    const options = buildCategoryOptions(
      [row("men", "Men", "clothes"), row("shoes", "Shoes"), row("clothes", "Clothes"), row("boots", "Boots", "men"), row("kids", "Kids", "clothes")],
      [
        { id: B, name: "Toys", nameAr: null },
        { id: A, name: "Books", nameAr: null },
        { id: B, name: "Toys", nameAr: null },
      ],
      "en",
    );
    expect(options).toEqual([
      { id: "clothes", name: "Clothes" },
      { id: "kids", name: "Clothes › Kids" },
      { id: "men", name: "Clothes › Men" },
      { id: "boots", name: "Clothes › Men › Boots" },
      { id: "shoes", name: "Shoes" },
      { id: `t:${A}`, name: "Books" },
      { id: `t:${B}`, name: "Toys" },
    ]);
  });

  it("uses the dashboard language, falling back to the other one", () => {
    const options = buildCategoryOptions(
      [row("c1", "Bags", null, "شنط"), row("c2", "Watches", null, null)],
      [{ id: A, name: null, nameAr: "كتب" }],
      "ar",
    );
    // The Arabic collation puts Arabic script first.
    expect(options.map((o) => o.name)).toEqual(["شنط", "Watches", "كتب"]);
  });

  it("drops nameless rows but keeps their children", () => {
    const options = buildCategoryOptions([row("p", ""), row("c", "Child", "p")], [{ id: A, name: null, nameAr: null }], "en");
    expect(options).toEqual([{ id: "c", name: "Child" }]);
  });
});
