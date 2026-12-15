/**
 * Vella (`vella`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar and the sleepwear pack through its binds.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { VELLA } from "./index";

testLiquidTemplate(VELLA);
testThemeHome(VELLA, {
  home: ["hero", "collections", "products", "banner", "products-category-carousel", "marquee", "story", "products-grid", "newsletter"],
  pack: "lingerie-sleepwear",
  ownWords: ["Vella", "فيلا", "Women's winter fashion", "8844337", "9594682", "14641427"],
});

describe("vella is the sleepwear niche's Liquid theme", () => {
  it("keeps its key and niche row, and takes the sleepwear pack", () => {
    expect(getCodeTemplate("vella")).toBe(VELLA);
    expect(isEditionReady("vella")).toBe(true);
    expect(nicheTemplateFor("lingerie-sleepwear")).toMatchObject({ template: "vella", edition: "lingerie-sleepwear", status: "ready" });
  });

  it("opens on a full-screen photo with the words centred, and moves the shop's three words", () => {
    expect(codeSettings(homeSection(VELLA, "hero"))).toMatchObject({ align: "center", height: "screen" });
    const marquee = homeSection(VELLA, "marquee").componentTree![0]!.children[0]!.props as { blocks: { settings: { text: { en: string } } }[] };
    expect(marquee.blocks.map((block) => block.settings.text.en)).toEqual(["Hoodies", "Dresses", "Sportswear"]);
  });
});
