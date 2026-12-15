/**
 * Kit additions of plan task 9 (Pure): the numbered `steps` section, the
 * `shelf` product card, the category rail that fills its row from 700px and
 * the split hero whose photo never stretches it.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../code/render-code.server";
import { collectCatalogQueries } from "../../../core/registry";
import { storeSectionRegistry } from "../../../render";
import { resolveDemoCatalog } from "../../demo-catalog";
import { NOURA } from "../../noura";
import { stepsBinds } from "../bind";
import { composeSection, kitSections, type KitSection } from "../index";
import { productCardCss } from "../snippets/product-card";
import { collectionRail } from "./collection-rail";
import { heroSplit } from "./hero-split";
import { productsGrid, productsRail } from "./products-grid";
import { steps } from "./steps";

const place = kitSections("t");
const LONG_AR = "اغسل وجهك بالماء الفاتر صباحًا ومساءً ثم جففه بلطف بمنشفة قطنية نظيفة قبل أي خطوة أخرى في الروتين";

function draw(make: KitSection, locale: "ar" | "en", settings: Record<string, string> = {}) {
  const instance = place("x", make, settings);
  const ctx = storeContext(locale, "bare");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), NOURA.demo, locale);
  return renderCodeHtml(instance.componentTree![0]!.children[0]!, ctx);
}
const cssIssues = (make: KitSection, settings: Record<string, string> = {}) =>
  drawCode(place("x", make, settings).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues;
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
// The section's own code: the shared style settings (section-style.ts) are capped once in section-style.test.ts.
const kb = (make: KitSection) => Buffer.byteLength(composeSection(make, { sectionStyle: false }), "utf8") / 1024;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;

describe("steps", () => {
  const FULL = {
    eyebrow: "The routine", heading: "Where to start", line: "Four steps.", image: "https://cdn.example.com/shelf.jpg", image_alt: "A shelf",
    title_1: "Cleanse", line_1: "Morning and night.", title_2: "Serum", line_2: "One serum.", title_3: "Moisturise", line_3: "A light cream.", title_4: "Protect", line_4: "Sunscreen.",
  };
  const EMPTY = { eyebrow: "", heading: "", line: "", image: "", image_alt: "", ...Object.fromEntries([1, 2, 3, 4].flatMap((i) => [[`title_${i}`, ""], [`line_${i}`, ""]])) };

  it("is well under 24 KB composed, with CSS the scoper accepts", () => {
    expect(kb(steps())).toBeLessThan(24);
    expect(cssIssues(steps(), FULL)).toEqual([]);
  });

  it.each(["ar", "en"] as const)("draws an ordered list of numbered steps, the heading as an h2 and the photo in %s", (locale) => {
    const html = draw(steps(), locale, FULL);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).toContain('<ol class="sp__list">');
    expect(COUNT(html, 'class="sp__item"')).toBe(4);
    expect(html).toContain('<h2 class="sp__title" data-setting="heading">Where to start</h2>');
    expect(html).toContain('<p class="sp__eyebrow" data-setting="eyebrow">The routine</p>');
    expect(html).toContain('<p class="sp__line" data-setting="line">Four steps.</p>');
    expect(html).toContain('<h3 class="sp__name" data-setting="title_1">Cleanse</h3>');
    expect(html).toContain('src="https://cdn.example.com/shelf.jpg"');
    expect(html).toContain('alt="A shelf"');
    expect(html).toContain('loading="lazy"');
    expect(html).toMatch(/<img [^>]*sizes="/);
  });

  it("numbers the steps with a counter, Arabic-Indic digits on an Arabic page", () => {
    const css = steps().css;
    expect(css).toMatch(/\.sp__item::before \{[^}]*content: counter\(sp-step\)/);
    expect(css).toMatch(/\[dir="rtl"\] \.sp__item::before \{[^}]*content: counter\(sp-step, arabic-indic\)/);
  });

  it("uses bilingual defaults: three generic ordering steps, the fourth empty", () => {
    const ar = draw(steps(), "ar");
    const en = draw(steps(), "en");
    expect(COUNT(en, 'class="sp__item"')).toBe(3);
    expect(en).toContain("Step by step");
    expect(ar).toContain("خطوة بخطوة");
    expect(en).not.toContain("<img");
    expect(en).toContain("sp--noimg");
  });

  it("skips an empty step and hides every empty part cleanly", () => {
    expect(COUNT(draw(steps(), "en", { ...FULL, title_2: "", line_2: "" }), 'class="sp__item"')).toBe(3);
    const bare = draw(steps(), "en", { ...FULL, eyebrow: "", heading: "", line: "", image: "" });
    expect(bare).not.toMatch(/<h2|sp__eyebrow|sp__line"|<img|sp__media|sp__head/);
    expect(COUNT(bare, 'class="sp__item"')).toBe(4);
    const lineOnly = draw(steps(), "en", { ...FULL, title_1: "" });
    expect(lineOnly).toContain("Morning and night.");
    expect(COUNT(lineOnly, 'class="sp__name"')).toBe(3);
  });

  it("draws nothing with no step, even with a heading and a photo", () => {
    expect(draw(steps(), "en", EMPTY).trim()).toBe("");
    expect(draw(steps(), "ar", { ...EMPTY, heading: "Why", image: FULL.image }).trim()).toBe("");
  });

  it("wraps a very long Arabic step", () => {
    expect(draw(steps(), "ar", { ...FULL, line_1: LONG_AR })).toContain(LONG_AR);
    expect(steps().css).toMatch(/\.sp__item \{[^}]*min-inline-size: 0/);
  });

  it("lays out 1, then 2, then 4 across (never 3 + 1)", () => {
    const css = steps().css;
    expect(css).toContain(".sp__list { display: grid; grid-template-columns: minmax(0, 1fr);");
    expect(css).toMatch(/@media \(min-width: 600px\) \{[^@]*\.sp__list \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/);
    expect(css).toMatch(/@media \(min-width: 1000px\) \{[^@]*\.sp__list \{ grid-template-columns: repeat\(4, minmax\(0, 1fr\)\); \}/);
    expect(css).not.toContain("repeat(3");
  });

  it("uses only logical properties", () => expect(steps().css).not.toMatch(LOGICAL));

  it("binds the kit's routine slots (features) by default", () => {
    expect(stepsBinds()).toEqual({
      "steps.eyebrow": "features.eyebrow?",
      "steps.heading": "features.title",
      "steps.line": "features.line?",
      "steps.title_1": "features.items.0.title",
      "steps.line_1": "features.items.0.line",
      "steps.title_2": "features.items.1.title",
      "steps.line_2": "features.items.1.line",
      "steps.title_3": "features.items.2.title",
      "steps.line_3": "features.items.2.line",
      "steps.title_4": "features.items.3.title",
      "steps.line_4": "features.items.3.line",
    });
  });
});

describe("the shelf card", () => {
  it("is a fourth card style that really differs, drawn by the grid and the rail", () => {
    const shelf = productCardCss("shelf");
    expect(new Set((["plain", "framed", "overlay", "shelf"] as const).map((s) => productCardCss(s))).size).toBe(4);
    expect(shelf).toMatch(/\.pc--shelf \{[^}]*background: var\(--sf-shelf/);
    expect(draw(productsGrid({ cardStyle: "shelf" }), "en")).toContain('class="pc pc--shelf');
    expect(draw(productsRail({ cardStyle: "shelf" }), "en")).toContain('class="pc pc--shelf');
    // The rail keeps its plain card by default.
    expect(draw(productsRail(), "en")).toContain('class="pc pc--plain');
    expect(cssIssues(productsGrid({ cardStyle: "shelf" }))).toEqual([]);
    expect(productsGrid({ cardStyle: "shelf" }).css).not.toMatch(LOGICAL);
  });

  it("frames the photo with the site's product stage, a full photo on its own stage colour", () => {
    const shelf = productCardCss("shelf");
    expect(shelf).toMatch(/\.pc--shelf \.pc__frame \{[^}]*aspect-ratio: var\(--sf-stage-ratio, 1 \/ 1\);[^}]*background: var\(--sf-stage-bg/);
    expect(shelf).toMatch(/\.pc--shelf \.pc__frame img \{[^}]*object-fit: var\(--sf-stage-fit, cover\);[^}]*padding: var\(--sf-stage-pad, 0px\)/);
  });

  it("puts a filled pill button under each product", () => {
    expect(productCardCss("shelf")).toMatch(/\.pc--shelf \.pc__action \{[^}]*border-radius: 999px;[^}]*background: var\(--sf-brand\);[^}]*color: var\(--sf-brand-ink\)/);
  });
});

describe("the split hero", () => {
  it("is as tall as its own height on a computer, whatever the photo's shape: the photo fills its half, it never stretches the hero", () => {
    const css = heroSplit().css;
    expect(css).toMatch(/@media \(min-width: 768px\) \{[^@]*\.hr--split \.hr__media \{[^}]*position: relative;/);
    expect(css).toMatch(/@media \(min-width: 768px\) \{[^@]*\.hr--split \.hr__media picture \{ position: absolute; inset: 0; \}/);
    expect(css).toMatch(/min-block-size: min\(82svh, 760px\)/);
    expect(css).not.toMatch(LOGICAL);
  });
});

describe("the category rail", () => {
  it("snap-scrolls on a phone and fills one centred row from 700px (no peeking tile on a tablet)", () => {
    const css = collectionRail().css;
    expect(css).toContain("scroll-snap-type: x mandatory");
    // The rail is the category grid's `layout: rail` with round tiles (F-146f).
    expect(css).toMatch(/@media \(min-width: 700px\) \{[^@]*\.cg--rail \.cg__list \{[^}]*flex-wrap: wrap;[^}]*overflow-x: visible;/);
    expect(css).toMatch(/@media \(min-width: 700px\) \{[^@]*\.cg--rail \.cg__item \{[^}]*flex: 1 1 0;[^@]*\.cg--rail\.cg--round \.cg__item \{ max-inline-size: 200px; \}/);
  });
});
