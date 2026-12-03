import { describe, expect, it } from "vitest";
import {
  MAX_CATEGORY_DEPTH,
  canPlaceCategory,
  categoryHeight,
  categoryParentChain,
  categoryPaths,
  categoryWithDescendants,
  flattenCategoryTree,
  type CategoryTreeItem,
} from "./category-tree.lib";

const item = (id: string, position: number, parentId: string | null = null): CategoryTreeItem => ({ id, parentId, position });
const ids = (items: CategoryTreeItem[]) => items.map((i) => i.id);

describe("flattenCategoryTree", () => {
  it("is the position order when nothing has a parent (today's stores)", () => {
    const list = [item("c", 2), item("a", 0), item("b", 1)];
    expect(ids(flattenCategoryTree(list))).toEqual(["a", "b", "c"]);
  });

  it("puts each main category before its children, both by position", () => {
    const list = [
      item("finish", 1),
      item("rough", 0),
      item("wires", 5, "rough"),
      item("pipes", 3, "rough"),
      item("paint", 4, "finish"),
      item("lamps", 2),
    ];
    expect(ids(flattenCategoryTree(list))).toEqual(["rough", "pipes", "wires", "finish", "paint", "lamps"]);
  });

  it("keeps the input order on equal positions (stable)", () => {
    const list = [item("x", 0), item("y", 0), item("y2", 0, "y"), item("y1", 0, "y")];
    expect(ids(flattenCategoryTree(list))).toEqual(["x", "y", "y2", "y1"]);
  });

  it("treats a child whose parent is missing as a main category", () => {
    const list = [item("orphan", 1, "gone"), item("a", 0)];
    expect(ids(flattenCategoryTree(list))).toEqual(["a", "orphan"]);
  });

  it("orders five levels, each branch together", () => {
    const list = [item("l5", 0, "l4"), item("l4", 0, "l3"), item("z", 1), item("l3", 1, "l2"), item("l3a", 0, "l2"), item("l2", 0, "l1"), item("l1", 0)];
    expect(ids(flattenCategoryTree(list))).toEqual(["l1", "l2", "l3a", "l3", "l4", "l5", "z"]);
  });

  it("never drops an item or hangs on a self-parent or a loop", () => {
    const list = [item("a", 0), item("self", 1, "self"), item("x", 2, "y"), item("y", 3, "z"), item("z", 4, "x"), item("under", 5, "y")];
    const flat = ids(flattenCategoryTree(list));
    expect([...flat].sort()).toEqual(["a", "self", "under", "x", "y", "z"]);
    expect(flat).toHaveLength(6);
  });

  it("does not mutate its input", () => {
    const list = [item("b", 1), item("a", 0)];
    flattenCategoryTree(list);
    expect(ids(list)).toEqual(["b", "a"]);
  });
});

/** electronics › phones › accessories › cases › leather, electronics › tvs, gifts */
const deep = [
  item("electronics", 0),
  item("phones", 0, "electronics"),
  item("tvs", 1, "electronics"),
  item("accessories", 0, "phones"),
  item("cases", 0, "accessories"),
  item("leather", 0, "cases"),
  item("gifts", 1),
];

describe("categoryWithDescendants", () => {
  it("is the category and everything inside it, at any level", () => {
    expect(categoryWithDescendants("electronics", deep)).toEqual(["electronics", "phones", "accessories", "cases", "leather", "tvs"]);
    expect(categoryWithDescendants("accessories", deep)).toEqual(["accessories", "cases", "leather"]);
  });

  it("is just the id for a category with nothing inside or an unknown id", () => {
    expect(categoryWithDescendants("leather", deep)).toEqual(["leather"]);
    expect(categoryWithDescendants("nope", deep)).toEqual(["nope"]);
  });
});

describe("categoryParentChain and categoryPaths", () => {
  it("goes from the category up to its main category, nearest first", () => {
    expect(categoryParentChain("cases", deep)).toEqual(["cases", "accessories", "phones", "electronics"]);
    expect(categoryParentChain("gifts", deep)).toEqual(["gifts"]);
    expect(categoryParentChain("nope", deep)).toEqual(["nope"]);
    expect(categoryParentChain("orphan", [item("orphan", 0, "gone")])).toEqual(["orphan"]);
  });

  it("gives each path from the main category down", () => {
    expect(ids(categoryPaths(deep).get("cases")!)).toEqual(["electronics", "phones", "accessories", "cases"]);
  });
});

describe("canPlaceCategory", () => {
  it("allows five levels, counting what the moved category holds", () => {
    expect(MAX_CATEGORY_DEPTH).toBe(5);
    expect(categoryHeight("accessories", deep)).toBe(3);
    expect(categoryHeight("leather", deep)).toBe(1);
    expect(canPlaceCategory(deep, null, "cases")).toBe(true);
    expect(canPlaceCategory(deep, null, "leather")).toBe(false);
    expect(canPlaceCategory(deep, "accessories", "tvs")).toBe(true);
    expect(canPlaceCategory(deep, "phones", "tvs")).toBe(false);
    expect(canPlaceCategory(deep, "phones", "gifts")).toBe(true);
    expect(canPlaceCategory(deep, "phones", null)).toBe(true);
  });

  it("refuses itself, anything inside it and an unknown parent", () => {
    expect(canPlaceCategory(deep, "phones", "phones")).toBe(false);
    expect(canPlaceCategory(deep, "phones", "cases")).toBe(false);
    expect(canPlaceCategory(deep, "phones", "nope")).toBe(false);
  });
});
