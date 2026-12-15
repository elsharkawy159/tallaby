/**
 * Matbakh (`matbakh`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the shared theme home checks with the cookware pack, and
 * its own: the search hero and the icon cards of what the shop carries.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { applyEdition } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { MATBAKH } from "./index";

testLiquidTemplate(MATBAKH);

testThemeHome(MATBAKH, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "kinds", "products-grid", "promises", "newsletter"],
  pack: "cookware",
});

const COOKWARE = getEdition("cookware")!;

describe("matbakh's own sections", () => {
  it("is the cookware niche's template", () => {
    expect(nicheTemplateFor("cookware")).toMatchObject({ template: "matbakh", edition: "cookware", status: "ready" });
  });

  it("opens on one question over the store's search box, its hint from the pack", () => {
    const props = homeSection(applyEdition(MATBAKH, COOKWARE), "hero").componentTree![0]!.children[0]!.props as { settings: Record<string, unknown> };
    expect(props.settings).toMatchObject({ search: true, height: "banner" });
    expect((props.settings.search_placeholder as { en: string }).en).toBe(COOKWARE.copy.labels!.search!.en);
  });

  it("shows what the shop carries on four icon cards, and nothing of the pack's open-box service", () => {
    expect(codeSettings(homeSection(MATBAKH, "kinds"))).toMatchObject({ layout: "cards", marker: "icon" });
    const text = JSON.stringify(applyEdition(MATBAKH, COOKWARE).config());
    expect(text.includes(COOKWARE.copy.custom!["open-box-1"]!.en)).toBe(false);
  });
});
