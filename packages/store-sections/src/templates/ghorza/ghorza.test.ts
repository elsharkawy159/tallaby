/**
 * Ghorza (`ghorza`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the shoes & bags theme checks, and its own: the product
 * stage with its price tag, and the range that shows only with the pack's.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { applyEdition } from "../editions/apply";
import { getEdition } from "../editions/index";
import { homeOf, localOf } from "../kit/home.test-lib";
import { shoesBagsThemeChecks } from "../shoes-bags.test-lib";
import { GHORZA } from "./index";

testLiquidTemplate(GHORZA);

const MENS_SHOES = getEdition("mens-shoes")!;
shoesBagsThemeChecks(GHORZA, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "banner", "products-grid", "range", "newsletter"],
  pack: MENS_SHOES,
});

const local = localOf("ghorza");
type Props = { settings: Record<string, unknown>; blocks: { type: string; settings: Record<string, unknown> }[] };
const propsOf = (id: string, template = GHORZA) => homeOf(template).find((section) => local(section) === id)!.componentTree![0]!.children[0]!.props as Props;

describe("ghorza's own sections", () => {
  it("opens on the espresso stage with the pack's price tag and the size range", () => {
    const hero = propsOf("hero");
    expect(hero.settings).toMatchObject({ tone: "brand", image_shape: "fill" });
    expect((hero.settings.tag_title as { en: string }).en).toBe(MENS_SHOES.copy.custom!["hero-tag-price"]!.en);
    expect(hero.blocks.map((block) => (block.settings.value as { en: string }).en)).toEqual([MENS_SHOES.copy.hero.badges![1]!.en]);
  });

  it("shows the range only with the pack's kinds and prices", () => {
    expect(propsOf("range").blocks).toHaveLength(4);
    const other = { ...MENS_SHOES, copy: { ...MENS_SHOES.copy, custom: {} } };
    const bare = propsOf("range", applyEdition(GHORZA, other));
    expect(bare.blocks).toEqual([]);
    expect(propsOf("hero", applyEdition(GHORZA, other)).settings.tag_title).toEqual({ ar: "", en: "" });
  });
});
