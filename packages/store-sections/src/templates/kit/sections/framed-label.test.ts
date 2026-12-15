/**
 * Kit additions of plan task 10 (Loaf): the framed product card on the site's
 * product stage, and category tiles with the name on the photo
 * (`collectionGrid({ label: "on" })`), and a full hero that leaves room for the
 * platform's bottom bar on a phone. The first two are opt-in or fall back to
 * the old look, so existing sections draw as before.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../code/render-code.server";
import { collectCatalogQueries } from "../../../core/registry";
import { storeSectionRegistry } from "../../../render";
import { resolveDemoCatalog } from "../../demo-catalog";
import { NOURA } from "../../noura";
import { composeSection, kitSections, type KitSection } from "../index";
import { productCardCss } from "../snippets/product-card";
import { collectionGrid } from "./collection-grid";
import { heroFull } from "./hero-full";
import { productsGrid } from "./products-grid";

const place = kitSections("t");
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;
const LONG_AR = "مخبوزات وفطائر محشوة وبسكويت وبقسماط ومعجنات بالزبدة والجبن والزعتر من فرن الحي";

function draw(make: KitSection, locale: "ar" | "en", settings: Record<string, string> = {}) {
  const instance = place("x", make, settings);
  const ctx = storeContext(locale, "bare");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), NOURA.demo, locale);
  return renderCodeHtml(instance.componentTree![0]!.children[0]!, ctx);
}
const cssIssues = (make: KitSection) => drawCode(place("x", make, {}).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues;

describe("the framed card", () => {
  it("frames the photo with the site's product stage, falling back to its own 4:5 cover frame", () => {
    const framed = productCardCss("framed");
    expect(framed).toMatch(/\.pc--framed \.pc__frame \{[^}]*aspect-ratio: var\(--sf-stage-ratio, 4 \/ 5\);[^}]*background: var\(--sf-stage-bg, color-mix/);
    expect(framed).toMatch(/\.pc--framed \.pc__frame img \{[^}]*object-fit: var\(--sf-stage-fit, cover\);[^}]*padding: var\(--sf-stage-pad, 0px\)/);
    expect(framed).toMatch(/\.pc--framed \{[^}]*border: 1px solid/);
  });

  it("leaves the other card styles as they were", () => {
    for (const style of ["plain", "overlay", "shelf"] as const) expect(productCardCss(style)).not.toContain("--sf-stage-ratio, 4 / 5");
    expect(new Set((["plain", "framed", "overlay", "shelf"] as const).map((s) => productCardCss(s))).size).toBe(4);
  });

  it("is drawn by the grid with CSS the scoper accepts, logical properties only", () => {
    expect(draw(productsGrid({ cardStyle: "framed" }), "ar")).toContain('class="pc pc--framed');
    expect(cssIssues(productsGrid({ cardStyle: "framed" }))).toEqual([]);
    expect(productsGrid({ cardStyle: "framed" }).css).not.toMatch(LOGICAL);
  });
});

describe("category tiles with the name on the photo", () => {
  it("draws the default grid exactly as before (the name under the photo)", () => {
    expect(collectionGrid({ columns: 4 })).toEqual(collectionGrid({ columns: 4, label: "below" }));
    // One file for both (F-146f): the default draws `cg--label-below`.
    expect(draw(collectionGrid({ columns: 4 }), "en")).not.toContain("cg--label-on");
    expect(draw(collectionGrid({ columns: 4 }), "en")).toContain("cg--label-below");
  });

  it.each(["ar", "en"] as const)("puts each name on a paper tag over the photo's bottom, in %s", (locale) => {
    const html = draw(collectionGrid({ columns: 4, label: "on" }), locale);
    expect(html).toContain("cg--label-on");
    expect(html).toContain('class="cg__name"');
    const css = collectionGrid({ columns: 4, label: "on" }).css;
    expect(css).toMatch(/\.cg__tile \{[^}]*position: relative;/);
    expect(css).toMatch(/\.cg--label-on \.cg__copy \{[^}]*position: absolute;[^}]*inset-block-end: [^;]+;[^}]*background: var\(--sf-paper, #fff\);[^}]*color: var\(--sf-ink\)/);
  });

  it("keeps the tag inside its tile with a long Arabic name, and the 4-across grid 2 across until 1000px", () => {
    const css = collectionGrid({ columns: 4, label: "on" }).css;
    expect(css).toMatch(/\.cg--label-on \.cg__copy \{[^}]*max-inline-size: calc\(100% - [^)]+\);[^}]*overflow-wrap: anywhere/);
    expect(css).toContain("@media (min-width: 700px) { .cg--grid.cg--cols-4 .cg__list, .cg--grid-rail.cg--cols-4 .cg__list, .cg--bento.cg--cols-4 .cg__list { grid-template-columns: repeat(2, minmax(0, 1fr)); } }");
    expect(css).toContain("@media (min-width: 1000px) { .cg--grid.cg--cols-4 .cg__list, .cg--grid-rail.cg--cols-4 .cg__list, .cg--bento.cg--cols-4 .cg__list { grid-template-columns: repeat(4, minmax(0, 1fr)); } }");
    expect(draw(collectionGrid({ columns: 4, label: "on" }), "ar", { heading: LONG_AR })).toContain(LONG_AR);
  });

  it("composes under 24 KB with CSS the scoper accepts, logical properties only", () => {
    expect(Buffer.byteLength(composeSection(collectionGrid({ columns: 4, label: "on" })), "utf8") / 1024).toBeLessThan(32);
    expect(cssIssues(collectionGrid({ columns: 4, label: "on" }))).toEqual([]);
    expect(collectionGrid({ columns: 4, label: "on" }).css).not.toMatch(LOGICAL);
  });
});

describe("the full hero on a phone", () => {
  it("is shorter under 700px, so its button clears the platform's bottom bar on the first screen, and keeps its height above", () => {
    const css = heroFull().css;
    expect(css).toContain(".hr--full { display: grid; align-items: end; min-block-size: clamp(480px, 86svh, 800px);");
    expect(css).toContain("@media (max-width: 699px) { .hr--full { min-block-size: clamp(420px, 72svh, 620px); } }");
    expect(css).not.toMatch(LOGICAL);
  });
});
