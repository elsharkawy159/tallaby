/**
 * The brands, rich-text and page-header kit sections of the Liquid library
 * (F-146f): every `select` option draws its own class, an empty section draws
 * nothing, a block with nothing to show is skipped, counts and titles come
 * only from the seller or a picked category, and motion waits for consent.
 */
import { describe, expect, it } from "vitest";
import { MAX_CODE_CSS_BYTES } from "../../../code/code-node";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { splitSectionFile } from "../../../code/section-file";
import { composeSection, kitSections, type KitBlock, type KitSection } from "../index";
import { brandFeature } from "./brand-feature";
import { brands } from "./brands";
import { pageHeader } from "./page-header";
import { richText } from "./rich-text";
import { textList } from "./text-list";
import { textMarquee } from "./text-marquee";

const place = kitSections("t");
const IMG = "https://cdn.example.com/a.jpg";

function draw(section: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, blocks: KitBlock[] = [], empty = false) {
  const node = place("x", section, settings, blocks).componentTree![0]!.children[0]!;
  return drawCode(node.props as never, storeContext(locale, "bare"), empty);
}

const optionsOf = (section: KitSection, id: string): string[] => {
  const def = (section.schema.settings as { id?: string; type: string; options?: { value: string }[] }[]).find((d) => d.id === id)!;
  expect(def.type, id).toBe("select");
  return def.options!.map((o) => o.value);
};

const BRAND_HEAD = { eyebrow: "Brands", heading: "Brands we carry", line: "A line.", button: "All products", link: "/products" };
const BRANDS: KitBlock[] = [
  { type: "letter", settings: { letter: "A" } },
  { type: "brand", settings: { name: "Brand 1", line: "Shop products", link: "/products" } },
  { type: "brand", settings: { name: "Brand 2", logo: IMG } },
  { type: "letter", settings: { letter: "B" } },
  { type: "brand", settings: { name: "Brand 3" } },
];
const FEATURE_HEAD = { name: "Brand name", line: "A range.", button: "All products", link: "/products", logo: "" };
const TEXT_HEAD = { eyebrow: "About", heading: "Our store", text: "One line.\nTwo lines.", signature: "The team", button: "Contact us", link: "/contact" };
const PARTS: KitBlock[] = [
  { type: "item", settings: { title: "Ordering", text: "Add to cart.\nConfirm." } },
  { type: "item", settings: { title: "Payment", text: "At checkout." } },
  { type: "item", settings: { title: "", text: "No title here." } },
];
const PHRASES: KitBlock[] = [
  { type: "phrase", settings: { text: "Shop what's new" } },
  { type: "phrase", settings: { text: "Clear details" } },
];
const PAGE_HEAD = { title: "All products", line: "Browse.", crumb: "Shop", crumb_link: "/products", button: "Best sellers", link: "/products?sort=popularity", image: IMG, image_alt: "Photo" };
const CHIPS: KitBlock[] = [
  { type: "chip", settings: { label: "New in", link: "/products?sort=newest", image: IMG } },
  { type: "chip", settings: { label: "All products", link: "/products" } },
];

const SELECTS: [string, () => KitSection, string, string, Record<string, unknown>, KitBlock[]][] = [
  ["brands", brands, "layout", "bd--", BRAND_HEAD, BRANDS],
  ["brands", brands, "logos", "bd--logos-", BRAND_HEAD, BRANDS],
  ["brands", brands, "tone", "bd--tone-", BRAND_HEAD, BRANDS],
  ["brands", brands, "align", "bd--align-", BRAND_HEAD, BRANDS],
  ["brand-feature", brandFeature, "tone", "bf--tone-", FEATURE_HEAD, []],
  ["brand-feature", brandFeature, "media_side", "bf--media-", FEATURE_HEAD, []],
  ["rich-text", richText, "layout", "rt--", TEXT_HEAD, []],
  ["rich-text", richText, "tone", "rt--tone-", TEXT_HEAD, []],
  ["rich-text", richText, "align", "rt--align-", TEXT_HEAD, []],
  ["text-list", textList, "layout", "tl--", { heading: "Policy" }, PARTS],
  ["text-list", textList, "tone", "tl--tone-", { heading: "Policy" }, PARTS],
  ["text-marquee", textMarquee, "size", "mq--", {}, PHRASES],
  ["text-marquee", textMarquee, "tone", "mq--tone-", {}, PHRASES],
  ["page-header", pageHeader, "layout", "ph--", PAGE_HEAD, CHIPS],
  ["page-header", pageHeader, "tone", "ph--tone-", PAGE_HEAD, CHIPS],
];

describe.each(SELECTS)("%s %s", (_name, make, id, prefix, settings, blocks) => {
  it.each(["ar", "en"] as const)("draws a class for every option in %s", (locale) => {
    for (const value of optionsOf(make(), id)) {
      const { html, cssIssues } = draw(make(), locale, { ...settings, [id]: value }, blocks);
      expect(html, `${id}=${value}`).toContain(`${prefix}${value}`);
      expect(html, `${id}=${value}`).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
      expect(cssIssues, `${id}=${value}`).toEqual([]);
      expect(html).not.toMatch(/<script/i);
      expect(html).not.toMatch(/<img[^>]*src=""/);
      expect(html).not.toMatch(/<h[123][^>]*>\s*<\/h[123]>/);
      expect(html).not.toMatch(/<a [^>]*href=""/);
    }
  });
});

const ALL: [string, () => KitSection, KitBlock[], string][] = [
  ["brands", brands, BRANDS, "bd"],
  ["brand-feature", brandFeature, [], "bf"],
  ["rich-text", richText, [], "rt"],
  ["text-list", textList, PARTS, "tl"],
  ["text-marquee", textMarquee, PHRASES, "mq"],
  ["page-header", pageHeader, CHIPS, "ph"],
];

const cleared = (section: KitSection): Record<string, unknown> =>
  Object.fromEntries(
    (section.schema.settings as { id?: string; type: string }[])
      .filter((d) => d.id && ["text", "textarea", "url", "image_picker", "collection"].includes(d.type))
      .map((d) => [d.id!, ""]),
  );

describe.each(ALL)("%s", (_name, make, _blocks, pre) => {
  it("composes within the limits", () => {
    // The section's own code: the shared style settings (section-style.ts) are capped once in section-style.test.ts.
    const file = composeSection(make(), { sectionStyle: false });
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(Buffer.byteLength(splitSectionFile(file).css, "utf8")).toBeLessThan(MAX_CODE_CSS_BYTES * 0.75);
  });

  it.each(["ar", "en"] as const)("draws nothing with every setting cleared, no blocks and no catalogue, in %s", (locale) => {
    expect(draw(make(), locale, cleared(make()), [], true).html.trim()).toBe("");
  });

  it("uses logical properties only, and no capitals or letter-spacing", () => {
    const css = make().css;
    expect(css).not.toMatch(/(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|(?<![\w-])width:|(?<![\w-])height:/);
    expect(css.replace(new RegExp(`^[\\s\\S]*?\\.${pre} \\{`), "")).not.toMatch(/text-transform|letter-spacing|:has\(/);
  });

  it("honours reduced motion wherever something moves", () => {
    const css = make().css;
    if (/transition|animation/.test(css)) expect(css).toMatch(/prefers-reduced-motion/);
  });
});

describe.each([
  ["brands", brands, BRAND_HEAD],
  ["text-list", textList, { heading: "Policy", line: "A line." }],
  ["text-marquee", textMarquee, {}],
] as const)("%s with a heading but no blocks", (_name, make, head) => {
  it.each(["ar", "en"] as const)("draws nothing in %s", (locale) => {
    expect(draw(make(), locale, head, []).html.trim()).toBe("");
  });
});

describe("brands", () => {
  it("draws a logo instead of the name, skips an empty brand and marks every brand", () => {
    const html = draw(brands(), "en", BRAND_HEAD, [...BRANDS, { type: "brand", settings: { name: "", logo: "" } }]).html;
    expect(html.match(/class="bd__item"/g)).toHaveLength(3);
    expect(html).toMatch(/<img class="bd__logo"[^>]*alt="Brand 2"/);
    expect(html).not.toMatch(/bd__word[^>]*>Brand 2/);
    expect(html).toContain('data-setting="brand-1.name"');
    expect(html).toContain('data-setting="brand-2.logo"');
    expect(html).not.toContain("bd__letter");
  });

  it("groups the brands under their letters in the A–Z index, with chips that jump to them", () => {
    const html = draw(brands(), "en", { ...BRAND_HEAD, layout: "az" }, BRANDS).html;
    expect(html.match(/class="bd__group"/g)).toHaveLength(2);
    expect(html).toMatch(/bd__letter[^>]*id="c-[^"]*-bd-1"[^>]*>A[\s\S]*Brand 1[\s\S]*Brand 2[\s\S]*bd__letter[^>]*>B[\s\S]*Brand 3/);
    const href = html.match(/class="bd__chip" href="#([^"]+)"/)![1]!;
    expect(html).toContain(`id="${href}"`);
  });

  it("puts brands before the first letter in a group of their own", () => {
    const html = draw(brands(), "en", { layout: "az" }, BRANDS.slice(1, 3)).html;
    expect(html.match(/class="bd__group"/g)).toHaveLength(1);
    expect(html).not.toContain("bd__letters");
  });

  it("draws the arrow only on linked cards", () => {
    expect(draw(brands(), "en", { layout: "cards" }, BRANDS).html.match(/bd__arrow/g)).toHaveLength(1);
  });
});

describe("brand-feature", () => {
  it("shows the store's own products, and the panel alone without them", () => {
    const full = draw(brandFeature(), "en", FEATURE_HEAD).html;
    expect(full).toContain("bf__items");
    expect(full.match(/class="bf__item"/g)!.length).toBeGreaterThan(0);
    const bare = draw(brandFeature(), "en", FEATURE_HEAD, [], true).html;
    expect(bare).not.toContain("bf__items");
    expect(bare).toContain("Brand name");
  });

  it("draws the logo in place of the large name", () => {
    const html = draw(brandFeature(), "en", { ...FEATURE_HEAD, logo: IMG }).html;
    expect(html).toContain('data-setting="logo"');
    expect(html).toContain("bf__name--quiet");
  });
});

describe("rich-text", () => {
  it("prints one paragraph per line and the link with an arrow", () => {
    const html = draw(richText(), "en", { ...TEXT_HEAD, button_style: "link" }).html;
    expect(html).toMatch(/data-setting="text"><p>One line\.<\/p><p>Two lines\.<\/p>/);
    expect(html).toContain("rt__arrow");
    expect(html).not.toContain('class="button rt__btn"');
  });

  it("hides the button without a link", () => {
    expect(draw(richText(), "en", { ...TEXT_HEAD, link: "" }).html).not.toContain("Contact us");
  });

  it("draws the callout icon, and the pin and rule only in their layouts", () => {
    expect(draw(richText(), "en", { ...TEXT_HEAD, layout: "callout", icon: "nope" }).html).toContain("rt__icon");
    expect(draw(richText(), "en", { ...TEXT_HEAD, layout: "note" }).html).toContain("rt__pin");
    expect(draw(richText(), "en", { ...TEXT_HEAD, layout: "quote" }).html).toContain("rt__rule");
    expect(draw(richText(), "en", TEXT_HEAD).html).not.toMatch(/rt__(icon|pin|rule)/);
  });
});

describe("text-list", () => {
  it("lists the titled parts in a contents list that jumps to them, in the policy layout", () => {
    const html = draw(textList(), "en", { layout: "policy", contents_label: "Contents" }, PARTS).html;
    const links = [...html.matchAll(/<a href="#([^"]+)" data-setting="item-\d\.title">/g)].map((m) => m[1]!);
    expect(links).toHaveLength(2);
    for (const id of links) expect(html).toContain(`id="${id}"`);
    expect(html.match(/class="tl__item"/g)).toHaveLength(3);
  });

  it("has no contents list with fewer than two titles, or in other layouts", () => {
    expect(draw(textList(), "en", { layout: "policy" }, PARTS.slice(1)).html).not.toContain("tl__toc\"");
    expect(draw(textList(), "en", { layout: "steps" }, PARTS).html).not.toContain("tl--toc");
  });

  it("numbers steps in the page's digits and writes terms as a definition list", () => {
    expect(draw(textList(), "en", { layout: "steps" }, PARTS).html.match(/tl__num/g)).toHaveLength(3);
    expect(textList().css).toContain("counter(tl, arabic-indic)");
    const terms = draw(textList(), "en", { layout: "terms" }, PARTS).html;
    expect(terms).toMatch(/<dl class="tl__list">[\s\S]*<dt class="tl__title"[^>]*>Ordering<\/dt>/);
  });

  it("shows the last-updated line only when the seller writes it", () => {
    expect(draw(textList(), "en", {}, PARTS).html).not.toContain("tl__updated");
    expect(draw(textList(), "en", { updated: "Last updated: 1 May" }, PARTS).html).toContain("Last updated: 1 May");
  });
});

describe("text-marquee", () => {
  it("draws the phrases twice, the copy hidden from screen readers", () => {
    const html = draw(textMarquee(), "en", { separator: "spark" }, [...PHRASES, { type: "phrase", settings: { text: "" } }]).html;
    expect(html.match(/class="mq__item"/g)).toHaveLength(4);
    expect(html.match(/aria-hidden="true"/g)!.length).toBeGreaterThanOrEqual(1);
    expect(html).toMatch(/<ul class="mq__group" aria-hidden="true">/);
  });

  it("moves only with consent to motion, and pauses on hover", () => {
    const css = textMarquee().css;
    expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*animation: mq-loop/);
    expect(css.split("@media (prefers-reduced-motion: no-preference)")[0]).not.toMatch(/animation:/);
    expect(css).toContain("animation-play-state: paused");
    expect(css).toContain("mq-loop-rtl");
  });
});

describe("page-header", () => {
  it("has one h1, the breadcrumb home link and the current page", () => {
    const html = draw(pageHeader(), "ar", PAGE_HEAD).html;
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toMatch(/ph__crumbs[\s\S]*الرئيسية[\s\S]*Shop[\s\S]*aria-current="page"[^>]*>All products/);
    expect(draw(pageHeader(), "en", { ...PAGE_HEAD, show_crumbs: false }).html).not.toContain("ph__crumbs");
  });

  it("takes the title, photo and count from a picked category, never a typed count", () => {
    const picked = draw(pageHeader(), "en", { layout: "count", collection: "c1", title: "", count_word: "products" }).html;
    expect(picked).toMatch(/<h1 class="ph__title">[^<]+<\/h1>/);
    expect(picked).toContain("ph__big-num");
    const typed = draw(pageHeader(), "en", { ...PAGE_HEAD, layout: "count" }).html;
    expect(typed).not.toContain("ph__big");
    expect(draw(pageHeader(), "en", { ...PAGE_HEAD, layout: "toolbar" }, CHIPS).html).not.toContain("ph__count");
  });

  it("draws the photo only in the panel and image layouts", () => {
    expect(draw(pageHeader(), "en", { ...PAGE_HEAD, layout: "panel" }).html).toContain("ph__circle");
    expect(draw(pageHeader(), "en", { ...PAGE_HEAD, layout: "image" }).html).toContain("ph__img");
    expect(draw(pageHeader(), "en", PAGE_HEAD).html).not.toContain("ph__img");
  });

  it("shows the store's products and categories only where the layout asks, and skips an unlinked chip", () => {
    expect(draw(pageHeader(), "en", { ...PAGE_HEAD, layout: "split" }).html).toContain("ph__products");
    expect(draw(pageHeader(), "en", { ...PAGE_HEAD, layout: "centered" }).html).toContain("ph__tabs");
    expect(draw(pageHeader(), "en", PAGE_HEAD).html).not.toMatch(/ph__(products|tabs)/);
    const chips = draw(pageHeader(), "en", { ...PAGE_HEAD, layout: "chips" }, [...CHIPS, { type: "chip", settings: { label: "Nowhere", link: "" } }]).html;
    expect(chips.match(/class="ph__chip[ "]/g)).toHaveLength(2);
    expect(chips).toContain("ph__chip--img");
  });
});
