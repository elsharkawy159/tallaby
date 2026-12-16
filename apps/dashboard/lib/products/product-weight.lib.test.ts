import { describe, expect, it } from "vitest";
import { productMissingWeight, variantWeightColumn } from "./product-weight.lib";

describe("variantWeightColumn (F-150f)", () => {
  it("leaves the column alone when the client sent no weight", () => {
    expect(variantWeightColumn({ title: "Red" })).toEqual({});
    expect(variantWeightColumn(null)).toEqual({});
  });

  it("saves whole grams, and null for empty or bad values", () => {
    expect(variantWeightColumn({ weightGrams: 750 })).toEqual({ weightGrams: 750 });
    expect(variantWeightColumn({ weightGrams: 12.6 })).toEqual({ weightGrams: 13 });
    expect(variantWeightColumn({ weightGrams: "250" })).toEqual({ weightGrams: 250 });
    expect(variantWeightColumn({ weightGrams: null })).toEqual({ weightGrams: null });
    expect(variantWeightColumn({ weightGrams: undefined })).toEqual({ weightGrams: null });
    expect(variantWeightColumn({ weightGrams: 0 })).toEqual({ weightGrams: null });
    expect(variantWeightColumn({ weightGrams: -5 })).toEqual({ weightGrams: null });
    expect(variantWeightColumn({ weightGrams: 1_000_001 })).toEqual({ weightGrams: null });
    expect(variantWeightColumn({ weightGrams: "abc" })).toEqual({ weightGrams: null });
  });
});

describe("productMissingWeight (F-150f)", () => {
  it("is true for a physical product with no positive weight", () => {
    expect(productMissingWeight({})).toBe(true);
    expect(productMissingWeight({ categoryKind: "physical", dimensions: { weight: 0, weightUnit: "kg" } })).toBe(true);
    expect(productMissingWeight({ dimensions: { length: 10 } })).toBe(true);
  });

  it("is false with a weight, and for digital products", () => {
    expect(productMissingWeight({ dimensions: { weight: 2, weightUnit: "kg" } })).toBe(false);
    expect(productMissingWeight({ dimensions: { weight: "0.5" } })).toBe(false);
    expect(productMissingWeight({ categoryKind: "digital" })).toBe(false);
    expect(productMissingWeight({ productType: "digital" })).toBe(false);
  });
});
