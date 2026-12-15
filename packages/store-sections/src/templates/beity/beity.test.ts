/**
 * Beity (`beity`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the shared theme home checks (its own content: no pack), and its
 * own: the slideshow of three banners and the icon cards.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { BEITY } from "./index";

testLiquidTemplate(BEITY);

testThemeHome(BEITY, {
  home: ["hero", "collections", "products", "kinds", "products-category-carousel", "story", "products-grid", "promises", "newsletter"],
});

type Props = { settings: Record<string, unknown>; blocks: { type: string; settings: Record<string, unknown> }[] };
const propsOf = (id: string) => homeSection(BEITY, id).componentTree![0]!.children[0]!.props as Props;

describe("beity's own sections", () => {
  it("is the kitchen appliances niche's template, with its own content (no pack)", () => {
    expect(nicheTemplateFor("kitchen-appliances")).toMatchObject({ template: "beity", status: "own" });
    expect(nicheTemplateFor("kitchen-appliances")?.edition).toBeUndefined();
  });

  it("opens on a slideshow of three banners, each linked to its department", () => {
    expect(codeSettings(homeSection(BEITY, "hero"))).toMatchObject({ style: "panel", controls: "sides" });
    const slides = propsOf("hero").blocks.filter((block) => block.type === "slide");
    expect(slides.map((block) => (block.settings.heading as { en: string }).en)).toEqual(["Plates and sets for the table", "Tools for daily cooking", "Jars and boxes for storage"]);
    expect(slides.every((block) => String(block.settings.link).startsWith("/products?search="))).toBe(true);
  });

  it("shows no offer, open-box promise or rating", () => {
    const text = JSON.stringify(BEITY.config());
    for (const word of ["open before you pay", "افتح قبل", "Under 500"]) expect(text.includes(word), word).toBe(false);
    for (const product of BEITY.demo.products) expect(product.rating ?? null, product.slug).toBeNull();
  });
});
