/**
 * Tawla (`tawla`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar, and its own: the editorial opening
 * with the photo beside the words, the napkins row, and none of the tree
 * template's buyer quotes or fabric claims.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { TAWLA } from "./index";

// The library grid comes before the category row on this home.
testLiquidTemplate(TAWLA, { homeEssentials: ["hero", "collections", "products", "products-grid", "products-category-carousel"] });
testThemeHome(TAWLA, {
  home: ["hero", "collections", "products", "story", "products-grid", "details", "products-category-carousel", "newsletter"],
});

describe("tawla is the crochet and embroidery niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("tawla")).toBe(TAWLA);
    expect(TAWLA.category).toBe("handmade");
    expect(nicheTemplateFor("crochet-embroidery")).toMatchObject({ template: "tawla", status: "own" });
  });

  it("opens on big words beside the photo", () => {
    expect(codeSettings(homeSection(TAWLA, "hero"))).toMatchObject({ layout: "beside" });
  });

  it("quotes no buyer and makes no fabric claim", () => {
    const text = JSON.stringify(TAWLA.config());
    for (const word of ["Dina S.", "Karim F.", "Pre-washed", "Long fibre", "30°C"]) expect(text.includes(word), word).toBe(false);
  });
});
