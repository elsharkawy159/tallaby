/**
 * TechHub (`techhub`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the search panel
 * with no photo, and the brand tiles that name only the demo's own brands.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { TECHHUB } from "./index";

testLiquidTemplate(TECHHUB);
testThemeHome(TECHHUB, {
  home: ["hero", "collections", "products", "brands", "products-category-carousel", "story", "products-grid", "specs", "newsletter"],
});

type Blocks = { blocks: { type: string; settings: Record<string, { en: string }> }[] };

describe("techhub is the mobiles niche's Liquid theme", () => {
  it("keeps its key and niche row", () => {
    expect(getCodeTemplate("techhub")).toBe(TECHHUB);
    expect(nicheTemplateFor("mobiles")).toMatchObject({ template: "techhub", status: "own" });
  });

  it("opens on a search panel with no photo", () => {
    const hero = codeSettings(homeSection(TECHHUB, "hero"));
    expect(hero).toMatchObject({ search: true, frame: "panel", tone: "shelf", height: "auto" });
    expect(hero.image).toBeUndefined();
  });

  it("names only brands the demo products carry", () => {
    const names = (homeSection(TECHHUB, "brands").componentTree![0]!.children[0]!.props as Blocks).blocks.map((block) => block.settings.name!.en);
    expect(names).toEqual(["NOVA", "ARC", "KITE", "LUMEN"]);
    for (const name of names) expect(TECHHUB.demo.products.some((product) => product.title.en.toUpperCase().includes(name)), name).toBe(true);
  });
});
