/**
 * Garagy (`garagy`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the indigo panel
 * hero, the round category chips and how to order.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { GARAGY } from "./index";

// The wash row sits right under the categories, before the main grid, as in the tree template.
testLiquidTemplate(GARAGY, { homeEssentials: ["hero", "collections", "products-category-carousel", "products", "products-grid"] });
testThemeHome(GARAGY, {
  home: ["hero", "collections", "products-category-carousel", "promises", "products", "steps", "products-grid", "newsletter"],
});

describe("garagy is the car care niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("garagy")).toBe(GARAGY);
    expect(GARAGY.category).toBe("auto");
    expect(isEditionReady("garagy")).toBe(true);
    expect(nicheTemplateFor("car-care")).toMatchObject({ template: "garagy", status: "own" });
  });

  it("opens on the indigo panel, lists the categories as round chips, and says how to order in four steps", () => {
    expect(codeSettings(homeSection(GARAGY, "hero"))).toMatchObject({ frame: "panel", tone: "brand" });
    expect(codeSettings(homeSection(GARAGY, "collections"))).toMatchObject({ shape: "circle", align: "center" });
    const steps = codeSettings(homeSection(GARAGY, "steps")) as Record<string, { en?: string }>;
    expect([1, 2, 3, 4].every((n) => Boolean(steps[`title_${n}`]?.en))).toBe(true);
  });

  it("shows no rating, previous price or other invented figure in its demo", () => {
    for (const product of GARAGY.demo.products) {
      expect(product.rating, product.slug).toBeNull();
      expect(product.compareAtPrice, product.slug).toBeNull();
    }
  });
});
