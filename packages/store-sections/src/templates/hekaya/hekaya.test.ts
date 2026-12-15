/**
 * Hekaya (`hekaya`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the split
 * opening on the navy panel, and none of the tree template's invented
 * figures, publishers or age claims.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { HEKAYA } from "./index";

testLiquidTemplate(HEKAYA);
testThemeHome(HEKAYA, {
  home: ["hero", "collections", "products", "kinds", "products-category-carousel", "story", "products-grid", "newsletter"],
});

describe("hekaya is the books niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("hekaya")).toBe(HEKAYA);
    expect(HEKAYA.category).toBe("books");
    expect(nicheTemplateFor("books")).toMatchObject({ template: "hekaya", status: "own" });
  });

  it("opens split on the navy panel", () => {
    expect(codeSettings(homeSection(HEKAYA, "hero"))).toMatchObject({ tone: "brand", media_side: "start", eyebrow_style: "badge" });
  });

  it("invents no figures or publishers and makes no age claim", () => {
    const text = JSON.stringify(HEKAYA.config());
    for (const word of ["62,000", "governorates", "Kalimat", "Little Owl", "Publishers we love", "for every age", "Road 9"]) expect(text.includes(word), word).toBe(false);
  });
});
