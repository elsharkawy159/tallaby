/**
 * Stride (`stride`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the ticket with
 * two captioned tiles, and no runners' quotes.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { STRIDE } from "./index";

testLiquidTemplate(STRIDE);
testThemeHome(STRIDE, {
  home: ["hero", "collections", "products", "checks", "products-category-carousel", "promises", "products-grid", "newsletter"],
});

describe("stride is the running niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("stride")).toBe(STRIDE);
    expect(STRIDE.category).toBe("sports");
    expect(nicheTemplateFor("running")).toMatchObject({ template: "stride", status: "own" });
  });

  it("opens on the ticket with two captioned tiles", () => {
    const hero = homeSection(STRIDE, "hero");
    expect(codeSettings(hero)).toMatchObject({ layout: "ticket", numbered: true });
    const blocks = (hero.componentTree![0]!.children[0]!.props as { blocks: { settings: { caption?: { en: string } } }[] }).blocks;
    expect(blocks.map((block) => block.settings.caption?.en)).toEqual(["Recovery and mats", "Audio and watches"]);
  });

  it("invents no runners' quote", () => {
    const text = JSON.stringify(STRIDE.config());
    for (const word of ["Notes from runners", "Light and comfortable over long distances."]) expect(text.includes(word), word).toBe(false);
  });
});
