/**
 * A flagship theme (ROADMAP F-179) as a theme of files (F-148, design
 * docs/superpowers/specs/2026-12-30-flagship-theme-files-design.md): the same
 * look, with one file per section, every shop page and Classic's shared
 * snippets, words and theme settings.
 *
 * All flagships have one skeleton, so this converts any of them: its own Liquid
 * sections, header and footer become files as they are; the five sections that
 * are still element trees are drawn by `./sections.ts`, set to the look the
 * tree has. A page keeps its section ids: installs and stores' pages use them.
 */
import type { CodeNodeProps } from "../../code/code-node";
import { chromeCodeNode } from "../../config/header";
import type { ComponentNode, SectionInstance, SiteConfig, SitePage } from "../../config/schema";
import type { ThemeFiles, ThemeSection } from "../../config/theme-files";
import { DEFAULT_THEME_LAYOUT } from "../../config/theme-layout";
import { L } from "../../designs/_kit";
import { placeFile, SHOP_PAGES, shopPage } from "../classic/theme";
import { CLASSIC_SECTIONS } from "../classic/theme/sections";
import { CLASSIC_SETTINGS_SCHEMA } from "../classic/theme/settings";
import { CLASSIC_SNIPPETS } from "../classic/theme/snippets";
import { CLASSIC_WORDS } from "../classic/theme/words";
import { FLAGSHIP_SECTIONS } from "./sections";
import { FLAGSHIP_THEME_CSS } from "./theme-css";

/** The flagships that are theme files. Add a key once `compare-code.mjs --theme-pages <key>` shows no difference. */
export const FLAGSHIP_FILE_THEMES: readonly string[] = ["shoala", "khizana", "minaa", "rashfa", "mazag", "bakkal", "balsam", "taaqa", "sukkar", "aleef", "sikka", "dukkan", "farfasha", "sharbat", "shabaka", "misk", "nabda", "safra", "lamaa", "hamra", "ghurfa", "raff", "nakhla", "zirr", "ghafwa", "halaba", "hayta", "khallat", "hadiyya", "mukhayyam", "motor", "kurrasa", "jadila", "haql", "fundoq", "dabdoub", "mashrabiya", "souf"];

type Settings = Record<string, unknown>;
type SharedFile = keyof typeof FLAGSHIP_SECTIONS;

function findNode(nodes: readonly ComponentNode[] | undefined, match: (node: ComponentNode) => boolean): ComponentNode | undefined {
  for (const node of nodes ?? []) {
    const found = match(node) ? node : findNode(node.children, match);
    if (found) return found;
  }
  return undefined;
}
const byType = (section: SectionInstance, type: string) => findNode(section.componentTree, (node) => node.type === type);
const background = (node: ComponentNode | undefined) => (node?.style as { background?: unknown } | undefined)?.background;

/** The file that draws a library section, by the section's id without the theme's key, and the settings that give it the tree's look. */
const TREES: Readonly<Record<string, { file: SharedFile; settings?: (section: SectionInstance) => Settings }>> = {
  "contact-form": { file: "contact-form", settings: (section) => ({ form: byType(section, "storeForm")?.props.formId ?? "contact" }) },
  "product-main": {
    file: "main-product",
    settings: (section) => {
      const gallery = byType(section, "productGallery");
      const column = findNode(section.componentTree, (node) => node.children.some((child) => child.type === "productBuyBox"));
      return {
        thumbnails: gallery?.props.thumbs ?? "bottom",
        gallery_side: (gallery?.style as { order?: unknown } | undefined)?.order === 2 ? "end" : "start",
        surface: background(column) === "secondary" ? "shelf" : background(column) === "background" ? "card" : "flat",
        ...(byType(section, "productBuyBox")?.props.variant === "outline" && { button: "outline" }),
      };
    },
  },
  "product-content": { file: "product-content" },
  "product-reviews": {
    file: "product-reviews",
    settings: (section) => {
      const color = background(section.componentTree?.[0]);
      return { band: color === "primary" ? "brand" : color === "secondary" ? "shelf" : "paper" };
    },
  },
  "product-related": { file: "related-products" },
};

/** The shop pages a flagship takes from Classic: all but the product page, which is its own. */
const OTHER_SHOP_PAGES = SHOP_PAGES.filter((page) => page.kind !== "product");

/** The look of the product card on every page that uses the shared one. */
const CARD_LOOK = {
  type: "select",
  id: "card_look",
  label: L("شكل البطاقة", "Card look"),
  options: [{ value: "framed", label: L("بطاقة وزر ملوّن", "Card with a filled button") }, { value: "outline", label: L("بدون بطاقة، وزر بإطار", "No card, outline button") }],
  default: "framed",
};

/** Classic's settings without its header's, with the card's look, and with the line around the card instead of the photo. */
const SETTINGS_SCHEMA = CLASSIC_SETTINGS_SCHEMA.filter((group) => !group.settings.some((def) => def.id.startsWith("header_"))).map((group) => ({
  ...group,
  settings: group.settings.flatMap((def): object[] =>
    def.id === "card_about" ? [{ ...def, content: L("للمنتجات المشابهة وصفحات الأقسام والبحث.", "For related products, category pages and search.") }, CARD_LOOK]
    : def.id === "card_photo_border" ? [{ ...def, label: L("إطار حول البطاقة", "Line around the card") }]
    : [def],
  ),
}));

/** The flagship `key` as its files and the pages that draw them, as a store holds them. */
export function flagshipThemeConfig(key: string, base: SiteConfig): SiteConfig {
  const fail = (why: string) => new Error(`${key} theme files: ${why}`);
  const shop = Object.fromEntries(OTHER_SHOP_PAGES.flatMap((page) => page.files).map((name) => [name, CLASSIC_SECTIONS[name]]));
  const sections: Record<string, ThemeSection> = { ...FLAGSHIP_SECTIONS, ...shop };
  const reserved = new Set([...Object.keys(sections), "header", "footer"]);

  /** The section with its code in the file `name` and only its values left. */
  const toFile = (section: SectionInstance, node: ComponentNode, name: string): SectionInstance => {
    const { source, css, schema, settings, blocks } = node.props as unknown as CodeNodeProps;
    sections[name] = { source, ...(css && { css }), schema: schema as unknown as ThemeSection["schema"] };
    const swap = (nodes: readonly ComponentNode[]): ComponentNode[] =>
      nodes.map((at) => (at.id === node.id ? { ...at, props: { apiVersion: 1, file: name, settings, blocks } } : { ...at, children: swap(at.children) }));
    return { ...section, componentTree: swap(section.componentTree!) };
  };
  const convert = (section: SectionInstance): SectionInstance => {
    if (!section.id.startsWith(`${key}-`)) throw fail(`section ${section.id} is not its own`);
    const name = section.id.slice(key.length + 1);
    const tree = Object.hasOwn(TREES, name) ? TREES[name] : undefined;
    if (tree) return placeFile(section.id, tree.file, tree.settings?.(section));
    const node = byType(section, "code");
    if (!node) throw fail(`no file for section ${section.id}`);
    if (reserved.has(name) || Object.hasOwn(sections, name)) throw fail(`two sections would be ${name}.liquid`);
    return toFile(section, node, name);
  };
  const chrome = (part: "header" | "footer"): SectionInstance => {
    const node = chromeCodeNode(base[part]);
    if (!base[part] || !node) throw fail(`its ${part} is not Liquid`);
    return toFile(base[part], node, part);
  };

  const [header, footer] = [chrome("header"), chrome("footer")];
  const pages: SitePage[] = base.pages.map((page) => ({ ...page, content: { ...page.content, sections: page.content.sections.map(convert) } }));
  // The theme's card style (`designs/products/card-styles.ts`), read from its related products.
  const related = base.pages.flatMap((page) => page.content.sections).find((section) => section.id === `${key}-product-related`);
  const outline = related && byType(related, "addToCart")?.props.look === "outline";
  const theme: ThemeFiles = {
    version: 1,
    sections,
    snippets: { ...CLASSIC_SNIPPETS },
    settings: { schema: structuredClone(SETTINGS_SCHEMA), values: outline ? { card_look: "outline" } : {} },
    words: { ar: { ...CLASSIC_WORDS.ar }, en: { ...CLASSIC_WORDS.en } },
    css: FLAGSHIP_THEME_CSS,
    layout: DEFAULT_THEME_LAYOUT,
  };
  return { ...base, header, footer, pages: [...pages, ...OTHER_SHOP_PAGES.map((page) => shopPage(key, page, base.settings.defaultLocale))], theme };
}
