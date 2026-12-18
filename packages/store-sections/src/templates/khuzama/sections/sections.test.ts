/**
 * Khuzama's bespoke sections (spec §3.2): the week's rail and the arched
 * footer. Each composes within the kit's limits with CSS the scoper accepts,
 * keeps to logical properties, draws on an empty and a full store in Arabic
 * and English with no script and no empty heading, and takes everything
 * through settings whose labels are bilingual. The rail skips the first four
 * newest by default, links chip N to the Nth category, and hides every part
 * on its own.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../code/render-code.server";
import { collectCatalogQueries } from "../../../core/registry";
import { storeSectionRegistry } from "../../../render";
import { resolveDemoCatalog } from "../../demo-catalog";
import { composeSection, kitSections, type KitSection } from "../../kit/compose";
import { DEMO } from "../demo";
import { archFooter } from "./footer";
import { RAIL_CHIPS, weekRail } from "./week-rail";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing/;
const EMPTY = { ar: "", en: "" };

function draw(make: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, opts: { empty?: boolean } = {}) {
  const instance = place("x", make, settings);
  const ctx = storeContext(locale, "bare");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), opts.empty ? null : DEMO, locale);
  return renderCodeHtml(instance.componentTree![0]!.children[0]!, ctx);
}

/** The product names a drawn rail shows, in order. */
export const railNames = (html: string) => [...html.matchAll(/<span class="wk__name">([^<]*)<\/span>/g)].map((m) => m[1]!);

const SECTIONS: [string, () => KitSection][] = [["the week's rail", weekRail], ["arch footer", archFooter]];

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

describe("the week's rail", () => {
  const full = { image: "https://cdn.example.com/rail.webp", image_alt: "A rail", note: "Pieces we chose.", sign: "The team", link: "/products?sort=newest" };

  it.each(["ar", "en"] as const)("draws the heading, the chips, the tall photo with the note, and the next six newest in %s", (locale) => {
    const html = draw(weekRail(), locale, full);
    expect(html).toContain('class="wk wk--page"');
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).toContain('class="wk__row wk__row--lead"');
    expect(html).toContain('src="https://cdn.example.com/rail.webp"');
    expect(html).toContain('class="wk__note"');
    expect(html).toContain('class="wk__sign"');
    expect(html).toContain('class="wk__all"');
    expect(COUNT(html, 'class="wk__chip"')).toBe(RAIL_CHIPS);
    expect(html.match(/<h2[ >]/g)).toHaveLength(1);
    // The default list: the newest after the first four.
    const titles = DEMO.products.map((p) => (locale === "ar" ? p.title.ar : p.title.en));
    expect(railNames(html)).toEqual(titles.slice(4, 10));
    expect(html).not.toContain("add-to-cart");
    expect(html).not.toContain("<script");
  });

  it("names chip N with the seller's word or, without one, the Nth category, and links it there", () => {
    const html = draw(weekRail(), "en", { chip_1: "For work", chip_2: EMPTY });
    const chips = [...html.matchAll(/<a class="wk__chip" href="([^"]*)"[^>]*>(.*?)<\/a>/g)].map((m) => [m[1], m[2]!.replace(/<[^>]+>/g, "")]);
    expect(chips[0]![1]).toBe("For work");
    expect(chips[1]![1]).toBe(DEMO.categories[1]!.name.en);
    for (const [i, [href]] of chips.entries()) expect(href).toContain(DEMO.categories[i]!.id);
  });

  it("hides each part on its own, and draws nothing with no heading, photo, note or piece", () => {
    const bare = draw(weekRail(), "en", { image: "", note: EMPTY });
    expect(bare).not.toContain("wk__lead");
    expect(bare).toContain('class="wk__row"');
    const noteOnly = draw(weekRail(), "en", { note: "Pieces we chose." });
    expect(noteOnly).toContain("wk__lead wk__lead--bare");
    expect(draw(weekRail(), "en", { ...full, heading: EMPTY })).not.toMatch(/<h2/);
    expect(draw(weekRail(), "en", { ...full, button: EMPTY })).not.toContain("wk__all");
    expect(draw(weekRail(), "en", { categories: [] })).not.toContain("wk__chips");
    expect(draw(weekRail(), "en", { tone: "brand" })).toContain('class="wk wk--brand"');
    expect(draw(weekRail(), "ar", { heading: EMPTY }, { empty: true }).trim()).toBe("");
  });
});

describe("the arched footer", () => {
  it.each(["ar", "en"] as const)("draws the store's name, the pages and the tools, centred on the brand colour, in %s", (locale) => {
    const html = draw(archFooter(), locale);
    expect(html).toContain('class="ft ft--arch"');
    expect(html).toContain("ft__brand");
    expect(html).toContain("ft__base");
    expect(html).not.toContain("<script");
    expect(html).not.toMatch(/<h[1-6]/);
  });
});
