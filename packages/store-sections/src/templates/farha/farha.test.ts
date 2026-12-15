/**
 * Farha (`farha`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar, and its own: the three-scene
 * slideshow, and no age finder or parents' quotes.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { FARHA } from "./index";

testLiquidTemplate(FARHA);
testThemeHome(FARHA, {
  home: ["hero", "collections", "products", "banner", "products-category-carousel", "kinds", "products-grid", "newsletter"],
});

describe("farha is the toys niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("farha")).toBe(FARHA);
    expect(FARHA.category).toBe("kids");
    expect(nicheTemplateFor("toys")).toMatchObject({ template: "farha", status: "own" });
  });

  it("opens on a slideshow of three toy scenes", () => {
    const hero = homeSection(FARHA, "hero");
    expect(codeSettings(hero)).toMatchObject({ style: "overlay", button_shape: "pill" });
    const blocks = (hero.componentTree![0]!.children[0]!.props as { blocks: { type: string }[] }).blocks;
    expect(blocks.filter((block) => block.type === "slide")).toHaveLength(3);
  });

  it("makes no age claim and invents no parents' quote", () => {
    const text = JSON.stringify(FARHA.config());
    for (const word of ["Ages 2–4", "How old is the child?", "Heba R.", "A sturdy toy with lovely colours."]) expect(text.includes(word), word).toBe(false);
  });
});
