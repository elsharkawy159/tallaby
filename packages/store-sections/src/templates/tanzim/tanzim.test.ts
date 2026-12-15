/**
 * Tanzim (`tanzim`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the shared theme home checks with the home-organisation
 * pack, and its own: the stage panel, the numbered index and the questions.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { applyEdition } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { TANZIM } from "./index";

testLiquidTemplate(TANZIM);

testThemeHome(TANZIM, {
  home: ["hero", "collections", "products", "specs", "products-category-carousel", "banner", "questions", "products-grid", "newsletter"],
  pack: "home-organisation",
});

const PACK = getEdition("home-organisation")!;

describe("tanzim's own sections", () => {
  it("is the home organisation niche's template", () => {
    expect(nicheTemplateFor("home-organisation")).toMatchObject({ template: "tanzim", edition: "home-organisation", status: "ready" });
  });

  it("opens on a panel with the photo on a stage, and lists the categories as a numbered index", () => {
    expect(codeSettings(homeSection(TANZIM, "hero"))).toMatchObject({ frame: "panel", image_shape: "stage" });
    expect(codeSettings(homeSection(TANZIM, "collections"))).toMatchObject({ style: "index", columns: 2 });
  });

  it("asks the pack's questions on the home, in two columns", () => {
    const props = homeSection(applyEdition(TANZIM, PACK), "questions").componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: { question: { en: string } } }[] };
    expect(props.settings.layout).toBe("columns");
    expect(props.blocks.map((block) => block.settings.question.en)).toEqual(PACK.copy.faq.items!.map((item) => item.question.en));
  });
});
