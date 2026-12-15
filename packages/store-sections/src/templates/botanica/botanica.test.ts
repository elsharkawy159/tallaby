/**
 * Sage (`botanica`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar, and its own: the arched hero and the
 * three photographed making steps.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { BOTANICA } from "./index";

testLiquidTemplate(BOTANICA);
testThemeHome(BOTANICA, {
  home: ["hero", "collections", "products", "making", "products-category-carousel", "apart", "products-grid", "newsletter"],
});

describe("botanica is the hair care niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("botanica")).toBe(BOTANICA);
    expect(BOTANICA.category).toBe("beauty");
    expect(isEditionReady("botanica")).toBe(true);
    expect(nicheTemplateFor("haircare")).toMatchObject({ template: "botanica", status: "own" });
  });

  it("opens on an arched photo, and shows the making as three steps, each with its photo", () => {
    expect(codeSettings(homeSection(BOTANICA, "hero"))).toMatchObject({ image_shape: "arch", media_side: "start" });
    const making = homeSection(BOTANICA, "making").componentTree![0]!.children[0]!.props as { blocks: { settings: { image?: string; title: { en: string } } }[] };
    expect(making.blocks.map((block) => block.settings.title.en)).toEqual(["The plant", "The press", "The bottle"]);
    expect(making.blocks.every((block) => Boolean(block.settings.image))).toBe(true);
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of BOTANICA.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});
