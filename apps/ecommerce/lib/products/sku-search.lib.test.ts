import { describe, expect, it } from "vitest";
import { isMadeSku, skuSearch } from "./sku-search.lib";

describe("skuSearch (F-173)", () => {
  it("ignores case, spaces and separators, and reads Arabic digits", () => {
    for (const typed of ["BP-1234", "bp 1234", "Bp_12.34", " bp/1234 ", "bp-١٢٣٤", "bp-۱۲۳۴"]) expect(skuSearch(typed)).toEqual({ key: "bp1234", whole: false });
  });

  it("matches a search with no digit only as a whole code", () => {
    expect(skuSearch("SKU-")).toEqual({ key: "sku", whole: true });
    expect(skuSearch("Blue Shirt")).toEqual({ key: "blueshirt", whole: true });
  });

  it("tells a code Tallaby made from the seller's own", () => {
    expect(isMadeSku("SKU-512345-A1B2C3")).toBe(true);
    for (const own of ["BP-1234", "SKU-1", "SKU-512345", "sku-512345-red-xl"]) expect(isMadeSku(own)).toBe(false);
  });

  it("is not a code when too short", () => {
    for (const typed of ["", "  ", "12", "1-2", "--- "]) expect(skuSearch(typed)).toBeNull();
  });
});
