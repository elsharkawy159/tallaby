import { describe, expect, it } from "vitest";
import {
  buildSouqCategoryTree,
  findSouqCategory,
  isThinSouqCategory,
  souqCategoryLinkTarget,
  souqDescendantIds,
} from "./souq-categories.lib";
import type { SouqCategoryNode, SouqTaxonomyRow } from "./souq.types";

const row = (id: string, parentId: string | null, nameAr: string): SouqTaxonomyRow => ({
  id,
  parentId,
  slug: id,
  name: id,
  nameAr,
  imageUrl: null,
});

const rows: SouqTaxonomyRow[] = [
  row("fashion", null, "أزياء"),
  row("women", "fashion", "نسائي"),
  row("dresses", "women", "فساتين"),
  row("men", "fashion", "رجالي"),
  row("home", null, "منزل"),
  row("kitchen", "home", "مطبخ"),
  row("toys", null, "ألعاب"),
  row("orphan", "missing-parent", "يتيم"),
  row("cycle-a", "cycle-b", "دورة أ"),
  row("cycle-b", "cycle-a", "دورة ب"),
];

const counts = new Map<string, number>([
  ["fashion", 0],
  ["women", 0],
  ["dresses", 7],
  ["kitchen", 4],
  ["orphan", 1],
  ["cycle-a", 9],
  ["cycle-b", 9],
]);

function collect(nodes: SouqCategoryNode[]): string[] {
  return nodes.flatMap((n) => [n.id, ...collect(n.children)]);
}

describe("buildSouqCategoryTree", () => {
  const tree = buildSouqCategoryTree(rows, counts);

  it("drops categories whose subtree has no products", () => {
    const ids = collect(tree);
    expect(ids).not.toContain("toys");
    expect(ids).not.toContain("men");
  });

  it("sums subtree counts", () => {
    const fashion = tree.find((n) => n.id === "fashion")!;
    expect(fashion.totalCount).toBe(7);
    expect(fashion.directCount).toBe(0);
  });

  it("sorts by total count then Arabic name", () => {
    expect(tree.map((n) => n.id)).toEqual(["fashion", "home", "orphan"]);
  });

  it("makes a row with a missing parent a root", () => {
    expect(tree.some((n) => n.id === "orphan")).toBe(true);
  });

  it("never loops or duplicates on a cycle", () => {
    const ids = collect(tree);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("tree helpers", () => {
  const tree = buildSouqCategoryTree(rows, counts);
  const fashion = tree.find((n) => n.id === "fashion")!;

  it("follows single shown children for the link target", () => {
    expect(souqCategoryLinkTarget(fashion).id).toBe("dresses");
    const withDirect = { ...fashion, directCount: 3 };
    expect(souqCategoryLinkTarget(withDirect).id).toBe("fashion");
  });

  it("lists descendant ids", () => {
    expect(souqDescendantIds(fashion).sort()).toEqual(["dresses", "fashion", "women"]);
  });

  it("finds a category and its path", () => {
    const hit = findSouqCategory(tree, "dresses");
    expect(hit?.node.id).toBe("dresses");
    expect(hit?.path.map((n) => n.id)).toEqual(["fashion", "women", "dresses"]);
    expect(findSouqCategory(tree, "nope")).toBeNull();
  });

  it("flags thin categories below 6", () => {
    expect(isThinSouqCategory({ ...fashion, totalCount: 5 })).toBe(true);
    expect(isThinSouqCategory({ ...fashion, totalCount: 6 })).toBe(false);
  });
});
