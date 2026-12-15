/**
 * Wahag (`gifts-luxe`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the candle
 * video, every category in the ruled list, and none of the tree template's
 * making claims or shop address.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { GIFTS_LUXE } from "./index";

testLiquidTemplate(GIFTS_LUXE);
testThemeHome(GIFTS_LUXE, {
  home: ["hero", "collections", "products", "details", "products-category-carousel", "story", "products-grid", "newsletter"],
});

describe("gifts-luxe is the candles and soap niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("gifts-luxe")).toBe(GIFTS_LUXE);
    expect(GIFTS_LUXE.category).toBe("handmade");
    expect(nicheTemplateFor("candles-soap")).toMatchObject({ template: "gifts-luxe", status: "own" });
  });

  it("opens on the candle video, its poster the hero photo, and lists every category", () => {
    const hero = codeSettings(homeSection(GIFTS_LUXE, "hero"));
    expect(hero).toMatchObject({ media: "video", align: "center" });
    expect(String(hero.video)).toContain("14898350");
    expect(hero.image).toBeTruthy();
    const collections = codeSettings(homeSection(GIFTS_LUXE, "collections"));
    expect((collections.categories as { limit: number }).limit).toBeGreaterThanOrEqual(GIFTS_LUXE.demo.categories.length);
  });

  it("makes no making claim and keeps no shop address", () => {
    const text = JSON.stringify(GIFTS_LUXE.config());
    for (const word of ["Hand-poured", "small batches", "Brazil St", "noon to 10pm", "hello@wahag.eg"]) expect(text.includes(word), word).toBe(false);
  });
});
