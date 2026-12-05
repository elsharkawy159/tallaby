import { expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { DAFA } from "./index";

testLiquidTemplate(DAFA, { released: false, homeEssentials: ["hero", "collections", "products", "products-category-carousel", "products-grid"] });

it("pairs the twelve winter pieces with their packshots, categories and sizes", () => {
  const { products, categories } = DAFA.demo;
  expect(categories.map(group => group.productCount)).toEqual([3, 3, 3, 3]);
  expect(new Set(products.map(product => product.slug)).size).toBe(12);
  for (const product of products) {
    expect(product.image).toContain(`/winter-wear/${product.slug}.webp`);
    expect(product.variants?.length).toBeGreaterThan(0);
    for (const size of product.variants ?? []) expect(size).toMatchObject({ ar: expect.stringMatching(/\S/), en: expect.stringMatching(/\S/) });
    expect(product.price).toBeGreaterThan(0);
    expect(product.rating).toBeNull();
  }
  const accessories = categories[3]!.id;
  const garments = products.filter(product => product.categoryId !== accessories);
  expect(garments).toHaveLength(9);
  for (const product of garments) expect(product.variants).toEqual(["S", "M", "L", "XL"].map(size => ({ ar: size, en: size })));
  expect(DAFA).not.toHaveProperty("edition");
});
