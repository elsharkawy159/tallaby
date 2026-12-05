import { expect, it } from "vitest";
import { storeContext } from "../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../code/render-code.server";
import { collectCatalogQueries } from "../../core/registry";
import { storeSectionRegistry } from "../../render";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { resolveDemoCatalog } from "../demo-catalog";
import { NOURA } from "./index";

testLiquidTemplate(NOURA);

it("pairs the twelve garments with their packshots, categories and size options", () => {
  const { products, categories } = NOURA.demo;
  expect(categories.map(group => group.productCount)).toEqual([3, 3, 3, 3]);
  expect(new Set(products.map(product => product.slug)).size).toBe(12);
  for (const product of products) {
    expect(product.image).toContain(`/womens-tops/${product.slug}.webp`);
    expect(product.variants).toEqual(["S", "M", "L", "XL"].map(size => ({ ar: size, en: size })));
    expect(product.price).toBeGreaterThan(0);
    expect(product.rating).toBeNull();
  }
  expect(NOURA).not.toHaveProperty("edition");
});

it.each(["ar", "en"] as const)("shows option selection and the previous price in %s", locale => {
  const section = NOURA.config().pages.find(page => page.isHome)!.content.sections.find(item => item.id === "noura-products")!;
  const ctx = storeContext(locale, "bare");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([section], storeSectionRegistry, { codeSections: true }), NOURA.demo, locale);
  for (const products of Object.values(ctx.catalog.products)) {
    const first = products[0]!;
    first.hasOptions = true;
    first.compareAtPrice = 1500;
  }
  const html = renderCodeHtml(section.componentTree![0]!.children[0]!, ctx);
  expect(html).toContain(locale === "ar" ? "اختر الخيارات" : "Choose options");
  expect(html).toMatch(/<s>(?:<bdi>)?1,500\s/);
});
