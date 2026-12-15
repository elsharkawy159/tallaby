/**
 * Madar (`sports-luxe`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar and the sportswear pack
 * through its binds (the theme's own content is that pack's shop).
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { SPORTS_LUXE } from "./index";

testLiquidTemplate(SPORTS_LUXE);
testThemeHome(SPORTS_LUXE, {
  home: ["hero", "collections", "products", "fabrics", "products-category-carousel", "story", "products-grid", "features", "newsletter"],
  pack: "sportswear",
});

describe("sports-luxe is the sportswear niche's Liquid theme", () => {
  it("keeps its key and niche row, and takes the sportswear pack", () => {
    expect(getCodeTemplate("sports-luxe")).toBe(SPORTS_LUXE);
    expect(isEditionReady("sports-luxe")).toBe(true);
    expect(nicheTemplateFor("sportswear")).toMatchObject({ template: "sports-luxe", edition: "sportswear", status: "ready" });
  });

  it("sets the fabric guide from the pack's three fabrics, and the sign-up beside its own photo", () => {
    const pack = getEdition("sportswear")!;
    const rows = homeSection(SPORTS_LUXE, "fabrics").componentTree![0]!.children[0]!.props as { blocks: { settings: { image: string; title: { en: string } } }[] };
    expect(rows.blocks.map((block) => block.settings.image)).toEqual(pack.photos.features!.slice(0, 3));
    expect(rows.blocks.map((block) => block.settings.title.en)).toEqual(pack.copy.features!.items.slice(0, 3).map((item) => item.title.en));
    expect(codeSettings(homeSection(SPORTS_LUXE, "newsletter"))).toMatchObject({ layout: "photo", image: pack.photos.custom!.newsletter });
  });
});
