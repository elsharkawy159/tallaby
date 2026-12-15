/**
 * Roast (`roast`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar, and its own: the full-screen drum and
 * bean to cup as numbered steps.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { ROAST } from "./index";

testLiquidTemplate(ROAST);
testThemeHome(ROAST, {
  home: ["hero", "collections", "products", "steps", "products-category-carousel", "promises", "products-grid", "newsletter"],
});

describe("roast is a coffee roaster's Liquid theme", () => {
  it("keeps its key", () => {
    expect(getCodeTemplate("roast")).toBe(ROAST);
    expect(isEditionReady("roast")).toBe(true);
  });

  it("opens on the drum edge to edge, then bean to cup in four steps", () => {
    expect(codeSettings(homeSection(ROAST, "hero"))).toMatchObject({ height: "screen", frame: "bleed", align: "start" });
    expect(codeSettings(homeSection(ROAST, "steps"))).toMatchObject({ title_1: { en: "Origin" }, title_4: { en: "Brewing" } });
  });
});
