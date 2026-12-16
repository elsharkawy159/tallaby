/**
 * Duha's bespoke sections (spec §3.2): the morning hero, the fabric tiles and
 * the piped footer. Each composes within the kit's limits with CSS the scoper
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
import { FABRICS } from "../home";
import { fabricTiles } from "./fabrics";
import { morningHero } from "./morning";
import { pipingFooter } from "./piping";

const place = kitSections("t");
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing/;
const EMPTY = { ar: "", en: "" };

function draw(make: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, opts: { blocks?: readonly KitBlock[]; empty?: boolean } = {}) {
  const instance = place("x", make, settings, opts.blocks);
  const ctx = storeContext(locale, "bare");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), opts.empty ? null : DEMO, locale);
  return renderCodeHtml(instance.componentTree![0]!.children[0]!, ctx);
}

const SECTIONS: [string, () => KitSection][] = [["morning", morningHero], ["fabrics", fabricTiles], ["piping", pipingFooter]];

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

describe("the morning hero", () => {
  const full = { image: "https://cdn.example.com/wide.webp", image_tall: "https://cdn.example.com/tall.webp", image_alt: "A bed", link: "/products", link2: "/products?sort=newest", button2: { ar: "وصل حديثًا", en: "New in" }, light: "on" };

  it.each(["ar", "en"] as const)("draws the words, both links and both crops in the window frame in %s", (locale) => {
    const html = draw(morningHero(), locale, full);
    expect(html).toContain('class="hr hr--morning hr--light-on');
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain('src="https://cdn.example.com/wide.webp"');
    expect(html).toContain('src="https://cdn.example.com/tall.webp"');
    expect(html).toMatch(/class="hr__btn2 hr__btn2--quiet" href="(\/en)?\/products\?sort=newest"/);
    expect(html).not.toContain("<script");
  });

  it("turns the light off, marks a hero with no photo, and draws nothing when empty", () => {
    expect(draw(morningHero(), "en", { light: "off" })).toContain("hr--light-off hr--noimg");
    expect(draw(morningHero(), "ar", { heading: EMPTY, line: EMPTY, button: EMPTY }).trim()).toBe("");
  });
});

describe("the fabric tiles", () => {
  const blocks: KitBlock[] = FABRICS.map(({ pattern, color, name }) => ({ type: "fabric", settings: { pattern, color, name, link: `/products?search=${encodeURIComponent(name.ar)}` } }));

  it.each(["ar", "en"] as const)("draws every fabric as a linked tile with its texture, colour and tag in %s", (locale) => {
    const html = draw(fabricTiles(), locale, { link: "/products" }, { blocks });
    expect(COUNT(html, 'class="fb__item"')).toBe(FABRICS.length);
    expect(html).toContain(`fb__grid--${FABRICS.length}`);
    for (const fabric of FABRICS) {
      expect(html).toContain(fabric.name[locale]);
      expect(html).toContain(`fb__tile fb__tile--${fabric.pattern}`);
      expect(html).toContain(`--fb-c: ${fabric.color}`);
    }
    expect(COUNT(html, '<a class="fb__tile')).toBe(FABRICS.length);
    expect(html.match(/<h2[ >]/g)).toHaveLength(1);
    expect(html).not.toContain("<script");
  });

  it("skips a fabric with no name, makes a linkless tile plain, hides the tags when asked, and draws nothing when empty", () => {
    const html = draw(fabricTiles(), "en", { heading: EMPTY, button: EMPTY, tags: "hide" }, { blocks: [{ type: "fabric", settings: { pattern: "satin", color: "#8a5a8e", name: { ar: "ساتان", en: "Satin" } } }, { type: "fabric", settings: { pattern: "rib" } }] });
    expect(COUNT(html, 'class="fb__item"')).toBe(1);
    expect(html).toContain('<div class="fb__tile fb__tile--satin"');
    expect(html).toContain("fb--tags-hide");
    expect(html).not.toMatch(/<h2/);
    expect(html).not.toContain("fb__head");
    expect(draw(fabricTiles(), "ar").trim()).toBe("");
  });
});

describe("the piped footer", () => {
  it.each(["ar", "en"] as const)("draws the store's name and its tools on the linen colour in %s", (locale) => {
    const html = draw(pipingFooter(), locale);
    expect(html).toContain('class="ft ft--piping"');
    expect(html).toContain("ft__brand");
    expect(html).not.toContain("<script");
    expect(html).not.toMatch(/<h[1-6]/);
  });
});
