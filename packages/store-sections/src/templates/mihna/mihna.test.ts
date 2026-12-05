import { expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { SIZES } from "./demo";
import { MIHNA } from "./index";

testLiquidTemplate(MIHNA, { released: false, homeEssentials: ["hero", "collections", "products", "products-category-carousel", "products-grid"] });

it("pairs the twelve uniforms with their packshots, categories and sizes", () => {
  const { products, categories } = MIHNA.demo;
  expect(categories.map(group => group.productCount)).toEqual([3, 3, 3, 3]);
  expect(new Set(products.map(product => product.slug)).size).toBe(12);
  for (const product of products) {
    expect(product.image).toContain(`/uniforms-scrubs/${product.slug}.webp`);
    // Aprons are one size, so they go straight to the cart.
    if (product.slug.endsWith("-apron")) expect(product.variants ?? []).toEqual([]);
    else expect(product.variants).toEqual(SIZES);
    expect(product.price).toBeGreaterThan(0);
    expect(product.rating).toBeNull();
  }
  expect(MIHNA).not.toHaveProperty("edition");
});

it("uses each of the theme's twenty photos on the home page exactly once", () => {
  const home = JSON.stringify(MIHNA.config().pages.find(page => page.isHome)!.content.sections);
  const used = [...MIHNA.demo.products.map(product => product.image!), ...MIHNA.demo.categories.map(group => group.image!)];
  for (const scene of ["scene-hero-wide", "scene-hero-tall", "scene-banner", "scene-story"]) {
    expect(home.match(new RegExp(`/uniforms-scrubs/${scene}\\.webp`, "g"))).toHaveLength(1);
    used.push(scene);
  }
  expect(new Set(used).size).toBe(20);
});
