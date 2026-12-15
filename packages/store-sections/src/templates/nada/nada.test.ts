/**
 * Nada (`nada`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar, and its own: the inline editorial hero,
 * how to order in four steps and the home questions from its FAQ.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { NADA } from "./index";

testLiquidTemplate(NADA);
testThemeHome(NADA, {
  home: ["hero", "collections", "products", "promises", "products-category-carousel", "steps", "products-grid", "questions", "newsletter"],
});

describe("nada is the vitamins & supplements niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("nada")).toBe(NADA);
    expect(NADA.category).toBe("health");
    expect(isEditionReady("nada")).toBe(true);
    expect(nicheTemplateFor("vitamins-supplements")).toMatchObject({ template: "nada", status: "own" });
  });

  it("opens on the inline editorial hero, and asks its FAQ's questions on the home", () => {
    expect(codeSettings(homeSection(NADA, "hero"))).toMatchObject({ layout: "inline" });
    expect(codeSettings(homeSection(NADA, "steps"))).toMatchObject({ title_1: { en: "Choose" }, title_4: { en: "Track it" } });
    const questions = homeSection(NADA, "questions").componentTree![0]!.children[0]!.props as { blocks: unknown[] };
    expect(questions.blocks).toHaveLength(4);
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of NADA.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});
