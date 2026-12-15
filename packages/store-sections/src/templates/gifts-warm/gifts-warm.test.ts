/**
 * Sabat (`gifts-warm`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the split
 * opening on the kraft shelf, every category shown, and none of the tree
 * template's workshop claims, address or launch strip.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { GIFTS_WARM } from "./index";

testLiquidTemplate(GIFTS_WARM);
testThemeHome(GIFTS_WARM, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "kinds", "products-grid", "newsletter"],
});

describe("gifts-warm is the handmade gifts niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("gifts-warm")).toBe(GIFTS_WARM);
    expect(GIFTS_WARM.category).toBe("handmade");
    expect(nicheTemplateFor("handmade-gifts")).toMatchObject({ template: "gifts-warm", status: "own" });
  });

  it("opens split on the kraft shelf, and shows every category with its count", () => {
    expect(codeSettings(homeSection(GIFTS_WARM, "hero"))).toMatchObject({ frame: "panel", tone: "shelf", media_side: "end" });
    const collections = codeSettings(homeSection(GIFTS_WARM, "collections"));
    expect(collections).toMatchObject({ show_count: true });
    expect((collections.categories as { limit: number }).limit).toBeGreaterThanOrEqual(GIFTS_WARM.demo.categories.length);
  });

  it("claims no workshop and keeps no address, hours or launch strip", () => {
    const text = JSON.stringify(GIFTS_WARM.config());
    for (const word of ["من ورشتنا", "From our workshop", "Made by hand", "El Moez", "11am to 11pm", "New pieces soon", "The Sabat letter"]) expect(text.includes(word), word).toBe(false);
  });
});
