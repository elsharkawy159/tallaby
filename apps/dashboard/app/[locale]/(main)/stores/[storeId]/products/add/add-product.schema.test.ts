import { describe, expect, it } from "vitest";
import { DEFAULT_PRODUCT_STOCK, defaultValues, newVariantStock } from "./add-product.schema";

describe("stock defaults (owner, 2026-12-02)", () => {
  it("starts a new product at 12", () => {
    expect(DEFAULT_PRODUCT_STOCK).toBe(12);
    expect(defaultValues.quantity).toBe(12);
  });

  it("starts a new variant at the product's stock, 0 included", () => {
    expect(newVariantStock(30)).toBe(30);
    expect(newVariantStock(0)).toBe(0);
  });

  it("falls back to 12 when the product has no usable stock", () => {
    for (const value of [undefined, null, "", "5", Number.NaN, -1, 2.5]) expect(newVariantStock(value)).toBe(12);
  });
});
