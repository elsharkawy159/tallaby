/**
 * A flagship theme (ROADMAP F-179) or a library theme as a theme of files (F-148, design
 * docs/superpowers/specs/2026-12-30-flagship-theme-files-design.md): the same
 * look, with one file per section, every shop page and Classic's shared
 * snippets, words and theme settings.
 *
 * They have one skeleton, so this converts any of them: its own Liquid
 * sections, header and footer become files as they are; the sections that
 * are still element trees are drawn by `./sections.ts`, set to the look and the
 * words the tree has. Any other tree is written as code by "Convert to code"
 * (`code/from-tree`). A page keeps its section ids: installs and stores' pages use them.
 */
import type { CodeNodeProps } from "../../code/code-node";
import { chromeToCode, treeToCode } from "../../code/from-tree";
import { listValue } from "../../code/from-tree/lists";
import { slug, textOf } from "../../code/from-tree/types";
import { chromeCodeNode, CODE_PART_PROP } from "../../config/header";
import type { ComponentNode, SectionInstance, SiteConfig, SitePage } from "../../config/schema";
import type { ThemeFiles, ThemeSection } from "../../config/theme-files";
import { DEFAULT_THEME_LAYOUT } from "../../config/theme-layout";
import { L } from "../../designs/_kit";
import { placeFile, SHOP_PAGES, shopPage } from "../classic/theme";
import { CLASSIC_SECTIONS } from "../classic/theme/sections";
import { CLASSIC_SETTINGS_SCHEMA } from "../classic/theme/settings";
import { CLASSIC_SNIPPETS } from "../classic/theme/snippets";
import { CLASSIC_WORDS } from "../classic/theme/words";
import { hasKitGrid } from "../kit/catalog-section";
import { FLAGSHIP_SECTIONS, ROW_SECTIONS } from "./sections";
import { FLAGSHIP_SNIPPETS } from "./snippets";
import { FLAGSHIP_THEME_CSS } from "./theme-css";

type Settings = Record<string, unknown>;
type Blocks = CodeNodeProps["blocks"];
type SharedFile = keyof typeof FLAGSHIP_SECTIONS | keyof typeof ROW_SECTIONS;

function findNode(nodes: readonly ComponentNode[] | undefined, match: (node: ComponentNode) => boolean): ComponentNode | undefined {
  for (const node of nodes ?? []) {
    const found = match(node) ? node : findNode(node.children, match);
    if (found) return found;
  }
  return undefined;
}
const byType = (section: SectionInstance, type: string) => findNode(section.componentTree, (node) => node.type === type);
const background = (node: ComponentNode | undefined) => (node?.style as { background?: unknown } | undefined)?.background;

type Locale = SiteConfig["settings"]["defaultLocale"];

const words = (node: ComponentNode | undefined, locale: Locale) => (node ? textOf(node, "text", locale) : { ar: "", en: "" });
const byRole = (section: SectionInstance, role: string) => findNode(section.componentTree, (node) => node.props.role === role);
const cardOf = (section: SectionInstance) => byType(section, "productList")?.children[0];
/** The section's words by setting: a setting's id and the role of the node that says it. */
const said = (section: SectionInstance, locale: Locale, roles: Readonly<Record<string, string>>): Settings =>
  Object.fromEntries(Object.entries(roles).map(([id, role]) => [id, words(byRole(section, role), locale)]));
/** What the rows of products say and show: the link, the products and the heart. */
const row = (section: SectionInstance, locale: Locale): Settings => {
  const link = byRole(section, "link");
  return {
    link_label: words(findNode(link?.children, (node) => node.type === "text"), locale),
    products: listValue(byType(section, "productList")!),
    wishlist: byType(section, "wishlistButton") !== undefined,
  };
};
const hrefOf = (section: SectionInstance) => byRole(section, "link")?.props.href;
const columnsOf = (section: SectionInstance, breakpoint?: "tablet") => {
  const list = byType(section, "productList");
  return String((breakpoint ? list?.breakpointStyles?.[breakpoint] : (list?.style as Settings | undefined))?.columns ?? "");
};

/** The file that draws a library section, by the section's id without the theme's key, and what gives it the tree's look and words. */
const TREES: Readonly<Record<string, { file: SharedFile; settings?: (section: SectionInstance, locale: Locale) => Settings; blocks?: (section: SectionInstance, locale: Locale) => Blocks }>> = {
  "products-grid": {
    file: "products-grid",
    settings: (section, locale) => ({ ...said(section, locale, { title: "title", line: "subtitle" }), ...row(section, locale), link: hrefOf(section), tablet_columns: columnsOf(section, "tablet") }),
  },
  "products-category-carousel": {
    file: "category-products",
    settings: (section, locale) => ({ ...row(section, locale), categories: listValue(byType(section, "categoryList")!), columns: columnsOf(section) }),
  },
  "contact-form": {
    file: "contact-form",
    settings: (section, locale) => ({ ...said(section, locale, { eyebrow: "eyebrow", title: "title", line: "subtitle" }), form: byType(section, "storeForm")?.props.formId ?? "contact" }),
    blocks: (section, locale) => {
      const points = byRole(section, "items");
      if (!points || (points.style as Settings | undefined)?.hidden) return [];
      return points.children.map((point, i) => ({
        id: `point-${i + 1}`,
        type: "point",
        settings: { text: words(findNode(point.children, (node) => node.type === "text"), locale), icon: findNode(point.children, (node) => node.type === "icon")?.props.name ?? "none" },
      }));
    },
  },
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
    settings: (section, locale) => {
      const color = background(section.componentTree?.[0]);
      return { ...said(section, locale, { title: "title", line: "subtitle" }), band: color === "primary" ? "brand" : color === "secondary" ? "shelf" : "paper" };
    },
  },
  "product-related": { file: "related-products", settings: (section, locale) => ({ ...said(section, locale, { title: "title" }), ...row(section, locale), link: hrefOf(section) }) },
};

/** The shop pages a theme takes from Classic: all but the product page, which is its own. */
const OTHER_SHOP_PAGES = SHOP_PAGES.filter((page) => page.kind !== "product");

/** The theme's card look (`designs/products/card-styles.ts`), read from its related products. */
function cardLook(section: SectionInstance | undefined): string {
  const card = section && cardOf(section);
  const cart = findNode(card ? [card] : [], (node) => node.type === "addToCart");
  if (!card || !cart) return "framed";
  const style = (node: ComponentNode | undefined) => (node?.style ?? {}) as Settings;
  if (style(cart).hidden) return style(findNode([card], (node) => node.props.bind === "title")).fontFamily === "heading" ? "editorial" : "quiet";
  if (cart.props.look === "icon") return style(cart).zIndex === undefined ? "icon" : "compact";
  if (cart.props.look === "outline") return "outline";
  return style(card).borderWidth ? "framed" : "classic";
}

/** The look of the product card on every page that uses the shared one. */
const CARD_LOOK = {
  type: "select",
  id: "card_look",
  label: L("شكل البطاقة", "Card look"),
  options: [
    { value: "framed", label: L("بطاقة وزر ملوّن", "Card with a filled button") },
    { value: "classic", label: L("بدون بطاقة، وزر ملوّن", "No card, filled button") },
    { value: "outline", label: L("بدون بطاقة، وزر بإطار", "No card, outline button") },
    { value: "icon", label: L("بدون بطاقة، زر سلة دائري", "No card, round cart button") },
    { value: "compact", label: L("صغيرة، زر السلة على الصورة", "Small, cart button on the photo") },
    { value: "quiet", label: L("هادئة، الاسم في الوسط", "Quiet, centered name") },
    { value: "editorial", label: L("إطار حول الصورة، وخط العناوين", "Line around the photo, heading font") },
  ],
  default: "framed",
};

/** Which card the category and search pages show, for a theme whose home page has a products grid with a card of its own (`catalogSection`). */
const SHOP_CARD = {
  type: "select",
  id: "shop_card",
  label: L("البطاقة في صفحات الأقسام والبحث", "Card on category and search pages"),
  options: [
    { value: "home", label: L("بطاقة منتجات الصفحة الرئيسية", "The home page's product card") },
    { value: "theme", label: L("نفس بطاقة المنتجات المشابهة", "The related products' card") },
  ],
  default: "home",
};

const HEADING_CASE = {
  type: "select",
  id: "heading_case",
  label: L("عناوين صفحة المنتج بالإنجليزية", "Product page titles in English"),
  options: [{ value: "normal", label: L("عادية", "Normal") }, { value: "upper", label: L("حروف كبيرة", "Capital letters") }],
  default: "normal",
};

/** Classic's settings without its header's, with the card's look, and with the line around the card instead of the photo. */
const settingsSchema = (shopCard: boolean) => CLASSIC_SETTINGS_SCHEMA.filter((group) => !group.settings.some((def) => def.id.startsWith("header_"))).map((group) => ({
  ...group,
  settings: group.settings.flatMap((def): object[] =>
    def.id === "card_about" ? [{ ...def, content: shopCard ? L("للمنتجات المشابهة.", "For related products.") : L("للمنتجات المشابهة وصفحات الأقسام والبحث.", "For related products, category pages and search.") }, CARD_LOOK, ...(shopCard ? [SHOP_CARD] : []), HEADING_CASE]
    : def.id === "card_photo_border" ? [{ ...def, label: L("إطار حول البطاقة", "Line around the card") }]
    : [def],
  ),
}));

/**
 * On phones a header hides the line beside the store's name, not the one under
 * its logo (`config/header.ts`). The code is written for a store with no logo,
 * so the line also asks whether there is one.
 */
function lineUnderLogo(code: SectionInstance): SectionInstance {
  const node = byType(code, "code")!;
  const { source, css } = node.props as { source: string; css: string };
  const line = source.match(/\{% if shop\.logo == nil %\}\s*<p [^>]*>[^<]*<\/p>\s*\{% endif %\}\s*<p class="([\w-]+)">/)?.[1];
  const hidden = line && `.${line} {\n    display: none!important;`;
  if (!hidden || !css.includes(hidden)) return code;
  const props = {
    ...node.props,
    source: source.replace(`<p class="${line}">`, `<p class="${line}{% if shop.logo %} ${line}--under-logo{% endif %}">`),
    css: css.replace(hidden, hidden.replace(`.${line}`, `.${line}:not(.${line}--under-logo)`)),
  };
  return { ...code, componentTree: code.componentTree!.map((root) => ({ ...root, children: root.children.map((at) => (at === node ? { ...at, props } : at)) })) };
}

/** The theme `key` as its files and the pages that draw them, as a store holds them. */
export function flagshipThemeConfig(key: string, base: SiteConfig): SiteConfig {
  const fail = (why: string) => new Error(`${key} theme files: ${why}`);
  const shop = Object.fromEntries(OTHER_SHOP_PAGES.flatMap((page) => page.files).map((name) => [name, CLASSIC_SECTIONS[name]]));
  const sections: Record<string, ThemeSection> = { ...FLAGSHIP_SECTIONS, ...shop };
  const locale = base.settings.defaultLocale;
  const reserved = new Set([...Object.keys(sections), "header", "footer"]);

  /** The section with its code in the file `name` and only its values left. */
  const toFile = (section: SectionInstance, node: ComponentNode, name: string): SectionInstance => {
    const { source, css, schema, settings, blocks } = node.props as unknown as CodeNodeProps;
    sections[name] = { source, ...(css && { css }), schema: schema as unknown as ThemeSection["schema"] };
    const swap = (nodes: readonly ComponentNode[]): ComponentNode[] =>
      nodes.map((at) => (at.id === node.id ? { ...at, props: { apiVersion: 1, file: name, settings, blocks } } : { ...at, children: swap(at.children) }));
    return { ...section, componentTree: swap(section.componentTree!) };
  };
  /** A tree section with its tree as code. */
  const asCode = (section: SectionInstance, result: ReturnType<typeof treeToCode>): SectionInstance => {
    if (!result.ok) throw fail(`${section.id} can't be code: ${result.blockers.join(", ")}`);
    const { style: _style, customCss: _css, ...rest } = section;
    // The form is named by its kind until a store has its own (`prepareTemplateForStore`).
    const kind = byType(section, "storeForm")?.props.formTemplate;
    const forms = (result.props.schema as unknown as { settings: { id: string; type: string }[] }).settings.filter((def) => def.type === "form");
    const settings = { ...(kind !== undefined && Object.fromEntries(forms.map((def) => [def.id, kind]))), ...result.props.settings };
    const props = { ...result.props, settings } as unknown as ComponentNode["props"];
    return { ...rest, componentTree: placeFile(section.id, "code").componentTree!.map((root) => ({ ...root, children: root.children.map((node) => ({ ...node, props })) })) };
  };
  /** The same code in more than one section is one file, named after what it is. */
  const codeKey = ({ props }: ComponentNode) => JSON.stringify([props.source, props.css ?? "", props.schema]);
  const codes = base.pages.flatMap((page) => page.content.sections).flatMap((section) => byType(section, "code") ?? []).map(codeKey);
  const repeated = new Set(codes.filter((code, i) => codes.indexOf(code) !== i));
  const convert = (section: SectionInstance): SectionInstance => {
    if (!section.id.startsWith(`${key}-`)) throw fail(`section ${section.id} is not its own`);
    const name = section.id.slice(key.length + 1);
    const tree = Object.hasOwn(TREES, name) ? TREES[name] : undefined;
    if (tree) {
      if (Object.hasOwn(ROW_SECTIONS, tree.file)) sections[tree.file] = ROW_SECTIONS[tree.file as keyof typeof ROW_SECTIONS];
      return placeFile(section.id, tree.file, tree.settings?.(section, locale), tree.blocks?.(section, locale));
    }
    const node = byType(section, "code");
    if (!node) return convert(asCode(section, treeToCode(section, { defaultLocale: locale, name: name.replaceAll("-", " ") })));
    const code = codeKey(node);
    if (repeated.has(code)) {
      const shared = slug((node.props.schema as { name: { en: string } }).name.en);
      if (sections[shared] && codeKey({ ...node, props: { ...node.props, ...sections[shared], css: sections[shared].css } }) !== code) throw fail(`two sections would be ${shared}.liquid`);
      return toFile(section, node, shared);
    }
    if (reserved.has(name) || Object.hasOwn(sections, name)) throw fail(`two sections would be ${name}.liquid`);
    return toFile(section, node, name);
  };
  const chrome = (part: "header" | "footer"): SectionInstance => {
    const own = base[part];
    if (!own) throw fail(`it has no ${part}`);
    const from = chromeCodeNode(own) ? own : { ...lineUnderLogo(asCode(own, chromeToCode(part, own, { defaultLocale: locale, name: part, translated: base.settings.locales.length > 1, hasLogo: false }))), props: { ...own.props, [CODE_PART_PROP]: true } };
    return toFile(from, chromeCodeNode(from)!, part);
  };

  const [header, footer] = [chrome("header"), chrome("footer")];
  const pages: SitePage[] = base.pages.map((page) => ({ ...page, content: { ...page.content, sections: page.content.sections.map(convert) } }));
  const related = base.pages.flatMap((page) => page.content.sections).find((section) => section.id === `${key}-product-related`);
  const look = cardLook(related);
  const upper = related && (byRole(related, "intro")?.style as Settings | undefined)?.textTransform === "uppercase";
  const shopCard = hasKitGrid(base.pages);
  const theme: ThemeFiles = {
    version: 1,
    sections,
    snippets: { ...CLASSIC_SNIPPETS, ...FLAGSHIP_SNIPPETS },
    settings: { schema: structuredClone(settingsSchema(shopCard)), values: { ...(shopCard && { shop_card: "home" }), ...(look !== "framed" && { card_look: look }), ...((look === "quiet" || look === "editorial") && { card_add_button: false }), ...(upper && { heading_case: "upper" }) } },
    words: { ar: { ...CLASSIC_WORDS.ar }, en: { ...CLASSIC_WORDS.en } },
    css: FLAGSHIP_THEME_CSS,
    layout: DEFAULT_THEME_LAYOUT,
  };
  return { ...base, header, footer, pages: [...pages, ...OTHER_SHOP_PAGES.map((page) => shopPage(key, page, base.settings.defaultLocale))], theme };
}
