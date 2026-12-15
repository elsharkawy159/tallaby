/**
 * Bunn (`bunn`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar, and its own: the numbered collage
 * and the brewing guide.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { BUNN } from "./index";

testLiquidTemplate(BUNN);
testThemeHome(BUNN, {
  home: ["hero", "collections", "products", "brew", "products-category-carousel", "story", "products-grid", "newsletter"],
});

describe("bunn is the coffee beans niche's Liquid theme", () => {
  it("keeps its key and niche row", () => {
    expect(getCodeTemplate("bunn")).toBe(BUNN);
    expect(isEditionReady("bunn")).toBe(true);
    expect(nicheTemplateFor("coffee-beans")).toMatchObject({ template: "bunn", status: "own" });
  });

  it("opens on three numbered, captioned photos beside the words", () => {
    const props = homeSection(BUNN, "hero").componentTree![0]!.children[0]!.props as { blocks: { settings: { caption: { en: string } } }[] };
    expect(codeSettings(homeSection(BUNN, "hero"))).toMatchObject({ layout: "collage", numbered: true, caption: { en: "Whole beans" } });
    expect(props.blocks.map((block) => block.settings.caption.en)).toEqual(["Pour-over gear", "Moka pots"]);
  });

  it("guides brewing in four numbered ruled rows", () => {
    expect(codeSettings(homeSection(BUNN, "brew"))).toMatchObject({ layout: "ruled", marker: "number" });
  });
});
