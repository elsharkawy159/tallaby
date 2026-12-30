import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readCodeProps } from "../../code/code-props";
import { clearCodeRenderCache, codePageCss, renderCodeNode } from "../../code/render-code.server";
import type { ComponentNode, SitePage } from "../../config/schema";
import type { ThemeFiles } from "../../config/theme-files";
import { collectCatalogQueries } from "../../core/registry";
import type { CodeSectionsContext, ProductSummary, RenderContext } from "../../core/types";
import { CATALOG_LIST_ID, MAX_LIST_LIMIT, catalogRows, codeNodesSection, productCatalogSection } from "../../elements/data";
import { SectionRenderer } from "../../render/render";
import { storeSectionRegistry } from "../../sections";
import { CODE_TEMPLATES, getCodeTemplate } from "../catalog";
import { catalogSection, liquidCatalogSection } from "./catalog-section";
import { kitSections } from "./compose";
import { productsGrid } from "./sections/products-grid";
import { productsShowcase } from "./sections/products-showcase";
import { story } from "./sections/story";

const pagesOf = (key: string) => getCodeTemplate(key)!.config().pages;
const kit = kitSections("t");
const home = (...sections: SitePage["content"]["sections"]) => [{ slug: "home", isHome: true, name: "Home", seo: {}, content: { sections } }] as unknown as SitePage[];
const card = { id: "card", type: "text", props: { bind: "title" }, children: [] } as ComponentNode;
const treeList = (columns = 4) =>
  ({ id: "tree", sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: "r", type: "section", props: {}, children: [{ id: "l", type: "productList", props: {}, style: { columns }, children: [card] }] }] }) as SitePage["content"]["sections"][number];

type Section = ReturnType<typeof catalogSection>;
const nodeOf = (section: Section): ComponentNode => section!.componentTree![0]!.children[0]!;
const settingsOf = (section: Section) => readCodeProps(nodeOf(section).props)!.settings;

const cs: CodeSectionsContext = { enabled: true, storeId: "store-a", preview: false, pageType: "catalog", passThrough: false, currency: "EGP" };
const rows = (n: number): ProductSummary[] => Array.from({ length: n }, (_, i) => ({ id: `r${i}`, title: `Row ${i}`, href: `/products/r${i}`, image: `/r${i}.webp`, price: i + 1, inStock: true }));
const draw = (section: Section, records: ProductSummary[], locale: "ar" | "en" = "en") => {
  const ctx = {
    mode: "public", locale, dir: locale === "ar" ? "rtl" : "ltr",
    store: { name: "Store", url: "https://x.tallaby.com" }, pages: [],
    catalog: { products: catalogRows(records), categories: [] },
    Link: () => null, imageUrl: (src: string) => src || null, formatPrice: (n: number) => `EGP ${n}`,
    codeSections: cs, renderCodeNode,
  } as unknown as RenderContext;
  return renderToStaticMarkup(createElement(SectionRenderer, { instance: section!, registry: storeSectionRegistry, ctx }));
};

beforeEach(() => clearCodeRenderCache());

describe("a theme made of files", () => {
  const theme = (card: string) => ({ version: 1, sections: {}, snippets: { "product-card": card }, settings: { schema: [], values: {} }, words: { ar: {}, en: {} }, css: "" }) as unknown as ThemeFiles;
  const drawTheme = (files: ThemeFiles) => {
    const section = catalogSection(pagesOf("pure"), { columns: 4, code: true, theme: files });
    const ctx = { mode: "public", locale: "en", dir: "ltr", store: { name: "Store", url: "https://x.tallaby.com" }, pages: [], catalog: { products: catalogRows(rows(3)), categories: [] }, Link: () => null, imageUrl: (src: string) => src, formatPrice: String, codeSections: { ...cs, snippets: new Map(Object.entries(files.snippets)), theme: files }, renderCodeNode } as unknown as RenderContext;
    return renderToStaticMarkup(createElement(SectionRenderer, { instance: section!, registry: storeSectionRegistry, ctx }));
  };

  it("draws the shop pages with its own card file, every product once", () => {
    const html = drawTheme(theme('<b class="mine">{{ product.title }} {{ add_label }}</b>'));
    expect(html.match(/<b class="mine">/g)).toHaveLength(3);
    expect(html).toContain("Row 2 Add to Cart");
    expect(html).toContain('class="shop-cards"');
  });

  it("keeps the home page's card without that file, or with code off", () => {
    const files = { ...theme(""), snippets: {} } as ThemeFiles;
    const plain = catalogSection(pagesOf("pure"), { columns: 4, code: true });
    expect(catalogSection(pagesOf("pure"), { columns: 4, code: true, theme: files })).toEqual(plain);
    expect(catalogSection(home(treeList()), { columns: 4, code: false, theme: theme("x") })).toEqual(productCatalogSection(home(treeList()), { columns: 4 }));
  });
});

describe("liquidCatalogSection", () => {
  it("reuses pure's home products grid, with its card and none of its heading, links or records", () => {
    const section = liquidCatalogSection(pagesOf("pure"), { columns: 3 });
    const settings = settingsOf(section);
    expect(nodeOf(section).id).toBe(CATALOG_LIST_ID);
    expect(settings).toMatchObject({ card_style: "shelf", layout: "grid", columns: 3, links: "none", title_from: "text", section_tone: "default", section_space: "default", section_width: "default" });
    for (const id of ["heading", "line", "button", "eyebrow"]) expect(settings[id], id).toEqual({ ar: "", en: "" });
    expect(settings).not.toHaveProperty("link");
    expect(settings.items).toEqual({ source: "newest", limit: MAX_LIST_LIMIT });
    expect(settingsOf(liquidCatalogSection(pagesOf("pure"), { columns: 4 })).columns).toBe(4);
  });

  it("leaves the store's own section untouched", () => {
    const pages = pagesOf("pure");
    const before = structuredClone(pages);
    liquidCatalogSection(pages, { columns: 3 });
    expect(pages).toEqual(before);
  });

  it("gives a Liquid site without a kit grid the kit's plain grid", () => {
    for (const section of [productsShowcase(), story()]) {
      expect(settingsOf(liquidCatalogSection(home(kit("x", section, { card_style: "overlay" })), { columns: 3 }))).toMatchObject({ card_style: "plain", layout: "grid", columns: 3 });
    }
  });

  it("is null for a site built from element trees", () => {
    expect(liquidCatalogSection(home(treeList()), { columns: 4 })).toBeNull();
    expect(liquidCatalogSection([], { columns: 4 })).toBeNull();
  });

  it("takes a rail with quick links as a plain grid, and keeps the seller's card settings and own CSS", () => {
    const rail = kit("rail", productsGrid({ layout: "rail" }), { card_style: "framed", photo_ratio: "square", actions: "hide", wishlist: true, links: "blocks", section_tone: "dark", categories: { source: "top", limit: 4 }, title_from: "category" }, [
      { type: "link", settings: { label: { ar: "رابط", en: "Tab" }, url: "/products" } },
    ]);
    nodeOf(rail).customCss = ".pc__title { color: red; }";
    const section = liquidCatalogSection(home(rail), { columns: 4 });
    expect(settingsOf(section)).toMatchObject({ card_style: "framed", photo_ratio: "square", actions: "hide", wishlist: true, layout: "grid", links: "none", section_tone: "default" });
    expect(nodeOf(section).customCss).toBe(".pc__title { color: red; }");
    expect(draw(section, rows(4))).not.toMatch(/pg--rail|pg__tab|<h2|class="sx/);
  });

  it("sets only what an older stored copy's schema has", () => {
    const old = kit("old", productsGrid({ cardStyle: "shelf", fitShortRows: false }));
    const props = nodeOf(old).props as { schema: { settings: { id?: string }[] } };
    const newer = ["eyebrow", "links", "links_style", "categories", "title_from", "section_tone", "section_space", "section_width", "motion_entrance"];
    props.schema.settings = props.schema.settings.filter((def) => !newer.includes(def.id ?? ""));
    const section = liquidCatalogSection(home(old), { columns: 3 });
    const settings = settingsOf(section);
    for (const id of newer) expect(settings, id).not.toHaveProperty(id);
    expect(settings).toMatchObject({ card_style: "shelf", columns: 3 });
    expect(draw(section, rows(24)).match(/<article/g)).toHaveLength(24);
  });

  it("skips a malformed code node", () => {
    const bad = kit("bad", productsGrid());
    nodeOf(bad).props = { apiVersion: 1, source: 5, schema: "x" };
    const empty = kit("none", productsGrid());
    nodeOf(empty).props = null as never;
    expect(settingsOf(liquidCatalogSection(home(bad, empty, kit("ok", productsGrid(), { card_style: "framed" })), { columns: 4 })).card_style).toBe("framed");
    expect(settingsOf(liquidCatalogSection(home(bad, empty), { columns: 4 })).card_style).toBe("plain");
  });
});

describe("drawing the page's rows", () => {
  it("draws all 24 rows in order, in both languages, with nothing over them", () => {
    for (const key of ["pure", "tallaby-classic", "loaf"]) {
      const section = liquidCatalogSection(pagesOf(key), { columns: 3 });
      for (const locale of ["ar", "en"] as const) {
        const warn = vi.spyOn(console, "warn");
        const html = draw(section, rows(24), locale);
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
        expect([...html.matchAll(/class="pc__title">Row (\d+)</g)].map((m) => Number(m[1])), key).toEqual(rows(24).map((_, i) => i));
        expect(html).toContain("pg--cols-3");
        expect(html).not.toMatch(/<h2|pg__links|pg__all|pg__foot/);
      }
    }
  });

  it("asks for no query: the rows are already loaded", () => {
    for (const template of CODE_TEMPLATES) {
      const section = liquidCatalogSection(template.config().pages, { columns: 4 });
      if (section) expect(collectCatalogQueries(codeNodesSection(section), storeSectionRegistry, { codeSections: true }), template.key).toEqual({});
    }
  });

  it("sits in the page's own width and keeps the asked columns for a short list", () => {
    const css = codePageCss([liquidCatalogSection(pagesOf("pure"), { columns: 3 })], cs);
    expect(css).toMatch(/\.pg__wrap\s*\{\s*display:\s*none/);
    expect(css).toMatch(/\.pg\.pg \.pg__list\s*\{[^}]*padding:\s*0/);
    expect(css).toMatch(/\.pg\.pg \.pg__list\s*\{\s*grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\)/);
  });
});

describe("catalogSection", () => {
  const grid = (style = "framed") => kit("grid", productsGrid(), { card_style: style });
  const pick = (pages: SitePage[], code = true) => nodeOf(catalogSection(pages, { columns: 4, code })).type;

  it("lets the first product list of the home page win, tree or Liquid", () => {
    expect(pick(home(grid(), treeList()))).toBe("code");
    expect(pick(home(treeList(), grid()))).toBe("productList");
    // A row list is no grid card; a Liquid list that is no kit grid is skipped.
    expect(pick(home(treeList(1), grid()))).toBe("code");
    expect(pick(home(kit("show", productsShowcase()), treeList()))).toBe("productList");
    expect(pick(home(kit("show", productsShowcase()), grid(), treeList()))).toBe("code");
    expect(pick(home(treeList(1), kit("s", story())))).toBe("productList");
  });

  it("gives a Liquid home with no kit grid and no tree list the kit's card", () => {
    expect(pick(home(kit("s", story())))).toBe("code");
    expect(pick(home(kit("show", productsShowcase())))).toBe("code");
  });

  it("keeps the tree card of themes whose Liquid list is hand written, and pure's own grid", () => {
    for (const key of ["yasmin", "noura", "dafa", "mihna", "jouri"]) {
      const pages = pagesOf(key);
      expect(catalogSection(pages, { columns: 4, code: true }), key).toEqual(productCatalogSection(pages));
    }
    const pure = catalogSection(pagesOf("pure"), { columns: 4, code: true });
    expect(pure).toEqual(liquidCatalogSection(pagesOf("pure"), { columns: 4 }));
    expect(settingsOf(pure).card_style).toBe("shelf");
  });

  it("uses the tree card while code sections are off, or nothing without one", () => {
    expect(pick(home(grid(), treeList()), false)).toBe("productList");
    expect(catalogSection(home(grid()), { columns: 4, code: false })).toBeNull();
  });

  it("has a section for every template, in the columns asked", () => {
    for (const template of CODE_TEMPLATES) {
      const { pages } = template.config();
      expect(liquidCatalogSection(pages, { columns: 4 }) ?? productCatalogSection(pages), template.key).not.toBeNull();
      const node = nodeOf(catalogSection(pages, { columns: 3, code: true }));
      expect(node.type === "code" ? readCodeProps(node.props)!.settings.columns : node.style?.columns, template.key).toBe(3);
    }
  });
});
