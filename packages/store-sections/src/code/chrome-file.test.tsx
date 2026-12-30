import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { readHeaderDesign, setHeaderDesign, type HeaderDesign } from "../config/chrome-design";
import { chromeFromFile, readChromeFileValues, setChromeFileValues } from "../config/chrome-file";
import { drawChrome } from "../config/header";
import type { SectionInstance } from "../config/schema";
import type { ThemeFiles } from "../config/theme-files";
import type { RenderContext } from "../core/types";
import { SectionRenderer, storeSectionRegistry } from "../render";
import { classicThemeConfig } from "../templates/classic/theme";
import { storeContext } from "./from-tree/store.test-lib";
import { chromeFileDraws, clearCodeRenderCache, renderCodeNode } from "./render-code.server";

/** The theme's header and footer files (F-148): what they show, and when the stored part is drawn instead. */
const SITE = classicThemeConfig();
const THEME = SITE.theme!;
const OPTS = { translated: true, hasLogo: true, locale: "en", defaultLocale: "ar" };

function context(part: "header" | "footer", stored: SectionInstance, theme: ThemeFiles = THEME): RenderContext {
  const base = storeContext("en", "full");
  return {
    ...base,
    catalog: { products: {}, categories: [] },
    renderCodeNode,
    codeSections: { ...base.codeSections!, theme, snippets: new Map(Object.entries(theme.snippets)) },
    chrome: { part, stored, drawn: drawChrome(stored, part, OPTS)!, defaultLocale: "ar" },
  } as RenderContext;
}
const drawnFile = (part: "header" | "footer", stored: SectionInstance, theme: ThemeFiles = THEME) => drawChrome(chromeFromFile(part, stored, theme), part, OPTS)!;
const html = (part: "header" | "footer", stored: SectionInstance, theme?: ThemeFiles) =>
  renderToStaticMarkup(<SectionRenderer instance={drawnFile(part, stored, theme)} registry={storeSectionRegistry} ctx={context(part, stored, theme)} />);
const withDesign = (design: Partial<HeaderDesign>) => setHeaderDesign(SITE.header!, { ...readHeaderDesign(SITE.header), ...design });
const withSource = (part: "header" | "footer", source: string): ThemeFiles => ({ ...THEME, sections: { ...THEME.sections, [part]: { ...THEME.sections[part]!, source } } });

beforeEach(clearCodeRenderCache);

describe("the theme's header file", () => {
  it("shows what the seller set on the Header & footer page", () => {
    const out = html(
      "header",
      withDesign({
        bar: { mode: "on", messages: [{ ar: "شحن", en: "We ship everywhere" }], moving: false, background: "#113355" },
        menu: { mode: "custom", panel: "list", items: [{ id: "o", type: "link", href: "/offers", label: { ar: "العروض", en: "Offers" } }] },
        colors: { background: "#112233" },
      } as Partial<HeaderDesign>),
    );
    expect(out).toContain("We ship everywhere");
    expect(out).toContain("background: #113355".replace(": ", ":"));
    expect(out).toMatch(/href="[^"]*\/offers"[^>]*>Offers/);
    expect(out).toContain("#112233");
    expect(out).toMatch(/href="[^"]*\/cart"/);
  });

  it("falls to the store's first language for a text missing in the page's", () => {
    expect(html("header", withDesign({ bar: { mode: "on", messages: [{ ar: "شحن لكل المحافظات" }], moving: false } } as Partial<HeaderDesign>))).toContain("شحن لكل المحافظات");
  });

  it("never runs what a seller types", () => {
    const out = html("header", withDesign({ bar: { mode: "on", messages: [{ en: "<script>alert(1)</script>{{ shop.name }}" }], moving: false } } as Partial<HeaderDesign>));
    expect(out).not.toContain("<script");
    expect(out).toContain("{{ shop.name }}");
  });

  it("is drawn only when it works and links to the cart", () => {
    const stored = SITE.header!;
    const draws = (source: string) => {
      const theme = withSource("header", source);
      return chromeFileDraws(drawnFile("header", stored, theme), context("header", stored, theme));
    };
    expect(chromeFileDraws(drawnFile("header", stored), context("header", stored))).toBe(true);
    expect(draws('<a href="{{ routes.cart_url }}">Cart</a>')).toBe(true);
    expect(draws("<b>No cart link</b>")).toBe(false);
    expect(draws("")).toBe(false);
    expect(draws("{% render 'missing' %}")).toBe(false);
  });
});

describe("the theme's footer file", () => {
  it("draws without a cart link, and the store adds the Tallaby credit after it", () => {
    expect(chromeFileDraws(drawnFile("footer", SITE.footer!), context("footer", SITE.footer!))).toBe(true);
    expect(html("footer", SITE.footer!)).toContain("tallaby.com");
  });
});

describe("which header is drawn", () => {
  it("is the stored one without a file, or once the seller made their own in code", () => {
    const { header: _, ...sections } = THEME.sections;
    expect(chromeFromFile("header", SITE.header, { ...THEME, sections })).toBeNull();
    expect(chromeFromFile("header", SITE.header, null)).toBeNull();
    expect(chromeFromFile("header", null, THEME)).toBeNull();
    const code = { id: "c", type: "code" as const, props: { source: "x" }, children: [] };
    const own: SectionInstance = { id: "h", sectionId: "custom-section", version: 1, props: { codePart: true }, componentTree: [{ id: "r", type: "section", props: {}, children: [code] }] };
    expect(chromeFromFile("header", own, THEME)).toBeNull();
  });

  it("keeps the file's own settings on the stored part, and only what is a setting", () => {
    const set = setChromeFileValues(SITE.header!, { settings: { line: false }, blocks: [] });
    expect(readChromeFileValues(set)).toEqual({ settings: { line: false }, blocks: [] });
    expect(html("header", SITE.header!)).toContain("site-header__line");
    expect(html("header", set)).not.toContain("site-header__line");
    expect(setChromeFileValues(set, { settings: {}, blocks: [] })).toEqual(SITE.header);
    expect(readChromeFileValues({ props: { fileValues: { settings: [1], blocks: ["x", { type: "a" }] } } })).toEqual({ settings: {}, blocks: [{ type: "a" }] });
  });
});
