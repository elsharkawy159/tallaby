/**
 * The categories and newsletter kit sections of the Liquid library (F-146f):
 * every `select` option draws its own class, an empty store (or no form)
 * draws nothing, both languages and directions draw, the old call sites keep
 * their look, and a theme-style placement asks for the same catalog queries
 * as before.
 */
import { describe, expect, it } from "vitest";
import { MAX_CODE_CSS_BYTES } from "../../../code/code-node";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { splitSectionFile } from "../../../code/section-file";
import { collectCatalogQueries } from "../../../core/registry";
import { resolvePhotoSlot } from "../../../designs/photo-slots";
import { stockPhoto } from "../../../designs/stock-photos";
import { storeSectionRegistry } from "../../../render";
import { getLibraryEntry, libraryEntryInstance } from "../library";
import { composeSection, kitSections, type KitBlock, type KitSection } from "../index";
import { collectionGrid } from "./collection-grid";
import { collectionList } from "./collection-list";
import { collectionRail } from "./collection-rail";
import { newsletter } from "./newsletter";

const place = kitSections("t");
const FORM_ID = "form-1";
const IMG = "https://cdn.example.com/nl.jpg";
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|(?<![\w-])width:|(?<![\w-])height:/;

function draw(section: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, blocks: KitBlock[] = [], empty = false) {
  const node = place("x", section, settings, blocks).componentTree![0]!.children[0]!;
  return drawCode(node.props as never, storeContext(locale, "bare"), empty);
}

const optionsOf = (section: KitSection, id: string): string[] => {
  const def = (section.schema.settings as { id?: string; type: string; options?: { value: string }[] }[]).find((d) => d.id === id)!;
  expect(def.type, id).toBe("select");
  return def.options!.map((o) => o.value);
};
const defaultOf = (section: KitSection, id: string) => (section.schema.settings as { id: string; default?: unknown }[]).find((d) => d.id === id)?.default;

const HEAD = { heading: "Shop", eyebrow: "Aisles", line: "Pick a shelf", button: "All", link: "/products", cta: "Shop now" };
const NL = { form: FORM_ID, heading: "Join", line: "New things by email.", eyebrow: "Letters", note: "No spam.", image: IMG, image_alt: "A shelf", layout: "photo" };
const TOPICS: KitBlock[] = [
  { type: "topic", settings: { label: "New in" } },
  { type: "topic", settings: { label: "" } },
  { type: "topic", settings: { label: "Tips" } },
];

/** [section, setting, class prefix, settings that make every option visible, blocks] */
const SELECTS: [string, () => KitSection, string, string, Record<string, unknown>, KitBlock[]][] = [
  ["collection-grid", collectionGrid, "layout", "cg--", HEAD, []],
  ["collection-grid", collectionGrid, "shape", "cg--shape-", HEAD, []],
  ["collection-grid", collectionGrid, "label", "cg--label-", HEAD, []],
  ["collection-grid", collectionGrid, "align", "cg--align-", HEAD, []],
  ["collection-grid", collectionGrid, "tone", "cg--tone-", HEAD, []],
  ["collection-grid", collectionGrid, "head", "cg--head-", HEAD, []],
  ["collection-list", collectionList, "style", "cl--", HEAD, []],
  ["collection-list", collectionList, "lead", "cl--lead-", HEAD, []],
  ["collection-list", collectionList, "tone", "cl--tone-", HEAD, []],
  ["newsletter", newsletter, "layout", "nl--", NL, TOPICS],
  ["newsletter", newsletter, "tone", "nl--tone-", NL, []],
  ["newsletter", newsletter, "frame", "nl--frame-", NL, []],
  ["newsletter", newsletter, "media_side", "nl--media-", NL, []],
];

describe.each(SELECTS)("%s %s", (_name, make, id, prefix, settings, blocks) => {
  it.each(["ar", "en"] as const)("draws a class for every option in %s, in its own direction", (locale) => {
    for (const value of optionsOf(make(), id)) {
      const { html, cssIssues } = draw(make(), locale, { ...settings, [id]: value }, blocks);
      expect(html, `${id}=${value}`).toContain(`${prefix}${value}`);
      expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
      expect(cssIssues, `${id}=${value}`).toEqual([]);
      expect(html).not.toMatch(/<script/i);
      expect(html).not.toMatch(/ on[a-z]+=/i);
      expect(html).not.toMatch(/<img[^>]*src=""/);
      expect(html).not.toMatch(/<h[23][^>]*>\s*<\/h[23]>/);
      expect(html).not.toMatch(/<a [^>]*href=""/);
    }
  });
});

const ALL: [string, () => KitSection][] = [
  ["collection-grid", collectionGrid],
  ["collection-list", collectionList],
  ["newsletter", newsletter],
];

describe.each(ALL)("%s", (_name, make) => {
  it("composes within the limits, with CSS the scoper accepts", () => {
    // The section's own code: the shared style settings (section-style.ts) are capped once in section-style.test.ts.
    const file = composeSection(make(), { sectionStyle: false });
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(Buffer.byteLength(splitSectionFile(file).css, "utf8")).toBeLessThan(MAX_CODE_CSS_BYTES * 0.75);
  });

  it("uses logical properties only, no uppercase or letter-spacing, and honours reduced motion", () => {
    const css = make().css;
    expect(css).not.toMatch(LOGICAL);
    expect(css).not.toMatch(/text-transform|letter-spacing/);
    expect(css).toContain("prefers-reduced-motion");
  });

  it.each(["ar", "en"] as const)("draws nothing broken with every text emptied, in %s", (locale) => {
    const bare = { heading: "", line: "", button: "", eyebrow: "", note: "", cta: "", form: FORM_ID };
    const { html, cssIssues } = draw(make(), locale, bare);
    expect(html).not.toMatch(/<h2/);
    expect(html).not.toMatch(/<p[^>]*>\s*<\/p>/);
    expect(html).not.toMatch(/<a [^>]*href=""/);
    expect(cssIssues).toEqual([]);
  });
});

describe("collection sections on an empty store", () => {
  it.each(["ar", "en"] as const)("draw nothing at all with no categories, in %s", (locale) => {
    for (const make of [collectionGrid, collectionList, collectionRail]) expect(draw(make(), locale, HEAD, [], true).html.trim()).toBe("");
  });
});

describe("collection-grid", () => {
  it("keeps the old call sites: the options set defaults only, in one file", () => {
    expect(defaultOf(collectionGrid({ columns: 4 }), "columns")).toBe(4);
    expect(defaultOf(collectionGrid({ columns: 4, label: "on" }), "label")).toBe("on");
    expect(defaultOf(collectionGrid(), "columns")).toBe(3);
    expect(defaultOf(collectionGrid(), "categories")).toEqual({ source: "all", limit: 6 });
    expect(defaultOf(collectionGrid({ columns: 4 }), "categories")).toEqual({ source: "all", limit: 8 });
    expect(defaultOf(collectionRail(), "layout")).toBe("rail");
    expect(defaultOf(collectionRail(), "shape")).toBe("circle");
    expect(defaultOf(collectionRail(), "categories")).toEqual({ source: "all", limit: 8 });
    expect(collectionGrid({ columns: 4, label: "on" }).markup).toBe(collectionGrid().markup);
    expect(collectionRail().css).toBe(collectionGrid().css);
  });

  it("draws a theme's grid with the classes its look had (4 across, name on the photo)", () => {
    const { html } = draw(collectionGrid({ columns: 4, label: "on" }), "ar");
    expect(html).toContain("cg cg--grid cg--cols-4 cg--shape-tall cg--label-on");
    expect(draw(collectionGrid(), "en").html).toContain("cg--cols-3");
    expect(draw(collectionRail(), "en").html).toContain("cg--rail");
    expect(draw(collectionRail(), "en").html).toContain("cg--round");
  });

  it("never leaves one tile alone: 4 across stays 2 until 1000px, 3 across from 700px", () => {
    const css = collectionGrid().css;
    expect(css).toContain("@media (min-width: 700px) { .cg--grid.cg--cols-4 .cg__list, .cg--grid-rail.cg--cols-4 .cg__list, .cg--bento.cg--cols-4 .cg__list { grid-template-columns: repeat(2, minmax(0, 1fr)); } }");
    expect(css).toContain("@media (min-width: 1000px) { .cg--grid.cg--cols-4 .cg__list, .cg--grid-rail.cg--cols-4 .cg__list, .cg--bento.cg--cols-4 .cg__list { grid-template-columns: repeat(4, minmax(0, 1fr)); } }");
    expect(css).toContain("@media (min-width: 700px) { .cg--grid.cg--cols-3 .cg__list, .cg--grid-rail.cg--cols-3 .cg__list, .cg--bento.cg--cols-3 .cg__list { grid-template-columns: repeat(3, minmax(0, 1fr)); } }");
    expect(css).toMatch(/\.cg--rail \.cg__list \{[^}]*scroll-snap-type: x mandatory/);
  });

  it("draws the store's own counts, numbers, the cta and an arrow only when asked", () => {
    const off = draw(collectionGrid(), "en", HEAD).html;
    expect(off).not.toMatch(/cg__count|cg__num|cg__arrow/);
    const on = draw(collectionGrid(), "en", { ...HEAD, show_count: true, numbers: true }).html;
    expect(on).toMatch(/<span class="cg__count">\d+ products<\/span>/);
    expect(on).toContain('<span class="cg__num" dir="ltr">01</span>');
    expect(on).toContain('<span class="cg__cta" data-setting="cta">Shop now</span>');
    expect(draw(collectionGrid(), "en", { ...HEAD, label: "row" }).html).toContain("cg__arrow");
    expect(draw(collectionGrid(), "ar", { ...HEAD, show_count: true }).html).toMatch(/<span class="cg__count">[\d٠-٩]+ منتج<\/span>/);
  });
});

describe("collection-list", () => {
  it("shows the first category as a tile and lists the rest", () => {
    const { html } = draw(collectionList(), "en", { ...HEAD, lead: "tile", categories: { source: "all", limit: 4 } });
    expect(html.match(/class="cl__lead"/g)).toHaveLength(1);
    expect(html.match(/class="cl__item"/g)).toHaveLength(3);
  });

  it("numbers the index rows and leaves the photo out of them", () => {
    const { html } = draw(collectionList(), "en", { ...HEAD, style: "index", categories: { source: "all", limit: 3 } });
    expect(html).toContain('<span class="cl__num" dir="ltr">01</span>');
    expect(html).not.toContain("cl__thumb");
  });
});

describe("newsletter", () => {
  it("keeps the themes' look by default: centred on the soft tint, inline form", () => {
    const { html } = draw(newsletter(), "en", { form: FORM_ID });
    expect(html).toContain("nl nl--stack nl--tone-tint nl--frame-band");
    expect(html).toContain('data-node-type="storeForm"');
    expect(newsletter().css).toContain(".nl { box-sizing: border-box; background: color-mix(in srgb, var(--sf-brand) 8%, var(--sf-paper, #fff));");
    expect(defaultOf(newsletter(), "form_layout")).toBe("inline");
  });

  it.each(["ar", "en"] as const)("is hidden without a usable form, in %s", (locale) => {
    expect(draw(newsletter(), locale, { ...NL, form: "" }).html.trim()).toBe("");
    expect(draw(newsletter(), locale, { ...NL, form: "newsletter" }).html.trim()).toBe("");
  });

  it("draws the photo only in the photo, banner and stack layouts, and leaves it out with none", () => {
    expect(draw(newsletter(), "en", NL).html).toContain(`<img data-setting="image" src="${IMG}" alt="A shelf"`);
    expect(draw(newsletter(), "en", { ...NL, layout: "split" }).html).not.toContain("nl__media");
    expect(draw(newsletter(), "en", { ...NL, layout: "stack" }).html).toContain("nl__media");
    const none = draw(newsletter(), "en", { ...NL, image: "" }).html;
    expect(none).not.toContain("nl__media");
    expect(none).not.toContain("nl--has-media");
  });

  it("draws the topics that have words, and signs the letter with the store's name", () => {
    const { html } = draw(newsletter(), "en", { ...NL, layout: "letter", signature: "Warm regards," }, TOPICS);
    expect(html.match(/class="nl__topic"/g)).toHaveLength(2);
    expect(html).toContain('data-setting="topic-1.label">New in</li>');
    expect(html).toMatch(/<p class="nl__sign"><span data-setting="signature">Warm regards,<\/span> <strong>[^<]+<\/strong><\/p>/);
    expect(draw(newsletter(), "en", { ...NL, layout: "stack", signature: "Warm regards," }).html).not.toContain("nl__sign");
  });

  it("shows no people in the entries' default photos (a store with no industry gets the general set)", () => {
    // General stock photos that show a person (a shopper, hands holding bags, someone at a laptop): never a newsletter's default.
    const people = [2, 3, 4, 6].map((i) => stockPhoto(undefined, i));
    const ids = ["newsletter-photo", "newsletter-sticker", "newsletter-banner", "hero-product"];
    for (const id of ids) {
      const image = getLibraryEntry(id)!.settings?.image;
      expect(typeof image, id).toBe("string");
      expect(people, id).not.toContain(resolvePhotoSlot(image as string));
    }
  });

  it("promises no offers in its defaults or entries", () => {
    const text = JSON.stringify([newsletter().schema, ...["newsletter-classic", "newsletter-sticker", "newsletter-interests", "newsletter-banner"].map((id) => getLibraryEntry(id)!.settings)]);
    expect(text).not.toMatch(/\d\s*%|[٠-٩]\s*٪|خصم|discount|\boffers?\b|العروض|هدايا/i);
  });
});

describe("data a placement asks for", () => {
  const kinds = (instance: ReturnType<typeof place>) =>
    Object.values(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true })).map((query) => query.kind).sort();

  it("theme placements ask for exactly what they asked before: one categories query, none for the newsletter", () => {
    expect(kinds(place("c", collectionGrid({ columns: 4 }), { link: "/products" }))).toEqual(["categories"]);
    expect(kinds(place("c", collectionGrid({ columns: 4, label: "on" }), { link: "/products" }))).toEqual(["categories"]);
    expect(kinds(place("c", collectionGrid(), { link: "/products" }))).toEqual(["categories"]);
    expect(kinds(place("c", collectionRail(), { link: "/products" }))).toEqual(["categories"]);
    expect(kinds(place("n", newsletter(), { form: "newsletter" }))).toEqual([]);
  });

  it("library entries ask for the categories only", () => {
    for (const id of ["categories-circles", "categories-bento", "categories-feature-list", "categories-index"]) {
      expect(kinds(libraryEntryInstance(getLibraryEntry(id)!, { id: "lib", defaultLocale: "en" })), id).toEqual(["categories"]);
    }
    expect(kinds(libraryEntryInstance(getLibraryEntry("newsletter-banner")!, { id: "lib", defaultLocale: "en" }))).toEqual([]);
  });
});
