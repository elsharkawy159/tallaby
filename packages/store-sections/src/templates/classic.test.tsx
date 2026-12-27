import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CODE_SERVER_CHECKS } from "../code/code-node.server";
import type { CodeNodeProps } from "../code/code-node";
import { readCodeProps } from "../code/code-props";
import { storeContext } from "../code/from-tree/store.test-lib";
import { renderAsLive } from "../code/render-liquid.test-lib";
import { buildCodeScope, renderCodeHtml } from "../code/render-code.server";
import type { ComponentNode, SectionInstance } from "../config/schema";
import { validateSiteConfig } from "../config/validate";
import { collectCatalogQueries } from "../core/registry";
import { DEMO_PRODUCT } from "../core/demo-product";
import type { RenderContext } from "../core/types";
import { MAX_ELEMENT_DEPTH, MAX_NODES_PER_SECTION } from "../elements/registry";
import { countNodes, treeDepth } from "../elements/tree";
import { SectionRenderer } from "../render/render";
import { storeSectionRegistry } from "../sections";
import { isLiquidSection } from "./_liquid";
import { CLASSIC, CLASSIC_DESIGNS, classicConfig } from "./classic";
import { DEFAULT_TEMPLATE, TEMPLATE_JSON_END, TEMPLATE_JSON_START, getCodeTemplate, isLiquidTemplate, templateConfigJson, templateSeedSql } from "./catalog";
import { FROZEN_SEEDS, migrationSha256 } from "./frozen-seeds.test-utils";
import { drawChrome } from "../config/header";
import { resolveDemoCatalog } from "./demo-catalog";
import { templateStarter } from "./essentials";
import { prepareTemplateForStore, templateFormNeeds } from "./prepare";

/** The product page's product, with content so its content section draws. */
const PAGE_PRODUCT = { ...DEMO_PRODUCT, contentHtml: "<h3>المواصفات</h3><p>بطارية تدوم ٣٠ ساعة وشحن سريع ومقاومة للماء والعرق.</p>" };

const SEED = "0084_mobile_header_padding.sql";

/** The two library product lists every Liquid theme keeps as trees on its home (v10's, unchanged). */
const TREE_HOME = ["tallaby-classic-best-sellers", "tallaby-classic-products-category-carousel"];

const walk = (nodes: readonly ComponentNode[] | undefined): ComponentNode[] => (nodes ?? []).flatMap((n) => [n, ...walk(n.children)]);
const sections = (config = classicConfig()): SectionInstance[] => [config.header!, config.footer!, ...config.pages.flatMap((p) => p.content.sections)];
const codeProps = (section: SectionInstance) => section.componentTree![0]!.children[0]!.props as CodeNodeProps;
const treeSections = (config = classicConfig()) => sections(config).filter((s) => !isLiquidSection(s));
const liquidSections = (config = classicConfig()) => sections(config).filter(isLiquidSection);
/** Every `url` setting of a Liquid section and of its blocks. */
const codeUrls = (section: SectionInstance): string[] => {
  const props = codeProps(section);
  const urls = (defs: readonly { id?: string; type: string }[], values: Record<string, unknown>) =>
    defs.filter((d) => d.type === "url" && d.id && typeof values[d.id] === "string").map((d) => String(values[d.id!]));
  return [
    ...urls(props.schema.settings, props.settings),
    ...props.blocks.flatMap((b) => urls(props.schema.blocks.find((t) => t.type === b.type)?.settings ?? [], b.settings)),
  ];
};

const productsFor = (section: SectionInstance, product: object) =>
  Object.fromEntries(
    Object.entries(collectCatalogQueries([section], storeSectionRegistry))
      .filter(([, query]) => query.kind === "products")
      .map(([key]) => [key, [product]]),
  ) as RenderContext["catalog"]["products"];

const ctx = (catalog: RenderContext["catalog"]): RenderContext => ({
  mode: "public",
  locale: "ar",
  dir: "rtl",
  store: { name: "متجر", url: "https://x.tallaby.com" },
  pages: [],
  catalog,
  Link: ({ href, className, children }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
  imageUrl: (src) => src ?? null,
  formatPrice: (n) => `${n} EGP`,
  renderAddToCart: (p) => <button data-add={p.id}>add</button>,
  renderWishlistButton: (p) => <button data-wish={p.id}>wish</button>,
  forms: { f1: { id: "f1", fields: [{ key: "email", type: "email", label: "البريد", required: true, width: "full" }], submitLabel: "اشترك", successMessage: "" } },
  posts: [{ id: "b1", title: "مقال", excerpt: "سطر", href: "/blog/b1", image: null, date: "2026-10-02" }],
} as RenderContext);

const ALLOWED_HREF =
  /^(\/|\/(products|about|contact|faq|blog|cart|shipping|returns|privacy|terms)(\?.*)?|\/profile(\/wishlist|\/orders)?|https:\/\/(www\.instagram\.com|www\.facebook\.com|wa\.me)\/\d*|https:\/\/www\.tallaby\.com|tel:\+\d+|mailto:[^\s]+)$/;

describe("Tallaby Classic template", () => {
  it("is the default template, under the key stores already point at", () => {
    expect(DEFAULT_TEMPLATE).toBe(CLASSIC);
    expect(CLASSIC.key).toBe("tallaby-classic");
    expect(CLASSIC.isDefault).toBe(true);
    expect(getCodeTemplate("tallaby-classic")).toBe(CLASSIC);
  });

  it("is a valid SiteConfig: Liquid page sections, tree header, footer, product page and the two library product lists (v11)", () => {
    const result = validateSiteConfig(classicConfig(), { allowedSections: storeSectionRegistry.allowedSections(), serverChecks: CODE_SERVER_CHECKS });
    expect(result.success ? [] : result.issues).toEqual([]);
    expect(isLiquidTemplate(CLASSIC.key)).toBe(true);
    const config = classicConfig();
    // F-143i: the seller's Header & footer page reaches tree chrome only.
    for (const chrome of [config.header!, config.footer!]) {
      expect(isLiquidSection(chrome)).toBe(false);
      expect(chrome.source).toMatch(/^tallaby-(header|footer)@\d+$/);
    }
    for (const page of config.pages) {
      for (const section of page.content.sections) {
        expect(section.sectionId).toBe("custom-section");
        expect(section.componentTree).toHaveLength(1);
        expect(section.componentTree![0]!.type).toBe("section");
        if (page.kind === "product" || TREE_HOME.includes(section.id)) {
          // F-143h: the product page stays a library tree.
          expect(isLiquidSection(section), section.id).toBe(false);
          expect(section.source).toMatch(/^tallaby-[a-z-]+@\d+$/);
          expect(countNodes(section.componentTree!)).toBeLessThanOrEqual(MAX_NODES_PER_SECTION);
          expect(treeDepth(section.componentTree!)).toBeLessThanOrEqual(MAX_ELEMENT_DEPTH);
        } else {
          expect(isLiquidSection(section), section.id).toBe(true);
          expect(section.id).toMatch(/^tallaby-classic-[a-z-]+$/);
        }
      }
    }
  });

  it("has home, about, contact, faq, privacy, terms and product pages with unique node ids", () => {
    const config = classicConfig();
    expect(config.pages.map((p) => [p.slug, p.isHome])).toEqual([
      ["home", true],
      ["about", false],
      ["contact", false],
      ["faq", false],
      ["privacy", false],
      ["terms", false],
      ["product", false],
    ]);
    for (const page of config.pages) expect(CLASSIC.pageNames[page.slug]?.ar).toBe(page.name);
    const ids = sections().flatMap((s) => walk(s.componentTree).map((n) => n.id));
    expect(new Set(ids).size).toBe(ids.length);
    const sectionIds = sections().map((s) => s.id);
    expect(new Set(sectionIds).size).toBe(sectionIds.length);
  });

  it("writes every text in Arabic with an English translation", () => {
    for (const node of treeSections().flatMap((s) => walk(s.componentTree))) {
      const props = node.props as Record<string, unknown> & { translations?: { en?: Record<string, unknown> } };
      for (const key of ["text", "title", "label", "alt"] as const) {
        const value = props[key];
        if (typeof value === "string" && /[؀-ۿ]/.test(value) && !/^[٠-٩ ]+$/.test(value)) {
          expect(props.translations?.en?.[key], `${node.id}.${key}`).toBeTruthy();
        }
      }
    }
    for (const section of liquidSections()) {
      const code = readCodeProps(section.componentTree![0]!.children[0]!.props)!;
      const texts = [
        ...code.schema.settings.map((def) => [def, code.settings] as const),
        ...code.blocks.flatMap((b) => (code.schema.blocks.find((t) => t.type === b.type)?.settings ?? []).map((def) => [def, b.settings] as const)),
      ];
      for (const [def, values] of texts) {
        if (def.type !== "text" && def.type !== "textarea") continue;
        const value = values[def.id] as { ar: string; en: string } | undefined;
        if (!value || (!value.ar.trim() && !value.en.trim())) continue;
        expect(value.ar.trim(), `${section.id}.${def.id}`).not.toBe("");
        expect(value.en.trim(), `${section.id}.${def.id}`).not.toBe("");
        expect(/[؀-ۿ]/.test(value.ar) || /^[\d٠-٩ ]+$/.test(value.ar), `${section.id}.${def.id}: "${value.ar}"`).toBe(true);
      }
    }
  });

  it("only links inside the store (system pages and its own pages), social links and the Powered by line", () => {
    for (const node of treeSections().flatMap((s) => walk(s.componentTree))) {
      const href = (node.props as { href?: unknown }).href;
      if (typeof href === "string") expect(href, node.id).toMatch(ALLOWED_HREF);
    }
    const urls = liquidSections().flatMap((s) => codeUrls(s).map((url) => [s.id, url] as const));
    expect(urls.length).toBeGreaterThan(5);
    for (const [id, url] of urls) expect(url, id).toMatch(ALLOWED_HREF);
  });

  it("binds its forms and fills in the store's name and first letter", () => {
    const config = classicConfig();
    expect(templateFormNeeds(config)).toEqual(["newsletter", "contact"]);
    const fitted = prepareTemplateForStore(config, { defaultLocale: "ar", storeName: "nour shop", formIds: { newsletter: "f-news", contact: "f-contact" }, year: 2027 });
    const formOf = (id: string) => codeProps(fitted.pages.flatMap((p) => p.content.sections).find((s) => s.id === id)!).settings.form;
    expect(formOf("tallaby-classic-newsletter")).toBe("f-news");
    expect(formOf("tallaby-classic-contact")).toBe("f-contact");
    const header = walk(fitted.header!.componentTree);
    expect(header.find((n) => n.props.role === "storeName")!.props.text).toBe("nour shop");
    expect(header.find((n) => n.props.role === "storeInitial")!.props.text).toBe("N");
    const welcome = header.filter((n) => n.props.role === "storeWelcome");
    expect(welcome.length).toBeGreaterThan(1);
    expect(new Set(welcome.map((n) => n.props.text))).toEqual(new Set(["أهلًا بك في nour shop"]));
    const english = walk(prepareTemplateForStore(config, { defaultLocale: "en", storeName: "nour shop" }).header!.componentTree);
    expect(english.find((n) => n.props.role === "storeWelcome")!.props.text).toBe("Welcome to nour shop");
    expect(walk(fitted.footer!.componentTree).find((n) => n.props.role === "copyright")!.props.text).toBe("© ٢٠٢٧ nour shop. كل الحقوق محفوظة.");
    expect(validateSiteConfig(fitted, { serverChecks: CODE_SERVER_CHECKS }).success).toBe(true);
  });

  it("renders every tree section with store data, wishlist and cart buttons included", () => {
    const product = { id: "p1", title: "سماعة", href: "/products/p1", image: "https://cdn.test/p1.jpg", price: 900, compareAtPrice: 1200, rating: 4.6 };
    const fitted = prepareTemplateForStore(classicConfig(), { defaultLocale: "ar", formIds: { newsletter: "f1", contact: "f1" } });
    // Only the product page's sections get the page's product; the other pages render without one.
    const productSections = new Set(fitted.pages.filter((p) => p.kind === "product").flatMap((p) => p.content.sections));
    for (const section of treeSections(fitted)) {
      const products = productsFor(section, product);
      const categories = [{ id: "c1", key: "c1", name: "سماعات", href: "/products?category=c1", image: "https://cdn.test/c1.jpg", productCount: 3 }];
      const html = renderToStaticMarkup(<SectionRenderer instance={section} registry={storeSectionRegistry} ctx={productSections.has(section) ? { ...ctx({ products, categories }), product: PAGE_PRODUCT } : ctx({ products, categories })} defaultLocale="ar" />);
      expect(html.length, section.id).toBeGreaterThan(200);
      if (Object.keys(products).length) {
        expect(html).toContain('data-add="p1"');
        // The library's product card has no wishlist heart (home page, v8); Classic's own card (the product page) has.
        if (walk(section.componentTree).some((n) => n.type === "wishlistButton")) expect(html).toContain('data-wish="p1"');
        expect(html).toContain("/products/p1");
      }
    }
  });

  for (const locale of ["ar", "en"] as const) {
    it.each(["full", "empty"])(`renders every Liquid section in ${locale} with a %s catalogue: one h1 a page, no errors`, (catalogue) => {
      const fitted = prepareTemplateForStore(classicConfig(), { defaultLocale: "ar", formIds: { newsletter: "f1", contact: "f1" } });
      for (const page of fitted.pages.filter((p) => p.kind !== "product")) {
        const liquid = page.content.sections.filter(isLiquidSection);
        const c = storeContext(locale, "bare");
        c.catalog = resolveDemoCatalog(collectCatalogQueries(liquid, storeSectionRegistry, { codeSections: true }), catalogue === "full" ? CLASSIC.demo : null, locale);
        let html = "";
        for (const section of liquid) {
          const node = section.componentTree![0]!.children[0]!;
          const code = readCodeProps(node.props)!;
          expect(renderAsLive(code.source, buildCodeScope(node, code, c, c.codeSections!, undefined), { locale, currency: "EGP" }).error, section.id).toBeUndefined();
          html += renderCodeHtml(node, c);
        }
        expect(html.match(/<h1[ >]/g), page.slug).toHaveLength(1);
        expect(html).not.toMatch(/<script/);
        if (page.isHome && catalogue === "full") {
          expect(html).toContain(CLASSIC.demo.products[0]!.title[locale]);
          for (const group of CLASSIC.demo.categories) expect(html).toContain(group.name[locale].replace(/&/g, "&amp;"));
          // The Liquid new-arrivals row shows the four newest with a cart button each (the grid and the carousel are trees).
          expect(html.match(/data-tl-action="add-to-cart"/g) ?? []).toHaveLength(4);
        }
      }
    });
  }

  it("is what a new store goes live with: a simple home, a short About and nothing made up (owner, 2026-12-04)", () => {
    const site = templateStarter(classicConfig());
    const ids = (slug: string) => site.pages.find((p) => p.slug === slug)!.content.sections.map((s) => s.id);
    expect(ids("home")).toEqual([
      "tallaby-classic-hero",
      "tallaby-classic-collections",
      "tallaby-classic-best-sellers",
      "tallaby-classic-products",
      "tallaby-classic-products-category-carousel",
      "tallaby-classic-newsletter",
    ]);
    expect(ids("about")).toEqual(["tallaby-classic-about-header", "tallaby-classic-about-text"]);
    expect(walk(site.header!.componentTree).some((n) => n.props.href === "/about")).toBe(false);
    expect(walk(site.footer!.componentTree).some((n) => n.props.href === "/about")).toBe(true);
    // What the site says: tree nodes and Liquid settings (a kit section's code names its empty address and hours parts).
    const said = JSON.stringify([treeSections(site).map((s) => s.componentTree), liquidSections(site).map((s) => [codeProps(s).settings, codeProps(s).blocks])]);
    expect(said).not.toMatch(/الزمالك|Zamalek|مواعيد العمل|25K/);
    for (const section of liquidSections(site)) for (const id of ["address", "hours", "map_link"]) { const value = codeProps(section).settings[id]; expect(typeof value === "string" ? value : ((value as { ar?: string } | undefined)?.ar ?? ""), `${section.id}.${id}`).toBe(""); }
    expect(templateFormNeeds(site)).toEqual(["newsletter", "contact"]);
    const lists = site.pages.find((p) => p.isHome)!.content.sections.flatMap((s) => walk(s.componentTree)).filter((n) => n.props.paginate === true);
    expect(lists).toHaveLength(1);
    expect(validateSiteConfig(site, { allowedSections: storeSectionRegistry.allowedSections(), serverChecks: CODE_SERVER_CHECKS }).success).toBe(true);
  });

  it("drops the Blog link from the header, its burger menu and the footer while the store has no post", () => {
    const { header, footer } = classicConfig();
    const blogLinks = (part: "header" | "footer", hideBlog: boolean) =>
      walk(drawChrome(part === "header" ? header : footer, part, { translated: false, hasLogo: false, locale: "ar", hideBlog })!.componentTree).filter((n) => n.props.href === "/blog");
    expect(blogLinks("header", false).length).toBeGreaterThan(1);
    expect(blogLinks("footer", false)).toHaveLength(1);
    expect(blogLinks("header", true)).toEqual([]);
    expect(blogLinks("footer", true)).toEqual([]);
    // The stored header keeps its link: it comes back with the first post.
    expect(walk(header!.componentTree).some((n) => n.props.href === "/blog")).toBe(true);
  });

  it("hides product sections for a store with no products", () => {
    const section = sections().find((s) => s.id === "tallaby-classic-best-sellers")!;
    const html = renderToStaticMarkup(<SectionRenderer instance={section} registry={storeSectionRegistry} ctx={ctx({ products: {}, categories: [] })} defaultLocale="ar" />);
    expect(html).not.toContain("الأكثر مبيعًا");
  });

  it("has a demo catalog with photos for every product and category", () => {
    expect(CLASSIC.demo.products.length).toBeGreaterThanOrEqual(8);
    for (const p of CLASSIC.demo.products) {
      expect(p.image).toMatch(/^https:\/\/images\.pexels\.com\/photos\/\d+\//);
      expect(CLASSIC.demo.categories.some((c) => c.id === p.categoryId)).toBe(true);
    }
    expect(CLASSIC_DESIGNS.every((d) => d.id.startsWith("tallaby-"))).toBe(true);
  });

  // frozen: applied on staging and production 2026-10-20; DB is the master copy (admin website builder).
  it("keeps the applied 0084 seed unchanged (frozen)", () => {
    expect(migrationSha256(SEED)).toBe(FROZEN_SEEDS[SEED]);
  });

  it("still generates a seed whose config passes validateSiteConfig", () => {
    const seed = templateSeedSql(CLASSIC, SEED);
    expect(seed).not.toContain("DO UPDATE");
    expect(seed).toMatch(/true,\s+true,\s+false,\s+ids\.version_id/); // is_default, is_active, is_premium
    const json = seed.split(TEMPLATE_JSON_START)[1]!.split(TEMPLATE_JSON_END)[0]!.trim().replace(/^'|'::jsonb,$/g, "").replace(/''/g, "'");
    expect(JSON.parse(json)).toEqual(JSON.parse(templateConfigJson(CLASSIC)));
    const validated = validateSiteConfig(JSON.parse(json));
    expect(validated.success, JSON.stringify(validated.success ? "" : validated.issues)).toBe(true);
  });
});
