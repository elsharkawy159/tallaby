import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../code/render-code.server";
import type { SiteConfig } from "../../../config/schema";
import { contrastRatio } from "../../../core/palette";
import { collectCatalogQueries } from "../../../core/registry";
import { storeSectionRegistry } from "../../../render";
import { resolveDemoCatalog } from "../../demo-catalog";
import { NOURA } from "../../noura";
import { prepareTemplateForStore, templateFormNeeds } from "../../prepare";
import { composeSection, kitSections, type KitSection } from "../index";
import { productCardCss } from "../snippets/product-card";
import { SCRIM_MIN_ALPHA } from "./hero-full";
import { newsletter } from "./newsletter";
import { productsGrid, productsRail } from "./products-grid";
import { promises } from "./promises";
import { story } from "./story";

const place = kitSections("t");
const LONG_AR = "حقيبة جلد طبيعي يدوية الصنع بتصميم كلاسيكي فاخر مع بطانة قطنية ناعمة وجيوب متعددة للاستخدام اليومي";
type Product = { hasOptions?: boolean; compareAtPrice?: number | null; inStock?: boolean; title?: string; image?: string | null };

function section(make: KitSection, settings: Record<string, string> = {}) {
  return place("x", make, settings);
}

/** Renders a kit section for a store with the Noura demo catalogue; `tweak` edits the first product. */
function draw(make: KitSection, locale: "ar" | "en", settings: Record<string, string> = {}, opts: { empty?: boolean; tweak?: (p: Product) => void } = {}) {
  const instance = section(make, settings);
  const ctx = storeContext(locale, "bare");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true }), opts.empty ? null : NOURA.demo, locale);
  if (opts.tweak) for (const list of Object.values(ctx.catalog.products)) opts.tweak(list[0] as Product);
  return renderCodeHtml(instance.componentTree![0]!.children[0]!, ctx);
}

/** With the platform's own elements drawn (forms), as the storefront shows it. */
function drawElements(make: KitSection, locale: "ar" | "en", settings: Record<string, string> = {}) {
  const node = section(make, settings).componentTree![0]!.children[0]!;
  return drawCode(node.props as never, storeContext(locale, "bare")).html;
}

// The section's own code: the shared style settings (section-style.ts) are capped once in section-style.test.ts.
const kb = (make: KitSection) => Buffer.byteLength(composeSection(make, { sectionStyle: false }), "utf8") / 1024;
const BOTH = ["ar", "en"] as const;
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;

const PRODUCT_SECTIONS: [string, () => KitSection, string, number][] = [
  ["products-grid (plain)", () => productsGrid(), "pg", 4],
  ["products-grid (framed)", () => productsGrid({ cardStyle: "framed" }), "pg", 4],
  ["products-grid (overlay)", () => productsGrid({ cardStyle: "overlay" }), "pg", 4],
  ["products-rail", () => productsRail(), "pg", 8],
];

describe.each(PRODUCT_SECTIONS)("%s", (_name, make, pre, count) => {
  it("is well under 32 KB composed (every card look ships, F-146f)", () => expect(kb(make())).toBeLessThan(32));

  it.each(BOTH)("lists products with title, price, photo and link in %s", (locale) => {
    const html = draw(make(), locale, { heading: "Fresh", button: "All", link: "/products" });
    expect(html).toMatch(new RegExp(`<h2 class="${pre}__title" data-setting="heading">Fresh</h2>`));
    expect(html).toContain(`<a class="link ${pre}__all" href="${locale === "ar" ? "" : "/en"}/products" data-setting="button">All</a>`);
    expect(COUNT(html, 'class="pc__link"')).toBe(count);
    expect(html).toMatch(/<span class="pc__title">[^<]+<\/span>/);
    expect(html).toMatch(/<span class="pc__price">[^<]+/);
    expect(html).toMatch(/<img src="[^"]+" alt="[^"]*" loading="lazy" decoding="async" sizes="[^"]+" ?\/?>/);
    expect(html).toContain(`href="${locale === "ar" ? "" : "/en"}/products/`);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).not.toMatch(/<a [^>]*href=""/);
  });

  it("shows the previous price in <s> only on a sale", () => {
    expect(draw(make(), "en", {})).not.toContain("<s>");
    const html = draw(make(), "en", {}, { tweak: (p) => (p.compareAtPrice = 1500) });
    expect(html).toMatch(/<s>1,?500 EGP<\/s>/);
  });

  it.each(BOTH)("shows the options action for a product with options in %s", (locale) => {
    const html = draw(make(), locale, {}, { tweak: (p) => (p.hasOptions = true) });
    expect(html).toContain(locale === "ar" ? "اختر الخيارات" : "Choose options");
  });

  it.each(BOTH)("marks a sold-out product and offers no action for it in %s", (locale) => {
    const words = locale === "ar" ? "نفدت الكمية" : "Sold out";
    const normal = draw(make(), locale);
    expect(normal).not.toContain("pc__badge");
    expect(COUNT(normal, 'data-tl-action="add-to-cart"')).toBe(count);
    const html = draw(make(), locale, {}, { tweak: (p) => (p.inStock = false) });
    expect(html).toContain(`<span class="pc__badge" data-setting="sold">${words}</span>`);
    expect(html).toContain("pc--sold");
    expect(COUNT(html, 'data-tl-action="add-to-cart"')).toBe(count - 1);
  });

  it("hides the buttons when the seller turns them off, keeps the cards", () => {
    const html = draw(make(), "en", { actions: "hide" });
    expect(html).not.toContain("pc__action");
    expect(html).not.toContain("data-tl-action");
    expect(COUNT(html, 'class="pc__link"')).toBe(count);
  });

  it("draws nothing for a store with no products (no heading, no empty list)", () => {
    for (const locale of BOTH) expect(draw(make(), locale, {}, { empty: true }).trim()).toBe("");
  });

  it("drops a missing photo's <img> and keeps the card", () => {
    const html = draw(make(), "en", {}, { tweak: (p) => (p.image = null) });
    const first = html.split('class="pc__link"')[1]!.split("</article>")[0]!;
    expect(first).not.toContain("<img");
    expect(first).toContain("pc__title");
  });

  it("keeps a 100-character Arabic title in a wrapping, clamped title", () => {
    expect(LONG_AR.length).toBeGreaterThan(90);
    const html = draw(make(), "ar", {}, { tweak: (p) => (p.title = LONG_AR) });
    expect(html).toContain(`<span class="pc__title">${LONG_AR}</span>`);
    expect(make().css).toMatch(/\.pc__title \{[^}]*overflow-wrap: anywhere/);
  });

  it("hides empty heading, line and view-all cleanly", () => {
    const html = draw(make(), "en", { heading: "", line: "", button: "", link: "" });
    expect(html).not.toContain("<h2");
    expect(html).not.toContain(`${pre}__head`);
    expect(html).not.toContain(`${pre}__line`);
    expect(html).not.toContain(`${pre}__all`);
    expect(html).toContain("pc__link");
    expect(draw(make(), "en", { button: "All", link: "" })).not.toContain(`${pre}__all`);
  });

  it("uses bilingual defaults", () => {
    expect(draw(make(), "ar")).toContain("وصل حديثًا");
    expect(draw(make(), "en")).toContain("New in");
  });
});

describe("products grid layout", () => {
  it("is 2 across on a phone and 4 across on a computer (columns 4, the default)", () => {
    const css = productsGrid().css;
    expect(css).toContain(".pg__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));");
    expect(css).toMatch(/@media \(min-width: 900px\) \{ \.pg__list \{ grid-template-columns: repeat\(4, minmax\(0, 1fr\)\); \}/);
    expect(css).not.toMatch(/\.pg--cols-4 \.pg__list/);
  });

  it("takes its product count from the product_list setting (limit 12 at most, 4 by default)", () => {
    const setting = productsGrid().schema.settings!.find((s) => (s as { id: string }).id === "items") as { limit: number; default: { limit: number } };
    expect(setting.limit).toBe(12);
    expect(setting.default).toEqual({ source: "newest", limit: 4 });
  });

  it("has three card styles that really differ", () => {
    const [plain, framed, overlay] = (["plain", "framed", "overlay"] as const).map((s) => productCardCss(s));
    expect(framed).toMatch(/\.pc--framed \{[^}]*border: 1px solid/);
    expect(overlay).toMatch(/\.pc--overlay \.pc__body \{[^}]*position: absolute/);
    expect(plain).not.toContain("border: 1px solid color-mix");
    expect(plain).not.toContain("position: absolute; inset-inline: 0");
    expect(new Set([plain, framed, overlay]).size).toBe(3);
    expect(draw(productsGrid({ cardStyle: "framed" }), "en")).toContain('class="pc pc--framed');
    expect(draw(productsGrid({ cardStyle: "overlay" }), "en")).toContain('class="pc pc--overlay');
    expect(draw(productsGrid(), "en")).toContain('class="pc pc--plain');
  });

  it("keeps the overlay text at 4.5:1 under the weakest scrim, over the lightest photo", () => {
    const blend = (alpha: number) => [10, 8, 6].map((c) => Math.round(255 * (1 - alpha) + c * alpha));
    const hex = (rgb: number[]) => "#" + rgb.map((c) => c.toString(16).padStart(2, "0")).join("");
    const bg = blend(SCRIM_MIN_ALPHA);
    expect(contrastRatio("#ffffff", hex(bg))).toBeGreaterThanOrEqual(4.5);
    // The old price is white at 0.85 over that background.
    const dimmed = bg.map((c) => Math.round(c * 0.15 + 255 * 0.85));
    expect(contrastRatio(hex(dimmed), hex(bg))).toBeGreaterThanOrEqual(4.5);
    const css = productCardCss("overlay");
    expect(css).toContain(`rgb(10 8 6 / ${SCRIM_MIN_ALPHA}) 100%`);
    expect(css).not.toMatch(/rgb\(10 8 6 \/ 0\.(?:[0-5]\d?|6[0-3])\)/);
  });
});

it("makes the rail snap-scroll sideways", () => {
  expect(productsRail().css).toContain("scroll-snap-type: x mandatory");
  expect(productsRail().css).toContain("overflow-x: auto");
});

describe("story", () => {
  const FULL = { eyebrow: "Our story", heading: "Made slowly", text: "Small batches.", button: "Read", link: "/about", image: "https://cdn.example.com/s.jpg", image_alt: "The studio" };
  const EMPTY = { eyebrow: "", heading: "", text: "", button: "", link: "", image: "", image_alt: "" };

  it("is well under 24 KB composed", () => expect(kb(story())).toBeLessThan(24));

  it.each(BOTH)("shows text and photo in %s", (locale) => {
    const html = draw(story(), locale, FULL);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).toContain('<h2 class="st__title" data-setting="heading">Made slowly</h2>');
    expect(html).toContain('<p class="st__eyebrow" data-setting="eyebrow">Our story</p>');
    expect(html).toContain('<p class="st__body" data-setting="text">Small batches.</p>');
    expect(html).toContain(`<a class="button st__btn" href="${locale === "ar" ? "" : "/en"}/about" data-setting="button">Read</a>`);
    expect(html).toContain('src="https://cdn.example.com/s.jpg"');
    expect(html).toContain('alt="The studio"');
    expect(html).toContain('loading="lazy"');
  });

  it("puts the photo on the chosen side", () => {
    expect(draw(story({ mediaSide: "end" }), "en", FULL)).toContain("st--media-end");
    expect(draw(story({ mediaSide: "start" }), "en", FULL)).toContain("st--media-start");
    expect(story({ mediaSide: "end" }).css).toMatch(/\.st--media-end:not\(\.st--noimg\) \.st__media \{ order: 1; \}/);
  });

  it("uses the bilingual defaults with no photo and no button", () => {
    const ar = draw(story(), "ar");
    expect(ar).toContain("قصتنا");
    expect(ar).not.toContain("<img");
    expect(ar).not.toContain("st__btn");
    expect(ar).toContain("st--noimg");
    expect(draw(story(), "en")).toContain("Every piece, chosen with care");
  });

  it("hides each optional part cleanly", () => {
    const noImage = draw(story(), "en", { ...FULL, image: "" });
    expect(noImage).not.toContain("<img");
    expect(noImage).not.toContain("st__media");
    expect(noImage).toContain("Made slowly");
    const noLink = draw(story(), "en", { ...FULL, link: "" });
    expect(noLink).not.toContain("st__btn");
    expect(noLink).not.toMatch(/<a [^>]*href=""/);
    const noHeading = draw(story(), "en", { ...FULL, heading: "", eyebrow: "" });
    expect(noHeading).not.toContain("<h2");
    expect(noHeading).not.toContain("st__eyebrow");
    expect(noHeading).toContain("Small batches.");
    const onlyImage = draw(story(), "en", { ...EMPTY, image: FULL.image });
    expect(onlyImage).toContain("<img");
    expect(onlyImage).toContain("st--nocopy");
    expect(onlyImage).not.toMatch(/<(h2|p|a)[ >]/);
    expect(draw(story(), "en", EMPTY).trim()).toBe("");
  });

  it("wraps a very long Arabic heading", () => {
    const html = draw(story(), "ar", { ...FULL, heading: LONG_AR, text: LONG_AR });
    expect(html).toContain(`<h2 class="st__title" data-setting="heading">${LONG_AR}</h2>`);
  });
});

describe("promises", () => {
  const EMPTY = Object.fromEntries([1, 2, 3, 4].flatMap((i) => [[`title_${i}`, ""], [`line_${i}`, ""]]));

  it("is well under 24 KB composed", () => expect(kb(promises())).toBeLessThan(24));

  it.each(BOTH)("shows the three default blocks with an icon each in %s", (locale) => {
    const html = draw(promises(), locale);
    expect(COUNT(html, 'class="pm__item"')).toBe(3);
    expect(COUNT(html, "<svg")).toBe(3);
    expect(html).toContain(locale === "ar" ? "يوصلك لحد البيت" : "Delivered to your door");
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
  });

  it("shows four blocks when four are set and the icon picked", () => {
    const html = draw(promises(), "en", { title_4: "Secure", line_4: "Safe checkout.", icon_4: "heart" });
    expect(COUNT(html, 'class="pm__item"')).toBe(4);
    expect(html).toContain("Secure");
  });

  it("skips an empty block and a block with only a line stays", () => {
    const html = draw(promises(), "en", { title_2: "", line_2: "" });
    expect(COUNT(html, 'class="pm__item"')).toBe(2);
    const lineOnly = draw(promises(), "en", { title_1: "", line_1: "Just a line" });
    expect(lineOnly).toContain("Just a line");
    expect(COUNT(lineOnly, "pm__title")).toBe(2);
  });

  it("draws nothing when every block is cleared, and no heading unless set", () => {
    expect(draw(promises(), "en", EMPTY).trim()).toBe("");
    expect(draw(promises(), "en", { ...EMPTY, heading: "Why us" }).trim()).toBe("");
    expect(draw(promises(), "en")).not.toContain("<h2");
    expect(draw(promises(), "en", { heading: "Why us" })).toContain('<h2 class="pm__head" data-setting="heading">Why us</h2>');
  });
});

describe("newsletter", () => {
  const FORM_ID = "form-1";

  it("is well under 24 KB composed", () => expect(kb(newsletter())).toBeLessThan(24));

  it.each(BOTH)("draws the store's form with heading and line in %s", (locale) => {
    const html = drawElements(newsletter(), locale, { form: FORM_ID });
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).toContain(locale === "ar" ? "ابقَ على اطّلاع" : "Stay in the loop");
    expect(html).toContain("<form");
    expect(html).toContain('data-node-type="storeForm"');
  });

  it("is hidden without a form the store has, and drops empty heading and line", () => {
    expect(drawElements(newsletter(), "en").trim()).toBe("");
    expect(drawElements(newsletter(), "en", { form: "newsletter" }).trim()).toBe("");
    expect(drawElements(newsletter(), "en", { form: "someone-elses" }).trim()).toBe("");
    const bare = drawElements(newsletter(), "en", { form: FORM_ID, heading: "", line: "" });
    expect(bare).not.toContain("<h2");
    expect(bare).not.toContain("nl__line");
    expect(bare).toContain("<form");
  });

  const config = (settings: Record<string, string>) =>
    ({ header: null, footer: null, pages: [{ content: { sections: [section(newsletter(), settings)] } }] }) as unknown as SiteConfig;

  it("asks for the store's newsletter form, and gets it bound by prepareTemplateForStore", () => {
    const site = config({ form: "newsletter" });
    expect(templateFormNeeds(site)).toEqual(["newsletter"]);
    const applied = prepareTemplateForStore(site, { defaultLocale: "ar", formIds: { newsletter: "n-123" } });
    expect(JSON.stringify(applied.pages[0]!.content.sections)).toContain('"form":"n-123"');
    expect(templateFormNeeds(applied)).toEqual([]);
    // The original is not changed.
    expect(JSON.stringify(site.pages[0]!.content.sections)).toContain('"form":"newsletter"');
    // No form for that kind yet: the kind stays, so the section stays hidden.
    expect(JSON.stringify(prepareTemplateForStore(site, { defaultLocale: "ar" }).pages[0]!.content.sections)).toContain('"form":"newsletter"');
  });

  it("asks for nothing when the form is unset or already a form id", () => {
    expect(templateFormNeeds(config({}))).toEqual([]);
    expect(templateFormNeeds(config({ form: "9f1c2b3a-1111-2222-3333-444455556666" }))).toEqual([]);
  });
});

it("uses only logical properties for position and spacing, and no uppercase", () => {
  const css = [...PRODUCT_SECTIONS.map(([, make]) => make().css), story().css, promises().css, newsletter().css].join("\n");
  expect(css).not.toMatch(/(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/);
});

it("respects reduced motion where it animates", () => {
  expect(productCardCss("plain")).toContain("prefers-reduced-motion: reduce");
});

it.each([...PRODUCT_SECTIONS.map(([name, make]) => [name, make] as const), ["story", () => story()], ["promises", () => promises()], ["newsletter", () => newsletter()]] as const)(
  "%s has CSS the scoper accepts",
  (_name, make) => {
    const node = section(make(), { form: "form-1" }).componentTree![0]!.children[0]!;
    expect(drawCode(node.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
  },
);
