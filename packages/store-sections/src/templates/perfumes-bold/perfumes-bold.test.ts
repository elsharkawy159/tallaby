/**
 * Shaza (`perfumes-bold`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the full-screen
 * dark hero and the bottle explained in three parts beside its photo.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { PERFUMES_BOLD } from "./index";

testLiquidTemplate(PERFUMES_BOLD);
testThemeHome(PERFUMES_BOLD, {
  home: ["hero", "collections", "products", "anatomy", "products-category-carousel", "banner", "products-grid", "promises", "newsletter"],
});

describe("perfumes-bold is the perfumes niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("perfumes-bold")).toBe(PERFUMES_BOLD);
    expect(PERFUMES_BOLD.category).toBe("beauty");
    expect(isEditionReady("perfumes-bold")).toBe(true);
    expect(nicheTemplateFor("perfumes")).toMatchObject({ template: "perfumes-bold", status: "own" });
  });

  it("opens on a full-screen dark photo, and explains one bottle in three numbered parts", () => {
    expect(codeSettings(homeSection(PERFUMES_BOLD, "hero"))).toMatchObject({ height: "screen", tone: "dark" });
    const anatomy = homeSection(PERFUMES_BOLD, "anatomy").componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: { title: { en: string } } }[] };
    expect(anatomy.settings).toMatchObject({ layout: "photo", marker: "number" });
    expect(anatomy.settings.image).toBeTruthy();
    expect(anatomy.blocks.map((block) => block.settings.title.en)).toEqual(["Cap & atomiser", "The fragrance", "The glass base"]);
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of PERFUMES_BOLD.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});
