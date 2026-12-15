/**
 * Mafrash (`mafrash`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the shared theme home checks with the bedding-textiles
 * pack, and its own: the split hero edge to edge and the fabrics beside a photo.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { applyEdition } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { MAFRASH } from "./index";

testLiquidTemplate(MAFRASH);

testThemeHome(MAFRASH, {
  home: ["hero", "collections", "products", "fabrics", "products-category-carousel", "story", "products-grid", "promises", "newsletter"],
  pack: "bedding-textiles",
});

const BEDDING = getEdition("bedding-textiles")!;

describe("mafrash's own sections", () => {
  it("is the bedding and textiles niche's template", () => {
    expect(nicheTemplateFor("bedding-textiles")).toMatchObject({ template: "mafrash", edition: "bedding-textiles", status: "ready" });
  });

  it("opens split edge to edge, the photo filling its half", () => {
    expect(codeSettings(homeSection(MAFRASH, "hero"))).toMatchObject({ frame: "bleed", image_shape: "fill", tone: "shelf" });
  });

  it("sets the pack's four fabric points beside the banner photo", () => {
    const props = homeSection(applyEdition(MAFRASH, BEDDING), "fabrics").componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: { title: { en: string } } }[] };
    expect(props.settings).toMatchObject({ layout: "photo", image: BEDDING.photos.banner });
    expect(props.blocks.map((block) => block.settings.title.en)).toEqual(BEDDING.copy.features!.items.map((item) => item.title.en));
  });
});
