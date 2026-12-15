/**
 * Toot (`kids-luxe`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the toy shelf
 * video, every kind of play shown, and none of the tree template's material
 * or age claims or shop address.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { KIDS_LUXE } from "./index";

// The library grid comes before the category row on this home.
testLiquidTemplate(KIDS_LUXE, { homeEssentials: ["hero", "collections", "products", "products-grid", "products-category-carousel"] });
testThemeHome(KIDS_LUXE, {
  home: ["hero", "collections", "products", "story", "products-grid", "details", "products-category-carousel", "newsletter"],
});

describe("kids-luxe is the kids' books niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("kids-luxe")).toBe(KIDS_LUXE);
    expect(KIDS_LUXE.category).toBe("books");
    expect(nicheTemplateFor("kids-books")).toMatchObject({ template: "kids-luxe", status: "own" });
  });

  it("opens on the toy shelf video, its poster the hero photo, and shows every kind of play", () => {
    const hero = codeSettings(homeSection(KIDS_LUXE, "hero"));
    expect(hero).toMatchObject({ media: "video", align: "center" });
    expect(String(hero.video)).toContain("3676819");
    expect(hero.image).toBeTruthy();
    const collections = codeSettings(homeSection(KIDS_LUXE, "collections"));
    expect((collections.categories as { limit: number }).limit).toBeGreaterThanOrEqual(KIDS_LUXE.demo.categories.length);
  });

  it("makes no material or age claim and keeps no shop address", () => {
    const text = JSON.stringify(KIDS_LUXE.config());
    for (const word of ["organic cotton", "water-based", "Beech wood", "no loud noises", "tips by age", "Brazil St", "hello@toot.eg"]) expect(text.includes(word), word).toBe(false);
  });
});
