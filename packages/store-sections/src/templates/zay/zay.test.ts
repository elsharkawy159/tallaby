/**
 * Zay (`zay`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar and the menswear pack through its binds.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { applyEdition, isEditionReady } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { ZAY } from "./index";

testLiquidTemplate(ZAY);
testThemeHome(ZAY, {
  home: ["hero", "collections", "products", "detail", "products-category-carousel", "features", "products-grid", "newsletter"],
  pack: "menswear",
  ownWords: ["Zay Men", "The weekday kit", "طقم الأسبوع", "18199559", "29765480", "7755387"],
});

describe("zay is the menswear niche's Liquid theme", () => {
  it("keeps its key and niche row, and takes the menswear pack", () => {
    expect(getCodeTemplate("zay")).toBe(ZAY);
    expect(isEditionReady("zay")).toBe(true);
    expect(nicheTemplateFor("menswear")).toMatchObject({ template: "zay", edition: "menswear", status: "ready" });
  });

  it("opens on a numbered collage of the pack's three lookbook photos, captioned by its tags", () => {
    const pack = getEdition("menswear")!;
    const hero = homeSection(applyEdition(ZAY, pack), "hero");
    const settings = codeSettings(hero);
    expect(settings).toMatchObject({ layout: "collage", numbered: true, image: pack.photos.lookbook![0], caption: pack.copy.hero.badges![0] });
    const tiles = (hero.componentTree![0]!.children[0]!.props as { blocks: { settings: { image: string } }[] }).blocks;
    expect(tiles.map((tile) => tile.settings.image)).toEqual(pack.photos.lookbook!.slice(1, 3));
  });
});
