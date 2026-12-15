/**
 * Saa (`saa`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks and the home of the quality bar. The wearables niche has no pack yet.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { SAA } from "./index";

testLiquidTemplate(SAA);
testThemeHome(SAA, {
  home: ["hero", "collections", "products", "why", "products-category-carousel", "pay", "products-grid", "story", "newsletter"],
});

describe("saa is the wearables niche's Liquid theme", () => {
  it("keeps its key and niche row, and is ready for a pack", () => {
    expect(getCodeTemplate("saa")).toBe(SAA);
    expect(isEditionReady("saa")).toBe(true);
    expect(nicheTemplateFor("wearables")).toMatchObject({ template: "saa", status: "ready" });
  });

  it("opens on the bento with its note, and lists the store's own ways to pay", () => {
    expect(codeSettings(homeSection(SAA, "hero"))).toMatchObject({ layout: "bento", note_value: { en: "Clear specs" }, note_line: { en: "Photos and specs for every model" } });
    expect(codeSettings(homeSection(SAA, "pay"))).toMatchObject({ layout: "cells", heading: { en: "Ways to pay" } });
  });
});
