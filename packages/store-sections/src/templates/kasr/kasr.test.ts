/**
 * Kasr (`kasr`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the shoes & bags theme checks, and its own: the ticket hero with its
 * two side campaigns, and the size chart that shows only with the pack's rows.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { applyEdition } from "../editions/apply";
import { getEdition } from "../editions/index";
import { homeOf, localOf } from "../kit/home.test-lib";
import { shoesBagsThemeChecks } from "../shoes-bags.test-lib";
import { KASR } from "./index";

testLiquidTemplate(KASR);

const WOMENS_SHOES = getEdition("womens-shoes")!;
shoesBagsThemeChecks(KASR, {
  home: ["hero", "collections", "products", "sizes", "story", "products-category-carousel", "banner", "products-grid", "newsletter"],
  pack: WOMENS_SHOES,
});

const local = localOf("kasr");
type Props = { settings: Record<string, unknown>; blocks: { type: string; settings: Record<string, { en?: string } | string> }[] };
const propsOf = (id: string, template = KASR) => homeOf(template).find((section) => local(section) === id)!.componentTree![0]!.children[0]!.props as Props;

describe("kasr's own sections", () => {
  it("opens with the ticket: the size range on the label, the two side campaigns beside the photo", () => {
    const hero = propsOf("hero");
    expect(hero.settings.layout).toBe("ticket");
    expect((hero.settings.eyebrow as { en: string }).en).toBe(WOMENS_SHOES.copy.custom!["hero-label"]!.en);
    expect(hero.blocks.map((block) => block.settings.image)).toEqual(WOMENS_SHOES.photos.slides);
  });

  it("lists every size of the pack's chart, and none without it", () => {
    expect(propsOf("sizes").blocks).toHaveLength(7);
    const other = { ...WOMENS_SHOES, copy: { ...WOMENS_SHOES.copy, custom: {} } };
    expect(propsOf("sizes", applyEdition(KASR, other)).blocks).toEqual([]);
  });
});
