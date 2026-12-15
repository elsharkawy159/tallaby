/**
 * Tibr (`jewelry-warm`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the shared theme home checks with the belts and wallets
 * pack, and its own: the cordovan editorial hero and the care corner.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { applyEdition } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { JEWELRY_WARM } from "./index";

testLiquidTemplate(JEWELRY_WARM);

testThemeHome(JEWELRY_WARM, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "care", "products-grid", "promises", "newsletter"],
  pack: "belts-wallets",
});

const BELTS = getEdition("belts-wallets")!;

describe("jewelry-warm's own sections", () => {
  it("is the belts and wallets niche's template", () => {
    expect(nicheTemplateFor("belts-wallets")).toMatchObject({ template: "jewelry-warm", edition: "belts-wallets", status: "ready" });
  });

  it("opens on the cordovan band, the bench photo framed beside the heading", () => {
    expect(codeSettings(homeSection(applyEdition(JEWELRY_WARM, BELTS), "hero"))).toMatchObject({ layout: "beside", tone: "brand", image: BELTS.photos.hero.tall });
  });

  it("ticks the pack's four care habits beside the tools photo", () => {
    const props = homeSection(applyEdition(JEWELRY_WARM, BELTS), "care").componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: { title: { en: string } } }[] };
    expect(props.settings).toMatchObject({ layout: "photo", marker: "check", image: BELTS.photos.banner });
    expect(props.blocks.map((block) => block.settings.title.en)).toEqual(BELTS.copy.features!.items.map((item) => item.title.en));
  });
});
