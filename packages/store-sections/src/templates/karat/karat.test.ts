/**
 * Karat (`karat`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the shared theme home checks with the glasses pack, and its own:
 * the poster hero, the round category lenses, the photo wall and the fit
 * numbers.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { applyEdition } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { KARAT } from "./index";

testLiquidTemplate(KARAT);

testThemeHome(KARAT, {
  home: ["hero", "collections", "products", "gallery", "products-category-carousel", "fit", "products-grid", "promises", "newsletter"],
  pack: "glasses",
});

const GLASSES = getEdition("glasses")!;
const blocksOf = (id: string) =>
  (homeSection(applyEdition(KARAT, GLASSES), id).componentTree![0]!.children[0]!.props as { blocks: { settings: Record<string, unknown> }[] }).blocks;

describe("karat's own sections", () => {
  it("is the glasses niche's template", () => {
    expect(nicheTemplateFor("glasses")).toMatchObject({ template: "karat", edition: "glasses", status: "ready" });
  });

  it("opens on the poster, its sticker reading the hero's three tags", () => {
    const hero = codeSettings(homeSection(applyEdition(KARAT, GLASSES), "hero"));
    expect(hero.layout).toBe("poster");
    expect(hero.sticker_big).toEqual(GLASSES.copy.hero.badges![1]);
  });

  it("shows the categories as round lenses in one row", () => {
    expect(codeSettings(homeSection(KARAT, "collections"))).toMatchObject({ layout: "rail", shape: "circle" });
  });

  it("walls the pack's five lookbook photos", () => {
    expect(blocksOf("gallery").map((block) => block.settings.image)).toEqual(GLASSES.photos.lookbook);
  });

  it("lists the four fit numbers from the pack's features", () => {
    expect(blocksOf("fit").map((block) => (block.settings.title as { en: string }).en)).toEqual(GLASSES.copy.features!.items.map((item) => item.title.en));
  });
});
