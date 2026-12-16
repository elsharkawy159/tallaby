/**
 * Siyyan's bespoke sections (spec §3.2): the set and its pieces, and the
 * two-halves footer. Each composes within the kit's limits with CSS the
 * scoper accepts, keeps to logical properties, draws on an empty and a full
 * store in Arabic and English with no script and no empty heading, and takes
 * everything through settings whose labels are bilingual.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../code/render-code.server";
import { collectCatalogQueries } from "../../../core/registry";
import { storeSectionRegistry } from "../../../render";
import { resolveDemoCatalog } from "../../demo-catalog";
import { composeSection, kitSections, type KitSection } from "../../kit/compose";
import { DEMO } from "../demo";
import { pairFooter } from "./footer";
import { theSet } from "./the-set";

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

const SECTIONS: [string, () => KitSection][] = [["the set", theSet], ["pair footer", pairFooter]];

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

describe("the set and its pieces", () => {
  const full = { image: "https://cdn.example.com/set.webp", image_alt: "A set", link: "/products" };

  it.each(["ar", "en"] as const)("draws the photo, the top and the bottom joined by a plus, and the set's name and button in %s", (locale) => {
    const html = draw(theSet(), locale, full);
    expect(html).toContain('class="cs cs--tone-page cs--media-start"');
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).toContain('src="https://cdn.example.com/set.webp"');
    expect(COUNT(html, 'class="cs__piece"')).toBe(2);
    expect(COUNT(html, 'class="cs__join"')).toBe(1);
    expect(COUNT(html, 'class="cs__label"')).toBe(2);
    expect(html).toContain('class="cs__set"');
    expect(html).toContain('class="button cs__btn"');
    expect(html.match(/<h2[ >]/g)).toHaveLength(1);
    expect(html).not.toContain("add-to-cart");
    expect(html).not.toContain("<script");
  });

  it("drops the plus with one piece, the labels when empty, falls back to the link without a set, and hides the button without either", () => {
    const one = draw(theSet(), "en", { ...full, bottom: [], top_label: EMPTY });
    expect(COUNT(one, 'class="cs__piece"')).toBe(1);
    expect(one).not.toContain("cs__join");
    expect(one).not.toContain("cs__label");
    const noSet = draw(theSet(), "en", { ...full, set: [] });
    expect(noSet).not.toContain("cs__set\"");
    expect(noSet).toMatch(/class="button cs__btn" href="(\/en)?\/products"/);
    expect(draw(theSet(), "en", { set: [], link: "" })).not.toContain("cs__btn");
    expect(draw(theSet(), "en", { tone: "brand", media_side: "end" })).toContain("cs--tone-brand cs--media-end cs--noimg");
  });

  it("never prints an empty heading, and draws nothing with no photo, no piece and no heading", () => {
    const html = draw(theSet(), "en", { ...full, heading: EMPTY });
    expect(html).not.toMatch(/<h2/);
    expect(draw(theSet(), "ar", { heading: EMPTY }, { empty: true }).trim()).toBe("");
  });
});

describe("the two-halves footer", () => {
  it.each(["ar", "en"] as const)("draws the store's name on the brand half and its tools on the ink half in %s", (locale) => {
    const html = draw(pairFooter(), locale);
    expect(html).toContain('class="ft ft--pair"');
    expect(html).toContain("ft__half ft__half--brand");
    expect(html).toContain("ft__half ft__half--ink");
    expect(html).toContain("ft__brand");
    expect(html).not.toContain("<script");
    expect(html).not.toMatch(/<h[1-6]/);
  });
});
