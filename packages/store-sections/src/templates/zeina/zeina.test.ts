/**
 * Zeina (`zeina`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar, and its own: the bento hero and the
 * ringed areas.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { ZEINA } from "./index";

testLiquidTemplate(ZEINA);
testThemeHome(ZEINA, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "promises", "products-grid", "newsletter"],
});

describe("zeina is the car interior niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("zeina")).toBe(ZEINA);
    expect(ZEINA.category).toBe("auto");
    expect(isEditionReady("zeina")).toBe(true);
    expect(nicheTemplateFor("car-interior")).toMatchObject({ template: "zeina", status: "own" });
  });

  it("opens on the bento with its note, and sets the areas in rings", () => {
    const hero = codeSettings(homeSection(ZEINA, "hero")) as Record<string, unknown> & { note_value: { en: string } };
    expect(hero.layout).toBe("bento");
    expect(hero.note_value.en).toBe("Ambient light");
    expect(codeSettings(homeSection(ZEINA, "collections"))).toMatchObject({ shape: "ring" });
  });

  it("shows no rating, previous price or other invented figure in its demo", () => {
    for (const product of ZEINA.demo.products) {
      expect(product.rating, product.slug).toBeNull();
      expect(product.compareAtPrice, product.slug).toBeNull();
    }
  });
});
