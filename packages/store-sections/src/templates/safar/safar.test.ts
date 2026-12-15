/**
 * Safar (`safar`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the shoes & bags theme checks, and its own: the camp photo with a
 * gear search, the three trip columns, and a demo store that names neither
 * the template nor any delivery time or review.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings, homeOf, localOf } from "../kit/home.test-lib";
import { shoesBagsThemeChecks } from "../shoes-bags.test-lib";
import { SAFAR } from "./index";

testLiquidTemplate(SAFAR);

shoesBagsThemeChecks(SAFAR, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "trips", "products-grid", "promises", "newsletter"],
});

const local = localOf("safar");
const settingsOf = (id: string) => codeSettings(homeOf(SAFAR).find((section) => local(section) === id)!);

describe("safar's own sections", () => {
  it("is the backpacks & travel niche's own template", () => {
    expect(nicheTemplateFor("backpacks-travel")).toMatchObject({ template: "safar", status: "own" });
  });

  it("opens on the camp photo with a search box for gear", () => {
    expect(settingsOf("hero")).toMatchObject({ search: true, align: "center" });
    expect(settingsOf("hero").image).toBeTruthy();
  });

  it("shows every one of its eight categories", () => {
    expect(SAFAR.demo.categories).toHaveLength(8);
    expect(settingsOf("collections").categories).toMatchObject({ limit: 8 });
  });

  it("names no delivery time, review or the template itself in its own copy", () => {
    const text = JSON.stringify(SAFAR.config().pages.flatMap((page) => page.content.sections.map((section) => section.componentTree)));
    expect(text).not.toMatch(/Safar|سفر جير|Siwa|سيوة|24 hours|From the road/);
  });
});
