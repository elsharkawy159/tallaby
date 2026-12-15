/**
 * Darraga (`darraga`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the split hero
 * on the burnt orange, and no workshop prices or addresses.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { DARRAGA } from "./index";

testLiquidTemplate(DARRAGA);
testThemeHome(DARRAGA, {
  home: ["hero", "collections", "products", "banner", "products-category-carousel", "ride", "products-grid", "newsletter"],
});

describe("darraga is the cycling niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("darraga")).toBe(DARRAGA);
    expect(DARRAGA.category).toBe("sports");
    expect(nicheTemplateFor("cycling")).toMatchObject({ template: "darraga", status: "own" });
  });

  it("opens split on the burnt orange", () => {
    expect(codeSettings(homeSection(DARRAGA, "hero"))).toMatchObject({ tone: "brand", frame: "bleed", image_shape: "fill" });
  });

  it("states no workshop prices, services or addresses", () => {
    const text = JSON.stringify(DARRAGA.config());
    for (const word of ["Workshop prices", "Basic tune-up", "Hassan Sabry St", "Maadi pick-up point"]) expect(text.includes(word), word).toBe(false);
  });
});
