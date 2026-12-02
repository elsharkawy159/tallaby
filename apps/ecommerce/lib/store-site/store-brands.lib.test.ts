import { describe, expect, it } from "vitest";
import { pickStoreBrand, storeBrandHref, storeBrandName } from "./store-brands.lib";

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

  it("links to the catalog filtered by the brand", () => {
    expect(storeBrandHref("b-1")).toBe("/products?brand=b-1");
    expect(storeBrandHref("a b&c")).toBe("/products?brand=a%20b%26c");
  });
});
