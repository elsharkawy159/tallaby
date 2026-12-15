/**
 * Shasha (`shasha`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks and the home of the quality bar. The small appliances niche
 * has no pack yet.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { SHASHA } from "./index";

testLiquidTemplate(SHASHA);
testThemeHome(SHASHA, {
  home: ["hero", "collections", "products", "kinds", "products-category-carousel", "story", "products-grid", "help", "newsletter"],
});

describe("shasha is the small appliances niche's Liquid theme", () => {
  it("keeps its key and niche row", () => {
    expect(getCodeTemplate("shasha")).toBe(SHASHA);
    expect(nicheTemplateFor("small-appliances")).toMatchObject({ template: "shasha", status: "own" });
  });

  it("opens on the ticket with its two side campaigns, and lists the categories as an index", () => {
    const hero = homeSection(SHASHA, "hero").componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: { caption: { en: string } } }[] };
    expect(hero.settings.layout).toBe("ticket");
    expect(hero.blocks.map((block) => block.settings.caption.en)).toEqual(["Smartwatches", "TV & home"]);
    expect(codeSettings(homeSection(SHASHA, "collections"))).toMatchObject({ style: "index", columns: 2 });
  });
});
