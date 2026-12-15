/**
 * Core (`core`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar, and its own: the black bento with the
 * featured product, and no invented numbers or buyers' quotes.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { CORE } from "./index";

testLiquidTemplate(CORE);
testThemeHome(CORE, {
  home: ["hero", "collections", "products", "banner", "products-category-carousel", "specs", "products-grid", "promises", "newsletter"],
});

describe("core is the gym and fitness niche's Liquid theme", () => {
  it("keeps its key, industry, niche row and black brand", () => {
    expect(getCodeTemplate("core")).toBe(CORE);
    expect(CORE.category).toBe("sports");
    expect(nicheTemplateFor("gym-fitness")).toMatchObject({ template: "core", status: "own" });
    expect(CORE.config().designSystem.colors.primary).toBe("#101010");
  });

  it("opens on the bento: the featured product beside the words, the first promise as its note", () => {
    expect(codeSettings(homeSection(CORE, "hero"))).toMatchObject({ layout: "bento", note_value: { en: "Clear weights" } });
  });

  it("invents no numbers and no buyers' quote", () => {
    const text = JSON.stringify(CORE.config());
    for (const word of ["340+", "Tonnes of iron a year", "Rami A.", "Great iron quality for the price."]) expect(text.includes(word), word).toBe(false);
  });
});
