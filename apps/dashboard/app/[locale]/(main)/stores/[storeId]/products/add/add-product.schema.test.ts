import { describe, expect, it } from "vitest";
import { DEFAULT_PRODUCT_STOCK, addProductFormSchema, defaultValues, newVariantStock, type AddProductFormData } from "./add-product.schema";
import { toProductPayload } from "./prepare-product-submit.lib";

describe("how a product was added (0199)", () => {
  const form = { ...defaultValues, categoryId: "c1", images: ["a.jpg"], price: { ...defaultValues.price, base: 100, list: 100, final: 100 }, localized: { ...defaultValues.localized, ar: { ...defaultValues.localized.ar, title: "كوب" } } };
  const parse = (addedVia?: unknown) => addProductFormSchema.parse({ ...form, ...(addedVia !== undefined && { addedVia }) }) as AddProductFormData;

  it("keeps url and ai; an old draft or a bad value never blocks saving", () => {
    expect([parse("url"), parse("ai"), parse(), parse("hacked"), parse(null)].map((data) => data.addedVia)).toEqual(["url", "ai", undefined, undefined, undefined]);
  });

  it("is not part of the fields an edit also sends", () => {
    expect(toProductPayload(parse("ai")).payload).not.toHaveProperty("addedVia");
  });
});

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
