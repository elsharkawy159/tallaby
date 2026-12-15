/**
 * Kholkhal (`kholkhal`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the shared theme home checks with the hair accessories
 * pack, and its own: the arched hero, the finder by hair type and the
 * scrunchie banner.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { applyEdition } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { KHOLKHAL } from "./index";

// The finder's product list is empty (its answers are the pack's copy), so a store applying the theme leaves it out.
testLiquidTemplate(KHOLKHAL, { homeEssentials: ["hero", "collections", "products", "products-category-carousel", "products-grid"] });

testThemeHome(KHOLKHAL, {
  home: ["hero", "collections", "products", "story", "finder", "products-category-carousel", "banner", "products-grid", "newsletter"],
  pack: "hair-accessories",
});

const HAIR = getEdition("hair-accessories")!;
const propsOf = (id: string, template = applyEdition(KHOLKHAL, HAIR)) =>
  homeSection(template, id).componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: Record<string, unknown> }[] };

describe("kholkhal's own sections", () => {
  it("is the hair accessories niche's template", () => {
    expect(nicheTemplateFor("hair-accessories")).toMatchObject({ template: "kholkhal", edition: "hair-accessories", status: "ready" });
  });

  it("opens on the lilac panel with the clips in an arch", () => {
    expect(codeSettings(homeSection(KHOLKHAL, "hero"))).toMatchObject({ frame: "panel", tone: "shelf", image_shape: "arch", eyebrow_style: "badge" });
  });

  it("offers three ready searches by hair type, each to the pack's own link", () => {
    const { settings, blocks } = propsOf("finder");
    expect(settings).toMatchObject({ layout: "sentences", heading: HAIR.copy.finder!.title });
    expect(blocks.map((block) => [block.settings.title, block.settings.link])).toEqual(HAIR.copy.finder!.options.map((option) => [option.label, option.href]));
    expect(blocks.map((block) => block.settings.line)).toEqual([1, 2, 3].map((n) => HAIR.copy.custom![`finder-${n}-for`]));
  });

  it("leaves the finder empty for a pack without one", () => {
    const { finder: _finder, custom, ...rest } = HAIR.copy;
    const copy = { ...rest, custom: Object.fromEntries(Object.entries(custom!).filter(([key]) => !key.startsWith("finder-"))) };
    expect(propsOf("finder", applyEdition(KHOLKHAL, { ...HAIR, copy })).blocks).toEqual([]);
  });

  it("sends the scrunchie banner's button to the pack's scrunchies", () => {
    expect(propsOf("banner").settings).toMatchObject({ image: HAIR.photos.banner, link: HAIR.copy.nav![1]!.href });
  });
});
