/**
 * Mazaq (`grocery-luxe`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the muted
 * produce video and the tall aisle tiles.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { GROCERY_LUXE } from "./index";

testLiquidTemplate(GROCERY_LUXE);
testThemeHome(GROCERY_LUXE, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "promises", "products-grid", "newsletter"],
});

describe("grocery-luxe is the dates and nuts niche's Liquid theme", () => {
  it("keeps its key and niche row", () => {
    expect(getCodeTemplate("grocery-luxe")).toBe(GROCERY_LUXE);
    expect(isEditionReady("grocery-luxe")).toBe(true);
    expect(nicheTemplateFor("dates-nuts")).toMatchObject({ template: "grocery-luxe", status: "own" });
  });

  it("opens on the muted produce video, its photo as the poster, then tall aisle tiles", () => {
    const hero = codeSettings(homeSection(GROCERY_LUXE, "hero"));
    expect(hero).toMatchObject({ media: "video", align: "center" });
    expect(String(hero.video)).toContain("9020663");
    expect(codeSettings(homeSection(GROCERY_LUXE, "collections"))).toMatchObject({ shape: "tall", label: "fade" });
  });
});
