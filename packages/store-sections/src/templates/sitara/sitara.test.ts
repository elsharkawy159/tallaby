/**
 * Sitara (`sitara`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks and the home of the quality bar. The niche has no pack yet.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { SITARA } from "./index";

testLiquidTemplate(SITARA);
testThemeHome(SITARA, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "banner", "products-grid", "promises", "newsletter"],
});

describe("sitara is the modest-wear niche's Liquid theme", () => {
  it("keeps its key and niche row, and is ready for a pack", () => {
    expect(getCodeTemplate("sitara")).toBe(SITARA);
    expect(isEditionReady("sitara")).toBe(true);
    expect(nicheTemplateFor("modest-wear")).toMatchObject({ template: "sitara", status: "ready" });
  });

  it("sets the season's photo inside an arch, and the categories in rings", () => {
    expect(codeSettings(homeSection(SITARA, "hero"))).toMatchObject({ image_shape: "arch", tone: "shelf" });
    expect(codeSettings(homeSection(SITARA, "collections"))).toMatchObject({ layout: "rail", shape: "ring" });
  });
});
