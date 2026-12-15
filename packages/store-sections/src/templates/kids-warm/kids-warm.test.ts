/**
 * Hodn (`kids-warm`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the arched
 * hero and the category cards.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { KIDS_WARM } from "./index";

testLiquidTemplate(KIDS_WARM);
testThemeHome(KIDS_WARM, {
  home: ["hero", "collections", "products", "promises", "products-category-carousel", "story", "products-grid", "newsletter"],
});

describe("kids-warm is the pet accessories niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("kids-warm")).toBe(KIDS_WARM);
    expect(KIDS_WARM.category).toBe("pets");
    expect(isEditionReady("kids-warm")).toBe(true);
    expect(nicheTemplateFor("pet-accessories")).toMatchObject({ template: "kids-warm", status: "own" });
  });

  it("frames the hero photo in an arch, and lists the categories as cards with their counts", () => {
    expect(codeSettings(homeSection(KIDS_WARM, "hero"))).toMatchObject({ image_shape: "arch", accent_shape: true });
    expect(codeSettings(homeSection(KIDS_WARM, "collections"))).toMatchObject({ label: "card", show_count: true });
  });

  it("shows no rating, previous price or other invented figure in its demo", () => {
    for (const product of KIDS_WARM.demo.products) {
      expect(product.rating, product.slug).toBeNull();
      expect(product.compareAtPrice, product.slug).toBeNull();
    }
  });
});
