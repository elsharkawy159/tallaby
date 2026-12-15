/**
 * Qahwa (`qahwa`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the shared theme home checks with the coffee-gear pack, and its
 * own: the poster heading and the numbered guide beside a photo.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { applyEdition } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { QAHWA } from "./index";

testLiquidTemplate(QAHWA);

testThemeHome(QAHWA, {
  home: ["hero", "collections", "products", "guide", "products-category-carousel", "story", "products-grid", "promises", "newsletter"],
  pack: "coffee-gear",
});

const COFFEE = getEdition("coffee-gear")!;

describe("qahwa's own sections", () => {
  it("is the coffee gear niche's template", () => {
    expect(nicheTemplateFor("coffee-gear")).toMatchObject({ template: "qahwa", edition: "coffee-gear", status: "ready" });
  });

  it("opens on the poster heading on the roast band", () => {
    expect(codeSettings(homeSection(QAHWA, "hero"))).toMatchObject({ layout: "poster", tone: "brand" });
  });

  it("sets the pack's four points, numbered, beside the banner photo", () => {
    const props = homeSection(applyEdition(QAHWA, COFFEE), "guide").componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: { title: { en: string } } }[] };
    expect(props.settings).toMatchObject({ layout: "photo", marker: "number", image: COFFEE.photos.banner });
    expect(props.blocks.map((block) => block.settings.title.en)).toEqual(COFFEE.copy.features!.items.map((item) => item.title.en));
  });
});
