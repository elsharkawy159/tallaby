/**
 * Nawl (`fashion-warm`) as a Liquid theme on the kit (F-146h): the Liquid
 * template checks and the home of the quality bar. Its niche has no pack yet.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { isEditionReady } from "../editions/apply";
import { themeKitParts } from "../kit/theme";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { FASHION_WARM } from "./index";

testLiquidTemplate(FASHION_WARM);
testThemeHome(FASHION_WARM, {
  home: ["hero", "collections", "products", "making", "products-category-carousel", "banner", "products-grid", "newsletter"],
});

describe("fashion-warm is a Liquid theme", () => {
  it("keeps its key, and is ready for a pack", () => {
    expect(getCodeTemplate("fashion-warm")).toBe(FASHION_WARM);
    expect(isEditionReady("fashion-warm")).toBe(true);
  });

  it("differs from Hareer and Alwan in header, footer and hero", () => {
    expect(themeKitParts("fashion-warm")).toEqual({ header: "minimal", footer: "line", hero: "split" });
  });

  it("tells how the pieces are chosen in three photos", () => {
    const making = homeSection(FASHION_WARM, "making").componentTree![0]!.children[0]!.props as { blocks: { settings: { image: string } }[] };
    expect(making.blocks).toHaveLength(3);
    expect(making.blocks.every((block) => block.settings.image)).toBe(true);
  });
});
