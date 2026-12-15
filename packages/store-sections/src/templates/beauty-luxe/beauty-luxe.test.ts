/**
 * Safa (`beauty-luxe`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the framed banner
 * hero, the ruled category index and the sign-up by skin type.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { BEAUTY_LUXE } from "./index";

testLiquidTemplate(BEAUTY_LUXE);
testThemeHome(BEAUTY_LUXE, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "promises", "products-grid", "newsletter"],
});

describe("beauty-luxe is the medical devices niche row's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("beauty-luxe")).toBe(BEAUTY_LUXE);
    expect(BEAUTY_LUXE.category).toBe("health");
    expect(isEditionReady("beauty-luxe")).toBe(true);
    expect(nicheTemplateFor("medical-devices")).toMatchObject({ template: "beauty-luxe", status: "own" });
  });

  it("opens on a framed banner, indexes the categories, and asks the skin type", () => {
    expect(codeSettings(homeSection(BEAUTY_LUXE, "hero"))).toMatchObject({ height: "banner", frame: "panel" });
    expect(codeSettings(homeSection(BEAUTY_LUXE, "collections"))).toMatchObject({ style: "index", lead: "photo" });
    const signup = homeSection(BEAUTY_LUXE, "newsletter").componentTree![0]!.children[0]!.props as { blocks: { settings: { label: { en: string } } }[] };
    expect(signup.blocks.map((block) => block.settings.label.en)).toEqual(["Dry skin", "Oily skin", "New in", "Routines and tips"]);
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of BEAUTY_LUXE.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});
