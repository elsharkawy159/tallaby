import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { clearCodeRenderCache, codePageCss, readThemePage, renderCodeNode } from "../../../code/render-code.server";
import { CODE_SERVER_CHECKS } from "../../../code/code-node.server";
import { checkCss } from "../../../code/scope-css";
import { checkThemeCss, renderThemeCss } from "../../../code/theme-css.server";
import { neededPageParts } from "../../../code/store-elements";
import { TEMPLATE_PAGE_KINDS } from "../../../config/product-page.lib";
import type { SectionInstance } from "../../../config/schema";
import { withThemeFiles } from "../../../config/theme-files";
import { validateSiteConfig } from "../../../config/validate";
import { DEMO_PRODUCT } from "../../../core/demo-product";
import type { RenderContext } from "../../../core/types";
import { productSourceKey } from "../../../code/list-source";
import { collectCatalogQueries } from "../../../core/registry";
import { codeProductsKey } from "../../../elements/data";
import { SectionRenderer } from "../../../render/render";
import { storeSectionRegistry } from "../../../sections";
import { classicConfig } from "../index";
import { classicThemeConfig } from "./index";

const SITE = withThemeFiles(classicThemeConfig());
const THEME = SITE.theme!;
const context = (over: Partial<RenderContext> = {}): RenderContext =>
  ({
    mode: "public",
    locale: "en",
    dir: "ltr",
    store: { name: "Glow", url: "https://glow.tallaby.com" },
    pages: [],
    catalog: { products: {}, categories: [] },
    Link: ({ href, children }) => <a href={href}>{children}</a>,
    imageUrl: (src) => src ?? null,
    formatPrice: (n) => `${n} EGP`,
    codeSections: { enabled: true, storeId: "s1", pageType: "page", passThrough: false, currency: "EGP", defaultLocale: "ar", snippets: new Map(Object.entries(THEME.snippets)), theme: THEME },
    renderCodeNode,
    renderPagePart: (type) => <b>{type}</b>,
    renderProductBuyBox: () => <form>BUY</form>,
    ...over,
  }) as RenderContext;
const pageOf = (kind: string) => SITE.pages.find((page) => page.kind === kind)!;
const draw = (kind: string, over: Partial<RenderContext> = {}) =>
  renderToStaticMarkup(
    <>
      {pageOf(kind).content.sections.map((s) => (
        <SectionRenderer key={s.id} instance={s} registry={storeSectionRegistry} ctx={context({ templatePage: kind as never, ...over })} />
      ))}
    </>,
  );

beforeEach(clearCodeRenderCache);

describe("Tallaby Classic's theme files", () => {
  it("are a valid site", () => {
    const result = validateSiteConfig(classicThemeConfig(), { serverChecks: CODE_SERVER_CHECKS });
    expect(result.success ? [] : result.issues).toEqual([]);
  });

  it("write a theme setting on every page, and nothing while it is unset", () => {
    const css = (values: Record<string, unknown>) => renderThemeCss({ css: THEME.css, settings: { ...THEME.settings, values } });
    const plain = css({});
    expect(plain).not.toMatch(/\{[{%]|!important/);
    expect(checkCss(plain)).toEqual([]);
    const all = css({ button_shape: "pill", button_background: "#112233", field_shape: "square", card_corners: "24", card_photo_border: false, cart_summary_background: "#eeeeee", header_shadow: true, header_menu_size: "18", scheme_3_background: "#000022" });
    for (const part of [/store-button \{ border-radius: 999px/, /background: #112233 !important/, /textarea, form select \{ border-radius: 0 /, /border-radius: 24px/, /photo \{ border: 0/, /background: #eeeeee/, /box-shadow: 0 2px/, /font-size: 18px/, /--colors-3-paper: #000022/]) expect(all).toMatch(part);
    expect(checkCss(all)).toEqual([]);
    // Every setting is used by a file.
    const used = JSON.stringify([THEME.css, THEME.sections, THEME.snippets]);
    const ids = (THEME.settings.schema as { settings: { id?: string; type: string }[] }[]).flatMap((group) => group.settings).filter((def) => def.type !== "paragraph").map((def) => def.id!);
    expect(ids.filter((id) => !used.includes(`settings.${id}`))).toEqual([]);
  });

  it("refuse a value or Liquid that would break the stylesheet", () => {
    const settings = { schema: [{ name: "A", settings: [{ type: "color", id: "tint", label: "Tint" }] }], values: { tint: "red; } body { display: none" } };
    expect(renderThemeCss({ css: ".a { color: {{ settings.tint | default: \"blue\" }}; }", settings })).toBe(".a { color: blue; }");
    expect(checkThemeCss({ css: ".a { {% if settings.tint %}color: red; }", settings })).not.toEqual([]);
    expect(checkThemeCss({ css: "@import url(https://evil.test/a.css);", settings })).not.toEqual([]);
    expect(checkThemeCss({ css: "{% store_element 'theme_switch' %}", settings })).not.toEqual([]);
  });

  it("are written once: a page holds only the values of its sections", () => {
    const { theme, pages } = classicThemeConfig();
    expect(JSON.stringify(pages)).not.toContain('"source":"{');
    expect(Object.keys(theme!.sections).length).toBe(26);
    const used = new Set(JSON.stringify(pages).match(/(?<="file":")[^"]+/g));
    expect(Object.keys(theme!.sections).filter((name) => !used.has(name)).sort()).toEqual(["footer", "header"]);
  });

  it("keep Classic's own pages, header, footer and look", () => {
    const [old, now] = [classicConfig(), classicThemeConfig()];
    expect(now.designSystem).toEqual(old.designSystem);
    expect([now.header, now.footer]).toEqual([old.header, old.footer]);
    expect(now.pages.filter((p) => !p.kind).map((p) => [p.slug, p.content.sections.map((s) => s.id)])).toEqual(old.pages.filter((p) => !p.kind).map((p) => [p.slug, p.content.sections.map((s) => s.id)]));
  });

  it("draw every shop page they have, with what a shopper needs there", () => {
    for (const kind of TEMPLATE_PAGE_KINDS) {
      const page = pageOf(kind);
      if (!page) continue;
      const product = kind === "product" ? { product: DEMO_PRODUCT } : {};
      const drawn = readThemePage(page.content.sections, context({ templatePage: kind, pageInfo: { title: "T" }, ...product }), "ar");
      expect(drawn.visible, kind).toBe(true);
      expect(neededPageParts(kind, { hasOptions: true }).filter((part) => !drawn.parts.has(part)), kind).toEqual([]);
    }
    expect(TEMPLATE_PAGE_KINDS.filter((kind) => !pageOf(kind))).toEqual([]);
  });

  it("ask for the lists their sections show", () => {
    const sources = (sections: SectionInstance[], product?: typeof DEMO_PRODUCT) => Object.values(collectCatalogQueries(sections, storeSectionRegistry, { product, codeSections: true }));
    const home = sources(SITE.pages.find((page) => page.isHome)!.content.sections);
    expect(home.length).toBeGreaterThanOrEqual(3);
    expect(sources(pageOf("product").content.sections, DEMO_PRODUCT)).not.toEqual([]);
  });

  it("sell the page's product", () => {
    const html = draw("product", { product: DEMO_PRODUCT });
    expect(html).toContain(`main-product__title">${DEMO_PRODUCT.title}</h1>`);
    expect(html).toContain("BUY</form>");
    expect(html).toContain("What buyers say");
  });

  it("list products with the store's one card, and its settings", () => {
    const row = pageOf("product").content.sections.at(-1)!;
    const node = row.componentTree![0]!.children[0]!;
    const card = { id: "p2", title: "Mug", href: "/products/mug", image: "https://a.b/1.jpg", secondImage: "https://a.b/2.jpg", price: 80, compareAtPrice: 100 };
    const html = (values: Record<string, unknown> = {}, locale: "ar" | "en" = "en") => {
      const base = context();
      const products = { [codeProductsKey(node.id)]: [card] };
      const lists = Object.fromEntries((["related", "newest"] as const).map((source) => [productSourceKey(node.id, { source, limit: 4 } as never), [card]]));
      const codeSections = { ...base.codeSections!, theme: { ...THEME, settings: { ...THEME.settings, values } } };
      return renderToStaticMarkup(<SectionRenderer instance={row} registry={storeSectionRegistry} ctx={{ ...base, locale, codeSections, catalog: { products: { ...products, ...lists }, categories: [] } } as RenderContext} />);
    };
    expect(html()).toContain("20% Off");
    expect(html()).toContain("product-card__image--back");
    expect(html()).toContain('data-tl-action="add-to-cart"');
    expect(html({}, "ar")).toContain("خصم 20%");
    const plain = html({ card_sale_badge: false, card_second_photo: false, card_add_button: false });
    for (const gone of ["20% Off", "product-card__image--back", "add-to-cart"]) expect(plain).not.toContain(gone);
  });

  it.each([
    ["with options", {}],
    ["without options", { variants: [] }],
    ["sold out", { inStock: false, quantity: 0, variants: DEMO_PRODUCT.variants.map((v) => ({ ...v, quantity: 0 })) }],
    ["a download", { digital: true, variants: [] }],
    ["bought at once", { directCheckout: true }],
    ["bare", { image: null, images: [], description: null, bulletPoints: [], brand: null, category: null, rating: null, reviewCount: 0, compareAtPrice: null, discountPercent: null, variants: [] }],
  ] as [string, Partial<typeof DEMO_PRODUCT>][])("sell a product %s, whatever the seller switches off", (_kind, over) => {
    const product = { ...DEMO_PRODUCT, ...over };
    const needed = neededPageParts("product", { hasOptions: product.variants.length > 0 });
    const [main, ...rest] = pageOf("product").content.sections;
    const root = main!.componentTree![0]!;
    const node = root.children[0]!;
    const defs = (node.props.schema as { settings: { id: string; type: string }[] }).settings;
    const off = Object.fromEntries(defs.filter((def) => def.type === "checkbox").map((def) => [def.id, false]));
    for (const settings of [{}, { ...off, thumbnails: "none", gallery_side: "end" }]) {
      const page = [{ ...main!, componentTree: [{ ...root, children: [{ ...node, props: { ...node.props, settings } }] }] }, ...rest];
      const { parts } = readThemePage(page, context({ templatePage: "product", product }), "ar");
      expect(needed.filter((part) => !parts.has(part))).toEqual([]);
      const html = renderToStaticMarkup(<SectionRenderer instance={page[0]!} registry={storeSectionRegistry} ctx={context({ templatePage: "product", product })} />);
      expect(html.match(/BUY<\/form>/g)).toHaveLength(1);
    }
  });

  it("write a post with its category, date and tags", () => {
    const pageInfo = { title: "Tips", href: "/blog/tips", publishedAt: "2026-12-01", readingMinutes: 3, author: "Mona", tags: ["skin care"], category: { name: "News", href: "/blog?category=c1" } };
    const html = draw("article", { pageInfo });
    expect(html).toContain('href="/en/blog?category=c1">News</a>');
    expect(html).toContain("2026-12-01 · 3 min read");
    expect(html).toContain("By Mona");
    expect(html).toContain('href="/en/blog?tag=skin+care"');
    expect(html).toContain("<b>article</b>");
    expect(html).not.toContain("more-posts__title");
  });

  it("list every category, however many, main ones first", () => {
    const categories = Array.from({ length: 60 }, (_, i) => ({ id: `c${i}`, key: `c${i}`, name: `Cat ${i}`, href: `/products?category=c${i}`, image: null, parentKey: i >= 40 ? "c0" : null }));
    const html = draw("list-collections", { pageInfo: { title: "Categories", categories } });
    expect(html).toContain("Categories</h1>");
    expect(html.match(/main-categories__name/g)).toHaveLength(40);
    expect(html).toContain('href="/en/products?category=c39"');
    expect(draw("list-collections", { pageInfo: { title: "Categories", categories: [] } })).toContain("No categories yet.");
  });

  it("say a missing page in the store's words", () => {
    const html = draw("not-found", { pageInfo: { title: "Gone", description: "It moved" } });
    expect(html).toContain("Gone</h1>");
    expect(html).toContain('href="/en"');
  });

  it("bring their stylesheet to code sections only", () => {
    const css = codePageCss(pageOf("product").content.sections, context().codeSections);
    expect(css).toContain(".product-card");
    expect(css).toMatch(/\.code-node[^{]*\.container/);
  });
});
