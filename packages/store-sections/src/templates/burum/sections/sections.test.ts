/**
 * Burum's bespoke sections (spec §3.2): the age strip and the hem footer.
 * Each composes within the kit's limits with CSS the scoper accepts, keeps to
 * logical properties, draws on an empty and a full store in Arabic and
 * English with no script and no empty heading, and takes everything through
 * settings whose labels are bilingual.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../code/render-code.server";
import { collectCatalogQueries } from "../../../core/registry";
import { storeSectionRegistry } from "../../../render";
import { resolveDemoCatalog } from "../../demo-catalog";
import { composeSection, kitSections, type KitBlock, type KitSection } from "../../kit/compose";
import { DEMO } from "../demo";
import { AGES } from "../home";
import { AGE_FIGURES, ageStrip } from "./ages";
import { hemFooter } from "./footer";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing/;

function draw(make: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, opts: { blocks?: readonly KitBlock[]; empty?: boolean } = {}) {
  const instance = place("x", make, settings, opts.blocks);
  const ctx = storeContext(locale, "bare");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), opts.empty ? null : DEMO, locale);
  return renderCodeHtml(instance.componentTree![0]!.children[0]!, ctx);
}

const SECTIONS: [string, () => KitSection][] = [["ages", ageStrip], ["footer", hemFooter]];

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
    const schema = make().schema as {
      name: { ar: string; en: string };
      settings?: { label?: { ar: string; en: string }; options?: { label: { ar: string; en: string } }[] }[];
      blocks?: { name: { ar: string; en: string }; settings: { label: { ar: string; en: string }; options?: { label: { ar: string; en: string } }[] }[] }[];
    };
    const both = { ar: expect.stringMatching(/\S/), en: expect.stringMatching(/\S/) };
    expect(schema.name).toMatchObject(both);
    const defs = [...(schema.settings ?? []), ...(schema.blocks ?? []).flatMap((block) => (expect(block.name).toMatchObject(both), block.settings))];
    for (const def of defs) {
      if (def.label) expect(def.label).toMatchObject(both);
      for (const option of def.options ?? []) expect(option.label).toMatchObject(both);
    }
  });
});

describe("the age strip", () => {
  const blocks: KitBlock[] = AGES.map(({ label, color, figure }) => ({ type: "age", settings: { label, color, figure, ink: "dark" } }));

  it.each(["ar", "en"] as const)("draws every group as a linked tile with its colour and drawing, smallest first, in %s", (locale) => {
    const html = draw(ageStrip(), locale, { link: "/products" }, { blocks });
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(COUNT(html, 'class="ag__tile ag__tile--dark"')).toBe(AGES.length);
    expect(COUNT(html, "<svg")).toBe(AGES.length);
    for (const age of AGES) {
      expect(html).toContain(age.label[locale]);
      expect(html).toContain(`--ag-c: ${age.color}`);
    }
    expect(html).toContain("--ag-n: 4");
    expect(html).toMatch(/class="ag__tile ag__tile--dark" href="(\/en)?\/products"/);
    expect(html.match(/<h2[ >]/g)).toHaveLength(1);
    expect(html).not.toContain("<script");
  });

  it("draws each of its figures, and the seller's small line under a label", () => {
    const every: KitBlock[] = AGE_FIGURES.map((figure, i) => ({ type: "age", settings: { label: { ar: `فئة ${i}`, en: `Group ${i}` }, figure, note: { ar: "مقاسات", en: "Sizes" } } }));
    const html = draw(ageStrip(), "en", {}, { blocks: every });
    expect(COUNT(html, "<svg")).toBe(AGE_FIGURES.length);
    expect(COUNT(html, 'class="ag__note"')).toBe(AGE_FIGURES.length);
  });

  it("skips a group with no label, makes a linkless tile plain, and draws nothing when empty", () => {
    const html = draw(ageStrip(), "en", { heading: { ar: "", en: "" } }, { blocks: [{ type: "age", settings: { label: { ar: "المواليد", en: "Newborn" } } }, { type: "age", settings: { color: "#ffffff" } }] });
    expect(COUNT(html, "ag__tile ")).toBe(1);
    expect(html).toContain('<span class="ag__tile ag__tile--dark"');
    expect(html).not.toMatch(/<h2/);
    expect(draw(ageStrip(), "ar", { heading: { ar: "", en: "" } }).trim()).toBe("");
  });

  it("never prints an empty heading or an empty small line", () => {
    const html = draw(ageStrip(), "en", { heading: { ar: "", en: "" } }, { blocks });
    expect(html).not.toMatch(/<h2[^>]*>\s*<\/h2>/);
    expect(html).not.toContain("ag__head");
    expect(html).not.toContain("ag__note");
  });
});

describe("the hem footer", () => {
  it.each(["ar", "en"] as const)("draws the store's name under the scalloped hem and its tools in %s", (locale) => {
    const html = draw(hemFooter(), locale);
    expect(html).toContain('class="ft ft--hem"');
    expect(html).toContain("ft__brand");
    expect(html).not.toContain("<script");
    expect(html).not.toMatch(/<h[1-6]/);
  });
});
