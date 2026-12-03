import { canPlaceCategory } from "@workspace/lib/store-sites/category-tree";
import { describe, expect, it } from "vitest";
import {
  applyMove,
  categoryChoices,
  childTargets,
  isSamePlace,
  legalParents,
  matchesSearch,
  pathLabels,
  placeLast,
  projectDrop,
  rollUpProductCounts,
  searchTree,
  siblingIds,
  sortTreeByLabel,
  stepMove,
  treeRows,
} from "./category-tree-view.lib";

const item = (id: string, parentId: string | null = null, own = 1, name = id, nameAr: string | null = null) => ({
  id,
  parentId,
  name,
  nameAr,
  ownProductCount: own,
  productCount: 0,
});
/**
 * a
 *   b
 *     c
 *       d
 *   e
 * f
 *   g
 * h
 */
const list = rollUpProductCounts([item("a"), item("b", "a"), item("c", "b"), item("d", "c"), item("e", "a"), item("f"), item("g", "f"), item("h")]);
const ids = (items: { id: string }[]) => items.map((i) => i.id).join("");
const ALL = new Set(list.map((i) => i.id));

describe("the rows on screen", () => {
  it("adds up products through every level", () => {
    expect(list.map((i) => i.productCount)).toEqual([5, 3, 2, 1, 1, 2, 1, 1]);
  });

  it("shows only open branches, with each row's level and how many are directly inside", () => {
    const show = (open: string[], closed: string | null = null) =>
      treeRows(list, new Set(open), closed).map((r) => `${r.item.id}${r.depth}${r.childCount}`);
    expect(show([])).toEqual(["a02", "f01", "h00"]);
    expect(show(["a", "c"])).toEqual(["a02", "b11", "e10", "f01", "h00"]);
    expect(treeRows(list, null)).toHaveLength(8);
    // The dragged branch shows closed.
    expect(show([...ALL], "b")).toEqual(["a02", "b11", "e10", "f01", "g10", "h00"]);
  });
});

describe("where a category may go", () => {
  it("is canPlaceCategory for every category and place", () => {
    const deeper = [...list.slice(0, 4), item("x", "d"), ...list.slice(4)];
    for (const self of [null, ...deeper.map((i) => i.id)]) {
      const legal = legalParents(deeper, self);
      for (const parent of [null, ...deeper.map((i) => i.id)])
        expect([self, parent, legal.has(parent)]).toEqual([self, parent, canPlaceCategory(deeper, self, parent)]);
    }
  });

  it("offers a deleted category's children places outside its branch that can hold them all", () => {
    // Inside b: c › d, two levels. Its own place (a) is "up one level".
    expect([...childTargets(list, "b")].sort()).toEqual(["e", "f", "g", "h"]);
    const inDeep = [...list, item("p", "h"), item("q", "p"), item("r", "q")];
    expect(childTargets(inDeep, "b").has("q")).toBe(true);
    expect(childTargets(inDeep, "b").has("r")).toBe(false);
  });
});

describe("projectDrop", () => {
  const drop = (id: string, overId: string, below: boolean, depth: number, open: Iterable<string> = ALL) =>
    projectDrop(list, treeRows(list, new Set(open), id), id, { overId, below, depth }, legalParents(list, id));
  const place = (...args: Parameters<typeof drop>) => {
    const target = drop(...args);
    return target && `${target.parentId ?? "-"}:${target.orderedIds.join("")}@${target.depth}`;
  };

  it("reorders among main categories", () => {
    expect(place("h", "a", false, 0)).toBe("-:haf@0");
    expect(drop("h", "a", false, 0)!.afterId).toBeNull();
    expect(place("a", "h", true, 0)).toBe("-:fha@0");
  });

  it("the sideways position picks the level at the same gap", () => {
    // Between e (level 1, last in a) and f.
    expect(place("h", "e", true, 0)).toBe("-:ahf@0");
    expect(place("h", "f", false, 1)).toBe("a:beh@1");
    expect(place("h", "e", true, 2)).toBe("e:h@2");
    expect(place("h", "e", true, 9)).toBe("e:h@2");
    // Between a and b only a's own first place is possible.
    expect(place("h", "a", true, 0)).toBe("a:hbe@1");
  });

  it("goes last in a category shown closed", () => {
    expect(place("h", "a", true, 1, [])).toBe("a:beh@1");
    expect(place("h", "a", true, 0, [])).toBe("-:ahf@0");
  });

  it("moves a category in or out without leaving its row", () => {
    expect(place("h", "h", false, 1)).toBe("f:gh@1");
    expect(place("g", "g", false, 0)).toBe("-:afgh@0");
  });

  it("skips levels that are too deep for the branch, and gives nothing when none fits", () => {
    const tall = [...list, item("i", "h"), item("j", "i")];
    const rows = (id: string) => treeRows(tall, new Set(tall.map((i) => i.id)), id);
    const at = (overId: string, below: boolean, depth: number) =>
      projectDrop(tall, rows("h"), "h", { overId, below, depth }, legalParents(tall, "h"));
    // h holds two levels, so it fits at level 3 at most: under b, not under c or d.
    expect(at("d", true, 4)).toMatchObject({ parentId: "b", depth: 2 });
    // Between c and d only "inside c" is possible.
    expect(at("c", true, 3)).toBeNull();
  });

  it("applies to the list, and knows when nothing moved", () => {
    const target = drop("f", "b", false, 1)!;
    const moved = applyMove(list, target);
    expect(ids(moved)).toBe("afgbcdeh");
    expect(moved.find((i) => i.id === "a")!.productCount).toBe(7);
    expect(isSamePlace(list, target)).toBe(false);
    expect(isSamePlace(list, drop("f", "f", false, 0)!)).toBe(true);
    expect(isSamePlace(moved, target)).toBe(true);
  });
});

describe("moves without a pointer, adding and sorting", () => {
  it("steps among its siblings, with everything inside it", () => {
    expect(ids(applyMove(list, stepMove(list, "f", -1)!))).toBe("fgabcdeh");
    expect(stepMove(list, "e", -1)).toEqual({ id: "e", parentId: "a", orderedIds: ["e", "b"] });
    expect(stepMove(list, "a", -1)).toBeNull();
    expect(stepMove(list, "h", 1)).toBeNull();
  });

  it("puts a new or moved category last in its place", () => {
    expect(ids(placeLast(list, item("n", "a")))).toBe("abcdenfgh");
    expect(ids(placeLast(list, { ...list[1]!, parentId: "f" }))).toBe("aefgbcdh");
    expect(siblingIds(list, "a")).toEqual(["b", "e"]);
  });

  it("sorts every level A to Z by the names shown", () => {
    const messy = [
      item("2", null, 0, "Z"),
      item("22", "2", 0, "B"),
      item("222", "22", 0, "b"),
      item("221", "22", 0, "a"),
      item("21", "2", 0, "A"),
      item("1", null, 0, "Y", "ي"),
    ];
    expect(sortTreeByLabel(messy, "en").map((i) => i.id)).toEqual(["1", "2", "21", "22", "221", "222"]);
  });
});

describe("names", () => {
  const named = [item("m", null, 0, "Men", "رجالي"), item("s", "m", 0, "Shoes", "أحذية"), item("k", "s", 0, "Sneakers")];

  it("shows the full path in the language of the page", () => {
    expect(pathLabels(named, "ar").get("k")).toBe("رجالي › أحذية › Sneakers");
    expect(pathLabels(named, "en").get("k")).toBe("Men › Shoes › Sneakers");
  });

  it("the tree's search looks at a category's own names, a picker's at its whole path, in both languages", () => {
    expect(searchTree(named, "احذيه").map((i) => i.id)).toEqual(["s"]);
    const choices = categoryChoices(named, "en", new Set(["s", "k"]));
    expect(choices.map((c) => c.label)).toEqual(["Men › Shoes", "Men › Shoes › Sneakers"]);
    expect(choices.filter((c) => matchesSearch(c.search, "رجالي sneak")).map((c) => c.id)).toEqual(["k"]);
    expect(choices.every((c) => matchesSearch(c.search, ""))).toBe(true);
  });
});
