import { describe, expect, it } from "vitest";
import { addProductFormSchema, defaultValues, type AddProductFormData } from "../add/add-product.schema";
import { toProductPayload } from "../add/prepare-product-submit.lib";
import { PRODUCT_COST_MAX, productCostSchema } from "./product-cost.dto";

describe("product cost (0224, F-183b)", () => {
  const form = {
    ...defaultValues,
    categoryId: "c1",
    images: ["a.jpg"],
    price: { ...defaultValues.price, base: 100, list: 100, final: 100 },
    localized: { ...defaultValues.localized, ar: { ...defaultValues.localized.ar, title: "كوب" } },
  };
  const parse = (cost?: unknown) => addProductFormSchema.parse({ ...form, cost }) as AddProductFormData;

  it("is optional, may be 0 and is kept to the piastre", () => {
    expect([undefined, null, 0, 60, 60.129].map((cost) => parse(cost).cost)).toEqual([null, null, 0, 60, 60.13]);
  });

  it("refuses a negative, a too large and a non-numeric cost", () => {
    for (const cost of [-1, PRODUCT_COST_MAX + 1, "60", Number.NaN]) expect(productCostSchema.safeParse(cost).success).toBe(false);
  });

  it("never travels with the product, whose row shoppers can read", () => {
    const { payload } = toProductPayload(parse(61.37));
    expect(JSON.stringify(payload)).not.toContain("61.37");
    expect(payload).not.toHaveProperty("cost");
  });
});
