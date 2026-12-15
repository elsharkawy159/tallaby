/**
 * Farfoosh (`kids-bold`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the collage of
 * three photos and the moving cobalt band.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { KIDS_BOLD } from "./index";

testLiquidTemplate(KIDS_BOLD);
testThemeHome(KIDS_BOLD, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "marquee", "products-grid", "newsletter"],
});

describe("kids-bold is the school supplies niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("kids-bold")).toBe(KIDS_BOLD);
    expect(KIDS_BOLD.category).toBe("kids");
    expect(nicheTemplateFor("school-supplies")).toMatchObject({ template: "kids-bold", status: "own" });
  });

  it("opens on a collage with two captioned frames, and moves the kinds on the cobalt band", () => {
    const hero = homeSection(KIDS_BOLD, "hero");
    expect(codeSettings(hero)).toMatchObject({ layout: "collage" });
    const blocks = (hero.componentTree![0]!.children[0]!.props as { blocks: { type: string; settings: { caption?: { en: string } } }[] }).blocks;
    expect(blocks.map((block) => block.settings.caption?.en)).toEqual(["Games", "Wooden toys"]);
    expect(codeSettings(homeSection(KIDS_BOLD, "marquee"))).toMatchObject({ tone: "brand", size: "huge" });
  });

  it("makes no age claim", () => {
    const text = JSON.stringify(KIDS_BOLD.config());
    for (const word of ["for every age", "The right age for every toy", "لكل عمر"]) expect(text.includes(word), word).toBe(false);
  });
});
