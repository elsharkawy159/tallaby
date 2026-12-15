/**
 * Fokhar (`fokhar`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks, the home of the quality bar, and its own: the bento
 * opening, the three making steps, and none of the tree template's invented
 * customer handles or delivery timetable.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { FOKHAR } from "./index";

testLiquidTemplate(FOKHAR);
testThemeHome(FOKHAR, {
  home: ["hero", "collections", "products", "making", "products-category-carousel", "gallery", "products-grid", "newsletter"],
});

const blocksOf = (id: string) => (homeSection(FOKHAR, id).componentTree![0]!.children[0]!.props as { blocks: { type: string }[] }).blocks;

describe("fokhar is the ceramics niche's Liquid theme", () => {
  it("keeps its key, industry and niche row", () => {
    expect(getCodeTemplate("fokhar")).toBe(FOKHAR);
    expect(FOKHAR.category).toBe("handmade");
    expect(nicheTemplateFor("ceramics")).toMatchObject({ template: "fokhar", status: "own" });
  });

  it("opens on a bento and shows the making in three steps and a five-photo wall", () => {
    expect(codeSettings(homeSection(FOKHAR, "hero"))).toMatchObject({ layout: "bento" });
    expect(codeSettings(homeSection(FOKHAR, "making"))).toMatchObject({ layout: "steps" });
    expect(blocksOf("making").filter((block) => block.type === "item")).toHaveLength(3);
    expect(blocksOf("gallery").filter((block) => block.type === "photo")).toHaveLength(5);
    expect(codeSettings(homeSection(FOKHAR, "gallery"))).toMatchObject({ network: "none" });
  });

  it("invents no customer handles and promises no delivery times", () => {
    const text = JSON.stringify(FOKHAR.config());
    for (const word of ["@nour.cooks", "@zamalek.table", "From our customers", "Order stages", "Fustat", "on the wheel"]) expect(text.includes(word), word).toBe(false);
  });
});
