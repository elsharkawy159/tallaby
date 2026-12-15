/**
 * Kahraba (`kahraba`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the type-led
 * hero and the planning steps before the main grid.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings, homeOf, localOf } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { KAHRABA } from "./index";

const HOME = ["hero", "collections", "products-category-carousel", "steps", "products", "questions", "products-grid", "newsletter"];

// The charging row sits right under the categories, before the main grid.
testLiquidTemplate(KAHRABA, { homeEssentials: ["hero", "collections", "products-category-carousel", "products", "products-grid"] });
testThemeHome(KAHRABA, { home: HOME });

describe("kahraba is the EV charging niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("kahraba")).toBe(KAHRABA);
    expect(KAHRABA.category).toBe("auto");
    expect(isEditionReady("kahraba")).toBe(true);
    expect(nicheTemplateFor("ev-charging")).toMatchObject({ template: "kahraba", status: "own" });
  });

  it("opens on big type beside the photo, and plans the charger before the main grid", () => {
    expect(codeSettings(homeSection(KAHRABA, "hero"))).toMatchObject({ layout: "beside" });
    const ids = homeOf(KAHRABA).map(localOf(KAHRABA.key));
    expect(ids.indexOf("steps")).toBeLessThan(ids.indexOf("products"));
  });

  it("shows no rating, previous price or other invented figure in its demo", () => {
    for (const product of KAHRABA.demo.products) {
      expect(product.rating, product.slug).toBeNull();
      expect(product.compareAtPrice, product.slug).toBeNull();
    }
  });
});
