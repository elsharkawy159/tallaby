/**
 * Doodle (`doodle`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the bento
 * opening, the round "why wood?" photo, and none of the tree template's
 * invented reviews or claims.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { DOODLE } from "./index";

testLiquidTemplate(DOODLE);
testThemeHome(DOODLE, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "kinds", "products-grid", "newsletter"],
});

describe("doodle is the stationery niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("doodle")).toBe(DOODLE);
    expect(DOODLE.category).toBe("books");
    expect(nicheTemplateFor("stationery")).toMatchObject({ template: "doodle", status: "own" });
  });

  it("opens on a bento and shows why wood in a round photo", () => {
    expect(codeSettings(homeSection(DOODLE, "hero"))).toMatchObject({ layout: "bento" });
    expect(codeSettings(homeSection(DOODLE, "story"))).toMatchObject({ layout: "circle" });
  });

  it("invents no reviews and makes no age or durability claim", () => {
    const text = JSON.stringify(DOODLE.config());
    for (const word of ["Mai A.", "Verified buyer", "Sturdy", "no batteries", "Age range", "imagination completes"]) expect(text.includes(word), word).toBe(false);
  });
});
