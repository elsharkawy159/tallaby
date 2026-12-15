/**
 * Souq (`souq`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar, and its own: the three-banner
 * slideshow and the shelf cards.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { SOUQ } from "./index";

testLiquidTemplate(SOUQ);
testThemeHome(SOUQ, {
  home: ["hero", "collections", "products", "banner", "products-category-carousel", "promises", "products-grid", "newsletter"],
});

describe("souq is the grocery niche's Liquid theme", () => {
  it("keeps its key and niche row", () => {
    expect(getCodeTemplate("souq")).toBe(SOUQ);
    expect(isEditionReady("souq")).toBe(true);
    expect(nicheTemplateFor("grocery")).toMatchObject({ template: "souq", status: "own" });
  });

  it("opens on three aisle banners, the words over each photo", () => {
    const props = homeSection(SOUQ, "hero").componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: { heading: { en: string } } }[] };
    expect(props.settings).toMatchObject({ style: "overlay" });
    expect(props.blocks.map((block) => block.settings.heading.en)).toEqual(["Fruit and veg by weight", "Breads and bakes", "Kitchen basics"]);
  });

  it("shows the most ordered on shelf cards, the aisles as chips", () => {
    expect(codeSettings(homeSection(SOUQ, "products"))).toMatchObject({ card_style: "shelf", links: "categories" });
  });
});
