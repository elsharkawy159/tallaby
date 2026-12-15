/**
 * Bambino (`bambino`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the split hero
 * with the arched photo, and no order steps or parents' quotes.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { BAMBINO } from "./index";

testLiquidTemplate(BAMBINO);
testThemeHome(BAMBINO, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "details", "products-grid", "newsletter"],
});

describe("bambino is the baby essentials niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("bambino")).toBe(BAMBINO);
    expect(BAMBINO.category).toBe("kids");
    expect(nicheTemplateFor("baby-essentials")).toMatchObject({ template: "bambino", status: "own" });
  });

  it("opens split on the shelf, the blanket in an arch", () => {
    expect(codeSettings(homeSection(BAMBINO, "hero"))).toMatchObject({ tone: "shelf", image_shape: "arch", heading: { en: "Clothes and toys for babies" } });
  });

  it("promises no call or delivery and invents no parents' quote", () => {
    const text = JSON.stringify(BAMBINO.config());
    for (const word of ["The store confirms the order with you.", "Your order arrives at your address.", "Aya M."]) expect(text.includes(word), word).toBe(false);
  });
});
