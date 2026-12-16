/**
 * Sibgha's bespoke sections (spec §3.2): the drop, the colour wall and the
 * label footer. Each composes within the kit's limits with CSS the scoper
 * accepts, keeps to logical properties, draws on an empty and a full store in
 * Arabic and English with no script and no empty heading, and takes
 * everything through settings whose labels are bilingual.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../code/render-code.server";
import { collectCatalogQueries } from "../../../core/registry";
import { storeSectionRegistry } from "../../../render";
import { resolveDemoCatalog } from "../../demo-catalog";
import { composeSection, kitSections, type KitBlock, type KitSection } from "../../kit/compose";
import { DEMO } from "../demo";
import { SWATCHES } from "../home";
import { colourWall } from "./colours";
import { drop } from "./drop";
import { labelFooter } from "./footer";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing/;

function draw(make: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, opts: { blocks?: readonly KitBlock[]; empty?: boolean } = {}) {
  const instance = place("x", make, settings, opts.blocks);
  const ctx = storeContext(locale, "bare");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), opts.empty ? null : DEMO, locale);
  return renderCodeHtml(instance.componentTree![0]!.children[0]!, ctx);
}

const SECTIONS: [string, () => KitSection][] = [["drop", drop], ["colours", colourWall], ["footer", labelFooter]];

describe.each(SECTIONS)("%s", (_, make) => {
  it("composes within the kit's limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(make());
    expect(Buffer.byteLength(file)).toBeLessThan(64 * 1024);
    expect(drawCode(place("x", make()).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(make().css).not.toMatch(LOGICAL);
    expect(make().css).not.toContain(":has(");
    expect(make().markup).not.toMatch(/<script|on[a-z]+=/i);
  });

  it("labels every setting and block in Arabic and English", () => {
    const schema = make().schema as { name: { ar: string; en: string }; settings?: { label?: { ar: string; en: string } }[]; blocks?: { name: { ar: string; en: string }; settings: { label: { ar: string; en: string } }[] }[] };
    const both = { ar: expect.stringMatching(/\S/), en: expect.stringMatching(/\S/) };
    expect(schema.name).toMatchObject(both);
    for (const def of schema.settings ?? []) if (def.label) expect(def.label).toMatchObject(both);
    for (const block of schema.blocks ?? []) {
      expect(block.name).toMatchObject(both);
      for (const def of block.settings) expect(def.label).toMatchObject(both);
    }
  });
});

describe("the drop", () => {
  it.each(["ar", "en"] as const)("draws the newest four as a row with their cart actions and the end tile in %s", (locale) => {
    const html = draw(drop(), locale, { link: "/products?sort=newest", tone: "brand" });
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).toContain("dp--tone-brand");
    expect(COUNT(html, 'class="dp__item"')).toBe(4);
    expect(COUNT(html, 'data-tl-action="add-to-cart"')).toBe(4);
    expect(html).toContain(DEMO.products[0]!.title[locale]);
    expect(html).toMatch(/class="dp__end" href="(\/en)?\/products\?sort=newest"/);
    expect(html.match(/<h2[ >]/g)).toHaveLength(1);
    expect(html).not.toContain("<script");
  });

  it("hides the end tile without a link, the actions when asked, and draws nothing with no products", () => {
    const bare = draw(drop(), "en", { actions: "hide" });
    expect(bare).not.toContain("dp__end");
    expect(bare).not.toContain("add-to-cart");
    expect(draw(drop(), "ar", {}, { empty: true }).trim()).toBe("");
  });

  it("never prints an empty heading", () => {
    const html = draw(drop(), "en", { heading: { ar: "", en: "" }, line: { ar: "", en: "" } });
    expect(html).not.toMatch(/<h2[^>]*>\s*<\/h2>/);
    expect(html).not.toContain("dp__head");
  });
});

describe("the colour wall", () => {
  const blocks: KitBlock[] = SWATCHES.map(({ color, name }) => ({ type: "swatch", settings: { color, name, link: `/products?search=${encodeURIComponent(name.ar)}` } }));

  it.each(["ar", "en"] as const)("draws the photo and every swatch as a link with its colour in %s", (locale) => {
    const html = draw(colourWall(), locale, { image: "https://cdn.example.com/wall.webp", image_alt: "A wall", link: "/products" }, { blocks });
    expect(html).toContain('src="https://cdn.example.com/wall.webp"');
    expect(COUNT(html, 'class="cw__swatch"')).toBe(SWATCHES.length);
    for (const swatch of SWATCHES) expect(html).toContain(swatch.name[locale]);
    expect(html).toContain(`--cw-c: ${SWATCHES[0]!.color}`);
    expect(html.match(/<h2[ >]/g)).toHaveLength(1);
    expect(html).not.toContain("<script");
  });

  it("skips a swatch with no name, makes a linkless chip plain, and draws nothing when empty", () => {
    const html = draw(colourWall(), "en", { heading: { ar: "", en: "" } }, { blocks: [{ type: "swatch", settings: { color: "#000000", name: { ar: "أسود", en: "Black" } } }, { type: "swatch", settings: { color: "#ffffff" } }] });
    expect(COUNT(html, "cw__swatch")).toBe(1);
    expect(html).toContain('<span class="cw__swatch"');
    expect(html).not.toMatch(/<h2/);
    expect(draw(colourWall(), "ar", { heading: { ar: "", en: "" } }).trim()).toBe("");
  });
});

describe("the label footer", () => {
  it.each(["ar", "en"] as const)("draws the store's name on the label and its tools in %s", (locale) => {
    const html = draw(labelFooter(), locale);
    expect(html).toContain('class="ft ft--label"');
    expect(html).toContain('class="ft__tag"');
    expect(html).not.toContain("<script");
    expect(html).not.toMatch(/<h[1-6]/);
  });
});
