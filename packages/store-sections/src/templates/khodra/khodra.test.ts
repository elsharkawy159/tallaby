import { expect, it } from "vitest";
import { storeContext } from "../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../code/render-code.server";
import { contrastRatio } from "../../core/palette";
import { collectCatalogQueries } from "../../core/registry";
import { storeSectionRegistry } from "../../render";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { resolveDemoCatalog } from "../demo-catalog";
import { KHODRA } from "./index";

testLiquidTemplate(KHODRA, { released: false, landing: true, homeEssentials: ["hero", "buy"] });

it("keeps the purchase button legible and sends configurable products to their options", () => {
  const site = KHODRA.config();
  expect(contrastRatio("#ffffff", site.designSystem.colors.accent!)).toBeGreaterThanOrEqual(4.5);
  const sections = site.pages.find(page => page.isHome)!.content.sections
    .filter(section => ["khodra-hero", "khodra-buy"].includes(section.id));
  const ctx = storeContext("en", "bare");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries(sections, storeSectionRegistry, { codeSections: true }), KHODRA.demo, "en");
  for (const list of Object.values(ctx.catalog.products)) {
    for (const product of list) product.hasOptions = true;
  }
  expect(sections).toHaveLength(2);
  for (const section of sections) {
    const html = renderCodeHtml(section.componentTree![0]!.children[0]!, ctx);
    expect(html).toContain('href="/en/products/greens-apple-pouch">Choose options</a>');
    expect(html).not.toContain("data-tl-action");
  }
});

it("offers one featured drink with matching product photography", () => {
  const { products, categories } = KHODRA.demo;
  expect(categories.map(category => category.productCount)).toEqual([4, 1]);
  expect(products.filter(product => product.isFeatured).map(product => product.slug)).toEqual(["greens-apple-pouch"]);
  for (const product of products) {
    expect(product.image).toContain("/landing/khodra/" + product.slug + ".webp");
    expect(Number.isInteger(product.price)).toBe(true);
    expect(product.rating).toBeNull();
  }
});
