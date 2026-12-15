/**
 * Halawa (`halawa`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the ticket hero
 * and the care columns.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { HALAWA } from "./index";

testLiquidTemplate(HALAWA);
testThemeHome(HALAWA, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "care", "products-grid", "newsletter"],
});

describe("halawa is the oriental sweets niche's Liquid theme", () => {
  it("keeps its key and niche row", () => {
    expect(getCodeTemplate("halawa")).toBe(HALAWA);
    expect(isEditionReady("halawa")).toBe(true);
    expect(nicheTemplateFor("oriental-sweets")).toMatchObject({ template: "halawa", status: "own" });
  });

  it("opens on the tray with its ticket, two captioned photos beside it", () => {
    const props = homeSection(HALAWA, "hero").componentTree![0]!.children[0]!.props as { blocks: { settings: { caption: { en: string } } }[] };
    expect(codeSettings(homeSection(HALAWA, "hero"))).toMatchObject({ layout: "ticket" });
    expect(props.blocks.map((block) => block.settings.caption.en)).toEqual(["Mixed sweet boxes", "Dates and festive kahk"]);
  });
});
