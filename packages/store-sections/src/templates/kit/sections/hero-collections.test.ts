import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { composeSection, kitSections, type KitSection } from "../index";
import { collectionGrid } from "./collection-grid";
import { collectionRail } from "./collection-rail";
import { heroEditorial } from "./hero-editorial";
import { contrastRatio } from "../../../core/palette";
import { heroFull, SCRIM_BOTTOM_ALPHA, SCRIM_MIN_ALPHA } from "./hero-full";
import { heroSplit } from "./hero-split";

const place = kitSections("t");
const LONG_AR = "مجموعة الأصالة الفاخرة للأزياء والمنسوجات والهدايا اليدوية المصنوعة بعناية من قلب القاهرة القديمة العريقة";
const FULL = {
  heading: "Spring edit", line: "Soft colours, easy cuts.", button: "Shop now", link: "/products",
  image: "https://cdn.example.com/hero.jpg", image_tall: "https://cdn.example.com/hero-tall.jpg", image_alt: "A folded shirt",
};
const EMPTY = { heading: "", line: "", button: "", link: "", image: "", image_tall: "", image_alt: "" };

function draw(section: KitSection, locale: "ar" | "en", settings: Record<string, string> = {}, empty = false) {
  const node = place("x", section, settings).componentTree![0]!.children[0]!;
  return drawCode(node.props as never, storeContext(locale, "bare"), empty);
}
// The section's own code: the shared style settings (section-style.ts) are capped once in section-style.test.ts.
const kb = (section: KitSection) => Buffer.byteLength(composeSection(section, { sectionStyle: false }), "utf8") / 1024;

const HEROES: [string, () => KitSection, string][] = [
  ["hero-split (media end)", () => heroSplit(), "hr--split"],
  ["hero-split (media start)", () => heroSplit({ mediaSide: "start" }), "hr--split"],
  ["hero-full", () => heroFull(), "hr--full"],
  ["hero-editorial", () => heroEditorial(), "hr--editorial"],
  ["hero-editorial (media beside)", () => heroEditorial({ media: "beside" }), "hr--beside"],
];

describe.each(HEROES)("%s", (_name, make, cls) => {
  it("is well under 24 KB composed", () => expect(kb(make())).toBeLessThan(24));

  it.each(["ar", "en"] as const)("shows every part when all are set in %s", (locale) => {
    const { html, cssIssues } = draw(make(), locale, FULL);
    expect(html).toContain(cls);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).toMatch(/<h1[^>]*>Spring edit<\/h1>/);
    expect(html).toContain("Soft colours, easy cuts.");
    expect(html).toContain(`<a class="button hr__btn" href="${locale === "ar" ? "" : "/en"}/products" data-setting="button">Shop now</a>`);
    expect(html).toContain('src="https://cdn.example.com/hero.jpg"');
    expect(html).toContain('alt="A folded shirt"');
    expect(html).toContain('loading="eager"');
    expect(html).not.toContain('loading="lazy"');
    // The phone crop is its own <img> (the host resizes only <img>, never a <source>): each photo is drawn
    // 1px wide where it is hidden, so a device fetches only the smallest copy of the other crop.
    expect(html).not.toContain("<source");
    expect(html).toMatch(/<img class="hr__img hr__img--wide" data-setting="image" src="https:\/\/cdn\.example\.com\/hero\.jpg"[^>]* sizes="\(max-width: 699px\) 1px, /);
    expect(html).toMatch(/<img class="hr__img hr__img--tall" data-setting="image_tall" src="https:\/\/cdn\.example\.com\/hero-tall\.jpg"[^>]* sizes="\(min-width: 700px\) 1px, \d+vw"/);
    expect(html.match(/alt="A folded shirt"/g)).toHaveLength(2);
    expect(cssIssues).toEqual([]);
  });

  it("holds no <source> in its file, and every photo says how wide it is (testLiquidTemplate's resize rule)", () => {
    const { markup, css } = make();
    expect(markup).not.toContain("<source");
    for (const [img] of markup.matchAll(/<img\b[^>]*>/g)) expect(img).toMatch(/ sizes="/);
    expect(css).toMatch(/\.hr__img--tall \{[^}]*display: none/);
    expect(css).toMatch(/@media \(max-width: 699px\) \{[^@]*\.hr__img--wide \{[^}]*display: none/);
  });

  it("uses the bilingual defaults when nothing is set (no button until a link is chosen)", () => {
    expect(draw(make(), "ar").html).toContain("اكتشف مجموعتنا الجديدة");
    expect(draw(make(), "ar").html).not.toContain("hr__btn");
    expect(draw(make(), "en").html).toContain("Discover the new collection");
    expect(draw(make(), "en").html).not.toContain("hr__btn");
  });

  it("draws nothing at all when every setting is cleared", () => {
    const { html } = draw(make(), "en", EMPTY);
    expect(html.trim()).toBe("");
  });

  it("drops the button when its link or text is empty, and the image when none is set", () => {
    const noLink = draw(make(), "en", { ...FULL, link: "" }).html;
    expect(noLink).not.toContain("hr__btn");
    expect(noLink).not.toMatch(/<a [^>]*href=""/);
    const noText = draw(make(), "en", { ...FULL, button: "" }).html;
    expect(noText).not.toContain("hr__btn");
    const noImage = draw(make(), "en", { ...FULL, image: "", image_tall: "" }).html;
    expect(noImage).not.toContain("<img");
    expect(noImage).not.toContain("<picture");
    expect(noImage).toContain("hr--noimg");
    expect(noImage).toContain("Spring edit");
  });

  it("drops the heading and the line on their own without stray tags", () => {
    const noHeading = draw(make(), "en", { ...FULL, heading: "" }).html;
    expect(noHeading).not.toContain("<h1");
    expect(noHeading).toContain("Soft colours");
    const onlyImage = draw(make(), "en", { ...EMPTY, image: FULL.image }).html;
    expect(onlyImage).toContain("<img");
    expect(onlyImage).not.toMatch(/<(h1|p|a)[ >]/);
  });

  it("serves one image when there is no phone crop", () => {
    const html = draw(make(), "en", { ...FULL, image_tall: "" }).html;
    expect(html).not.toContain("<source");
    expect(html.match(/<img/g)).toHaveLength(1);
    expect(html).toContain("hero.jpg");
    const tallOnly = draw(make(), "en", { ...FULL, image: "" }).html;
    expect(tallOnly).not.toContain("<source");
    expect(tallOnly.match(/<img/g)).toHaveLength(1);
    expect(tallOnly).toContain('src="https://cdn.example.com/hero-tall.jpg"');
  });

  it("keeps a long Arabic heading in a wrapping heading element", () => {
    expect(LONG_AR.length).toBeGreaterThan(80);
    const { html } = draw(make(), "ar", { ...FULL, heading: LONG_AR, line: LONG_AR });
    expect(html).toContain(`<h1 class="hr__title" data-setting="heading">${LONG_AR}</h1>`);
    expect(html).toContain(`<p class="hr__line" data-setting="line">${LONG_AR}</p>`);
  });
});

it("puts the split photo on the chosen side: a setting, whose default the old build option still sets", () => {
  expect(draw(heroSplit(), "en", FULL).html).toContain("hr--media-end");
  expect(draw(heroSplit({ mediaSide: "start" }), "en", FULL).html).toContain("hr--media-start");
  expect(draw(heroSplit(), "en", { ...FULL, media_side: "start" }).html).toContain("hr--media-start");
  // One file for both sides but the default.
  expect(heroSplit({ mediaSide: "start" }).markup).toBe(heroSplit().markup);
  expect(heroSplit({ mediaSide: "start" }).css).toBe(heroSplit().css);
});

it("gives the hero full a scrim over the photo and no letter-spacing on Arabic editorial type", () => {
  expect(heroFull().css).toContain("linear-gradient");
  expect(heroEditorial().css).toMatch(/\[dir="rtl"\] \.hr__title \{[^}]*letter-spacing: 0/);
});

const COLLECTIONS: [string, () => KitSection, string][] = [
  ["collection-grid (3)", () => collectionGrid(), "cg"],
  ["collection-grid (4)", () => collectionGrid({ columns: 4 }), "cg"],
  ["collection-rail", () => collectionRail(), "cg"], // the grid with `layout: rail` since F-146f
];

describe.each(COLLECTIONS)("%s", (_name, make, pre) => {
  it("is well under 24 KB composed", () => expect(kb(make())).toBeLessThan(24));

  it.each(["ar", "en"] as const)("lists the store's categories with heading and view-all in %s", (locale) => {
    const { html, cssIssues } = draw(make(), locale, { heading: "Shop", line: "Pick a shelf", button: "All", link: "/products" });
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).toMatch(new RegExp(`<h2 class="${pre}__title" data-setting="heading">Shop</h2>`));
    expect(html).toContain("Pick a shelf");
    expect(html).toContain(`<a class="link ${pre}__all" href="${locale === "ar" ? "" : "/en"}/products" data-setting="button">All</a>`);
    expect(html.match(new RegExp(`class="${pre}__tile"`, "g"))!.length).toBeGreaterThan(0);
    expect(html).not.toMatch(/<a [^>]*href=""/);
    expect(cssIssues).toEqual([]);
  });

  it("uses bilingual defaults", () => {
    expect(draw(make(), "ar").html).toContain("تسوّق حسب القسم");
    expect(draw(make(), "en").html).toContain("Shop by category");
  });

  it("draws nothing for a store with 0 categories", () => {
    expect(draw(make(), "en", {}, true).html.trim()).toBe("");
    expect(draw(make(), "ar", {}, true).html.trim()).toBe("");
  });

  it("hides an empty heading, line and view-all cleanly but keeps the tiles", () => {
    const { html } = draw(make(), "en", { heading: "", line: "", button: "", link: "" });
    expect(html).not.toContain("<h2");
    expect(html).not.toContain(`${pre}__head`);
    expect(html).not.toContain(`${pre}__line`);
    expect(html).not.toContain(`${pre}__all`);
    expect(html).toContain(`${pre}__tile`);
  });

  it("hides view-all when the link is missing", () => {
    expect(draw(make(), "en", { button: "All", link: "" }).html).not.toContain(`${pre}__all`);
  });

  it("only prints an <img> for a category that has an image, always lazy", () => {
    const { html } = draw(make(), "en");
    const tiles = html.split(`class="${pre}__tile"`).slice(1);
    for (const tile of tiles) {
      const frame = tile.split(`${pre}__name`)[0]!;
      if (frame.includes("<img")) expect(frame).toContain('loading="lazy"');
    }
    expect(html).not.toMatch(/<img[^>]*src=""/);
  });
});

it("sets the editorial photo beside the words on a computer only when asked (a setting; the old option sets its default)", () => {
  expect(draw(heroEditorial(), "en", FULL).html).toContain("hr--editorial hr--below");
  expect(draw(heroEditorial(), "en", FULL).html).not.toContain("hr--beside");
  expect(draw(heroEditorial({ media: "beside" }), "en", FULL).html).toContain("hr--editorial hr--beside");
  expect(draw(heroEditorial(), "en", { ...FULL, layout: "beside" }).html).toContain("hr--editorial hr--beside");
  expect(heroEditorial({ media: "beside" }).markup).toBe(heroEditorial().markup);
  const beside = heroEditorial({ media: "beside" });
  // The photo spans every row at the end; the words are centred in the rows beside it.
  expect(beside.css).toMatch(/\.hr--beside \.hr__media \{[^}]*grid-row: 1 \/ -1;/);
  expect(beside.css).toMatch(/\.hr--beside \.hr__inner \{[^}]*grid-template-rows: minmax\(0, 1fr\) auto auto minmax\(0, 1fr\);/);
});

// Columns are a setting since F-146f: the class picks the rules, one stylesheet for all.
it("never leaves an orphan tile in a 4-across grid: 2 across, then 4", () => {
  const css = collectionGrid().css;
  expect(css).not.toMatch(/\.cg--cols-4 \.cg__list[^{]*\{ grid-template-columns: repeat\(3/);
  expect(css).toMatch(/\(min-width: 700px\) \{ \.cg--grid\.cg--cols-3 \.cg__list[^{]*\{ grid-template-columns: repeat\(3/);
});

it("makes the grid 4 across only when asked and the rail snap-scrolls", () => {
  expect(draw(collectionGrid(), "en").html).toContain("cg--cols-3");
  expect(draw(collectionGrid({ columns: 4 }), "en").html).toContain("cg--cols-4");
  expect(collectionGrid().css).toMatch(/\(min-width: 1000px\) \{ \.cg--grid\.cg--cols-4 \.cg__list[^{]*\{ grid-template-columns: repeat\(4/);
  expect(collectionGrid().css).toContain(".cg__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));");
  expect(collectionRail().css).toContain("scroll-snap-type: x mandatory");
  expect(draw(collectionRail(), "en").html).toContain("cg--rail");
});

it("uses only logical properties for position and spacing", () => {
  const css = [heroSplit(), heroFull(), heroEditorial(), collectionGrid(), collectionRail()].map((s) => s.css).join("\n");
  expect(css).not.toMatch(/(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|(?<![\w-])width:|(?<![\w-])height:/);
});

it("keeps white hero text at 4.5:1 over the lightest possible photo, under the weakest scrim alpha", () => {
  const blend = (alpha: number) => "#" + [10, 8, 6].map((c) => Math.round(255 * (1 - alpha) + c * alpha).toString(16).padStart(2, "0")).join("");
  expect(contrastRatio("#ffffff", blend(SCRIM_MIN_ALPHA))).toBeGreaterThanOrEqual(4.5);
  expect(SCRIM_BOTTOM_ALPHA).toBeGreaterThanOrEqual(SCRIM_MIN_ALPHA);
  const css = heroFull().css;
  expect(css).toContain(`rgb(10 8 6 / ${SCRIM_MIN_ALPHA}) 100%`);
  expect(css).not.toMatch(/rgb\(10 8 6 \/ 0\.(?:[0-5]\d?|6[0-3])\)/);
  expect(contrastRatio("#14110d", "#ffffff")).toBeGreaterThanOrEqual(4.5);
});

describe.each([...HEROES.map(([n, m]) => [n, m, "hr__btn"] as const), ...COLLECTIONS.map(([n, m, p]) => [n, m, `${p}__all`] as const)])("%s link binding", (_n, make, anchor) => {
  it("shows the button or anchor when a link is bound and none when it is not", () => {
    const bound = draw(make(), "en", { ...FULL, button: "Go", link: "/products" }).html;
    expect(bound).toContain(`class="${anchor === "hr__btn" ? "button " : "link "}${anchor}" href="/en/products"`);
    const unbound = draw(make(), "en", { ...FULL, button: "Go", link: "" }).html;
    expect(unbound).not.toContain(anchor);
  });
});
