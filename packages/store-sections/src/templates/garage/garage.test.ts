/**
 * Garage (`garage`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the poster with
 * its sticker and the moving words.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { GARAGE } from "./index";

testLiquidTemplate(GARAGE);
testThemeHome(GARAGE, {
  home: ["hero", "collections", "products", "checks", "products-category-carousel", "marquee", "products-grid", "newsletter"],
});

describe("garage is the car accessories niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("garage")).toBe(GARAGE);
    expect(GARAGE.category).toBe("auto");
    expect(isEditionReady("garage")).toBe(true);
    expect(nicheTemplateFor("car-accessories")).toMatchObject({ template: "garage", status: "own" });
  });

  it("opens on the poster with its sticker, and numbers the aisles", () => {
    const hero = codeSettings(homeSection(GARAGE, "hero")) as Record<string, unknown> & { sticker_big: { en: string } };
    expect(hero).toMatchObject({ layout: "poster", tone: "brand" });
    expect(hero.sticker_big.en).toBe("Winter");
    expect(codeSettings(homeSection(GARAGE, "collections"))).toMatchObject({ numbers: true, label: "on" });
  });

  it("shows no rating, previous price or other invented figure in its demo", () => {
    for (const product of GARAGE.demo.products) {
      expect(product.rating, product.slug).toBeNull();
      expect(product.compareAtPrice, product.slug).toBeNull();
    }
  });
});
