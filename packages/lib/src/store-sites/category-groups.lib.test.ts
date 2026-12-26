import { describe, expect, it } from "vitest";
import { shapeStoreCategoryGroups, type CategoryGroupRow, type CategoryNodeRow } from "./category-groups.lib";

const node = (id: string, position: number, parentId: string | null = null, extra: Partial<CategoryNodeRow> = {}): CategoryNodeRow => ({
  id,
  parentId,
  sourceCategoryId: null,
  name: id,
  nameAr: null,
  image: null,
  position,
  createdAt: position,
  ...extra,
});

const row = (id: string, position: number, products: string[], extra: Partial<CategoryGroupRow> = {}): CategoryGroupRow => ({
  key: id,
  sellerCategoryId: id,
  sourceCategoryId: null,
  name: id,
  nameAr: null,
  productCount: products.length,
  categoryIds: products.map((p) => `t-${p}`),
  productIds: products,
  ownImage: null,
  productImage: products.length ? `${id}.jpg` : null,
  position,
  createdAt: position,
  bestRating: null,
  bestCreatedAt: null,
  parentId: null,
  ...extra,
});

const root = (key: string, products: string[]): CategoryGroupRow => ({
  ...row(key, 0, products),
  sellerCategoryId: null,
  position: null,
  createdAt: null,
});

const keys = (groups: { key: string }[]) => groups.map((g) => g.key);

describe("shapeStoreCategoryGroups", () => {
  it("returns a store with no main categories as the SQL gave it, with empty tree fields", () => {
    const rows = [row("b", 0, ["p1"]), row("a", 1, ["p2", "p3"]), root("home", ["p4"])];
    const groups = shapeStoreCategoryGroups(rows);
    expect(keys(groups)).toEqual(["b", "a", "home"]);
    expect(groups.every((g) => g.parentKey === null && g.childKeys.length === 0)).toBe(true);
    expect(groups[1]).toEqual({
      key: "a",
      sellerCategoryId: "a",
      sourceCategoryId: null,
      name: "a",
      nameAr: null,
      productCount: 2,
      categoryIds: ["t-p2", "t-p3"],
      productIds: ["p2", "p3"],
      ownImage: null,
      productImage: "a.jpg",
      parentKey: null,
      childKeys: [],
    });
  });

  it("orders seller categories as a tree, then the Tallaby roots", () => {
    const rows = [
      row("lamps", 0, ["p1"]),
      row("rough", 1, ["p2"]),
      row("wires", 3, ["p3"], { parentId: "rough" }),
      row("pipes", 2, ["p4"], { parentId: "rough" }),
      root("home", ["p5"]),
    ];
    const groups = shapeStoreCategoryGroups(rows);
    expect(keys(groups)).toEqual(["lamps", "rough", "pipes", "wires", "home"]);
    const rough = groups.find((g) => g.key === "rough")!;
    expect(rough.childKeys).toEqual(["pipes", "wires"]);
    expect(rough.parentKey).toBeNull();
    expect(groups.find((g) => g.key === "wires")!.parentKey).toBe("rough");
  });

  it("rolls a main category's counts, products and Tallaby ids up from its sub-categories", () => {
    const rows = [row("rough", 0, ["p1"]), row("wires", 1, ["p2", "p3"], { parentId: "rough" })];
    const [rough, wires] = shapeStoreCategoryGroups(rows);
    expect(rough!.productCount).toBe(3);
    expect(rough!.productIds).toEqual(["p1", "p2", "p3"]);
    expect(rough!.categoryIds).toEqual(["t-p1", "t-p2", "t-p3"]);
    // The sub-category keeps only its own.
    expect(wires!.productIds).toEqual(["p2", "p3"]);
    // A product → group map built in list order ends on the product's own category.
    const groupOf = new Map([rough!, wires!].flatMap((g) => g.productIds.map((id) => [id, g.key] as const)));
    expect(groupOf.get("p2")).toBe("wires");
    expect(groupOf.get("p1")).toBe("rough");
  });

  it("keeps a main category whose products all sit in its sub-categories, in its own position", () => {
    const rows = [
      row("lamps", 0, ["p1"]),
      row("wires", 5, ["p2"], { parentId: "rough" }),
      row("switches", 6, ["p3"], { parentId: "finish" }),
    ];
    const groups = shapeStoreCategoryGroups(rows, [
      node("rough", 1, null, { name: "Rough-in", nameAr: "تأسيس", image: " rough.jpg ", sourceCategoryId: "t-root" }),
      node("finish", 2, null, { name: "Finishing" }),
      node("empty", 3),
    ]);
    expect(keys(groups)).toEqual(["lamps", "rough", "wires", "finish", "switches"]);
    const rough = groups[1]!;
    expect(rough).toMatchObject({
      key: "rough",
      sellerCategoryId: "rough",
      sourceCategoryId: "t-root",
      name: "Rough-in",
      nameAr: "تأسيس",
      productCount: 1,
      productIds: ["p2"],
      ownImage: "rough.jpg",
      productImage: "wires.jpg",
      parentKey: null,
      childKeys: ["wires"],
    });
  });

  it("gives each category its own page texts, never its parent's, with or without products (F-165)", () => {
    const pageText = { ar: { description: "وصف" } };
    const groups = shapeStoreCategoryGroups(
      [row("wires", 5, ["p2"], { parentId: "rough" }), row("lamps", 6, ["p1"], { pageText: { en: { seoTitle: "Lamps" } } })],
      [node("rough", 1, null, { pageText })],
    );
    expect(groups.map((g) => [g.key, g.pageText])).toEqual([["rough", pageText], ["wires", undefined], ["lamps", { en: { seoTitle: "Lamps" } }]]);
  });

  it("takes the best-rated product photo of the main category and its sub-categories", () => {
    const rows = [
      row("rough", 0, ["p1"], { bestRating: "3.5", bestCreatedAt: 10 }),
      row("wires", 1, ["p2"], { parentId: "rough", bestRating: "4.8", bestCreatedAt: 5 }),
      row("pipes", 2, ["p3"], { parentId: "rough", bestRating: null, bestCreatedAt: 50 }),
    ];
    expect(shapeStoreCategoryGroups(rows)[0]!.productImage).toBe("wires.jpg");
  });

  it("rolls up through every level, listing the ones with products only further down (F-125)", () => {
    const rows = [row("phones", 1, ["p1"], { parentId: "electronics" }), row("cases", 3, ["p2", "p3"], { parentId: "accessories" })];
    const groups = shapeStoreCategoryGroups(rows, [
      node("electronics", 0),
      node("phones", 1, "electronics"),
      node("accessories", 2, "phones"),
      node("cases", 3, "accessories"),
      node("tvs", 4, "electronics"),
    ]);
    expect(groups.map((g) => [g.key, g.parentKey, g.childKeys, g.productCount])).toEqual([
      ["electronics", null, ["phones"], 3],
      ["phones", "electronics", ["accessories"], 3],
      ["accessories", "phones", ["cases"], 2],
      ["cases", "accessories", [], 2],
    ]);
    const groupOf = new Map(groups.flatMap((g) => g.productIds.map((id) => [id, g.key] as const)));
    expect(groupOf.get("p2")).toBe("cases");
    expect(groupOf.get("p1")).toBe("phones");
  });

  it("shows a sub-category whose main category is not known as a main category", () => {
    const groups = shapeStoreCategoryGroups([row("a", 0, ["p1"]), row("orphan", 1, ["p2"], { parentId: "gone" })]);
    expect(keys(groups)).toEqual(["a", "orphan"]);
    expect(groups[1]!.parentKey).toBeNull();
  });
});

describe("shapeStoreCategoryGroups lastProductUpdatedAt", () => {
  it("keeps each category's latest product time and rolls the latest up to a main category", () => {
    const rows = [
      row("main", 0, ["p1"], { lastProductUpdatedAt: "2026-11-01T00:00:00Z" }),
      row("sub", 1, ["p2"], { parentId: "main", lastProductUpdatedAt: "2026-11-09T00:00:00Z" }),
      row("other", 2, ["p3"], { lastProductUpdatedAt: "2026-10-01T00:00:00Z" }),
    ];
    const groups = shapeStoreCategoryGroups(rows);
    const at = Object.fromEntries(groups.map((g) => [g.key, g.lastProductUpdatedAt]));
    expect(at).toEqual({ main: "2026-11-09T00:00:00Z", sub: "2026-11-09T00:00:00Z", other: "2026-10-01T00:00:00Z" });
  });

  it("gives a main category with no products of its own its sub-categories' latest time", () => {
    const rows = [row("sub", 1, ["p2"], { parentId: "main", lastProductUpdatedAt: "2026-11-09T00:00:00Z" })];
    expect(shapeStoreCategoryGroups(rows, [node("main", 0)]).find((g) => g.key === "main")?.lastProductUpdatedAt).toBe("2026-11-09T00:00:00Z");
  });
});
