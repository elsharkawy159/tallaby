import { describe, expect, it } from "vitest";
import { categoryName, generateCategorySlug } from "./categories.lib";
import { parseCategoriesParams } from "./categories.params";

describe("parseCategoriesParams", () => {
  it("defaults to English and every main category", () => {
    expect(parseCategoriesParams({})).toEqual({ locale: "en", search: undefined, limit: 1000, offset: 0 });
  });

  it("reads the params the page has always had", () => {
    expect(parseCategoriesParams({ locale: "ar", search: " Shoes ", page: "3", limit: "20" })).toEqual({
      locale: "ar",
      search: "Shoes",
      limit: 20,
      offset: 40,
    });
  });

  it("ignores values that make no sense", () => {
    expect(parseCategoriesParams({ locale: "fr", page: "-2", limit: "abc" })).toEqual({
      locale: "en",
      search: undefined,
      limit: 1000,
      offset: 0,
    });
  });
});

describe("categoryName", () => {
  it("shows the Arabic name in Arabic, and the other one when it is missing", () => {
    expect(categoryName({ name: "Shoes", nameAr: "أحذية" }, "ar")).toBe("أحذية");
    expect(categoryName({ name: "Shoes", nameAr: null }, "ar")).toBe("Shoes");
    expect(categoryName({ name: "Shoes", nameAr: "أحذية" }, "en")).toBe("Shoes");
    expect(categoryName({ name: null, nameAr: null }, "en")).toBe("Unnamed");
  });
});

describe("generateCategorySlug", () => {
  it("makes a slug from an English name", () => {
    expect(generateCategorySlug("  Home & Garden ")).toBe("home-garden");
  });
});
