/**
 * Atheer (`electronics-luxe`) as a Liquid theme on the kit (F-146h): the
 * Liquid template checks, the home of the quality bar, and its own: the video
 * hero with its poster, and the sign-up topics.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { ELECTRONICS_LUXE } from "./index";

testLiquidTemplate(ELECTRONICS_LUXE);
testThemeHome(ELECTRONICS_LUXE, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "banner", "products-grid", "newsletter"],
});

describe("electronics-luxe is the audio niche's Liquid theme", () => {
  it("keeps its key and niche row", () => {
    expect(getCodeTemplate("electronics-luxe")).toBe(ELECTRONICS_LUXE);
    expect(nicheTemplateFor("audio")).toMatchObject({ template: "electronics-luxe", status: "own" });
  });

  it("opens on the headphones video over its poster, and offers topics to sign up for", () => {
    const hero = codeSettings(homeSection(ELECTRONICS_LUXE, "hero"));
    expect(hero).toMatchObject({ media: "video", height: "banner", align: "center" });
    expect(String(hero.video)).toContain("8004701");
    expect(String(hero.image)).toContain("8004701");
    const props = homeSection(ELECTRONICS_LUXE, "newsletter").componentTree![0]!.children[0]!.props as { blocks: { settings: { label: { en: string } } }[] };
    expect(props.blocks.map((block) => block.settings.label.en)).toEqual(["New in", "Gift ideas", "How-to tips"]);
  });
});
