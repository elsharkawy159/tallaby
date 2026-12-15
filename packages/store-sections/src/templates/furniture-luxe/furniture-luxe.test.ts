/**
 * Marmar (`furniture-luxe`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the shared theme home checks with the furniture pack, and
 * its own: the full-screen room and the ruled list of rooms.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { applyEdition } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { FURNITURE_LUXE } from "./index";

testLiquidTemplate(FURNITURE_LUXE);

testThemeHome(FURNITURE_LUXE, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "rooms", "banner", "products-grid", "newsletter"],
  pack: "furniture",
});

const FURNITURE = getEdition("furniture")!;

describe("furniture-luxe's own sections", () => {
  it("is the furniture niche's template", () => {
    expect(nicheTemplateFor("furniture")).toMatchObject({ template: "furniture-luxe", edition: "furniture", status: "ready" });
  });

  it("opens on one room edge to edge, most of the screen tall", () => {
    expect(codeSettings(homeSection(FURNITURE_LUXE, "hero"))).toMatchObject({ height: "screen", align: "start" });
  });

  it("lists the pack's rooms in ruled, numbered cells", () => {
    const props = homeSection(applyEdition(FURNITURE_LUXE, FURNITURE), "rooms").componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: { title: { en: string } } }[] };
    expect(props.settings).toMatchObject({ layout: "ruled", marker: "number" });
    expect(props.blocks.map((block) => block.settings.title.en)).toEqual(FURNITURE.copy.features!.items.map((item) => item.title.en));
  });
});
