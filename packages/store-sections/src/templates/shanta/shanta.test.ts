/**
 * Shanta (`shanta`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the shoes & bags theme checks, and its own: the editorial
 * hero with the bag in its frame, and the anatomy reading the handbags pack's
 * photo of one bag with its four notes.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { applyEdition } from "../editions/apply";
import { getEdition } from "../editions/index";
import { codeSettings, homeOf, localOf } from "../kit/home.test-lib";
import { shoesBagsThemeChecks } from "../shoes-bags.test-lib";
import { SHANTA } from "./index";

testLiquidTemplate(SHANTA);

const HANDBAGS = getEdition("handbags")!;
shoesBagsThemeChecks(SHANTA, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "anatomy", "products-grid", "promises", "newsletter"],
  pack: HANDBAGS,
});

const local = localOf("shanta");
const settingsOf = (id: string, template = SHANTA) => codeSettings(homeOf(template).find((section) => local(section) === id)!);

describe("shanta's own sections", () => {
  it("opens with the editorial hero: the big heading, the bag on its plinth in a small frame", () => {
    const hero = settingsOf("hero");
    expect(hero.layout).toBe("below");
    expect(hero.image).toBe(HANDBAGS.photos.hero.tall);
  });

  it("explains one bag in four numbered notes beside the pack's anatomy photo", () => {
    const applied = applyEdition(SHANTA, HANDBAGS);
    const props = homeOf(applied).find((section) => local(section) === "anatomy")!.componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: { title: { en: string } } }[] };
    expect(props.settings.layout).toBe("photo");
    expect(props.settings.image).toBe(HANDBAGS.photos.look!.src);
    expect(props.blocks.map((block) => block.settings.title.en)).toEqual(HANDBAGS.copy.features!.items.map((item) => item.title.en));
  });
});
