/**
 * Atara (`atara`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar with the spices-herbs pack through its
 * binds, and its own: the paprika split hero and the ruled shelf index.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { ATARA } from "./index";

testLiquidTemplate(ATARA);
testThemeHome(ATARA, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "kinds", "products-grid", "promises", "newsletter"],
  pack: "spices-herbs",
  ownWords: ["Attar El Hay", "Spices full of flavour", "32281706", "11135641"],
});

describe("atara is the spices and herbs niche's Liquid theme", () => {
  it("keeps its key and niche row, and takes the spices-herbs pack", () => {
    expect(getCodeTemplate("atara")).toBe(ATARA);
    expect(isEditionReady("atara")).toBe(true);
    expect(nicheTemplateFor("spices-herbs")).toMatchObject({ template: "atara", edition: "spices-herbs", status: "ready" });
  });

  it("opens on a paprika panel beside one photo, and lists the shelves as a ruled index", () => {
    expect(codeSettings(homeSection(ATARA, "hero"))).toMatchObject({ frame: "panel", tone: "brand" });
    expect(codeSettings(homeSection(ATARA, "collections"))).toMatchObject({ style: "index", lead: "photo" });
  });
});
