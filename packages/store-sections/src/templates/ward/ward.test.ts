/**
 * Ward (`ward`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar, and its own: the three-photo bento hero
 * and how to order as a ruled list.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { WARD } from "./index";

testLiquidTemplate(WARD);
testThemeHome(WARD, {
  home: ["hero", "collections", "products", "promises", "products-category-carousel", "order", "products-grid", "newsletter"],
});

describe("ward is the pharmacy & personal care niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("ward")).toBe(WARD);
    expect(WARD.category).toBe("health");
    expect(isEditionReady("ward")).toBe(true);
    expect(nicheTemplateFor("pharmacy-care")).toMatchObject({ template: "ward", status: "own" });
  });

  it("opens on a bento of face, body and hair care, and lists how to order in four steps", () => {
    expect(codeSettings(homeSection(WARD, "hero"))).toMatchObject({ layout: "bento" });
    const hero = homeSection(WARD, "hero").componentTree![0]!.children[0]!.props as { blocks: { settings: { caption: { en: string } } }[] };
    expect(hero.blocks.map((block) => block.settings.caption.en)).toEqual(["Body care", "Hair care"]);
    const order = homeSection(WARD, "order").componentTree![0]!.children[0]!.props as { blocks: unknown[] };
    expect(order.blocks).toHaveLength(4);
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of WARD.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});
