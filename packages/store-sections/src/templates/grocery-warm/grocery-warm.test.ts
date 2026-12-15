/**
 * Gheit (`grocery-warm`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the type-led
 * hero beside the grove and the ruled aisle list.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { GROCERY_WARM } from "./index";

testLiquidTemplate(GROCERY_WARM);
testThemeHome(GROCERY_WARM, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "promises", "products-grid", "newsletter"],
});

describe("grocery-warm is the pet food niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("grocery-warm")).toBe(GROCERY_WARM);
    expect(GROCERY_WARM.category).toBe("pets");
    expect(isEditionReady("grocery-warm")).toBe(true);
    expect(nicheTemplateFor("pet-food")).toMatchObject({ template: "grocery-warm", status: "own" });
  });

  it("sets big words beside the grove, and lists the aisles as ruled rows led by a photo", () => {
    expect(codeSettings(homeSection(GROCERY_WARM, "hero"))).toMatchObject({ layout: "beside" });
    expect(codeSettings(homeSection(GROCERY_WARM, "collections"))).toMatchObject({ style: "rows", lead: "photo" });
  });

  it("shows no rating, previous price or other invented figure in its demo", () => {
    for (const product of GROCERY_WARM.demo.products) {
      expect(product.rating, product.slug).toBeNull();
      expect(product.compareAtPrice, product.slug).toBeNull();
    }
  });
});
