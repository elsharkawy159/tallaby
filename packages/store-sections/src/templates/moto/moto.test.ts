/**
 * Moto (`moto`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar, and its own: the parts-list index and
 * the numbered questions.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { MOTO } from "./index";

testLiquidTemplate(MOTO);
testThemeHome(MOTO, {
  home: ["hero", "collections", "products", "statement", "products-category-carousel", "questions", "products-grid", "newsletter"],
});

describe("moto is the motorcycle niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("moto")).toBe(MOTO);
    expect(MOTO.category).toBe("auto");
    expect(isEditionReady("moto")).toBe(true);
    expect(nicheTemplateFor("motorcycle")).toMatchObject({ template: "moto", status: "own" });
  });

  it("lists the categories as a ruled index, and the questions in numbered rows", () => {
    expect(codeSettings(homeSection(MOTO, "collections"))).toMatchObject({ style: "index", show_count: true });
    expect(codeSettings(homeSection(MOTO, "questions"))).toMatchObject({ layout: "numbered" });
    const questions = homeSection(MOTO, "questions").componentTree![0]!.children[0]!.props as { blocks: unknown[] };
    expect(questions.blocks).toHaveLength(4);
  });

  it("shows no rating, previous price or other invented figure in its demo", () => {
    for (const product of MOTO.demo.products) {
      expect(product.rating, product.slug).toBeNull();
      expect(product.compareAtPrice, product.slug).toBeNull();
    }
  });
});
