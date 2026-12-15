/**
 * Sabaha (`sabaha`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the full-screen
 * pool and the moving words.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { SABAHA } from "./index";

testLiquidTemplate(SABAHA);
testThemeHome(SABAHA, {
  home: ["hero", "collections", "products", "marquee", "products-category-carousel", "promises", "products-grid", "newsletter"],
});

describe("sabaha is the fish and birds niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("sabaha")).toBe(SABAHA);
    expect(SABAHA.category).toBe("pets");
    expect(isEditionReady("sabaha")).toBe(true);
    expect(nicheTemplateFor("fish-birds")).toMatchObject({ template: "sabaha", status: "own" });
  });

  it("opens on the pool edge to edge, and moves the shop's three words", () => {
    expect(codeSettings(homeSection(SABAHA, "hero"))).toMatchObject({ height: "screen", frame: "bleed" });
    const marquee = homeSection(SABAHA, "marquee").componentTree![0]!.children[0]!.props as { blocks: { settings: { text: { en: string } } }[] };
    expect(marquee.blocks.map((block) => block.settings.text.en)).toEqual(["Swimwear", "Goggles", "Beach towels"]);
  });

  it("shows no rating, previous price or other invented figure in its demo", () => {
    for (const product of SABAHA.demo.products) {
      expect(product.rating, product.slug).toBeNull();
      expect(product.compareAtPrice, product.slug).toBeNull();
    }
  });
});
