/**
 * Zarea (`zarea`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the shared theme home checks (native: no pack), and its own: the
 * bento hero, care in four steps and the plant corners as prints.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { ZAREA } from "./index";

testLiquidTemplate(ZAREA);

testThemeHome(ZAREA, {
  home: ["hero", "collections", "products", "care", "products-category-carousel", "gallery", "products-grid", "promises", "newsletter"],
});

type Props = { settings: Record<string, unknown>; blocks: { type: string; settings: Record<string, unknown> }[] };
const propsOf = (id: string) => homeSection(ZAREA, id).componentTree![0]!.children[0]!.props as Props;

describe("zarea's own sections", () => {
  it("is the plants and garden niche's template, with its own content (no pack)", () => {
    expect(nicheTemplateFor("plants-garden")).toMatchObject({ template: "zarea", status: "own" });
    expect(nicheTemplateFor("plants-garden")?.edition).toBeUndefined();
  });

  it("opens on the bento, its note on the leaf-green tile", () => {
    expect(codeSettings(homeSection(ZAREA, "hero"))).toMatchObject({ layout: "bento" });
    expect((propsOf("hero").settings.note_value as { en: string }).en).toBe("Indoor");
  });

  it("lists care in four steps over a wide photo", () => {
    const care = propsOf("care");
    expect(care.settings.image).toBeTruthy();
    expect([1, 2, 3, 4].map((n) => (care.settings[`title_${n}`] as { en: string }).en)).toEqual(["Light", "Water", "Feed", "If it struggles"]);
  });

  it("pins four plant corners as prints, and shows no invented quote, review or rating", () => {
    expect(codeSettings(homeSection(ZAREA, "gallery"))).toMatchObject({ frame: "print", stagger: true });
    expect(propsOf("gallery").blocks).toHaveLength(4);
    const text = JSON.stringify(ZAREA.config());
    for (const word of ["Mariam A.", "@leafy.zamalek", "30-day", "٣٠ يوم"]) expect(text.includes(word), word).toBe(false);
    for (const product of ZAREA.demo.products) expect(product.rating ?? null, product.slug).toBeNull();
  });
});
