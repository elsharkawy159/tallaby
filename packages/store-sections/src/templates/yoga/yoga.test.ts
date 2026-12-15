/**
 * Sukoon (`yoga`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar, and its own: the calm editorial hero,
 * the props in photos, and no teachers, class booking or quotes.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { YOGA } from "./index";

testLiquidTemplate(YOGA);
testThemeHome(YOGA, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "props", "products-grid", "newsletter"],
});

describe("yoga is the yoga niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("yoga")).toBe(YOGA);
    expect(YOGA.category).toBe("sports");
    expect(nicheTemplateFor("yoga")).toMatchObject({ template: "yoga", status: "own" });
  });

  it("opens editorial beside the studio, and shows four props in photos", () => {
    expect(codeSettings(homeSection(YOGA, "hero"))).toMatchObject({ layout: "beside", tone: "page" });
    const blocks = (homeSection(YOGA, "props").componentTree![0]!.children[0]!.props as { blocks: { settings: { image?: string } }[] }).blocks;
    expect(blocks.filter((block) => block.settings.image)).toHaveLength(4);
  });

  it("names no teacher, books no class and invents no quote", () => {
    const text = JSON.stringify(YOGA.config());
    for (const word of ["Our teachers", "Book a class", "Class times", "Mai S."]) expect(text.includes(word), word).toBe(false);
  });
});
