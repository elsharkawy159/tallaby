/**
 * Sufra (`sufra`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the shared theme home checks with the tableware pack, and its own:
 * the split hero on the green band, the round story photo and the questions.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { applyEdition } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { SUFRA } from "./index";

testLiquidTemplate(SUFRA);

testThemeHome(SUFRA, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "banner", "products-grid", "questions", "newsletter"],
  pack: "tableware",
});

const TABLEWARE = getEdition("tableware")!;

describe("sufra's own sections", () => {
  it("is the tableware niche's template", () => {
    expect(nicheTemplateFor("tableware")).toMatchObject({ template: "sufra", edition: "tableware", status: "ready" });
  });

  it("opens split edge to edge on the green band, and tells its story beside a round photo", () => {
    expect(codeSettings(homeSection(SUFRA, "hero"))).toMatchObject({ frame: "bleed", tone: "brand", image_shape: "fill" });
    expect(codeSettings(homeSection(SUFRA, "story"))).toMatchObject({ layout: "circle" });
  });

  it("asks the pack's questions beside their heading", () => {
    const props = homeSection(applyEdition(SUFRA, TABLEWARE), "questions").componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: { question: { en: string } } }[] };
    expect(props.settings.layout).toBe("split");
    expect(props.blocks.map((block) => block.settings.question.en)).toEqual(TABLEWARE.copy.faq.items!.map((item) => item.question.en));
  });
});
