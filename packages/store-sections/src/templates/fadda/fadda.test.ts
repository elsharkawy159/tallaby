/**
 * Fadda (`fadda`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the shared theme home checks (native: no pack), and its own: the
 * editorial hero, the category index and the studio's terms.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { readyNicheTemplate } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { FADDA } from "./index";

testLiquidTemplate(FADDA);

testThemeHome(FADDA, {
  home: ["hero", "collections", "products", "story", "products-category-carousel", "terms", "products-grid", "promises", "newsletter"],
});

describe("fadda's own sections", () => {
  it("is the silver jewelry niche's template, native (no pack)", () => {
    expect(readyNicheTemplate("silver-jewelry")).toMatchObject({ template: "fadda" });
    expect(readyNicheTemplate("silver-jewelry")?.edition).toBeUndefined();
  });

  it("opens on the type, the ring in a small frame below it", () => {
    expect(codeSettings(homeSection(FADDA, "hero"))).toMatchObject({ layout: "below", tone: "page" });
  });

  it("lists the categories as a numbered index", () => {
    expect(codeSettings(homeSection(FADDA, "collections"))).toMatchObject({ style: "index", lead: "photo" });
  });

  it("writes the studio's four terms in ruled rows", () => {
    const props = homeSection(FADDA, "terms").componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: { title: { en: string } } }[] };
    expect(props.settings.layout).toBe("terms");
    expect(props.blocks.map((block) => block.settings.title.en)).toEqual(["Metal", "Finish", "Size", "Care"]);
  });

  it("shows no invented quote, review or rating", () => {
    const text = JSON.stringify(FADDA.config());
    for (const word of ["Cairo Style", "Enterprise", "Hana R.", "Youssef K.", "هنا ر."]) expect(text.includes(word), word).toBe(false);
    for (const product of FADDA.demo.products) expect(product.rating ?? null, product.slug).toBeNull();
  });
});
