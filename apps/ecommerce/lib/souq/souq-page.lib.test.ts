import { describe, expect, it } from "vitest";
import { parseSouqQuery, type SouqCategoryNode } from "@workspace/lib/souq";
import {
  souqCategoryIntro,
  souqCategoryTitle,
  souqFacetCategoryChips,
  souqIsolate as i,
  souqRoundedCount,
  souqShouldIndex,
  souqStoreIntro,
  souqStoreTitle,
} from "./souq-page.lib";

describe("souq page titles", () => {
  it("formats the category title in both locales", () => {
    expect(souqCategoryTitle("أحذية", 573, "ar")).toBe("أحذية في مصر: أسعار وعروض من 570+ منتج | سوق طلبي");
    expect(souqCategoryTitle("Shoes", 573, "en")).toBe("Shoes in Egypt: prices and deals on 570+ products | Tallaby Souq");
  });

  it("leaves a small count out and names page 2 and later", () => {
    expect(souqCategoryTitle("أحذية", 7, "ar")).toBe("أحذية في مصر: أسعار وعروض | سوق طلبي");
    expect(souqCategoryTitle("Shoes", 42, "en", 2)).toBe("Shoes in Egypt: prices and deals on 40+ products - page 2 | Tallaby Souq");
    expect(souqCategoryTitle("أحذية", 42, "ar", 3)).toBe("أحذية في مصر: أسعار وعروض من 40+ منتج - صفحة 3 | سوق طلبي");
  });

  it("rounds counts so titles don't change every day", () => {
    expect([9, 10, 573, 1999, 14236].map(souqRoundedCount)).toEqual([null, "10+", "570+", "1900+", "14000+"]);
  });

  it("formats the store title in both locales", () => {
    expect(souqStoreTitle("متجر نور", "ar")).toBe("متجر نور: منتجات وأسعار | سوق طلبي");
    expect(souqStoreTitle("Nour", "en")).toBe("Nour: products and prices | Tallaby Souq");
    expect(souqStoreTitle("Nour", "en", 2)).toBe("Nour: products and prices - page 2 | Tallaby Souq");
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
    expect(ar).toBe(`تسوّق 7 منتج في ${i("أحذية")} من متاجر مثل ${i("A")}، ${i("B")} و ${i("C")}.`);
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
    image: null,
    directCount: 1,
    totalCount: 1,
    children,
  });

  it("matches facet ids anywhere in the tree, most products first, dropping unknown ids", () => {
    const tree = [node("1", [node("2")]), node("3")];
    const chips = souqFacetCategoryChips(tree, [{ id: "3", count: 1 }, { id: "2", count: 5 }, { id: "x", count: 9 }], "en");
    expect(chips).toEqual([
      { id: "2", slug: "s-2", label: "N2", count: 5, image: null },
      { id: "3", slug: "s-3", label: "N3", count: 1, image: null },
    ]);
  });
});
