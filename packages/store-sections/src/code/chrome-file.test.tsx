import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { readHeaderDesign, setHeaderDesign, type HeaderDesign } from "../config/chrome-design";
import { chromeDraftOf, chromeFileNode, chromeFromFile, chromeRedrawn, previewChrome, readChromeFileValues, setChromeFileValues, themeFilesDrawSwitch, withOwnDesign } from "../config/chrome-file";
import { drawChrome } from "../config/header";
import type { SectionInstance } from "../config/schema";
import type { ThemeFiles } from "../config/theme-files";
import type { RenderContext } from "../core/types";
import { SectionRenderer, storeSectionRegistry } from "../render";
import { classicThemeConfig } from "../templates/classic/theme";
import { storeContext } from "./from-tree/store.test-lib";
import { previewChromeSource, prepareCodePreview, renderPreparedCodePreview, type CodePreviewEnv } from "./preview-code.server";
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

it("the dark theme is loaded for a file that always draws the switch; one that asks follows the seller's option", () => {
  expect(themeFilesDrawSwitch(THEME)).toBe(false);
  expect(themeFilesDrawSwitch(null)).toBe(false);
  expect(themeFilesDrawSwitch(withSource("footer", "{% store_element 'theme_switch' %}"))).toBe(true);
});

it("no part of a drawn file shares an id, so a style, with the stored footer checkout draws", () => {
  const ids = (instance: SectionInstance) => [...JSON.stringify(instance.componentTree).matchAll(/"id":"([^"]+)","type":"(?:hFlex|vFlex|section|container|code)"/g)].map((match) => match[1]);
  const opts = { ...OPTS, appInstall: true };
  const file = ids(drawChrome(chromeFromFile("footer", SITE.footer!, THEME), "footer", opts)!);
  const stored = new Set(ids(drawChrome(SITE.footer!, "footer", opts)!));
  expect(file.length).toBeGreaterThan(2);
  expect(file.filter((id) => stored.has(id!))).toEqual([]);
});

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

describe("in the editors", () => {
  const preview = (source?: string) => {
    const theme = source === undefined ? THEME : withSource("header", source);
    const node = chromeFileNode(previewChrome("header", SITE.header!, theme, OPTS).instance)!;
    const draft = chromeDraftOf(node)!;
    const chrome = previewChromeSource(node.id, draft.instance, draft.part, OPTS);
    const file = `${theme.sections.header!.source}\n{% schema %}\n${JSON.stringify(theme.sections.header!.schema ?? {})}\n{% endschema %}`;
    const base = storeContext("en", "full");
    const prepared = prepareCodePreview({ nodeId: node.id, file, settings: {}, blocks: [], theme } as Parameters<typeof prepareCodePreview>[0]);
    return renderPreparedCodePreview(prepared, file, { ...base, catalog: { products: {}, categories: [] }, pageType: "home", theme, chrome, currency: "EGP", defaultLocale: "ar", designSystem: null } as unknown as CodePreviewEnv);
  };

  it("a preview draws the header with what the seller set in it", () => {
    const { html: out, tree, issues } = preview();
    expect(issues).toEqual([]);
    expect(out + JSON.stringify(tree ?? "")).toContain("/cart");
  });

  it("a header with no way to the cart says the store shows its standard one", () => {
    expect(preview("<p>hello</p>").issues.map((issue) => issue.code)).toEqual(["header_no_cart"]);
  });

  it("only a theme's own header or footer code gets the seller's draft", () => {
    expect(previewChromeSource("some-section", SITE.header!, "header", OPTS)).toBeNull();
    expect(chromeDraftOf({ id: "some-section", props: { storedPart: SITE.header } })).toBeNull();
    // Never into what is saved.
    expect(JSON.stringify(chromeFromFile("header", SITE.header, THEME))).not.toContain("storedPart");
  });

  it("a design the seller picked is drawn instead, until they go back to the theme's", () => {
    const own = withOwnDesign(SITE.header!);
    expect(chromeFromFile("header", own, THEME)).toBeNull();
    expect(chromeFileNode(previewChrome("header", own, THEME, OPTS).instance)).toBeNull();
    expect(withOwnDesign(own, false)).toEqual(SITE.header);
  });

  it("knows a new look from new words and links", () => {
    const before = SITE.header!;
    const edit = (change: (node: NonNullable<SectionInstance["componentTree"]>[number]) => object) => ({ ...before, componentTree: before.componentTree!.map((node) => ({ ...node, ...change(node) })) });
    expect(chromeRedrawn(before, structuredClone(before))).toBe(false);
    expect(chromeRedrawn(before, edit((node) => ({ props: { ...node.props, text: "New" } })))).toBe(false);
    expect(chromeRedrawn(before, edit((node) => ({ children: [...node.children, { id: "l", type: "textLink", props: {}, children: [] }] })))).toBe(false);
    expect(chromeRedrawn(before, edit(() => ({ style: { background: "#000000" } })))).toBe(true);
    expect(chromeRedrawn(before, edit((node) => ({ children: [...node.children, { id: "p", type: "paragraph", props: {}, children: [] }] })))).toBe(true);
  });
});
