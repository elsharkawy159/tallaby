/**
 * Tasfya (`tasfya`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the shoes & bags theme checks, and its own: the pool
 * poster with its size sticker, and the finder that shows only with the
 * pack's places.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { applyEdition } from "../editions/apply";
import { getEdition } from "../editions/index";
import { homeOf, localOf } from "../kit/home.test-lib";
import { shoesBagsThemeChecks } from "../shoes-bags.test-lib";
import { TASFYA } from "./index";

// The finder's product list is empty (its answers are the pack's copy), so a store applying the theme leaves it out.
testLiquidTemplate(TASFYA, { homeEssentials: ["hero", "collections", "products", "products-category-carousel", "products-grid"] });

const SLIPPERS_CLOGS = getEdition("slippers-clogs")!;
shoesBagsThemeChecks(TASFYA, {
  home: ["hero", "collections", "products", "finder", "banner", "products-category-carousel", "promises", "products-grid", "newsletter"],
  pack: SLIPPERS_CLOGS,
});

const local = localOf("tasfya");
type Props = { settings: Record<string, unknown>; blocks: { type: string; settings: Record<string, unknown> }[] };
const propsOf = (id: string, template = TASFYA) => homeOf(template).find((section) => local(section) === id)!.componentTree![0]!.children[0]!.props as Props;

describe("tasfya's own sections", () => {
  it("opens with the pool poster and its size sticker", () => {
    const hero = propsOf("hero");
    expect(hero.settings.layout).toBe("poster");
    expect((hero.settings.sticker_big as { en: string }).en).toBe(SLIPPERS_CLOGS.copy.hero.badges![1]!.en);
  });

  it("asks where the pairs are worn, each place a link, only with the pack's places", () => {
    const answers = propsOf("finder").blocks;
    expect(answers.map((block) => block.settings.link)).toEqual(SLIPPERS_CLOGS.copy.finder!.options.map((option) => option.href));
    const other = { ...SLIPPERS_CLOGS, copy: { ...SLIPPERS_CLOGS.copy, finder: undefined } };
    expect(propsOf("finder", applyEdition(TASFYA, other)).blocks).toEqual([]);
  });
});
