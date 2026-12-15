/**
 * Alwan (`fashion-bold`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar and the pants-jeans pack
 * through its binds (the theme's own content is that pack's shop).
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { FASHION_BOLD } from "./index";

testLiquidTemplate(FASHION_BOLD, { homeEssentials: ["hero", "collections", "products", "products-category-carousel", "products-grid"] });
testThemeHome(FASHION_BOLD, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "fit", "products-grid", "promises", "newsletter"],
  pack: "pants-jeans",
});

describe("fashion-bold is the pants-jeans niche's Liquid theme", () => {
  it("keeps its key and niche row, and takes the pants-jeans pack", () => {
    expect(getCodeTemplate("fashion-bold")).toBe(FASHION_BOLD);
    expect(isEditionReady("fashion-bold")).toBe(true);
    expect(nicheTemplateFor("pants-jeans")).toMatchObject({ template: "fashion-bold", edition: "pants-jeans", status: "ready" });
  });

  it("differs from Hareer and Nawl in header, footer and hero", () => {
    expect(themeKitParts("fashion-bold")).toEqual({ header: "bar", footer: "columns", hero: "custom" });
    expect(codeSettings(homeSection(FASHION_BOLD, "hero"))).toMatchObject({ layout: "ticket", numbered: true });
  });

  it("shows the fit in three steps, each with its photo", () => {
    const pack = getEdition("pants-jeans")!;
    const fit = homeSection(FASHION_BOLD, "fit").componentTree![0]!.children[0]!.props as { blocks: { settings: { image: string } }[] };
    expect(fit.blocks.map((block) => block.settings.image)).toEqual(pack.photos.features!.slice(0, 3));
  });
});
