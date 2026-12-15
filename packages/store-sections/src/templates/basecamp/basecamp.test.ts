/**
 * Basecamp (`basecamp`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the full-screen
 * night camp, and no made-up gear brands.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { BASECAMP } from "./index";

testLiquidTemplate(BASECAMP);
testThemeHome(BASECAMP, {
  home: ["hero", "collections", "products", "banner", "products-category-carousel", "specs", "products-grid", "newsletter"],
});

describe("basecamp is the outdoor and camping niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("basecamp")).toBe(BASECAMP);
    expect(BASECAMP.category).toBe("sports");
    expect(nicheTemplateFor("outdoor-camping")).toMatchObject({ template: "basecamp", status: "own" });
  });

  it("opens on the night camp, full screen", () => {
    expect(codeSettings(homeSection(BASECAMP, "hero"))).toMatchObject({ height: "screen", tone: "dark", align: "start", heading: { en: "Camping and trip gear" } });
  });

  it("names no made-up gear brand", () => {
    const text = JSON.stringify(BASECAMP.config());
    for (const word of ["Dune Works", "Siwa Trail", "Red Sea Gear", "Brands we trust"]) expect(text.includes(word), word).toBe(false);
  });
});
