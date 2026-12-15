/**
 * Kabl (`kabl`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar and the chargers-cables pack through its
 * binds, and its own: the search banner with the store's search hint, and the
 * specs list that every product page backs.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { applyEdition, isEditionReady } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { KABL } from "./index";

// The main grid comes after the category row (the tree look had the row right under the kinds).
testLiquidTemplate(KABL, { homeEssentials: ["hero", "collections", "products-category-carousel", "products", "products-grid"] });
testThemeHome(KABL, {
  home: ["hero", "collections", "products-category-carousel", "specs", "products", "banner", "products-grid", "newsletter"],
  pack: "chargers-cables",
  ownWords: ["Kabl Store", "What do you need to charge?", "4219863", "3921710"],
});

describe("kabl is the chargers and cables niche's Liquid theme", () => {
  it("keeps its key and niche row, and takes the chargers-cables pack", () => {
    expect(getCodeTemplate("kabl")).toBe(KABL);
    expect(isEditionReady("kabl")).toBe(true);
    expect(nicheTemplateFor("chargers-cables")).toMatchObject({ template: "kabl", edition: "chargers-cables", status: "ready" });
  });

  it("opens on a search banner with the store's search hint, the pack's own with the pack", () => {
    expect(codeSettings(homeSection(KABL, "hero"))).toMatchObject({ search: true, height: "banner", search_placeholder: { en: "Search USB-C, 65W, car charger…" } });
    const pack = getEdition("chargers-cables")!;
    expect(codeSettings(homeSection(applyEdition(KABL, pack), "hero"))).toMatchObject({ search_placeholder: pack.copy.labels!.search });
  });
});
