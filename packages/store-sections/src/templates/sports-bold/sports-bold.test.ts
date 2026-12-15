/**
 * Nabd (`sports-bold`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the shoes & bags theme checks, and its own: the bento
 * hero with the size range on the brand tile, and the photo wall from the
 * pack's own wall photos.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getEdition } from "../editions/index";
import { homeOf, localOf } from "../kit/home.test-lib";
import { shoesBagsThemeChecks } from "../shoes-bags.test-lib";
import { SPORTS_BOLD } from "./index";

testLiquidTemplate(SPORTS_BOLD);

const SNEAKERS = getEdition("sneakers")!;
shoesBagsThemeChecks(SPORTS_BOLD, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "lookbook", "products-grid", "promises", "newsletter"],
  pack: SNEAKERS,
});

const local = localOf("sports-bold");
type Props = { settings: Record<string, unknown>; blocks: { type: string; settings: Record<string, unknown> }[] };
const propsOf = (id: string, template = SPORTS_BOLD) => homeOf(template).find((section) => local(section) === id)!.componentTree![0]!.children[0]!.props as Props;

describe("nabd's own sections", () => {
  it("opens with the bento and the size range on the brand tile", () => {
    const hero = propsOf("hero");
    expect(hero.settings.layout).toBe("bento");
    expect((hero.settings.note_value as { en: string }).en).toBe(SNEAKERS.copy.hero.badges![1]!.en);
  });

  it("builds the photo wall from the pack's own wall photos, none of them a category tile", () => {
    const photos = propsOf("lookbook").blocks.map((block) => block.settings.image);
    expect(photos).toEqual([1, 2, 3, 4, 5].map((n) => SNEAKERS.photos.custom![`lookbook-${n}`]));
    for (const tile of SNEAKERS.photos.tiles) expect(photos).not.toContain(tile);
  });
});
