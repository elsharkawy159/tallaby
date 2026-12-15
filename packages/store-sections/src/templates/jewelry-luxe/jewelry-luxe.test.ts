/**
 * Masa (`jewelry-luxe`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the shared theme home checks with the gold jewelry pack,
 * and its own: the dark inset hero and the ruled ledger of what each piece
 * states.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { applyEdition } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { JEWELRY_LUXE } from "./index";

testLiquidTemplate(JEWELRY_LUXE);

testThemeHome(JEWELRY_LUXE, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "ledger", "products-grid", "promises", "newsletter"],
  pack: "gold-jewelry",
});

const GOLD = getEdition("gold-jewelry")!;

describe("jewelry-luxe's own sections", () => {
  it("is the gold jewelry niche's template", () => {
    expect(nicheTemplateFor("gold-jewelry")).toMatchObject({ template: "jewelry-luxe", edition: "gold-jewelry", status: "ready" });
  });

  it("opens on the full hero in an inset dark panel, the words centred", () => {
    expect(codeSettings(homeSection(JEWELRY_LUXE, "hero"))).toMatchObject({ frame: "panel", align: "center", height: "banner" });
  });

  it("lists what every piece states in four ruled numbered cells, from the pack's features", () => {
    const props = homeSection(applyEdition(JEWELRY_LUXE, GOLD), "ledger").componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: { title: { en: string } } }[] };
    expect(props.settings).toMatchObject({ layout: "ruled", marker: "number" });
    expect(props.blocks.map((block) => block.settings.title.en)).toEqual(GOLD.copy.features!.items.map((item) => item.title.en));
  });
});
