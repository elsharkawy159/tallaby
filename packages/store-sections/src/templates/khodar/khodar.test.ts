/**
 * Khodar (`khodar`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar with the fresh-produce pack
 * through its binds, and its own: the search hero.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { applyEdition, isEditionReady } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { KHODAR } from "./index";

testLiquidTemplate(KHODAR, { homeEssentials: ["hero", "collections", "products-category-carousel", "products", "products-grid"] });
testThemeHome(KHODAR, {
  home: ["hero", "collections", "products-category-carousel", "story", "products", "promises", "products-grid", "newsletter"],
  pack: "fresh-produce",
  ownWords: ["Khodra Express", "37321079", "16999667"],
});

describe("khodar is the fresh produce niche's Liquid theme", () => {
  it("keeps its key and niche row, and takes the fresh-produce pack", () => {
    expect(getCodeTemplate("khodar")).toBe(KHODAR);
    expect(isEditionReady("khodar")).toBe(true);
    expect(nicheTemplateFor("fresh-produce")).toMatchObject({ template: "khodar", edition: "fresh-produce", status: "ready" });
  });

  it("opens on one question over the store's search box, its placeholder from the pack", () => {
    expect(codeSettings(homeSection(KHODAR, "hero"))).toMatchObject({ search: true, frame: "panel" });
    const pack = getEdition("fresh-produce")!;
    expect(codeSettings(homeSection(applyEdition(KHODAR, pack), "hero"))).toMatchObject({ search_placeholder: pack.copy.labels!.search });
  });
});
