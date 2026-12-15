/**
 * Koora (`koora`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar, and its own: the green poster, the
 * team order as four steps, and no captains' quotes.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { KOORA } from "./index";

testLiquidTemplate(KOORA);
testThemeHome(KOORA, {
  home: ["hero", "collections", "products", "banner", "products-category-carousel", "steps", "products-grid", "promises", "newsletter"],
});

describe("koora is the football niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("koora")).toBe(KOORA);
    expect(KOORA.category).toBe("sports");
    expect(nicheTemplateFor("football")).toMatchObject({ template: "koora", status: "own" });
  });

  it("opens on the green poster and shows a team order as four steps", () => {
    expect(codeSettings(homeSection(KOORA, "hero"))).toMatchObject({ layout: "poster", tone: "brand" });
    expect(codeSettings(homeSection(KOORA, "steps"))).toMatchObject({ title_1: { en: "Choose the kit" }, title_4: { en: "Place the order" } });
  });

  it("invents no captains' quote", () => {
    const text = JSON.stringify(KOORA.config());
    for (const word of ["Captain Ahmed", "Good luck in the tournament!"]) expect(text.includes(word), word).toBe(false);
  });
});
