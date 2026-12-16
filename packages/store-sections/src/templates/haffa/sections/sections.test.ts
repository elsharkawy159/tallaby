/**
 * Haffa's bespoke sections (spec §3.2): the cut chart and the selvedge footer.
 * Each composes within the kit's limits with CSS the scoper accepts, keeps to
 * logical properties, draws on an empty and a full store in Arabic and English
 * with no script and no empty heading, and takes everything through settings
 * whose labels are bilingual.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../code/render-code.server";
import { collectCatalogQueries } from "../../../core/registry";
import { storeSectionRegistry } from "../../../render";
import { resolveDemoCatalog } from "../../demo-catalog";
import { composeSection, kitSections, type KitBlock, type KitSection } from "../../kit/compose";
import { DEMO } from "../demo";
import { CUTS, cutChart, cutSvg } from "./cut-chart";
import { selvedgeFooter } from "./footer";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing/;
const EMPTY = { ar: "", en: "" };

function draw(make: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, blocks: readonly KitBlock[] = [], opts: { empty?: boolean } = {}) {
  const instance = place("x", make, settings, blocks);
  const ctx = storeContext(locale, "bare");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), opts.empty ? null : DEMO, locale);
  return renderCodeHtml(instance.componentTree![0]!.children[0]!, ctx);
}

const SECTIONS: [string, () => KitSection][] = [["the cut chart", cutChart], ["selvedge footer", selvedgeFooter]];

describe.each(SECTIONS)("%s", (_, make) => {
  it("composes within the kit's limits, with CSS the scoper accepts and logical properties only", () => {
    const file = composeSection(make());
    expect(Buffer.byteLength(file)).toBeLessThan(64 * 1024);
    expect(drawCode(place("x", make()).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(make().css).not.toMatch(LOGICAL);
    expect(make().css).not.toContain(":has(");
    expect(make().markup).not.toMatch(/<script|on[a-z]+=/i);
  });

  it("labels every setting, option and block in Arabic and English", () => {
    const schema = make().schema as {
      name: { ar: string; en: string };
      settings?: { label?: { ar: string; en: string }; options?: { label: { ar: string; en: string } }[] }[];
      blocks?: { name: { ar: string; en: string }; settings: { label: { ar: string; en: string }; options?: { label: { ar: string; en: string } }[] }[] }[];
    };
    const both = { ar: expect.stringMatching(/\S/), en: expect.stringMatching(/\S/) };
    expect(schema.name).toMatchObject(both);
    for (const def of schema.settings ?? []) {
      if (def.label) expect(def.label).toMatchObject(both);
      for (const option of def.options ?? []) expect(option.label).toMatchObject(both);
    }
    for (const block of schema.blocks ?? []) {
      expect(block.name).toMatchObject(both);
      for (const def of block.settings) {
        expect(def.label).toMatchObject(both);
        for (const option of def.options ?? []) expect(option.label).toMatchObject(both);
      }
    }
  });
});

describe("the cut chart", () => {
  const cut = (shape: string, name: { ar: string; en: string }, index: number, extra: Record<string, unknown> = {}): KitBlock => ({
    type: "cut",
    settings: { shape, name, line: { ar: "سطر", en: "A line" }, product: { source: "category", category_index: index, limit: 1, sort: "price-desc" }, ...extra },
  });
  const FOUR = [cut("slim", { ar: "ضيّق", en: "Slim" }, 1), cut("straight", { ar: "مستقيم", en: "Straight" }, 2), cut("wide", { ar: "واسع", en: "Wide" }, 3), cut("cargo", { ar: "كارجو", en: "Cargo" }, 4)];

  it.each(["ar", "en"] as const)("draws a column per cut: its drawing, its name (a link), its line and a pair of it in %s", (locale) => {
    const html = draw(cutChart(), locale, { link: "/products" }, FOUR);
    expect(html).toContain('class="cc cc--tone-page"');
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(COUNT(html, 'class="cc__cut"')).toBe(4);
    expect(COUNT(html, 'class="cc__svg"')).toBe(4);
    expect(COUNT(html, 'class="cc__pocket"')).toBe(2);
    expect(COUNT(html, '<a class="cc__name"')).toBe(4);
    expect(COUNT(html, 'class="cc__pick"')).toBe(4);
    expect(html).toContain(locale === "ar" ? "جينز ضيّق نيلي داكن" : "Dark indigo slim jeans");
    expect(html.match(/<h2[ >]/g)).toHaveLength(1);
    expect(html).not.toContain("add-to-cart");
    expect(html).not.toContain("<script");
  });

  it("skips a cut with no name, prints a plain name with no link, hides an empty line, and draws a pair only when there is one", () => {
    const html = draw(cutChart(), "en", { link: "" }, [cut("slim", EMPTY, 1), cut("wide", { ar: "واسع", en: "Wide" }, 3, { line: EMPTY })]);
    expect(COUNT(html, 'class="cc__cut"')).toBe(1);
    expect(html).toContain('<span class="cc__name"');
    expect(html).not.toContain("cc__note");
    const noPair = draw(cutChart(), "en", {}, FOUR, { empty: true });
    expect(COUNT(noPair, 'class="cc__cut"')).toBe(4);
    expect(noPair).not.toContain("cc__pick");
  });

  it("never prints an empty heading, and draws nothing with no heading and no cut", () => {
    expect(draw(cutChart(), "en", { heading: EMPTY }, FOUR)).not.toMatch(/<h2/);
    expect(draw(cutChart(), "ar", { heading: EMPTY }, [], { empty: true }).trim()).toBe("");
  });

  it("draws every cut symmetrically, on one baseline, in the box", () => {
    for (const [shape, geometry] of Object.entries(CUTS)) {
      const svg = cutSvg(geometry);
      const xs = [...svg.matchAll(/(-?\d+(?:\.\d+)?),(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
      for (const x of xs) expect(x, shape).toBeGreaterThanOrEqual(0);
      for (const x of xs) expect(x, shape).toBeLessThanOrEqual(100);
      const body = /class="cc__body" points="([^"]+)"/.exec(svg)![1]!.split(" ").map((p) => p.split(",").map(Number) as [number, number]);
      expect(Math.max(...body.map(([, y]) => y)), shape).toBe(136);
      const sum = body.reduce((acc, [x]) => acc + x - 50, 0);
      expect(Math.abs(sum), shape).toBeLessThan(0.5);
    }
  });
});

describe("the selvedge footer", () => {
  it.each(["ar", "en"] as const)("draws the selvedge edge, the store's name, its pages and tools in %s", (locale) => {
    const html = draw(selvedgeFooter(), locale);
    expect(html).toContain('class="ft ft--selvedge"');
    expect(html).toContain('class="ft__edge"');
    expect(html).toContain("ft__brand");
    expect(html).not.toContain("<script");
    expect(html).not.toMatch(/<h[1-6]/);
  });
});
