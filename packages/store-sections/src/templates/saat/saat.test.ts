/**
 * Saat (`saat`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the shared theme home checks with the watches pack, and its own:
 * the midnight split hero, the bezel rings and the smartwatch campaign.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { applyEdition } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { SAAT } from "./index";

testLiquidTemplate(SAAT);

testThemeHome(SAAT, {
  home: ["hero", "collections", "products", "campaign", "products-category-carousel", "specs", "products-grid", "promises", "newsletter"],
  pack: "watches",
});

const WATCHES = getEdition("watches")!;

describe("saat's own sections", () => {
  it("is the watches niche's template", () => {
    expect(nicheTemplateFor("watches")).toMatchObject({ template: "saat", edition: "watches", status: "ready" });
  });

  it("opens on the midnight half beside the watch on its stage", () => {
    expect(codeSettings(homeSection(SAAT, "hero"))).toMatchObject({ tone: "brand", image_shape: "stage" });
  });

  it("shows the categories in bezel rings", () => {
    expect(codeSettings(homeSection(SAAT, "collections"))).toMatchObject({ shape: "ring", show_count: true });
  });

  it("opens the smart and sport row with the smartwatch campaign, its button to the pack's smartwatches", () => {
    const campaign = codeSettings(homeSection(applyEdition(SAAT, WATCHES), "campaign"));
    expect(campaign).toMatchObject({ layout: "wide", image: WATCHES.photos.banner, heading: WATCHES.copy.banner!.title, link: WATCHES.copy.nav![1]!.href });
    expect(JSON.stringify(homeSection(SAAT, "products-category-carousel").componentTree)).toContain('"categoryIndex":3');
  });
});
