import { expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { JOURI } from "./index";

testLiquidTemplate(JOURI);

it("pairs the twelve pieces with their photos, categories and sizes", () => {
  const { products, categories } = JOURI.demo;
  expect(categories.map(group => group.productCount)).toEqual([3, 3, 3, 3]);
  expect(new Set(products.map(product => product.slug)).size).toBe(12);
  for (const product of products) {
    expect(product.image).toContain(`/womens-boutique/${product.slug}.webp`);
    expect(product.variants?.length ?? 0).toBeGreaterThanOrEqual(4);
    expect(product.price).toBeGreaterThan(0);
    expect(product.rating).toBeNull();
  }
  expect(JOURI).not.toHaveProperty("edition");
});
