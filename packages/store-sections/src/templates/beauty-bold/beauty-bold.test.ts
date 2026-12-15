/**
 * Bombi (`beauty-bold`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the collage hero
 * and the shades' moving words.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { BEAUTY_BOLD } from "./index";

testLiquidTemplate(BEAUTY_BOLD);
testThemeHome(BEAUTY_BOLD, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "marquee", "products-grid", "newsletter"],
});

describe("beauty-bold is the makeup niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("beauty-bold")).toBe(BEAUTY_BOLD);
    expect(BEAUTY_BOLD.category).toBe("beauty");
    expect(isEditionReady("beauty-bold")).toBe(true);
    expect(nicheTemplateFor("makeup")).toMatchObject({ template: "beauty-bold", status: "own" });
  });

  it("opens on a collage with two framed campaigns, and moves the shades' three words", () => {
    expect(codeSettings(homeSection(BEAUTY_BOLD, "hero"))).toMatchObject({ layout: "collage" });
    const hero = homeSection(BEAUTY_BOLD, "hero").componentTree![0]!.children[0]!.props as { blocks: unknown[] };
    expect(hero.blocks).toHaveLength(2);
    const marquee = homeSection(BEAUTY_BOLD, "marquee").componentTree![0]!.children[0]!.props as { blocks: { settings: { text: { en: string } } }[] };
    expect(marquee.blocks.map((block) => block.settings.text.en)).toEqual(["Lipstick", "Blush", "Eyeshadow"]);
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of BEAUTY_BOLD.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});
