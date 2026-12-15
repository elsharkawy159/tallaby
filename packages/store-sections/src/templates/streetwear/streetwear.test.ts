/**
 * Streetwear (`streetwear`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar and the t-shirts pack through
 * its binds.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { applyEdition, isEditionReady } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { STREETWEAR } from "./index";

testLiquidTemplate(STREETWEAR);
testThemeHome(STREETWEAR, {
  home: ["hero", "collections", "marquee", "products", "banner", "products-category-carousel", "gallery", "products-grid", "newsletter"],
  pack: "tshirts",
  ownWords: ["Hara Supply", "حارة سبلاي", "harasupply", "Drop 07", "11251399", "4903412"],
});

describe("streetwear is the t-shirts niche's Liquid theme", () => {
  it("keeps its key and niche row, and takes the t-shirts pack", () => {
    expect(getCodeTemplate("streetwear")).toBe(STREETWEAR);
    expect(isEditionReady("streetwear")).toBe(true);
    expect(nicheTemplateFor("tshirts")).toMatchObject({ template: "streetwear", edition: "tshirts", status: "ready" });
  });

  it("opens on the poster with its sticker, and fills the photo wall from the pack's lookbook", () => {
    expect(codeSettings(homeSection(STREETWEAR, "hero"))).toMatchObject({ layout: "poster", tone: "brand", sticker_big: { ar: "٠٧", en: "07" } });
    const pack = getEdition("tshirts")!;
    const wall = homeSection(applyEdition(STREETWEAR, pack), "gallery").componentTree![0]!.children[0]!.props as { blocks: { settings: { image: string } }[] };
    expect(wall.blocks.map((block) => block.settings.image)).toEqual(pack.photos.lookbook);
  });
});
