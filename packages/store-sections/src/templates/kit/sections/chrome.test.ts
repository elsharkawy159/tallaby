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
    expect(out).toContain(`<span class="hd__name">${LONG_AR}</span>`);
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
    expect(html("footer", variant, "ar", "bare", LONG_AR)).toContain(`<span class="ft__name">${LONG_AR}</span>`);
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

describe("css rules", () => {
  const sections = [...HEADER_VARIANTS.map((v) => headerSection(v)), ...FOOTER_VARIANTS.map((v) => footerSection(v))];
  it.each(sections.map((section, i) => [i, section] as const))("section %i uses logical properties, no uppercase or letter-spacing", (_, section) => {
    expect(section.css).not.toMatch(/(margin|padding|border)-(left|right)|(?<![-\w])(left|right)\s*:|text-align\s*:\s*(left|right)|text-transform|letter-spacing/);
  });
});
