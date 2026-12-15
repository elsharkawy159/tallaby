/**
 * Kawetch (`tyre`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the size search
 * and the steps to find your size.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { TYRE } from "./index";

testLiquidTemplate(TYRE);
testThemeHome(TYRE, {
  home: ["hero", "collections", "products", "steps", "products-category-carousel", "help", "products-grid", "newsletter"],
});

describe("tyre is the tyres and batteries niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("tyre")).toBe(TYRE);
    expect(TYRE.category).toBe("auto");
    expect(isEditionReady("tyre")).toBe(true);
    expect(nicheTemplateFor("tyres-batteries")).toMatchObject({ template: "tyre", status: "own" });
  });

  it("opens on the size search, and every demo tyre carries its size in its name", () => {
    const hero = codeSettings(homeSection(TYRE, "hero")) as Record<string, unknown> & { search_placeholder: { en: string } };
    expect(hero.search).toBe(true);
    expect(hero.search_placeholder.en).toContain("205/55 R16");
    for (const product of TYRE.demo.products.filter((p) => p.categoryId === "demo-tyres")) expect(product.title.en).toMatch(/\d{3}\/\d{2} R\d{2}/);
  });

  it("shows no rating, previous price or other invented figure in its demo", () => {
    for (const product of TYRE.demo.products) {
      expect(product.rating, product.slug).toBeNull();
      expect(product.compareAtPrice, product.slug).toBeNull();
    }
  });
});
