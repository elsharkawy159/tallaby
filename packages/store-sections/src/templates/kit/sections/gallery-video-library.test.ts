/**
 * The gallery and video kit sections of the Liquid library (F-146f): every
 * `select` option draws its own class, an empty section draws nothing, the
 * slider follows the carousel contract, the shop-the-photo dots are the
 * renderer's product hotspots with real products, and the video sections use
 * the store's own video elements only.
 */
import { describe, expect, it } from "vitest";
import { isCodeCarouselAttr, isCodeMark } from "../../../code/code-actions";
import { MAX_CODE_CSS_BYTES } from "../../../code/code-node";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { splitSectionFile } from "../../../code/section-file";
import { composeSection, kitSections, type KitBlock, type KitSection } from "../index";
import { galleryGrid } from "./gallery-grid";
import { galleryShopLook } from "./gallery-shop-look";
import { gallerySlider } from "./gallery-slider";
import { videoFeature } from "./video-feature";
import { videoGallery } from "./video-gallery";

const place = kitSections("t");
const IMG = "https://cdn.example.com/a.jpg";
const VIDEO = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";

function draw(section: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, blocks: KitBlock[] = [], empty = false) {
  const node = place("x", section, settings, blocks).componentTree![0]!.children[0]!;
  return drawCode(node.props as never, storeContext(locale, empty ? "bare" : "full"), empty);
}

const optionsOf = (section: KitSection, id: string): string[] => {
  const def = (section.schema.settings as { id?: string; type: string; options?: { value: string }[] }[]).find((d) => d.id === id)!;
  expect(def.type, id).toBe("select");
  return def.options!.map((o) => o.value);
};

const photos = (n: number, extra: Record<string, unknown> = {}): KitBlock[] =>
  Array.from({ length: n }, (_, i) => ({ type: "photo", settings: { image: IMG, image_alt: `Photo ${i + 1}`, ...extra } }));
const videos = (n: number, url = VIDEO): KitBlock[] => Array.from({ length: n }, (_, i) => ({ type: "video", settings: { url, title: `Video ${i + 1}`, poster: IMG } }));
const spots = (n: number): KitBlock[] => Array.from({ length: n }, (_, i) => ({ type: "spot", settings: { x: 20 + i * 20, y: 30 + i * 20 } }));

const GRID = { heading: "Our photos", line: "A line.", button: "Follow", link: "https://www.instagram.com/glow", handle: "@glow" };
const LOOK = { image: IMG, image_alt: "A look", heading: "Everything in the photo", button: "Shop all", link: "/products" };
const FEATURE = { heading: "See it", line: "A line.", button: "Shop now", link: "/products", video: VIDEO, poster: IMG };

/** [section, setting, class prefix, settings, blocks] */
const SELECTS: [string, () => KitSection, string, string, Record<string, unknown>, KitBlock[]][] = [
  ["gallery-grid", galleryGrid, "layout", "gg--", GRID, photos(6)],
  ["gallery-grid", galleryGrid, "ratio", "gg--r-", GRID, photos(3)],
  ["gallery-grid", galleryGrid, "gap", "gg--gap-", GRID, photos(3)],
  ["gallery-grid", galleryGrid, "corners", "gg--c-", GRID, photos(3)],
  ["gallery-grid", galleryGrid, "frame", "gg--f-", GRID, photos(3)],
  ["gallery-grid", galleryGrid, "tone", "gg--tone-", GRID, photos(3)],
  ["gallery-grid", galleryGrid, "align", "gg--align-", GRID, photos(3)],
  ["gallery-slider", gallerySlider, "ratio", "gs--r-", { heading: "Lookbook" }, photos(3)],
  ["gallery-slider", gallerySlider, "nav", "gs--nav-", {}, photos(3)],
  ["gallery-slider", gallerySlider, "align", "gs--align-", { heading: "Lookbook" }, photos(2)],
  ["gallery-shop-look", galleryShopLook, "pins", "gl--pins-", LOOK, spots(3)],
  ["gallery-shop-look", galleryShopLook, "list", "gl--list-", LOOK, spots(3)],
  ["gallery-shop-look", galleryShopLook, "photo_side", "gl--side-", LOOK, []],
  ["gallery-shop-look", galleryShopLook, "ratio", "gl--r-", LOOK, []],
  ["gallery-shop-look", galleryShopLook, "tone", "gl--tone-", LOOK, []],
  ["video-feature", videoFeature, "layout", "vf--", FEATURE, [{ type: "point", settings: { text: "Up close" } }, { type: "chapter", settings: { time: "0:00", title: "Intro" } }]],
  ["video-feature", videoFeature, "media_side", "vf--side-", FEATURE, []],
  ["video-feature", videoFeature, "ratio", "vf--r-", FEATURE, []],
  ["video-feature", videoFeature, "tone", "vf--tone-", FEATURE, []],
  ["video-feature", videoFeature, "frame", "vf--frame-", FEATURE, []],
  ["video-feature", videoFeature, "align", "vf--align-", FEATURE, []],
  ["video-feature", videoFeature, "button_style", "vf--btn-", FEATURE, []],
  ["video-gallery", videoGallery, "layout", "vg--", { heading: "Videos" }, videos(3)],
  ["video-gallery", videoGallery, "tone", "vg--tone-", { heading: "Videos" }, videos(2)],
  ["video-gallery", videoGallery, "align", "vg--align-", { heading: "Videos" }, videos(2)],
];

describe.each(SELECTS)("%s %s", (_name, make, id, prefix, settings, blocks) => {
  it.each(["ar", "en"] as const)("draws a class for every option in %s", (locale) => {
    for (const value of optionsOf(make(), id)) {
      const { html, cssIssues } = draw(make(), locale, { ...settings, [id]: value }, blocks);
      expect(html, `${id}=${value}`).toContain(`${prefix}${value}`);
      expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
      expect(cssIssues, `${id}=${value}`).toEqual([]);
      expect(html).not.toMatch(/<script/i);
      expect(html).not.toMatch(/<img[^>]*src=""/);
      expect(html).not.toMatch(/<h[23][^>]*>\s*<\/h[23]>/);
    }
  });
});

const ALL: [string, () => KitSection][] = [
  ["gallery-grid", galleryGrid],
  ["gallery-slider", gallerySlider],
  ["gallery-shop-look", galleryShopLook],
  ["video-feature", videoFeature],
  ["video-gallery", videoGallery],
];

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
    for (const rule of css.match(/[^{}]*\{[^{}]*(text-transform|letter-spacing: 0\.|font-style: italic)[^{}]*\}/g) ?? []) expect(rule).toMatch(/\[dir="ltr"\]/);
  });

  it("honours reduced motion", () => {
    expect(make().css).toContain("prefers-reduced-motion");
  });
});

describe("gallery-grid", () => {
  it("skips a photo with no image, and draws nothing with none", () => {
    const html = draw(galleryGrid(), "en", GRID, [...photos(2), { type: "photo", settings: { image: "", caption: "Gone" } }]).html;
    expect(html.match(/class="gg__item"/g)).toHaveLength(2);
    expect(html).not.toContain("Gone");
    expect(draw(galleryGrid(), "en", GRID, [{ type: "photo", settings: { image: "" } }]).html.trim()).toBe("");
  });

  it("follows the store's own social link when no link is typed, and links the photos to it", () => {
    const html = draw(galleryGrid(), "en", { heading: "Instagram", button: "Follow", network: "instagram" }, photos(2)).html;
    expect(html).toContain('href="https://www.instagram.com/glow"');
    expect(html.match(/class="gg__media" href="https:\/\/www.instagram.com\/glow"/g)).toHaveLength(2);
    // A store with no such link: no button and plain photos.
    const bare = draw(galleryGrid(), "en", { heading: "Instagram", button: "Follow", network: "instagram" }, photos(2), true).html;
    expect(bare).not.toContain("gg__btn");
    expect(bare).toContain('<div class="gg__media">');
  });

  it("draws the strip's pill with the network's name when no handle is typed", () => {
    const html = draw(galleryGrid(), "en", { layout: "strip", heading: "", network: "instagram" }, photos(6)).html;
    expect(html).toContain("gg__pill");
    expect(html).toMatch(/gg__pill[^>]*>.*Instagram/s);
  });

  it("puts the copy on a card after the first photo in the mosaic, and limits the bento to five photos and its tile", () => {
    const mosaic = draw(galleryGrid(), "en", { ...GRID, layout: "mosaic" }, photos(4)).html;
    expect(mosaic).toMatch(/gg__item"><figure[\s\S]*?<\/li><li class="gg__item gg__card">/);
    // The first photo takes two cells, so the last child k ends on cell k + 1 of rows of three: 3n is alone, 3n + 1 leaves one cell.
    expect(galleryGrid().css).toContain(".gg--mosaic .gg__item:last-child:nth-child(3n) { grid-column: 1 / -1; }");
    expect(galleryGrid().css).toContain(".gg--mosaic .gg__item:last-child:nth-child(3n + 4) { grid-column: span 2; }");
    const bento = draw(galleryGrid(), "en", { ...GRID, layout: "bento" }, photos(8)).html;
    expect(bento.match(/<figure class="gg__fig">/g)).toHaveLength(5);
    expect(bento).toContain("gg__tile");
  });

  it("marks captions and photos of each block with the block's id", () => {
    const html = draw(galleryGrid(), "en", GRID, photos(1, { caption: "Up close" })).html;
    expect(html).toMatch(/data-setting="photo-1\.image"/);
    expect(html).toMatch(/data-setting="photo-1\.caption"[^>]*>Up close/);
  });
});

describe("gallery-slider", () => {
  it("follows the carousel contract, with a thumbnail per photo as its dot", () => {
    const { html } = draw(gallerySlider(), "en", { nav: "thumbs", interval: 5, autoplay: true }, photos(3));
    for (const [, name, value] of html.matchAll(/ (data-carousel[\w-]*|data-interval|data-autoplay)(?:="([^"]*)")?/g)) expect(isCodeCarouselAttr(name!, value ?? ""), `${name}=${value}`).toBe(true);
    expect(html).toContain('data-interval="5000"');
    expect(html).toContain('data-autoplay="1"');
    expect(html.match(/data-carousel-slide/g)).toHaveLength(3);
    expect(html.match(/<button[^>]*data-carousel-dot="\d"[^>]*><img/g)).toHaveLength(3);
    expect(html).toContain("data-carousel-play");
    expect(html.match(/loading="eager"/g)).toHaveLength(1);
  });

  it("draws no controls for one photo and no pause button without autoplay", () => {
    expect(draw(gallerySlider(), "en", {}, photos(1)).html).not.toContain("data-carousel-bar");
    expect(draw(gallerySlider(), "en", { autoplay: false }, photos(2)).html).not.toContain("data-carousel-play");
  });
});

describe("gallery-shop-look", () => {
  it.each(["ar", "en"] as const)("draws each dot as the renderer's product hotspot with a real product and the cart action (%s)", (locale) => {
    const { html } = draw(galleryShopLook(), locale, { ...LOOK, pins: "products" }, spots(3));
    for (const [, name, value] of html.matchAll(/ (data-sf-[\w-]+|data-hs-static)(?:="([^"]*)")?/g)) expect(isCodeMark(name!, value ?? ""), `${name}=${value}`).toBe(true);
    expect(html.match(/data-sf-hotspot="product"/g)).toHaveLength(3);
    expect(html.match(/data-sf-hotspot-dot/g)).toHaveLength(3);
    expect(html).toMatch(/data-tl-action="add-to-cart" data-tl-product="[\w-]+"/);
    // The dot controls its own card.
    const [, controls] = /aria-controls="([^"]+)"/.exec(html)!;
    expect(html).toContain(`id="${controls}"`);
    expect(html).toContain('class="gl__photo" dir="ltr"');
  });

  it("numbers the markers and the rows alike, and draws no dot without products", () => {
    const numbers = draw(galleryShopLook(), "en", { ...LOOK, pins: "numbers" }, spots(2)).html;
    expect(numbers.match(/class="gl__pin"/g)).toHaveLength(2);
    expect(numbers).toContain('class="gl__no"');
    expect(numbers).not.toContain("data-sf-hotspot");
    const bare = draw(galleryShopLook(), "en", { ...LOOK, pins: "products" }, spots(2), true).html;
    expect(bare).toContain("gl__photo");
    expect(bare).not.toContain("data-sf-hotspot");
    expect(bare).not.toContain("gl__rows");
  });
});

describe("video-feature", () => {
  it("draws the store's video element with the poster, and nothing on the storefront without a link", () => {
    const { html } = draw(videoFeature(), "en", FEATURE);
    expect(html).toContain("vf__player");
    expect(html).toMatch(/<iframe|srcdoc|youtube/i);
    expect(draw(videoFeature(), "en", { ...FEATURE, video: "" }).html.trim()).toBe("");
  });

  it("draws points in side, chapters in chapters, and real products only when asked", () => {
    const blocks: KitBlock[] = [{ type: "point", settings: { text: "Up close" } }, { type: "chapter", settings: { time: "1:20", title: "Design" } }];
    const side = draw(videoFeature(), "en", { ...FEATURE, layout: "side" }, blocks).html;
    expect(side).toMatch(/data-setting="point-1\.text">Up close/);
    expect(side).not.toContain("vf__chapters");
    const chapters = draw(videoFeature(), "en", { ...FEATURE, layout: "chapters" }, blocks).html;
    expect(chapters).toMatch(/<span class="vf__time" dir="ltr"[^>]*>1:20<\/span>/);
    expect(chapters).not.toContain("vf__points");
    expect(draw(videoFeature(), "en", FEATURE).html).not.toContain("vf__products");
    const shop = draw(videoFeature(), "en", { ...FEATURE, show_products: true }).html;
    expect(shop).toContain("vf__products");
    expect(shop).toMatch(/data-tl-action="add-to-cart"/);
  });
});

describe("video-gallery", () => {
  it("draws a player per video with its title, skips a video with no link, and the playlist element in playlist", () => {
    const grid = draw(videoGallery(), "en", { heading: "Videos" }, [...videos(2), { type: "video", settings: { url: "", title: "No link" } }]).html;
    expect(grid.match(/class="vg__item"/g)).toHaveLength(2);
    expect(grid).not.toContain("No link");
    expect(grid).toMatch(/<h3 class="vg__title" data-setting="video-1\.title">Video 1<\/h3>/);
    expect(draw(videoGallery(), "en", { heading: "Videos" }, videos(2, "")).html.trim()).toBe("");
    const playlist = draw(videoGallery(), "en", { layout: "playlist", heading: "Videos" }, videos(3)).html;
    expect(playlist).toContain("vg__playlist");
    expect(playlist).not.toContain("vg__list");
  });
});
