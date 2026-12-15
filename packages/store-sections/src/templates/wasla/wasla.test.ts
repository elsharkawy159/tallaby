/**
 * Wasla (`wasla`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar, and its own: the panel slideshow of
 * three slides, each button going to its link, and the photo mosaic.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { WASLA } from "./index";

testLiquidTemplate(WASLA);
testThemeHome(WASLA, {
  home: ["hero", "collections", "products", "details", "products-category-carousel", "gallery", "products-grid", "promises", "newsletter"],
});

type Blocks = { blocks: { type: string; settings: Record<string, unknown> }[] };
const blocksOf = (id: string) => (homeSection(WASLA, id).componentTree![0]!.children[0]!.props as Blocks).blocks;

describe("wasla is the earbuds niche's Liquid theme", () => {
  it("keeps its key and niche row", () => {
    expect(getCodeTemplate("wasla")).toBe(WASLA);
    expect(nicheTemplateFor("earbuds")).toMatchObject({ template: "wasla", status: "own" });
  });

  it("opens on a panel slideshow of three slides, each button with its link", () => {
    expect(codeSettings(homeSection(WASLA, "hero"))).toMatchObject({ style: "panel" });
    const slides = blocksOf("hero");
    expect(slides).toHaveLength(3);
    expect(slides.map((slide) => slide.settings.link)).toEqual(["/products?sort=newest", "/products", "/products?sort=popularity"]);
  });

  it("shows four still lifes in its mosaic", () => {
    expect(blocksOf("gallery").filter((block) => block.type === "photo")).toHaveLength(4);
  });
});
