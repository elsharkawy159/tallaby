/**
 * Tallaby Classic as a theme of files (ROADMAP F-148, design
 * docs/superpowers/specs/2026-12-30-theme-files-classic-design.md): the same
 * look as `classicConfig()`, with one shared file per section, snippets, words,
 * settings and a stylesheet, and every shop page drawn by the theme.
 *
 * It is built from `classicConfig()` (or that with a niche's content,
 * `niche-content.ts`), so Classic's copy, photos and links have one source. The
 * header and footer stay stored as element trees too: the seller's Header &
 * footer page edits those, and `./chrome.ts` draws what it sets. Used only while the `theme_files` switch is on.
 */
import type { CodeNodeProps } from "../../../code/code-node";
import { templatePageSlug, type TemplatePageKind } from "../../../config/product-page.lib";
import type { ComponentNode, PageContent, SectionInstance, SiteConfig, SitePage } from "../../../config/schema";
import type { ThemeFiles, ThemeSection } from "../../../config/theme-files";
import { DEFAULT_THEME_LAYOUT } from "../../../config/theme-layout";
import type { Localized } from "../../../core/types";
import { L } from "../../../designs/_kit";
import { classicConfig } from "../index";
import { CLASSIC_CHROME, CLASSIC_CHROME_SNIPPETS, CLASSIC_CHROME_WORDS } from "./chrome";
import { CLASSIC_SECTIONS } from "./sections";
import { CLASSIC_SETTINGS_SCHEMA } from "./settings";
import { CLASSIC_SNIPPETS } from "./snippets";
import { CLASSIC_THEME_CSS } from "./theme-css";
import { CLASSIC_WORDS } from "./words";

type FileName = keyof typeof CLASSIC_SECTIONS;

/** The file each Liquid section of `classicConfig()` becomes, by its id: one file for every section with the same code. */
const KIT_FILES: Readonly<Record<string, string>> = {
  "tallaby-classic-hero": "slideshow",
  "tallaby-classic-collections": "collection-list",
  "tallaby-classic-products": "product-grid",
  "tallaby-classic-newsletter": "newsletter",
  "tallaby-classic-about-header": "page-header",
  "tallaby-classic-contact-header": "page-header",
  "tallaby-classic-faq-header": "page-header",
  "tallaby-classic-privacy-header": "page-header",
  "tallaby-classic-terms-header": "page-header",
  "tallaby-classic-about-text": "rich-text",
  "tallaby-classic-contact": "contact-form",
  "tallaby-classic-faq": "faq",
  "tallaby-classic-privacy": "policy",
  "tallaby-classic-terms": "policy",
};
/** The element trees of the home page, each drawn by one of Classic's own files. */
const TREE_FILES: Readonly<Record<string, FileName>> = {
  "tallaby-classic-best-sellers": "best-sellers",
  "tallaby-classic-products-category-carousel": "category-products",
};

/** A page's section that draws a file, with its own values. */
export function placeFile(id: string, file: string, settings: Record<string, unknown> = {}, blocks: CodeNodeProps["blocks"] = []): SectionInstance {
  return {
    id,
    sectionId: "custom-section",
    version: 1,
    props: {},
    componentTree: [
      {
        id: `section-${id}`,
        type: "section",
        props: {},
        style: { paddingTop: 0, paddingBottom: 0 },
        children: [{ id: `code-${id}`, type: "code", props: { apiVersion: 1, file, settings, blocks }, children: [] }],
      },
    ],
  };
}

const codeOf = (section: SectionInstance): ComponentNode | undefined => section.componentTree?.[0]?.children.find((node) => node.type === "code");

/** The shop pages: their file and what else is on them. */
export const SHOP_PAGES: readonly { kind: TemplatePageKind; name: Localized; files: readonly FileName[] }[] = [
  { kind: "product", name: L("صفحة المنتج", "Product page"), files: ["main-product", "product-content", "product-reviews", "related-products"] },
  { kind: "collection", name: L("صفحة القسم", "Category page"), files: ["main-collection"] },
  { kind: "list-collections", name: L("كل الأقسام", "All categories"), files: ["main-list-collections"] },
  { kind: "search", name: L("نتائج البحث", "Search results"), files: ["main-collection"] },
  { kind: "cart", name: L("السلة", "Cart"), files: ["main-cart"] },
  { kind: "blog", name: L("المدونة", "Blog"), files: ["main-blog"] },
  { kind: "article", name: L("المقال", "Post"), files: ["main-article", "more-posts"] },
  { kind: "not-found", name: L("الصفحة غير موجودة", "Page not found"), files: ["main-404"] },
  { kind: "login", name: L("تسجيل الدخول", "Sign in"), files: ["main-login"] },
  { kind: "account", name: L("حساب العميل", "Customer account"), files: ["main-account"] },
];

/** One of them for the theme `key`. */
export const shopPage = (key: string, { kind, name, files }: (typeof SHOP_PAGES)[number], locale: string): SitePage => ({
  kind,
  slug: templatePageSlug(kind),
  isHome: false,
  name: name[locale === "en" ? "en" : "ar"],
  names: name,
  showInNav: false,
  seo: {},
  content: { sections: files.map((file) => placeFile(`${key}-${kind}-${file}`, file)) },
});

/** Classic's theme files with its pages, as a store holds them. `base`: Classic's site, with a niche's content or without. */
export function classicThemeConfig(base: SiteConfig = classicConfig()): SiteConfig {
  const sections: Record<string, ThemeSection> = { ...CLASSIC_CHROME, ...CLASSIC_SECTIONS };
  const convert = (section: SectionInstance): SectionInstance => {
    const own = TREE_FILES[section.id];
    if (own) return placeFile(section.id, own);
    const name = KIT_FILES[section.id];
    const node = codeOf(section);
    if (!name || !node) throw new Error(`Classic theme: no file for section ${section.id}`);
    const { source, css, schema, settings, blocks } = node.props as unknown as CodeNodeProps;
    const file: ThemeSection = { source, ...(css && { css }), schema: schema as unknown as ThemeSection["schema"] };
    const known = sections[name];
    if (known && JSON.stringify(known) !== JSON.stringify(file)) throw new Error(`Classic theme: ${section.id} is not the same code as ${name}`);
    sections[name] = file;
    return { ...section, componentTree: [{ ...section.componentTree![0]!, children: [{ ...node, props: { apiVersion: 1, file: name, settings, blocks } }] }] };
  };
  const content = (page: SitePage): PageContent => ({ ...page.content, sections: page.content.sections.map(convert) });
  const pages = base.pages.filter((page) => page.kind !== "product").map((page) => ({ ...page, content: content(page) }));
  const theme: ThemeFiles = {
    version: 1,
    sections,
    snippets: { ...CLASSIC_SNIPPETS, ...CLASSIC_CHROME_SNIPPETS },
    settings: { schema: structuredClone(CLASSIC_SETTINGS_SCHEMA), values: {} },
    words: { ar: { ...CLASSIC_WORDS.ar, ...CLASSIC_CHROME_WORDS.ar }, en: { ...CLASSIC_WORDS.en, ...CLASSIC_CHROME_WORDS.en } },
    css: CLASSIC_THEME_CSS,
    layout: DEFAULT_THEME_LAYOUT,
  };
  return { ...base, pages: [...pages, ...SHOP_PAGES.map((page) => shopPage("tallaby-classic", page, base.settings.defaultLocale))], theme };
}
