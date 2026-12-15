/**
 * Hadaya (`hadaya`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the brand
 * poster, the occasions as moving words, and no free wrap or parents' quotes.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { HADAYA } from "./index";

testLiquidTemplate(HADAYA);
testThemeHome(HADAYA, {
  home: ["hero", "collections", "products", "banner", "products-category-carousel", "marquee", "products-grid", "promises", "newsletter"],
});

describe("hadaya is the kids' gifts niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("hadaya")).toBe(HADAYA);
    expect(HADAYA.category).toBe("kids");
    expect(nicheTemplateFor("kids-gifts")).toMatchObject({ template: "hadaya", status: "own" });
  });

  it("opens on a poster in the brand blue", () => {
    expect(codeSettings(homeSection(HADAYA, "hero"))).toMatchObject({ layout: "poster", tone: "brand", heading: { en: "A gift for every occasion" } });
  });

  it("promises no wrap and invents no parents' quote", () => {
    const text = JSON.stringify(HADAYA.config());
    for (const word of ["free-wrap", "Free gift wrap", "Heba R.", "Easy to choose by age and price."]) expect(text.includes(word), word).toBe(false);
  });
});
