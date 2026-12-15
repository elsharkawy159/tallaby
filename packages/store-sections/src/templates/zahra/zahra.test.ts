/**
 * Zahra (`zahra`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the shared theme home checks with the fashion jewelry pack, and its
 * own: the collage hero and the round close-up with the pack's piece notes.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { applyEdition } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { ZAHRA } from "./index";

testLiquidTemplate(ZAHRA);

testThemeHome(ZAHRA, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "closeup", "products-grid", "promises", "newsletter"],
  pack: "fashion-jewelry",
});

const JEWELRY = getEdition("fashion-jewelry")!;

describe("zahra's own sections", () => {
  it("is the fashion jewelry niche's template", () => {
    expect(nicheTemplateFor("fashion-jewelry")).toMatchObject({ template: "zahra", edition: "fashion-jewelry", status: "ready" });
  });

  it("opens on the collage: the wide hero photo, and the banner photo lower at the end", () => {
    const props = homeSection(applyEdition(ZAHRA, JEWELRY), "hero").componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: Record<string, unknown> }[] };
    expect(props.settings).toMatchObject({ layout: "collage", image: JEWELRY.photos.hero.wide });
    expect(props.blocks.map((block) => block.settings.image)).toEqual([JEWELRY.photos.banner]);
  });

  it("explains one piece up close with the pack's photo and its four notes", () => {
    const props = homeSection(applyEdition(ZAHRA, JEWELRY), "closeup").componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: { title: { en: string } } }[] };
    expect(props.settings).toMatchObject({ layout: "orbit", image: JEWELRY.photos.look!.src, heading: JEWELRY.copy.look!.title });
    expect(props.blocks.map((block) => block.settings.title.en)).toEqual([1, 2, 3, 4].map((n) => JEWELRY.copy.custom![`anatomy-${n}-title`]!.en));
  });

  it("falls back to the kit's features for a pack without the close-up", () => {
    const { look: _look, custom: _custom, ...copy } = JEWELRY.copy;
    const { look: _photo, ...photos } = JEWELRY.photos;
    const settings = codeSettings(homeSection(applyEdition(ZAHRA, { ...JEWELRY, copy, photos }), "closeup"));
    expect(settings).toMatchObject({ image: JEWELRY.photos.banner, heading: JEWELRY.copy.features!.title });
  });
});
