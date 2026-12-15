/**
 * Barber (`barber`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar, the men's grooming pack through its
 * binds, and its own: the split hero on the green with its contact button, and
 * no price menu or buyer quotes.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { applyEdition, isEditionReady } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { BARBER } from "./index";

testLiquidTemplate(BARBER);
testThemeHome(BARBER, {
  home: ["hero", "collections", "products", "banner", "products-category-carousel", "range", "products-grid", "newsletter"],
  pack: "mens-grooming",
  ownWords: ["مكتب الحلّاق", "Maktab Barber", "20785318", "36305681"],
});

describe("barber is the men's grooming niche's Liquid theme", () => {
  it("keeps its key, industry and niche row, and takes the men's grooming pack", () => {
    expect(getCodeTemplate("barber")).toBe(BARBER);
    expect(BARBER.category).toBe("beauty");
    expect(isEditionReady("barber")).toBe(true);
    expect(nicheTemplateFor("mens-grooming")).toMatchObject({ template: "barber", edition: "mens-grooming", status: "ready" });
  });

  it("opens split on the green, with a second button to the contact page", () => {
    for (const template of [BARBER, applyEdition(BARBER, getEdition("mens-grooming")!)]) {
      const hero = codeSettings(homeSection(template, "hero"));
      expect(hero).toMatchObject({ tone: "brand", link2: "/contact", button2: { en: "Contact us" } });
    }
  });

  it("promises no service and invents no buyer quote", () => {
    const text = JSON.stringify(BARBER.config());
    for (const word of ["Hot towel shave", "Groom's package", "Glad to hear it"]) expect(text.includes(word), word).toBe(false);
    for (const product of BARBER.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});
