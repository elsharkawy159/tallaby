/** The checks that hold for every theme as files but Classic (ROADMAP F-148). Its look is checked by `compare-code.mjs --theme-pages <key>`. */
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { CODE_SERVER_CHECKS } from "../../code/code-node.server";
import { clearCodeRenderCache, readThemePage, renderCodeNode } from "../../code/render-code.server";
import { checkCss } from "../../code/scope-css";
import { neededPageParts } from "../../code/store-elements";
import { renderThemeCss } from "../../code/theme-css.server";
import { namesChromeFile } from "../../config/chrome-file";
import { isCodePart } from "../../config/header";
import { TEMPLATE_PAGE_KINDS } from "../../config/product-page.lib";
import type { SiteConfig } from "../../config/schema";
import { withoutThemeFiles, withThemeFiles } from "../../config/theme-files";
import { validateSiteConfig } from "../../config/validate";
import { DEMO_PRODUCT } from "../../core/demo-product";
import type { RenderContext } from "../../core/types";
import { SectionRenderer } from "../../render/render";
import { storeSectionRegistry } from "../../sections";
import { catalogSection } from "../kit/catalog-section";
import { templateEssentials } from "../essentials";
import { templateFormNeeds } from "../prepare";
import { themeFilesConfig } from "../theme-files";
import type { TemplateDefinition } from "../types";

const ids = (site: SiteConfig) => site.pages.filter((page) => !page.kind || page.kind === "product").map((page) => [page.slug, page.content.sections.map((s) => s.id)]);

export const testThemeFiles = (themes: readonly TemplateDefinition[]) => describe.each(themes.map((theme) => [theme.key, theme] as const))("%s as theme files", (key, template) => {
  beforeEach(clearCodeRenderCache);

  const base = template.config();
  const stored = themeFilesConfig(key, base);
  const site = withThemeFiles(stored);
  const theme = site.theme!;
  const pageOf = (kind: string) => site.pages.find((page) => page.kind === kind)!;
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
      codeSections: { enabled: true, storeId: "s1", pageType: "page", passThrough: false, currency: "EGP", defaultLocale: "ar", snippets: new Map(Object.entries(theme.snippets)), theme },
      renderCodeNode,
      renderPagePart: (type) => <b>{type}</b>,
      renderProductBuyBox: () => <form>BUY</form>,
      ...over,
    }) as RenderContext;

  it("is a valid site that keeps its design system and section ids", () => {
    const result = validateSiteConfig(stored, { serverChecks: CODE_SERVER_CHECKS });
    expect(result.success ? [] : result.issues).toEqual([]);
    expect(stored.designSystem).toEqual(base.designSystem);
    expect(ids(stored)).toEqual(ids(base));
  });

  it("asks a store for the same forms as before, so none of its forms hides", () => {
    expect(templateFormNeeds(site).sort()).toEqual(templateFormNeeds(base).sort());
  });

  it("writes its code once: pages, header and footer hold only values", () => {
    const { theme: _files, ...rest } = stored;
    expect(JSON.stringify(rest)).not.toMatch(/"source":"[^"]*[{<]/);
    expect(withoutThemeFiles(site)).toEqual(stored);
    const used = new Set(JSON.stringify(rest).match(/(?<="file":")[^"]+/g));
    expect(Object.keys(theme.sections).filter((name) => !used.has(name))).toEqual([]);
  });

  it("has its header and footer as files", () => {
    for (const part of ["header", "footer"] as const) {
      expect(isCodePart(stored[part]!), part).toBe(true);
      expect(namesChromeFile(part, stored[part]), part).toBe(true);
    }
  });

  it("uses every theme setting it offers, and writes valid CSS", () => {
    const used = JSON.stringify([theme.css, theme.sections, theme.snippets]);
    const offered = (theme.settings.schema as { settings: { id?: string; type: string }[] }[]).flatMap((group) => group.settings).filter((def) => def.type !== "paragraph").map((def) => def.id!);
    // The shop pages read `shop_card` themselves (`catalogSection`).
    expect(offered.filter((id) => id !== "shop_card" && !used.includes(`settings.${id}`))).toEqual([]);
    const css = renderThemeCss({ css: theme.css, settings: theme.settings });
    expect(css).not.toMatch(/\{[{%]/);
    expect(checkCss(css)).toEqual([]);
  });

  it("draws the theme's own card on every page: the button its related products had", () => {
    const cart = JSON.stringify(base.pages.find((page) => page.kind === "product")).match(/"look":"(icon|outline)"/)?.[1];
    const { card_look: look = "framed" } = theme.settings.values as { card_look?: string };
    expect(cart ?? "button").toBe(look === "outline" ? "outline" : look === "icon" || look === "compact" ? "icon" : "button");
    expect(renderThemeCss({ css: theme.css, settings: theme.settings }).includes("1.5px solid var(--sf-brand)")).toBe(look === "outline");
  });

  it("keeps the card its category pages had, when its home page has a grid of its own", () => {
    const [was, now] = [base, site].map(({ pages }, i) => catalogSection(pages, { columns: 4, code: true, theme: i ? theme : null }));
    const code = (section: typeof was) => { const { source, css } = section!.componentTree![0]!.children[0]!.props; return { source, css }; };
    if (theme.settings.values.shop_card === "home") expect(code(now)).toEqual(code(was));
    else expect(code(now).source).toMatch(/render 'product-card'.*mark_sold: true/);
    // The sold-out mark is the shop pages' alone: the home page never had it.
    expect(JSON.stringify(theme.sections)).not.toContain("mark_sold");
  });

  it("draws every shop page with what a shopper needs there", () => {
    expect(TEMPLATE_PAGE_KINDS.filter((kind) => !pageOf(kind))).toEqual([]);
    for (const kind of TEMPLATE_PAGE_KINDS) {
      const drawn = readThemePage(pageOf(kind).content.sections, context({ templatePage: kind, pageInfo: { title: "T" }, ...(kind === "product" && { product: DEMO_PRODUCT }) }), "ar");
      expect(drawn.visible, kind).toBe(true);
      expect(neededPageParts(kind, { hasOptions: true }).filter((part) => !drawn.parts.has(part)), kind).toEqual([]);
    }
  });

  it.each([
    ["with options", {}],
    ["without options", { variants: [] }],
    ["sold out", { inStock: false, quantity: 0, variants: DEMO_PRODUCT.variants.map((v) => ({ ...v, quantity: 0 })) }],
    ["a download", { digital: true, variants: [] }],
    ["bare", { image: null, images: [], description: null, bulletPoints: [], brand: null, category: null, rating: null, reviewCount: 0, compareAtPrice: null, discountPercent: null, variants: [] }],
  ] as [string, Partial<typeof DEMO_PRODUCT>][])("sells a product %s, whatever the seller switches off", (_kind, over) => {
    const product = { ...DEMO_PRODUCT, ...over };
    const needed = neededPageParts("product", { hasOptions: product.variants.length > 0 });
    const [main, ...rest] = pageOf("product").content.sections;
    const root = main!.componentTree![0]!;
    const node = root.children[0]!;
    const defs = (node.props.schema as { settings: { id: string; type: string }[] }).settings;
    const off = Object.fromEntries(defs.filter((def) => def.type === "checkbox").map((def) => [def.id, false]));
    for (const settings of [node.props.settings, { ...off, thumbnails: "none", gallery_side: "end" }]) {
      const page = [{ ...main!, componentTree: [{ ...root, children: [{ ...node, props: { ...node.props, settings } }] }] }, ...rest];
      const { parts } = readThemePage(page, context({ templatePage: "product", product }), "ar");
      expect(needed.filter((part) => !parts.has(part))).toEqual([]);
      const html = renderToStaticMarkup(<SectionRenderer instance={page[0]!} registry={storeSectionRegistry} ctx={context({ templatePage: "product", product })} />);
      expect(html.match(/BUY<\/form>/g)).toHaveLength(1);
    }
  });

  it("starts a store with the same sections as before, never its demo copy", () => {
    expect(ids(templateEssentials(site))).toEqual(ids(templateEssentials(base)));
  });
});
