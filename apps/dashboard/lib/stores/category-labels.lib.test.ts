import { describe, expect, it } from "vitest";
import { categoryPathLabels, labelStoreCategories } from "./category-labels.lib";

const row = (id: string, parentId: string | null, position: number, name: string, nameAr: string | null = null) => ({ id, parentId, position, name, nameAr });

describe("labelStoreCategories", () => {
  it("is tree order with the full path at any level", () => {
    const rows = [row("cases", "phones", 0, "Cases", "جرابات"), row("el", null, 0, "Electronics", "إلكترونيات"), row("leather", "cases", 0, "Leather"), row("phones", "el", 1, "Phones", "موبايلات")];
    expect(labelStoreCategories(rows, "en")).toEqual([
      { id: "el", name: "Electronics" },
      { id: "phones", name: "Electronics › Phones" },
      { id: "cases", name: "Electronics › Phones › Cases" },
      { id: "leather", name: "Electronics › Phones › Cases › Leather" },
    ]);
    expect(categoryPathLabels(rows, "ar").get("leather")).toBe("إلكترونيات › موبايلات › جرابات › Leather");
  });

  it("keeps a two-level list and a flat one as before", () => {
    const rows = [row("a", null, 0, "Men"), row("b", null, 1, "Women"), row("a1", "a", 0, "Shirts")];
    expect(labelStoreCategories(rows, "en").map((c) => c.name)).toEqual(["Men", "Men › Shirts", "Women"]);
    expect(labelStoreCategories(rows.slice(0, 2), "en").map((c) => c.name)).toEqual(["Men", "Women"]);
  });
});
