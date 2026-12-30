/**
 * Liquid's `header` and `footer` (theme files, ROADMAP F-148): what the
 * theme's `sections/header.liquid` and `sections/footer.liquid` show. All of it
 * is read from the part as `drawChrome` draws it for this store, language and
 * day, so a file shows what the seller set on the Header & footer page: their
 * menu with its drop-downs, icons per device, announcement bar, phone menu,
 * columns, texts, sizes and colours. Nothing here is not already on the page.
 *
 * Pure: no engine, no React, browser-safe.
 */
import { HIGHLIGHT_COLOR, drawnOn, isColumn, isCopyright } from "../config/chrome-draw";
import { chromeText, readFooterDesign, readHeaderDesign, type ChromeDevice } from "../config/chrome-design";
import { contains, findFirst, hasRole, isAccount, isSearchIcon, isWideSearch, isWishlist, MENU_LINK_TYPES, TEXT_TYPES, type Match, type Node } from "../config/chrome-tree";
import type { ChromePart } from "../config/header";
import { logoHeightOf, logoMaxWidth } from "../config/logo-size";
import { linkText } from "../config/mobile-menu";
import type { SectionInstance } from "../config/schema";
import { languageOf } from "../core/language";
import type { RenderContext } from "../core/types";
import { columnBody, navEntry, type NavEntry } from "../elements/nav";

/** The part a theme file stands for: as stored, and as it would be drawn without the file. */
export type ChromeSource = { part: ChromePart; stored: SectionInstance; drawn: SectionInstance; /** The store's first language, for a text missing in the page's. */ defaultLocale?: string };

export type LiquidChromeLink = { title: string; url: string; /** A brand's logo. */ image: string | null; /** "Make it stand out". */ highlight: boolean; links: LiquidChromeLink[] };
type OnDevices = { desktop: boolean; mobile: boolean };
type LiquidLogo = { show: boolean; height: number; height_mobile: number; max_width: number; max_width_mobile: number };
type LiquidColors = { background: string | null; text: string | null };

export type LiquidHeader = {
  /** The bar above the header; null when it is off or says nothing. `is_custom`: the seller's own, not the theme's welcome. */
  announcement: ({ messages: string[]; url: string | null; moving: boolean; is_custom: boolean; background: string | null; color: string | null } & OnDevices) | null;
  /** The menu. `is_custom`: the seller made their own. `panel`: how a drop-down opens, `list` or `columns`. */
  menu: { links: LiquidChromeLink[]; is_custom: boolean; panel: "list" | "columns"; size: string | null; weight: string | null };
  /** The phone menu's rows, with the seller's order, names and added pages. */
  phone_menu: LiquidChromeLink[];
  logo: LiquidLogo;
  /** The store's name beside or in place of the logo; null when it isn't shown. */
  store_name: string | null;
  search: OnDevices & { placeholder: string | null };
  account: OnDevices;
  wishlist: OnDevices;
  /** The switches the seller turned on. `account_button`: sign in with its words. */
  language_switch: boolean;
  theme_switch: boolean;
  account_button: boolean;
  colors: LiquidColors;
  /** The bar's space above and below on computers, in pixels; null for the theme's own. */
  space: number | null;
  full_width: boolean;
};

export type LiquidFooter = {
  logo: LiquidLogo;
  store_name: string | null;
  about: string | null;
  /** The columns of links; `text` instead of `links` for a column of words. */
  columns: { title: string; text: string | null; links: LiquidChromeLink[] }[];
  /** On phones each column is a title that opens in place. */
  accordion: boolean;
  show_social: boolean;
  show_payments: boolean;
  copyright: string | null;
  /** The store app's download button (Store settings › App). */
  app_button: boolean;
  language_switch: boolean;
  theme_switch: boolean;
  account_button: boolean;
  colors: LiquidColors;
  /** `compact`, `normal` or `roomy`; null for the theme's own. */
  space: string | null;
};

/** What this reads of a render context: the storefront's own, or a preview's. */
export type ChromeLiquidContext = Pick<RenderContext, "locale" | "language" | "uiText" | "store" | "imageUrl" | "pages"> & { catalog: Pick<RenderContext["catalog"], "categories" | "brands"> };

const isType =
  (type: string): Match =>
  (node) =>
    node.type === type;
const str = (value: unknown) => (typeof value === "string" ? value : "");

const devices = (tree: readonly Node[], match: Match): OnDevices => ({ desktop: drawnOn(tree, match, "desktop"), mobile: drawnOn(tree, match, "mobile") });

/** The words of the first node matching: its own text, else the first text in it. */
function wordsOf(tree: readonly Node[], match: Match, locale: string): string | null {
  const node = findFirst(tree, match);
  return (node && linkText({ ...node, type: "div", children: TEXT_TYPES.has(node.type) ? [node] : node.children }, locale)) || null;
}

function longText(tree: readonly Node[], match: Match, locale: string): string | null {
  const node = findFirst(tree, match);
  const own = (node?.props.translations as Record<string, Record<string, unknown>> | undefined)?.[locale]?.text ?? node?.props.text;
  return str(own).trim() || null;
}

const highlighted = (node: Node | undefined): boolean => (node?.style as { color?: unknown } | undefined)?.color === HIGHLIGHT_COLOR;

function logo(stored: SectionInstance, part: ChromePart, tree: readonly Node[]): LiquidLogo {
  const height = logoHeightOf(stored, part, "desktop");
  const mobile = logoHeightOf(stored, part, "mobile");
  return { show: contains(tree, isType("storeLogo")), height, height_mobile: mobile, max_width: logoMaxWidth(height), max_width_mobile: logoMaxWidth(mobile) };
}

/** The menu computers show: of two (the bar's and a row of help links) the longer. */
function mainMenu(tree: readonly Node[], device: ChromeDevice): Node | null {
  let best: Node | null = null;
  const size = (menu: Node | null) => menu?.children.filter((child) => MENU_LINK_TYPES.has(child.type)).length ?? 0;
  const visit = (nodes: readonly Node[]) => {
    for (const node of nodes) {
      if (!drawnOn([node], () => true, device)) continue;
      if (hasRole("menu")(node)) best = size(node) > size(best) ? node : best;
      else visit(node.children);
    }
  };
  visit(tree);
  return best;
}

export function chromeLiquid(source: ChromeSource, context: ChromeLiquidContext, path: (href: string) => string): { header?: LiquidHeader; footer?: LiquidFooter } {
  // `navEntry` and `columnBody` read the store, its catalog and the words of a render context.
  const ctx = context as unknown as RenderContext;
  const locale = languageOf(ctx);
  const { part, stored } = source;
  const tree = source.drawn.componentTree ?? [];

  const fromEntry = (entry: NavEntry, highlight: boolean): LiquidChromeLink => ({
    title: entry.label,
    url: path(entry.href),
    image: (entry.image && ctx.imageUrl(entry.image)) || null,
    highlight,
    links: entry.children.map((child) => fromEntry(child, false)),
  });
  const link = (node: Node): LiquidChromeLink[] => {
    if (node.type === "navItem") {
      const entry = navEntry(node, ctx);
      return entry ? [fromEntry(entry, highlighted(node.children[0]))] : [];
    }
    const title = linkText(node, locale) || str(node.props.label);
    return title ? [{ title, url: path(str(node.props.href)), image: null, highlight: highlighted(node), links: [] }] : [];
  };
  const links = (nodes: readonly Node[]) => nodes.filter((node) => MENU_LINK_TYPES.has(node.type)).flatMap(link);
  const shared = {
    logo: logo(stored, part, tree),
    store_name: wordsOf(tree, hasRole("storeName"), locale),
    language_switch: contains(tree, isType("languageSwitcher")),
    theme_switch: contains(tree, isType("themeToggle")),
    account_button: contains(tree, isType("accountLink")),
  };

  if (part === "footer") {
    const design = readFooterDesign(stored);
    const columns: LiquidFooter["columns"] = [];
    const visit = (nodes: readonly Node[]) => {
      for (const node of nodes) {
        if (node.type !== "navColumn" && !isColumn(node)) {
          visit(node.children);
          continue;
        }
        const body = node.type === "navColumn" ? columnBody(node, ctx) : node.children.slice(1);
        const text = longText(body, isType("paragraph"), locale);
        const items = links(body);
        if (text || items.length) columns.push({ title: wordsOf(node.children.slice(0, 1), () => true, locale) ?? "", text, links: items });
      }
    };
    visit(tree);
    return {
      footer: {
        ...shared,
        about: longText(tree, hasRole("tagline"), locale),
        columns,
        accordion: design.accordion,
        show_social: contains(tree, hasRole("social")),
        show_payments: contains(tree, hasRole("payments")),
        app_button: contains(tree, isType("appInstall")),
        copyright: longText(tree, isCopyright, locale),
        colors: { background: design.colors.background ?? null, text: design.colors.text ?? null },
        space: design.space ?? null,
      },
    };
  }

  const { bar, menu, colors, space, fullWidth } = readHeaderDesign(stored);
  const own = bar.mode === "on";
  const messages = own ? bar.messages.map((message) => chromeText(message, locale, source.defaultLocale)).filter(Boolean) : bar.mode === "theme" ? [wordsOf(tree, hasRole("storeWelcome"), locale) ?? ""].filter(Boolean) : [];
  const phone = findFirst(tree, isType("mobileMenu"));
  const search = devices(tree, (node) => isWideSearch(node) || isSearchIcon(node));
  return {
    header: {
      ...shared,
      announcement: messages.length
        ? {
            messages,
            url: own && bar.href ? path(bar.href) : null,
            moving: own ? bar.moving : true,
            is_custom: own,
            background: (own && bar.background) || null,
            color: (own && bar.color) || null,
            desktop: !own || bar.device !== "mobile",
            mobile: !own || bar.device !== "desktop",
          }
        : null,
      menu: { links: links(mainMenu(tree, "desktop")?.children ?? []), is_custom: menu.mode === "custom" && menu.items.length > 0, panel: menu.panel, size: menu.size ?? null, weight: menu.weight ?? null },
      // A phone menu with no links of its own lists the store's pages (`renderMobileMenu`).
      phone_menu: phone?.children.length ? links(phone.children) : ctx.pages.map((page) => ({ title: page.name, url: path(page.href), image: null, highlight: false, links: [] })),
      search: { ...search, placeholder: wordsOf(tree, isWideSearch, locale) },
      account: devices(tree, (node) => node.type !== "accountLink" && isAccount(node)),
      wishlist: devices(tree, isWishlist),
      colors: { background: colors.background ?? null, text: colors.text ?? null },
      space: space ?? null,
      full_width: fullWidth === true,
    },
  };
}
