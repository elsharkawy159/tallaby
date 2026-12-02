import { describe, expect, it } from "vitest";
import {
  buildSouqCategoryTree,
  findSouqCategory,
  isThinSouqCategory,
  souqCategoryLinkTarget,
  souqDescendantIds,
} from "./souq-categories.lib";
import type { SouqCategoryFirstPhoto, SouqCategoryNode, SouqTaxonomyRow } from "./souq.types";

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

describe("category photos", () => {
  const photo = (imageKey: string, createdAt: number, productId = imageKey): SouqCategoryFirstPhoto => ({
    imageKey,
    createdAt,
    productId,
  });
  const find = (nodes: SouqCategoryNode[], id: string): SouqCategoryNode | undefined =>
    nodes.flatMap((n) => [n, ...n.children.flatMap((c) => [c, ...c.children])]).find((n) => n.id === id);

  it("uses the oldest product photo of the subtree when a category has no image", () => {
    const tree = buildSouqCategoryTree(
      rows,
      new Map([...counts, ["women", 2]]),
      new Map([
        ["dresses", photo("d.jpg", 200)],
        ["women", photo("w.jpg", 100)],
        ["kitchen", photo("k.jpg", 50)],
      ]),
    );
    expect(find(tree, "fashion")?.image).toEqual({ key: "w.jpg", bucket: "products" });
    expect(find(tree, "women")?.image).toEqual({ key: "w.jpg", bucket: "products" });
    expect(find(tree, "dresses")?.image).toEqual({ key: "d.jpg", bucket: "products" });
    expect(find(tree, "home")?.image).toEqual({ key: "k.jpg", bucket: "products" });
  });

  it("keeps a category's own image, while its parent still takes the product photo", () => {
    const withImage = rows.map((r) => (r.id === "dresses" ? { ...r, imageUrl: "dresses.png" } : r));
    const tree = buildSouqCategoryTree(withImage, counts, new Map([["dresses", photo("d.jpg", 200)]]));
    expect(find(tree, "dresses")?.image).toEqual({ key: "dresses.png", bucket: "categories" });
    expect(find(tree, "fashion")?.image).toEqual({ key: "d.jpg", bucket: "products" });
  });

  it("breaks a created_at tie by product id, and ignores hidden categories", () => {
    const tree = buildSouqCategoryTree(
      rows,
      new Map([...counts, ["women", 1]]),
      new Map([
        ["dresses", photo("d.jpg", 100, "b")],
        ["women", photo("w.jpg", 100, "a")],
        // "men" has no listed products, so it is not in the tree and its photo is unused.
        ["men", photo("m.jpg", 1)],
      ]),
    );
    expect(find(tree, "fashion")?.image).toEqual({ key: "w.jpg", bucket: "products" });
  });

  it("has no image without an own image or a listed photo", () => {
    const tree = buildSouqCategoryTree(rows, counts);
    expect(find(tree, "fashion")?.image).toBeNull();
  });
});

describe("souqSubtreePhoto", () => {
  it("is the oldest of the given photos over the node's subtree", async () => {
    const { souqSubtreePhoto } = await import("./souq-categories.lib");
    const leaf = { id: "b", children: [] } as never;
    const root = { id: "a", children: [leaf] } as never;
    const photos = new Map([
      ["a", { imageKey: "a.jpg", createdAt: 9, productId: "1" }],
      ["b", { imageKey: "b.jpg", createdAt: 2, productId: "2" }],
    ]);
    expect(souqSubtreePhoto(root, photos)?.imageKey).toBe("b.jpg");
    expect(souqSubtreePhoto(leaf, new Map())).toBeNull();
  });
});
