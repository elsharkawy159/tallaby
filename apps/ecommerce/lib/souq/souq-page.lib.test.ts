import { describe, expect, it } from "vitest";
import { parseSouqQuery, type SouqCategoryNode } from "@workspace/lib/souq";
import {
  souqCategoryIntro,
  souqCategoryTitle,
  souqFacetCategoryChips,
  souqIsolate as i,
  souqShouldIndex,
  souqStoreIntro,
  souqStoreTitle,
} from "./souq-page.lib";

describe("souq page titles", () => {
  it("formats the category title in both locales", () => {
    expect(souqCategoryTitle("أحذية", 42, "ar")).toBe("أحذية — 42 منتج من متاجر مصرية | سوق طلبي");
    expect(souqCategoryTitle("Shoes", 42, "en")).toBe("Shoes — 42 products from Egyptian stores | Tallaby Souq");
  });

  it("formats the store title in both locales", () => {
    expect(souqStoreTitle("متجر نور", "ar")).toBe("متجر نور على سوق طلبي");
    expect(souqStoreTitle("Nour", "en")).toBe("Nour on Tallaby Souq");
  });
});

describe("souqCategoryIntro", () => {
  const four = ["A", "B", "C", "D"];

  it("names no store when there are none", () => {
    expect(souqCategoryIntro({ name: "أحذية", count: 7, topStores: [] }, "ar")).toBe(`تسوّق 7 منتج في ${i("أحذية")} من متاجر طلبي.`);
    expect(souqCategoryIntro({ name: "Shoes", count: 7, topStores: [] }, "en")).toBe(`Shop 7 products in ${i("Shoes")} from Tallaby stores.`);
  });

  it("names one store", () => {
    expect(souqCategoryIntro({ name: "أحذية", count: 7, topStores: ["A"] }, "ar")).toBe(`تسوّق 7 منتج في ${i("أحذية")} من متاجر مثل ${i("A")}.`);
    expect(souqCategoryIntro({ name: "Shoes", count: 7, topStores: ["A"] }, "en")).toBe(`Shop 7 products in ${i("Shoes")} from stores like ${i("A")}.`);
  });

  it("names at most three stores", () => {
    const ar = souqCategoryIntro({ name: "أحذية", count: 7, topStores: four }, "ar");
    const en = souqCategoryIntro({ name: "Shoes", count: 7, topStores: four }, "en");
    expect(ar).toBe(`تسوّق 7 منتج في ${i("أحذية")} من متاجر مثل ${i("A")}، ${i("B")} و${i("C")}.`);
    expect(en).toBe(`Shop 7 products in ${i("Shoes")} from stores like ${i("A")}, ${i("B")} and ${i("C")}.`);
    expect(ar).not.toContain("D");
    expect(en).not.toContain("D");
  });
});

describe("souqStoreIntro", () => {
  it("handles 0, 1 and 4 categories", () => {
    expect(souqStoreIntro({ storeName: "نور", count: 1, topCategories: [] }, "ar")).toBe(`تسوّق 1 منتج من ${i("نور")} على سوق طلبي.`);
    expect(souqStoreIntro({ storeName: "Nour", count: 1, topCategories: [] }, "en")).toBe(`Shop 1 product from ${i("Nour")} on Tallaby Souq.`);
    expect(souqStoreIntro({ storeName: "نور", count: 9, topCategories: ["X"] }, "ar")).toBe(`تسوّق 9 منتج من ${i("نور")} في أقسام مثل ${i("X")}.`);
    expect(souqStoreIntro({ storeName: "Nour", count: 9, topCategories: ["W", "X", "Y", "Z"] }, "en")).toBe(
      `Shop 9 products from ${i("Nour")} in categories like ${i("W")}, ${i("X")} and ${i("Y")}.`,
    );
  });
});

describe("souqShouldIndex", () => {
  it("indexes only the clean, non-thin page", () => {
    expect(souqShouldIndex({ query: parseSouqQuery({}), thin: false })).toBe(true);
    expect(souqShouldIndex({ query: parseSouqQuery({ page: "2" }), thin: false })).toBe(false);
    expect(souqShouldIndex({ query: parseSouqQuery({}), thin: true })).toBe(false);
  });
});

describe("souqFacetCategoryChips", () => {
  const node = (id: string, children: SouqCategoryNode[] = []): SouqCategoryNode => ({
    id,
    parentId: null,
    slug: `s-${id}`,
    name: `N${id}`,
    nameAr: `ع${id}`,
    imageUrl: null,
    directCount: 1,
    totalCount: 1,
    children,
  });

  it("matches facet ids anywhere in the tree, most products first, dropping unknown ids", () => {
    const tree = [node("1", [node("2")]), node("3")];
    const chips = souqFacetCategoryChips(tree, [{ id: "3", count: 1 }, { id: "2", count: 5 }, { id: "x", count: 9 }], "en");
    expect(chips).toEqual([
      { id: "2", slug: "s-2", label: "N2", count: 5 },
      { id: "3", slug: "s-3", label: "N3", count: 1 },
    ]);
  });
});
