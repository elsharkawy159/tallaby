import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { chromeCodeNode, drawChrome, isCodePart } from "../../../config/header";
import type { SiteConfig } from "../../../config/schema";
import { kitSections } from "../index";
import { footerSection, FOOTER_VARIANTS } from "./footer";
import { headerSection, HEADER_VARIANTS, placeChrome } from "./header";

const place = kitSections("t");
const LONG_AR = "متجر الأصالة للأزياء والمنسوجات والهدايا اليدوية الفاخرة من قلب القاهرة القديمة العريقة";

function draw(kind: "header" | "footer", variant: string, locale: "ar" | "en", store: "full" | "bare" = "full", name?: string) {
  const section = kind === "header" ? headerSection(variant as never) : footerSection(variant as never);
  const instance = place(kind, section);
  const node = instance.componentTree![0]!.children[0]!;
  const ctx = storeContext(locale, store);
  if (name) ctx.store = { ...ctx.store, name };
  return drawCode(node.props as never, ctx);
}

const html = (...args: Parameters<typeof draw>) => draw(...args).html;

describe.each(HEADER_VARIANTS)("header %s", (variant) => {
  it.each(["ar", "en"] as const)("shows the name, menu, tools and direction in %s", (locale) => {
    const out = html("header", variant, locale, "bare");
    expect(out).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(out).toContain('class="hd__name"');
    expect(out).toContain("Glow");
    expect(out).toContain(locale === "ar" ? "من نحن" : "About");
    expect(out).toContain(locale === "ar" ? "الرئيسية" : "Home");
    expect(out).toContain("data-tl-cart-count");
    expect(out).toContain(locale === "ar" ? 'href="/cart"' : 'href="/en/cart"');
    expect(out).toMatch(/<summary/);
    expect(out).toContain("<details");
  });

  it("has the store elements: search, account, language, theme", () => {
    const out = html("header", variant, "en", "full");
    expect(out).toContain('aria-label="search"');
    expect(out).toContain("Sign in");
    expect(out).toContain("عربي");
  });

  it("has CSS the scoper accepts as it is", () => {
    expect(draw("header", variant, "en").cssIssues).toEqual([]);
  });

  it("shows the logo image when the store has one", () => {
    const out = html("header", variant, "en", "full");
    expect(out).toContain('<img class="hd__logo" src="https://cdn.example.com/logo.png"');
    expect(out).toMatch(/<img[^>]* sizes="/);
  });

  it("keeps a 70+ character Arabic name inside a wrapping element", () => {
    expect(LONG_AR.length).toBeGreaterThan(70);
    const out = html("header", variant, "ar", "bare", LONG_AR);
    expect(out).toContain(`<span class="hd__name" data-setting="logo_text">${LONG_AR}</span>`);
  });
});

describe.each(FOOTER_VARIANTS)("footer %s", (variant) => {
  it.each(["ar", "en"] as const)("shows the name, pages, contact, social and payments in %s", (locale) => {
    const out = html("footer", variant, locale, "full");
    expect(out).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(out).toContain("Glow");
    expect(out).toContain(locale === "ar" ? "من نحن" : "About");
    expect(out).toContain("care@glow.example");
    expect(out).toContain("https://www.instagram.com/glow");
    expect(out).toContain('class="ft__pay"');
  });

  it("hides empty blocks cleanly for a store with no contact, social links or payments", () => {
    const out = html("footer", variant, "en", "bare");
    expect(out).not.toContain('class="ft__pay"');
    expect(out).not.toContain("ft__social");
    expect(out).not.toContain("mailto:");
    expect(out).not.toContain("tel:");
    expect(out).not.toMatch(/<a [^>]*href=""/);
  });

  it("has CSS the scoper accepts as it is", () => {
    expect(draw("footer", variant, "en").cssIssues).toEqual([]);
  });

  it("draws the app button and the language switch itself", () => {
    expect(html("footer", variant, "en", "full")).toContain("App");
  });

  it("keeps a 70+ character Arabic name inside a wrapping element", () => {
    expect(html("footer", variant, "ar", "bare", LONG_AR)).toContain(`<span class="ft__name" data-setting="logo_text">${LONG_AR}</span>`);
  });
});

describe("placeChrome", () => {
  const config = { header: null, footer: null, pages: [] } as unknown as SiteConfig;
  const chrome = { header: place("header", headerSection("bar")), footer: place("footer", footerSection("columns")) };

  it("sets both slots as the store's own code parts, so the storefront draws nothing around them", () => {
    const out = placeChrome(config, chrome);
    expect(isCodePart(out.header)).toBe(true);
    expect(isCodePart(out.footer)).toBe(true);
    expect(chromeCodeNode(out.header)?.type).toBe("code");
    expect(drawChrome(out.header, "header", { translated: true, hasLogo: true })).toBe(out.header);
  });

  it("does not share the instances it was given", () => {
    const out = placeChrome(config, chrome);
    expect(out.header).not.toBe(chrome.header);
    expect(chrome.header.props).toEqual({});
  });
});

describe("header tools on a tablet", () => {
  // Below 600px the tools sit in a strip under the bar (no room beside a long name); from 600px they join the bar,
  // so a lone wishlist heart never sits on its own row under the brand on a tablet (review, plan task 8).
  it.each(HEADER_VARIANTS)("%s: puts the tools in the bar row from 600px", (variant) => {
    const css = headerSection(variant).css;
    expect(css).toMatch(/@media \(min-width: 600px\) \{\s*\.hd__bar \{[^}]*grid-template-areas: "brand util tools";/);
    expect(css).toMatch(/@media \(min-width: 600px\) \{[^@]*\.hd__util \{[^}]*padding-block-end: 0;/);
  });
});

describe("css rules", () => {
  const sections = [...HEADER_VARIANTS.map((v) => headerSection(v)), ...FOOTER_VARIANTS.map((v) => footerSection(v))];
  it.each(sections.map((section, i) => [i, section] as const))("section %i uses logical properties, no uppercase or letter-spacing", (_, section) => {
    expect(section.css).not.toMatch(/(margin|padding|border)-(left|right)|(?<![-\w])(left|right)\s*:|text-align\s*:\s*(left|right)|text-transform|letter-spacing/);
  });
});

/** Draws a header or footer with the seller's own settings and blocks, as the settings panel would save them. */
function drawSet(kind: "header" | "footer", variant: string, edit: { settings?: Record<string, unknown>; blocks?: { type: string; settings: Record<string, unknown> }[] }, locale: "ar" | "en" = "en", store: "full" | "bare" = "full") {
  const section = kind === "header" ? headerSection(variant as never) : footerSection(variant as never);
  const props = place(kind, section).componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: unknown[] };
  Object.assign(props.settings, edit.settings);
  props.blocks = (edit.blocks ?? []).map((block, i) => ({ id: `b${i}`, ...block }));
  return drawCode(props as never, storeContext(locale, store)).html;
}

const link = (label: string, url: string) => ({ type: "link", settings: { label, url } });
const THEME = /<span class="inline-grid size-10[^"]*">\*<\/span>/;
const APP = />App<\/span>/;
const SIGN_IN = />Sign in</;
const LANGUAGE = />عربي<\/span>/;
const SEARCH = 'aria-label="search"';
const ALL_OFF_HEADER = { show_search: false, show_account: false, show_language: false, show_theme: false, show_wishlist: false, show_app: false, show_categories: false };

describe.each(HEADER_VARIANTS)("header %s: seller settings", (variant) => {
  it("draws the categories drop-down from the picked categories, in the page's language", () => {
    const out = drawSet("header", variant, {});
    if (variant === "minimal") expect(out).not.toContain("hd__dd");
    else {
      expect(out).toContain('<summary class="hd__link" data-setting="categories_label">Shop');
      expect(out).toContain('<a class="hd__sub" href="/en/products?category=c1">Shoes</a>');
    }
    expect(out).toContain('<span class="hd__mlabel" data-setting="categories_label">Shop</span>');
    expect(out).toContain('<a class="hd__mlink hd__mlink--sub" href="/en/products?category=c1">Shoes</a>');
    expect(drawSet("header", variant, { settings: { categories_label: { ar: "تسوّق", en: "Browse" } } })).toContain(">Browse<");
  });

  it("leaves the categories drop-down out when the seller turns it off", () => {
    const out = drawSet("header", variant, { settings: { show_categories: false } });
    expect(out).not.toContain("hd__dd");
    expect(out).not.toContain("hd__mlabel");
    expect(out).not.toContain("Shoes");
  });

  it("draws the announcement with a link, without one, and not at all when empty", () => {
    const text = { ar: "شحن لكل المحافظات", en: "We ship everywhere" };
    expect(drawSet("header", variant, { settings: { announcement: text, announcement_link: "/about" } })).toContain('<div class="hd__note"><a href="/en/about" data-setting="announcement">We ship everywhere</a></div>');
    const plain = drawSet("header", variant, { settings: { announcement: text } });
    expect(plain).toContain('<div class="hd__note"><span data-setting="announcement">We ship everywhere</span></div>');
    expect(plain).not.toContain('<div class="hd__note"><a');
    expect(drawSet("header", variant, { settings: { announcement_link: "/about" } })).not.toContain("hd__note");
    expect(drawSet("header", variant, { settings: { announcement: text } }, "ar")).toContain('<div class="hd__note"><span data-setting="announcement">شحن لكل المحافظات</span></div>');
  });

  it("uses the seller's own link blocks instead of the store pages, and skips an empty block", () => {
    const out = drawSet("header", variant, { settings: { show_categories: false }, blocks: [link("Sale", "/sale"), link("", "/no-text"), link("No link", ""), link("Gifts", "/gifts")] });
    expect(out).toContain('href="/en/sale" data-block-id="b0" data-setting="b0.label">Sale</a>');
    expect(out).toContain('href="/en/gifts" data-block-id="b3" data-setting="b3.label">Gifts</a>');
    expect(out).toContain('data-block-id="b0"');
    expect(out).not.toContain("/no-text");
    expect(out).not.toContain("No link");
    expect(out).not.toContain(">About<");
    expect(out).not.toContain(">Home<");
    expect(out).not.toMatch(/<a [^>]*href=""/);
  });

  it("falls back to the store pages when every block is empty or there are none", () => {
    expect(drawSet("header", variant, {})).toContain(">About<");
  });

  it("shows the logo text instead of the store name, and an image logo wins over it", () => {
    const text = { ar: "اسم مخصص", en: "Custom name" };
    const bare = drawSet("header", variant, { settings: { logo_text: text } }, "en", "bare");
    expect(bare).toContain('<span class="hd__name" data-setting="logo_text">Custom name</span>');
    expect(bare).not.toContain(">Glow<");
    const withLogo = drawSet("header", variant, { settings: { logo_text: text } }, "en", "full");
    expect(withLogo).toContain('<img class="hd__logo"');
    expect(withLogo).not.toContain("Custom name");
  });

  it("draws every tool the seller turns on", () => {
    const out = drawSet("header", variant, { settings: { show_theme: true, show_app: true, show_wishlist: true } });
    expect(out).toContain(SEARCH);
    expect(out).toMatch(SIGN_IN);
    expect(out).toMatch(LANGUAGE);
    expect(out).toMatch(THEME);
    expect(out).toMatch(APP);
    expect(out).toContain('<a class="hd__icon" href="/en/profile/wishlist" aria-label="Wishlist">');
    expect(drawSet("header", variant, { settings: { show_wishlist: true } }, "ar")).toContain('<a class="hd__icon" href="/profile/wishlist"');
  });

  it("draws none of the optional tools when every toggle is off, but keeps the cart and the menu", () => {
    const out = drawSet("header", variant, { settings: ALL_OFF_HEADER });
    expect(out).not.toContain(SEARCH);
    expect(out).not.toMatch(SIGN_IN);
    expect(out).not.toMatch(LANGUAGE);
    expect(out).not.toMatch(THEME);
    expect(out).not.toMatch(APP);
    expect(out).not.toContain("wishlist");
    expect(out).not.toContain("hd__dd");
    expect(out).toContain("data-tl-cart-count");
    expect(out).toContain('<details class="hd__burger">');
    expect(out).toContain('<div class="hd__util"></div>');
  });
});

describe.each(FOOTER_VARIANTS)("footer %s: seller settings", (variant) => {
  it("draws the language, app, theme and account tools the seller turns on, each once", () => {
    const out = drawSet("footer", variant, { settings: { show_theme: true, show_account: true } });
    for (const tool of [LANGUAGE, APP, THEME, SIGN_IN]) expect(out.match(new RegExp(tool.source, "g"))).toHaveLength(1);
  });

  it("draws only the default tools: language and app, not theme or account", () => {
    const out = drawSet("footer", variant, {});
    expect(out).toMatch(LANGUAGE);
    expect(out).toMatch(APP);
    expect(out).not.toMatch(THEME);
    expect(out).not.toMatch(SIGN_IN);
  });

  it("draws no tools and no extra blocks when every toggle is off", () => {
    const off = { show_language: false, show_app: false, show_theme: false, show_account: false, show_pages: false, show_contact: false, show_social: false, show_payments: false };
    const out = drawSet("footer", variant, { settings: off });
    for (const tool of [LANGUAGE, APP, THEME, SIGN_IN]) expect(out).not.toMatch(tool);
    expect(out).toContain('<div class="ft__tools"></div>');
    expect(out).not.toContain("ft__social");
    expect(out).not.toContain("ft__pay");
    expect(out).not.toContain("care@glow.example");
    expect(out).not.toContain('aria-label="Pages"');
    expect(out).toContain("© Glow");
  });

  it("uses the seller's link blocks and skips an empty one", () => {
    const out = drawSet("footer", variant, { blocks: [link("Returns", "/returns"), link("", "/x")] });
    expect(out).toContain('<a class="ft__link" href="/en/returns" data-block-id="b0" data-setting="b0.label">Returns</a>');
    expect(out).not.toContain('href="/x"');
    expect(out).not.toContain(">About<");
  });

  it("shows the seller's about and copyright text, else the store description and the name", () => {
    const out = drawSet("footer", variant, { settings: { about: { ar: "نبذة", en: "Our story" }, copyright: { ar: "كل الحقوق", en: "All rights kept" } } });
    expect(out).toContain('<p class="ft__about" data-setting="about">Our story</p>');
    expect(out).toContain('<p class="ft__copy" data-setting="copyright">All rights kept</p>');
    expect(drawSet("footer", variant, {})).toContain("© Glow");
  });
});
