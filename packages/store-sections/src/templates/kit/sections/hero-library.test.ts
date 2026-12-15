/**
 * The hero kit sections of the Liquid library (F-146f): every `select`
 * option draws its own class, an empty section draws nothing broken, the
 * slideshow follows the carousel contract, and the mosaic sells the
 * featured product through the code actions only.
 */
import { describe, expect, it } from "vitest";
import { isCodeCarouselAttr } from "../../../code/code-actions";
import { MAX_CODE_CSS_BYTES } from "../../../code/code-node";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { splitSectionFile } from "../../../code/section-file";
import { composeSection, kitSections, type KitBlock, type KitSection } from "../index";
import { heroEditorial } from "./hero-editorial";
import { heroFull } from "./hero-full";
import { heroMosaic } from "./hero-mosaic";
import { heroSlideshow } from "./hero-slideshow";
import { heroSplit } from "./hero-split";

const place = kitSections("t");
const IMG = "https://cdn.example.com/a.jpg";
const IMG2 = "https://cdn.example.com/b.jpg";

function draw(section: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, blocks: KitBlock[] = [], empty = false) {
  const node = place("x", section, settings, blocks).componentTree![0]!.children[0]!;
  return drawCode(node.props as never, storeContext(locale, "bare"), empty);
}

const optionsOf = (section: KitSection, id: string): string[] => {
  const def = (section.schema.settings as { id?: string; type: string; options?: { value: string }[] }[]).find((d) => d.id === id)!;
  expect(def.type, id).toBe("select");
  return def.options!.map((o) => o.value);
};

const BASE = { heading: "Spring edit", line: "Soft colours.", button: "Shop now", link: "/products", image: IMG, image_alt: "A shirt" };
const slides = (n: number, extra: Record<string, unknown> = {}): KitBlock[] =>
  Array.from({ length: n }, (_, i) => ({ type: "slide", settings: { image: IMG, image_alt: `Photo ${i + 1}`, heading: `Slide ${i + 1}`, line: "A line.", button: "Shop", link: "/products", ...extra } }));
const tiles = (n: number): KitBlock[] => Array.from({ length: n }, (_, i) => ({ type: "tile", settings: { image: IMG2, image_alt: `Tile ${i + 1}`, caption: `Tile ${i + 1}`, link: "/products" } }));

/** [section, setting, class prefix, settings and blocks that make every option visible] */
const SELECTS: [string, () => KitSection, string, string, Record<string, unknown>, KitBlock[]][] = [
  ["hero-split", heroSplit, "media_side", "hr--media-", BASE, []],
  ["hero-split", heroSplit, "frame", "hr--frame-", BASE, []],
  ["hero-split", heroSplit, "tone", "hr--tone-", BASE, []],
  ["hero-split", heroSplit, "image_shape", "hr--shape-", BASE, []],
  ["hero-split", heroSplit, "eyebrow_style", "hr--eb-", BASE, []],
  ["hero-split", heroSplit, "button2_style", "hr__btn2--", { ...BASE, button2: "Story", link2: "/about" }, []],
  ["hero-full", heroFull, "align", "hr--align-", BASE, []],
  ["hero-full", heroFull, "height", "hr--h-", BASE, []],
  ["hero-full", heroFull, "frame", "hr--frame-", BASE, []],
  ["hero-full", heroFull, "tone", "hr--tone-", BASE, []],
  ["hero-editorial", heroEditorial, "layout", "hr--", BASE, []],
  ["hero-editorial", heroEditorial, "tone", "hr--tone-", BASE, []],
  ["hero-slideshow", heroSlideshow, "style", "hs--", {}, slides(2)],
  ["hero-slideshow", heroSlideshow, "height", "hs--h-", {}, slides(2)],
  ["hero-slideshow", heroSlideshow, "controls", "hs--c-", {}, slides(2)],
  ["hero-slideshow", heroSlideshow, "button_shape", "hs--btn-", {}, slides(2)],
  ["hero-mosaic", heroMosaic, "layout", "hm--", BASE, tiles(2)],
];

describe.each(SELECTS)("%s %s", (_name, make, id, prefix, settings, blocks) => {
  it.each(["ar", "en"] as const)("draws a class for every option in %s", (locale) => {
    for (const value of optionsOf(make(), id)) {
      const { html, cssIssues } = draw(make(), locale, { ...settings, [id]: value }, blocks);
      expect(html, `${id}=${value}`).toContain(`${prefix}${value}`);
      expect(cssIssues, `${id}=${value}`).toEqual([]);
      expect(html).not.toMatch(/<script/i);
      expect(html).not.toMatch(/<img[^>]*src=""/);
      expect(html).not.toMatch(/<h[12][^>]*>\s*<\/h[12]>/);
    }
  });
});

const ALL: [string, () => KitSection][] = [
  ["hero-split", heroSplit],
  ["hero-full", heroFull],
  ["hero-editorial", heroEditorial],
  ["hero-slideshow", heroSlideshow],
  ["hero-mosaic", heroMosaic],
];

/** Every text, link and photo setting of a section cleared. */
const cleared = (section: KitSection): Record<string, unknown> =>
  Object.fromEntries(
    (section.schema.settings as { id?: string; type: string }[])
      .filter((d) => d.id && ["text", "textarea", "url", "image_picker", "video_url", "datetime"].includes(d.type))
      .map((d) => [d.id!, ""]),
  );

describe.each(ALL)("%s", (_name, make) => {
  it("composes within the limits, with CSS the scoper accepts", () => {
    // The section's own code: the shared style settings (section-style.ts) are capped once in section-style.test.ts.
    const file = composeSection(make(), { sectionStyle: false });
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(Buffer.byteLength(splitSectionFile(file).css, "utf8")).toBeLessThan(MAX_CODE_CSS_BYTES * 0.75);
  });

  it.each(["ar", "en"] as const)("draws nothing at all with every setting cleared and no blocks, in %s", (locale) => {
    expect(draw(make(), locale, cleared(make()), [], true).html.trim()).toBe("");
  });

  it("uses logical properties only, and capitals or letter-spacing only for English", () => {
    const css = make().css;
    expect(css).not.toMatch(/(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|(?<![\w-])width:|(?<![\w-])height:/);
    for (const rule of css.match(/[^{}]*\{[^{}]*(text-transform|letter-spacing: 0\.)[^{}]*\}/g) ?? []) expect(rule).toMatch(/\[dir="ltr"\]/);
  });

  it("honours reduced motion", () => {
    expect(make().css).toContain("prefers-reduced-motion");
  });
});

describe("the hero parts every hero shares", () => {
  it("draws the eyebrow and a second button only when set, and the lone first button bare (theme markup unchanged)", () => {
    const one = draw(heroSplit(), "en", BASE).html;
    expect(one).not.toContain("hr__actions");
    expect(one).not.toContain("hr__eyebrow");
    expect(one).toContain('<a class="button hr__btn" href="/en/products" data-setting="button">Shop now</a>');
    const two = draw(heroSplit(), "en", { ...BASE, eyebrow: "New", button2: "Our story", link2: "/about", button2_style: "outline" }).html;
    expect(two).toContain('<p class="hr__eyebrow" data-setting="eyebrow">New</p>');
    expect(two).toMatch(/<div class="hr__actions"><a class="button hr__btn"[^>]*>Shop now<\/a><a class="hr__btn2 hr__btn2--outline" href="\/en\/about" data-setting="button2">Our story<\/a><\/div>/);
    expect(draw(heroSplit(), "en", { ...BASE, button2: "Our story", link2: "" }).html).not.toContain("hr__btn2");
  });
});

describe("hero-split", () => {
  it("draws highlight tiles, skipping one with no value, and the photo tag only with a title", () => {
    const blocks = [{ type: "highlight", settings: { value: "Cotton", label: "Material" } }, { type: "highlight", settings: { value: "", label: "Empty" } }];
    const html = draw(heroSplit(), "en", { ...BASE, tag_kicker: "New", tag_title: "Just in", accent_shape: true }, blocks).html;
    expect(html.match(/class="hr__fact"/g)).toHaveLength(1);
    expect(html).toContain('<b data-setting="highlight-1.value">Cotton</b><span data-setting="highlight-1.label">Material</span>');
    expect(html).not.toContain("Empty");
    expect(html).toContain('<span class="hr__tag-title" data-setting="tag_title">Just in</span>');
    expect(html).toContain("hr--accent");
    expect(draw(heroSplit(), "en", { ...BASE, tag_kicker: "New" }).html).not.toContain("hr__tag");
  });
});

describe("hero-full", () => {
  it("draws the photo as the poster while the video is empty, and the video element when set", () => {
    const poster = draw(heroFull(), "en", { ...BASE, media: "video" }).html;
    expect(poster).toContain(`src="${IMG}"`);
    const video = draw(heroFull(), "en", { ...BASE, media: "video", video: "https://cdn.example.com/v.mp4" }).html;
    expect(video).toContain("v.mp4");
    expect(video).not.toContain('class="hr__img"');
  });

  it("draws the countdown strip only with a title or an end date, and its button only with text and link", () => {
    expect(draw(heroFull(), "en", { ...BASE, strip_line: "Soon", strip_button: "See", strip_link: "/products" }).html).not.toContain("hr-strip");
    const strip = draw(heroFull(), "en", { ...BASE, strip_title: "The next drop", strip_button: "See", strip_link: "/products" }).html;
    expect(strip).toContain('<p class="hr-strip__title" data-setting="strip_title">The next drop</p>');
    expect(strip).toContain('class="button hr-strip__btn"');
    expect(draw(heroFull(), "en", { ...BASE, strip_ends: "2099-01-01T00:00:00Z" }).html).toContain('data-countdown-ends="2099-01-01T00:00:00Z"');
  });

  it.each(["ar", "en"] as const)("draws the store's search box under the heading, with no photo, on an empty store in %s", (locale) => {
    const { html } = draw(heroFull(), locale, { heading: "Looking for something?", line: "", image: "", search: true, search_placeholder: "Type a product name", tone: "shelf", height: "auto" }, [], true);
    expect(html).toContain("hr--noimg");
    expect(html).toContain("hr__search");
    expect(html).toContain("Type a product name");
    expect(html).toContain('role="search"');
  });

  it("draws a working search form where the host has no search of its own (template and library previews)", () => {
    const node = place("x", heroFull(), { heading: "Looking for something?", line: "", image: "", search: true, search_placeholder: "Type a product name", tone: "shelf", height: "auto" }).componentTree![0]!.children[0]!;
    const { renderSearch: _host, ...preview } = storeContext("en", "bare");
    const { html, css, cssIssues } = drawCode(node.props as never, preview as typeof preview & { renderSearch: undefined }, true);
    expect(html).toMatch(/<form role="search"[^>]*action="\/products" method="get"><button type="submit"/);
    expect(html).toContain('placeholder="Type a product name"');
    // That form is itself the box (no inner row), so the pill reaches it too.
    expect(cssIssues).toEqual([]);
    expect(css).toMatch(/\.hr__search form\[action\][^{]*\{[^}]*border-radius: ?999px/);
  });
});

describe("hero-editorial", () => {
  it("writes the inline headline with spaces between its parts and the chips that have a link", () => {
    const html = draw(heroEditorial(), "en", { ...BASE, layout: "inline", heading: "Everything", heading_mid: "every day,", heading_end: "in one place.", image_2: IMG2, meta: "Hand-picked" }, [
      { type: "chip", settings: { label: "New in", link: "/products" } },
      { type: "chip", settings: { label: "No link", link: "" } },
    ]).html;
    expect(html).toMatch(/<h1 class="hr__type" data-setting="heading">Everything <span class="hr__cap"><img [^>]*><\/span> <span data-setting="heading_mid">every day,<\/span> <span class="hr__cap"><img [^>]*><\/span> <span class="hr__end" data-setting="heading_end">in one place.<\/span><\/h1>/);
    expect(html).toContain('<a class="hr__chip" href="/en/products" data-setting="chip-1.label">New in</a>');
    expect(html).not.toContain("No link");
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("draws the poster sticker only with its big word", () => {
    const html = draw(heroEditorial(), "en", { ...BASE, layout: "poster", sticker_top: "The", sticker_big: "NEW" }).html;
    expect(html).toContain("hr__sticker");
    expect(html).toContain('<b data-setting="sticker_big">NEW</b>');
    expect(draw(heroEditorial(), "en", { ...BASE, layout: "poster", sticker_top: "The" }).html).not.toContain("hr__sticker");
  });
});

describe("hero-slideshow", () => {
  it("follows the carousel contract, with an h1 on the first slide only", () => {
    const { html } = draw(heroSlideshow(), "en", { interval: 5, autoplay: true }, slides(3));
    expect(html).toContain('data-interval="5000"');
    expect(html).toContain('data-autoplay="1"');
    for (const [, name, value] of html.matchAll(/ (data-carousel[\w-]*|data-interval|data-autoplay)(?:="([^"]*)")?/g)) expect(isCodeCarouselAttr(name!, value ?? ""), `${name}=${value}`).toBe(true);
    expect(html.match(/data-carousel-slide/g)).toHaveLength(3);
    expect(html.match(/data-carousel-dot=/g)).toHaveLength(3);
    expect(html).toMatch(/<h1 class="hs__title"[^>]*>Slide 1<\/h1>/);
    expect(html).toMatch(/<h2 class="hs__title"[^>]*>Slide 2<\/h2>/);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/loading="eager"/g)).toHaveLength(1);
    expect(draw(heroSlideshow(), "en", { autoplay: false }, slides(2)).html).toContain('data-autoplay="0"');
  });

  it("draws no controls for one slide, skips an empty slide and numbers the rest", () => {
    const one = draw(heroSlideshow(), "en", {}, [...slides(1), { type: "slide", settings: { image: "", heading: "" } }]).html;
    expect(one.match(/data-carousel-slide/g)).toHaveLength(1);
    expect(one).not.toContain("data-carousel-bar");
    const numbered = draw(heroSlideshow(), "en", { numbers: true }, slides(2)).html;
    expect(numbered).toContain('<span class="hs__num">01 / 02</span>');
  });

  it("shows only photos in image style, each wrapped in its link", () => {
    const html = draw(heroSlideshow(), "en", { style: "image" }, slides(2)).html;
    expect(html).not.toContain("hs__title");
    expect(html.match(/<a class="hs__media" href="\/en\/products">/g)).toHaveLength(2);
  });
});

describe("hero-mosaic", () => {
  it.each(["ar", "en"] as const)("sells the featured product in the word layout through the code actions (%s)", (locale) => {
    const { html } = draw(heroMosaic(), locale, { layout: "word", word: "NEW", add: "Order now" });
    expect(html).toContain('aria-hidden="true" data-setting="word">NEW</span>');
    expect(html).toMatch(/<h1 class="hm__name">/);
    expect(html).toMatch(/data-tl-action="add-to-cart" data-tl-product="[\w-]+"|class="button hm__btn" href=/);
  });

  it("keeps the big word in view: in the stage's flow, stacked above the photo with no overlap", () => {
    const css = heroMosaic().css;
    /** Every declaration written for exactly this selector, in any media query. */
    const rules = (selector: string) => [...css.matchAll(new RegExp(`(?:^|[}\\s])${selector.replace(/[.]/g, "\\.")} \\{([^}]*)\\}`, "g"))].map((m) => m[1]!).join(";");
    const word = rules(".hm__word");
    // An absolutely placed word sat behind the photo (z-index 1) and only its empty top band showed.
    expect(word).not.toMatch(/position:\s*absolute/);
    expect(word).toMatch(/position:\s*relative/);
    // Overlapped by a third of its height, the word was still mostly hidden (2026-12-15 card re-shoot: Arabic letters sit low in the line).
    expect(word).toMatch(/margin-block-end:\s*0;/);
    expect(word).not.toMatch(/margin-block-end:\s*-/);
    // Faint, but readable on the shelf colour.
    const opacity = Number(/opacity:\s*([\d.]+)/.exec(word)?.[1]);
    expect(opacity).toBeGreaterThanOrEqual(0.24);
    expect(rules(".hm__frame")).toMatch(/z-index:\s*1/);
    const { html } = draw(heroMosaic(), "ar", { layout: "word", word: "جديد", add: "اطلب الآن" });
    expect(html.indexOf('data-setting="word"')).toBeLessThan(html.indexOf('class="hm__frame"'));
  });

  it("draws nothing in the word layout and no product tile in the bento layout without products", () => {
    expect(draw(heroMosaic(), "en", { layout: "word" }, [], true).html.trim()).toBe("");
    const bento = draw(heroMosaic(), "en", { ...BASE, layout: "bento", note_value: "Clear details" }, [], true).html;
    expect(bento).not.toContain("hm__product");
    expect(bento).toContain("Clear details");
  });

  it("numbers the photos of the ticket and the collage, from 02 after the main photo", () => {
    const ticket = draw(heroMosaic(), "en", { ...BASE, layout: "ticket", numbered: true }, tiles(2)).html;
    expect(ticket).toContain('<span class="hm__no hm__no--big">01</span>');
    expect(ticket).toContain('<span class="hm__no">02</span>');
    expect(ticket).toContain('<span class="hm__no">03</span>');
    expect(ticket).toContain("hm--sides");
    const off = draw(heroMosaic(), "en", { ...BASE, layout: "collage", numbered: false }, tiles(2)).html;
    expect(off).not.toContain("hm__no");
    expect(off).toContain("hm__tile--3");
  });
});
