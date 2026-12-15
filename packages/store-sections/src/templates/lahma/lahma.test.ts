/**
 * Lahma (`lahma`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar with the meat-poultry pack through its
 * binds, and its own: the red poster with no price sticker, and the guide to
 * the cuts.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { applyEdition, isEditionReady } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { LAHMA } from "./index";

testLiquidTemplate(LAHMA);
testThemeHome(LAHMA, {
  home: ["hero", "collections", "products", "cuts", "products-category-carousel", "banner", "products-grid", "promises", "newsletter"],
  pack: "meat-poultry",
  ownWords: ["El Gazzar", "33157191", "28881694"],
});

const MEAT = getEdition("meat-poultry")!;

describe("lahma is the meat and poultry niche's Liquid theme", () => {
  it("keeps its key and niche row, and takes the meat-poultry pack", () => {
    expect(getCodeTemplate("lahma")).toBe(LAHMA);
    expect(isEditionReady("lahma")).toBe(true);
    expect(nicheTemplateFor("meat-poultry")).toMatchObject({ template: "lahma", edition: "meat-poultry", status: "ready" });
  });

  it("opens on the red poster, with no price sticker even when the pack has one", () => {
    const settings = codeSettings(homeSection(applyEdition(LAHMA, MEAT), "hero"));
    expect(settings).toMatchObject({ layout: "poster", tone: "brand" });
    expect((settings.sticker_big as { en?: string } | undefined)?.en ?? "").toBe("");
  });

  it("guides the four kinds of meat from the pack's features", () => {
    const props = homeSection(applyEdition(LAHMA, MEAT), "cuts").componentTree![0]!.children[0]!.props as { blocks: { settings: { title: { en: string } } }[] };
    expect(props.blocks.map((block) => block.settings.title.en)).toEqual(MEAT.copy.features!.items.map((item) => item.title.en));
  });
});
