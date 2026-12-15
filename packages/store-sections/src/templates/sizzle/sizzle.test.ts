/**
 * Sizzle (`sizzle`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the menu
 * headline with photos in the line and the kinds as chips.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { SIZZLE } from "./index";

testLiquidTemplate(SIZZLE);
testThemeHome(SIZZLE, {
  home: ["hero", "collections", "products", "kitchen", "products-category-carousel", "questions", "products-grid", "newsletter"],
});

describe("sizzle is the fast food niche's Liquid theme", () => {
  it("keeps its key and niche row", () => {
    expect(getCodeTemplate("sizzle")).toBe(SIZZLE);
    expect(isEditionReady("sizzle")).toBe(true);
    expect(nicheTemplateFor("fast-food")).toMatchObject({ template: "sizzle", status: "own" });
  });

  it("opens on the menu in one headline, two photos inside it and the kinds as chips", () => {
    const props = homeSection(SIZZLE, "hero").componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: { label: { en: string } } }[] };
    expect(codeSettings(homeSection(SIZZLE, "hero"))).toMatchObject({ layout: "inline", heading_end: { en: "and stone-oven pizza." } });
    expect(props.settings.image_2).toBeTruthy();
    expect(props.blocks.map((block) => block.settings.label.en)).toEqual(["Burgers", "Shawarma", "Pizza", "Combos"]);
  });
});
