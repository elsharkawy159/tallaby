/**
 * The image-text and promotions kit sections of the Liquid library (F-146f):
 * every `select` option draws its own class, an empty section draws nothing,
 * a block with nothing to show is skipped, the seller's own figure, code and
 * countdown show only when set, the comparison and note dots use the
 * renderer's marks, and `story` still draws the themes' look by default.
 */
import { describe, expect, it } from "vitest";
import { MAX_CODE_CSS_BYTES } from "../../../code/code-node";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { splitSectionFile } from "../../../code/section-file";
import { composeSection, kitSections, type KitBlock, type KitSection } from "../index";
import { imageRows } from "./image-rows";
import { photoDetail } from "./photo-detail";
import { promoOffer } from "./promo-offer";
import { promoStrip } from "./promo-strip";
import { promoTiles } from "./promo-tiles";
import { story } from "./story";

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

const STORY = { eyebrow: "About", heading: "Our store", text: "One line.", text_2: "Two lines.", button: "Read", link: "/about", image: IMG, image_alt: "Photo" };
const POINTS: KitBlock[] = [{ type: "point", settings: { text: "Clear sizes" } }, { type: "point", settings: { text: "" } }, { type: "point", settings: { text: "Contact us" } }];
const ROWS_HEAD = { eyebrow: "How", heading: "How we work", line: "A line." };
const ITEMS: KitBlock[] = [
  { type: "item", settings: { image: IMG, image_alt: "One", title: "We choose", text: "With care." } },
  { type: "item", settings: { image: IMG2, image_alt: "Two", title: "We check", text: "Every detail." } },
  { type: "item", settings: { title: "", text: "", image: "" } },
  { type: "item", settings: { title: "We help", text: "Any question." } },
];
const DETAIL = { heading: "See it", line: "Drag.", image: IMG, image_alt: "After", image_before: IMG2, image_before_alt: "Before", button: "Shop", link: "/products" };
const NOTES: KitBlock[] = [
  { type: "note", settings: { x: 20, y: 30, title: "Material", text: "Cotton." } },
  { type: "note", settings: { x: 70, y: 80, title: "", text: "" } },
  { type: "note", settings: { x: 60, y: 70, title: "Size", text: "" } },
];
const TILES_HEAD = { heading: "Picks", button: "All", link: "/products" };
const TILES: KitBlock[] = [
  { type: "tile", settings: { image: IMG, image_alt: "A", badge: "New", title: "New in", line: "Fresh.", button: "Shop", link: "/products" } },
  { type: "tile", settings: { image: IMG2, image_alt: "B", title: "Best sellers", link: "/products?sort=popularity" } },
  { type: "tile", settings: { title: "", image: "" } },
];
const OFFER = { eyebrow: "Just in", heading: "New pieces", line: "Browse.", button: "Shop", link: "/products", image: IMG, image_alt: "Photo" };
const MESSAGES: KitBlock[] = [{ type: "message", settings: { text: "New arrivals" } }, { type: "message", settings: { text: "" } }, { type: "message", settings: { text: "Store picks" } }];
const STRIP = { button: "See all", link: "/products" };

const SELECTS: [string, () => KitSection, string, string, Record<string, unknown>, KitBlock[]][] = [
  ["story", story, "layout", "st--", STORY, POINTS],
  ["story", story, "media_side", "st--media-", STORY, POINTS],
  ["story", story, "ratio", "st--r-", STORY, POINTS],
  ["story", story, "tone", "st--tone-", STORY, POINTS],
  ["story", story, "button_style", "st--btn-", STORY, POINTS],
  ["image-rows", imageRows, "layout", "ir--", ROWS_HEAD, ITEMS],
  ["image-rows", imageRows, "first_side", "ir--first-", ROWS_HEAD, ITEMS],
  ["image-rows", imageRows, "ratio", "ir--r-", ROWS_HEAD, ITEMS],
  ["image-rows", imageRows, "tone", "ir--tone-", ROWS_HEAD, ITEMS],
  ["photo-detail", photoDetail, "layout", "pd--", DETAIL, NOTES],
  ["photo-detail", photoDetail, "ratio", "pd--r-", DETAIL, NOTES],
  ["photo-detail", photoDetail, "tone", "pd--tone-", DETAIL, NOTES],
  ["promo-tiles", promoTiles, "layout", "pt--", TILES_HEAD, TILES],
  ["promo-tiles", promoTiles, "image_shape", "pt--shape-", TILES_HEAD, TILES],
  ["promo-offer", promoOffer, "layout", "po--", OFFER, []],
  ["promo-offer", promoOffer, "tone", "po--tone-", OFFER, []],
  ["promo-strip", promoStrip, "layout", "ps--", STRIP, MESSAGES],
  ["promo-strip", promoStrip, "tone", "ps--tone-", STRIP, MESSAGES],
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

const ALL: [string, () => KitSection, string][] = [
  ["story", story, "st"],
  ["image-rows", imageRows, "ir"],
  ["photo-detail", photoDetail, "pd"],
  ["promo-tiles", promoTiles, "pt"],
  ["promo-offer", promoOffer, "po"],
  ["promo-strip", promoStrip, "ps"],
];

const cleared = (section: KitSection): Record<string, unknown> =>
  Object.fromEntries(
    (section.schema.settings as { id?: string; type: string }[])
      .filter((d) => d.id && ["text", "textarea", "url", "image_picker", "datetime"].includes(d.type))
      .map((d) => [d.id!, ""]),
  );

describe.each(ALL)("%s", (_name, make, pre) => {
  it("composes within the limits", () => {
    // The section's own code: the shared style settings (section-style.ts) are capped once in section-style.test.ts.
    const file = composeSection(make(), { sectionStyle: false });
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(Buffer.byteLength(splitSectionFile(file).css, "utf8")).toBeLessThan(MAX_CODE_CSS_BYTES * 0.75);
  });

  it.each(["ar", "en"] as const)("draws nothing with every setting cleared and no blocks, in %s", (locale) => {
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

describe("story", () => {
  it("keeps the themes' look by default: photo side from the option, split, portrait, solid button", () => {
    const html = draw(story({ mediaSide: "end" }), "en", STORY).html;
    expect(html).toContain('class="st st--media-end st--split st--r-portrait st--tone-page st--btn-solid"');
    expect(html).toContain('<a class="button st__btn" href="/en/about" data-setting="button">Read</a>');
    expect(story().css).toMatch(/\.st--media-end:not\(\.st--noimg\) \.st__media \{ order: 1; \}/);
  });

  it("entries of any side share one file", () => {
    expect(composeSection(story({ mediaSide: "end" }))).not.toBe(composeSection(story()));
    expect(composeSection(story({ mediaSide: "start" }))).toBe(composeSection(story()));
  });

  it("draws the second paragraph and the ticked points, skipping an empty one", () => {
    const html = draw(story(), "en", STORY, POINTS).html;
    expect(html).toContain('data-setting="text_2">Two lines.</p>');
    expect(html.match(/class="st__point"/g)).toHaveLength(2);
    expect(html).toContain('data-setting="point-3.text"');
  });

  it("draws the link style with an arrow", () => {
    const html = draw(story(), "ar", { ...STORY, button_style: "link" }).html;
    expect(html).toMatch(/<a class="st__link" href="\/about"><span data-setting="button">Read<\/span><svg class="st__arrow"/);
    expect(html).not.toContain("st__btn");
  });
});

describe("image-rows", () => {
  it("skips an empty item and numbers the others in the page's digits", () => {
    const en = draw(imageRows(), "en", { ...ROWS_HEAD, layout: "rows", marker: "number" }, ITEMS).html;
    expect(en.match(/class="ir__item"/g)).toHaveLength(3);
    expect(en).toMatch(/ir__no">01<[\s\S]*ir__no">02<[\s\S]*ir__no">03</);
    expect(draw(imageRows(), "ar", { ...ROWS_HEAD, marker: "number" }, ITEMS).html).toContain('ir__no">٠١<');
    expect(draw(imageRows(), "en", { ...ROWS_HEAD, marker: "step" }, ITEMS).html).toContain('ir__step">Step 2<');
  });

  it("marks the steps for the renderer, with one photo per step in the column", () => {
    const html = draw(imageRows(), "en", { ...ROWS_HEAD, layout: "steps" }, ITEMS).html;
    expect(html).toContain('data-sf-steps="3"');
    expect(html.match(/data-sf-step-item="\d"/g)).toEqual(['data-sf-step-item="0"', 'data-sf-step-item="1"', 'data-sf-step-item="2"']);
    expect(html.match(/data-sf-step-media="\d"/g)).toHaveLength(3);
    expect(html.match(/data-sf-step-own/g)).toHaveLength(2);
    expect(html).toContain('data-sf-scroll="progress"');
  });

  it("draws one step as a plain list, with no steps marks", () => {
    const html = draw(imageRows(), "en", { layout: "steps" }, ITEMS.slice(0, 1)).html;
    expect(html).toContain("ir__item");
    expect(html).not.toMatch(/data-sf-step/);
  });

  it("draws nothing with a heading but no items", () => {
    expect(draw(imageRows(), "en", ROWS_HEAD, []).html.trim()).toBe("");
  });
});

describe("photo-detail", () => {
  it("draws the comparison with the renderer's marks and the start position", () => {
    const html = draw(photoDetail(), "en", { ...DETAIL, layout: "compare", start: 40, fade_before: true }).html;
    expect(html).toMatch(/data-sf-ba="" style="--sf-ba: 40%"|data-sf-ba style="--sf-ba: 40%"/);
    expect(html).toContain('data-sf-ba-layer="after"');
    expect(html).toContain('data-sf-ba-layer="before"');
    expect(html).toContain("data-sf-ba-handle");
    expect(html).toContain("pd__before--fade");
    expect(html).toContain('data-setting="label_before">Before');
  });

  it("draws one photo alone when the before photo is missing", () => {
    const html = draw(photoDetail(), "en", { ...DETAIL, image_before: "", layout: "compare" }).html;
    expect(html).not.toContain("data-sf-ba");
    expect(html).toContain('data-setting="image"');
  });

  it("draws a note dot per note with words, above the dot in the photo's lower half", () => {
    const html = draw(photoDetail(), "en", { ...DETAIL, layout: "notes" }, NOTES).html;
    expect(html.match(/data-sf-hotspot="text"/g)).toHaveLength(2);
    expect(html).toContain("--x: 20%; --y: 30%");
    expect(html.match(/pd__pop--above/g)).toHaveLength(1);
    expect(html).toContain('data-setting="note-1.title">Material');
  });
});

describe("promo-tiles", () => {
  it("skips an empty tile and colours the cards in turn", () => {
    const html = draw(promoTiles(), "en", { ...TILES_HEAD, layout: "cards" }, TILES).html;
    expect(html.match(/class="pt__item[ "]/g)).toHaveLength(2);
    expect(html).toContain("pt__item--odd");
    expect(html).toContain("pt__item--even");
    expect(html).toContain("pt--n2");
  });

  it("makes a bento tile one link, with no button inside it", () => {
    const html = draw(promoTiles(), "en", { layout: "bento" }, TILES).html;
    expect(html).toMatch(/<a class="pt__tile" href="\/en\/products">/);
    expect(html).not.toContain("pt__btn");
  });

  it("draws nothing with a heading but no tiles", () => {
    expect(draw(promoTiles(), "en", TILES_HEAD, []).html.trim()).toBe("");
  });
});

describe("promo-offer", () => {
  it("shows the seller's own figure and code only when set", () => {
    const bare = draw(promoOffer(), "en", { ...OFFER, layout: "figure" }).html;
    expect(bare).not.toContain("po__value");
    expect(bare).not.toContain("po__code");
    const own = draw(promoOffer(), "en", { ...OFFER, layout: "figure", value: "20%", code: "HELLO" }).html;
    expect(own).toContain('data-setting="value">20%');
    expect(own).toContain('data-setting="code">HELLO');
  });

  it("draws a tag mark on the ticket's stub when there is no figure", () => {
    const html = draw(promoOffer(), "en", { ...OFFER, layout: "ticket" }).html;
    expect(html).toContain("po__mark");
    expect(html).not.toContain("po__value");
  });

  it("draws the countdown only with a date", () => {
    expect(draw(promoOffer(), "en", { ...OFFER, layout: "banner" }).html).not.toMatch(/countdown/i);
    const future = new Date(Date.now() + 864e5 * 5).toISOString();
    expect(draw(promoOffer(), "en", { ...OFFER, layout: "banner", ends_at: future }).html).toMatch(/countdown/i);
  });
});

describe("promo-strip", () => {
  it("skips an empty message and shows the code only when set", () => {
    const html = draw(promoStrip(), "en", { ...STRIP, layout: "band" }, MESSAGES).html;
    expect(html.match(/class="ps__message"/g)).toHaveLength(2);
    expect(html).not.toContain("ps__code");
    expect(draw(promoStrip(), "en", { layout: "band", code: "HELLO" }, MESSAGES).html).toContain('data-setting="code">HELLO');
  });

  it("draws the pill's icon, and none with `none`", () => {
    expect(draw(promoStrip(), "en", { ...STRIP, layout: "pill", icon: "truck" }, MESSAGES).html).toContain("ps__icon");
    expect(draw(promoStrip(), "en", { ...STRIP, layout: "pill", icon: "none" }, MESSAGES).html).not.toContain("ps__icon");
  });
});
