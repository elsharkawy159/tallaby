import { describe, expect, it } from "vitest";
import { NO_SHOP_FILTERS } from "./shop-filters.lib";
import { pickStoreBrand, splitBrandPicks, storeBrandHref, storeBrandName } from "./store-brands.lib";

const brands = [
  { id: "b-1", name: "Nile Co", nameAr: "النيل" },
  { id: "b-2", name: "Delta", nameAr: null },
];

describe("store brands", () => {
  it("names a brand in the page language, falling back to the other one", () => {
    expect(storeBrandName(brands[0]!, "ar")).toBe("النيل");
    expect(storeBrandName(brands[0]!, "en")).toBe("Nile Co");
    expect(storeBrandName(brands[1]!, "ar")).toBe("Delta");
    expect(storeBrandName({ name: "", nameAr: " سما " }, "en")).toBe("سما");
  });

  it("accepts only a brand of this store's list, and ignores anything else", () => {
    expect(pickStoreBrand(brands, "b-2")).toBe(brands[1]);
    expect(pickStoreBrand(brands, "other-store-brand")).toBeUndefined();
    expect(pickStoreBrand(brands, undefined)).toBeUndefined();
    expect(pickStoreBrand([], "b-1")).toBeUndefined();
  });

  it("keeps one valid brand as the page's brand, whatever else is in the address", () => {
    expect(splitBrandPicks(brands, { ...NO_SHOP_FILTERS, brands: ["b-1"] })).toEqual({ brand: brands[0], filters: undefined });
    expect(splitBrandPicks(brands, { ...NO_SHOP_FILTERS, brands: ["other-store", "b-2"], sale: true })).toEqual({
      brand: brands[1],
      filters: { ...NO_SHOP_FILTERS, sale: true },
    });
  });

  it("makes two or more valid brands a filter", () => {
    expect(splitBrandPicks(brands, { ...NO_SHOP_FILTERS, brands: ["b-2", "other-store", "b-1"] })).toEqual({
      brand: undefined,
      filters: { ...NO_SHOP_FILTERS, brands: ["b-2", "b-1"] },
    });
  });

  it("has no filters when nothing valid is left", () => {
    expect(splitBrandPicks(brands, { ...NO_SHOP_FILTERS, brands: ["other-store"] })).toEqual({ brand: undefined, filters: undefined });
    expect(splitBrandPicks([], NO_SHOP_FILTERS)).toEqual({ brand: undefined, filters: undefined });
  });

  it("links to the catalog filtered by the brand", () => {
    expect(storeBrandHref("b-1")).toBe("/products?brand=b-1");
    expect(storeBrandHref("a b&c")).toBe("/products?brand=a%20b%26c");
  });
});
