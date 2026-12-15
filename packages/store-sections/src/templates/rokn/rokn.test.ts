/**
 * Rokn (`rokn`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the shared theme home checks with the decor pack, and its own: the
 * captioned collage and the round category row.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { applyEdition } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { ROKN } from "./index";

testLiquidTemplate(ROKN);

testThemeHome(ROKN, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "banner", "products-grid", "promises", "newsletter"],
  pack: "decor",
});

const DECOR = getEdition("decor")!;

describe("rokn's own sections", () => {
  it("is the decor niche's template", () => {
    expect(nicheTemplateFor("decor")).toMatchObject({ template: "rokn", edition: "decor", status: "ready" });
  });

  it("opens on the collage: the main photo and the pack's two slides, captioned with their titles", () => {
    const props = homeSection(applyEdition(ROKN, DECOR), "hero").componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: Record<string, { en?: string } | string> }[] };
    expect(props.settings.layout).toBe("collage");
    expect(props.blocks.map((block) => (block.settings.caption as { en: string }).en)).toEqual(DECOR.copy.slides!.map((slide) => slide.title.en));
  });

  it("lists the categories as round tiles in one centred row", () => {
    expect(codeSettings(homeSection(ROKN, "collections"))).toMatchObject({ shape: "circle", align: "center" });
  });
});
