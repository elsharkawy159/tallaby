/**
 * Draws the seller's header and footer settings (`chrome-design.ts`, ROADMAP.md
 * F-134) over any theme's element tree. Used by `drawChrome` only, so the
 * store, the editor and every preview show the same thing. New menu items and
 * columns copy the look of the theme's own links. Pure; a setting the seller
 * never changed leaves the tree as it is.
 *
 * Two elements exist only for this (never saved, never in the palette):
 * - `navItem`: a menu link, with a drop-down on computers and an accordion in
 *   the phone menu. `props.kind` says what fills it; categories and brands are
 *   the store's own, read when the page is drawn. Its first child is the link
 *   shown in the bar, the rest are the links of a hand-made drop-down.
 * - `navColumn`: a footer column (title, then its links), which can be an
 *   accordion on phones. `categories` and `brands` repeat its one link.
 */
import {
  COLUMN_LIMIT,
  HEADER_TOOLS,
  MAX_FOOTER_COLUMNS,
  chromeText,
  type ChromeDevice,
  type ChromeMenuItem,
  type FooterColumn,
  type FooterDesign,
  type HeaderDesign,
  type HeaderTool,
} from "./chrome-design";
import { appLocaleFor } from "./store-languages";
import {
  MENU_LINK_TYPES,
  TEXT_TYPES,
  contains,
  findFirst,
  hasRole,
  iconsIn,
  insertBeside,
  isAccount,
  isCart,
  isSearchIcon,
  isWideSearch,
  isWishlist,
  mapNodes,
  pathTo,
  replaceFirst,
  withoutNodes,
  type Match,
  type Node,
} from "./chrome-tree";
import { linkText, relabel } from "./mobile-menu";
import type { SectionInstance } from "./schema";

type Style = Record<string, unknown>;
const styleOf = (node: Node) => (node.style ?? {}) as Style;
const withStyle = (node: Node, style: Style): Node => ({ ...node, style: { ...styleOf(node), ...style } });
const withDeviceStyle = (node: Node, device: "tablet" | "mobile", style: Style): Node => ({
  ...node,
  breakpointStyles: { ...node.breakpointStyles, [device]: { ...node.breakpointStyles?.[device], ...style } },
});

/** Shown or hidden on one device. Tablets follow computers; `hidden` is per device (elements/style.ts). */
const onDevice = (node: Node, device: ChromeDevice, shown: boolean): Node =>
  device === "mobile" ? withDeviceStyle(node, "mobile", { hidden: !shown }) : withDeviceStyle(withStyle(node, { hidden: !shown }), "tablet", { hidden: !shown });
const shownOn = (node: Node, device: ChromeDevice) => (device === "mobile" ? node.breakpointStyles?.mobile?.hidden !== true : styleOf(node).hidden !== true);

/** Whether a piece matching `match` is drawn on a device: it and everything around it are shown there. */
export function drawnOn(nodes: readonly Node[], match: Match, device: ChromeDevice): boolean {
  return nodes.some((node) => shownOn(node, device) && node.props.collapse !== device && (match(node) || drawnOn(node.children, match, device)));
}

/** A copy with ids of its own. */
const copy = (node: Node, id: string): Node => ({ ...node, id, children: node.children.map((child, i) => copy(child, `${id}-${i}`)) });

const textNode = (id: string, text: string, style: Style = {}): Node => ({ id, type: "text", props: { text }, style, children: [] });
const linkNode = (id: string, href: string, text: string, style: Style = {}): Node => ({ id, type: "linkBlock", props: { href }, style, children: [textNode(`${id}-t`, text)] });

/** A link that looks like `stencil`. */
function linkLike(stencil: Node | undefined, id: string, href: string, text: string): Node {
  if (!stencil) return linkNode(id, href, text);
  const { translations: _, bind: _bind, ...props } = stencil.props;
  return relabel(copy({ ...stencil, props: { ...props, href } }, id), text);
}

// ---------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------

const CLEAR = new Set<unknown>([undefined, "transparent"]);
const COLOURED: readonly string[] = ["color", "borderColor"];

/** One text colour for a part: every colour of its own goes, except inside a box with its own background. */
function recolour(node: Node, text: string): Node {
  const own = styleOf(node);
  if (!CLEAR.has(own.background) || own.gradient) return node;
  const { hover, ...rest } = own;
  // A hover colour or tint was picked for the theme's colours; fading works on any.
  const kept = hover && typeof hover === "object" ? Object.fromEntries(Object.entries(hover).filter(([key]) => key !== "color" && key !== "background" && key !== "borderColor")) : {};
  const style: Style = { ...rest, ...(Object.keys(kept).length > 0 && { hover: kept }) };
  for (const key of COLOURED) if (style[key] !== undefined) style[key] = text;
  const devices = node.breakpointStyles && Object.fromEntries(Object.entries(node.breakpointStyles).map(([device, value]) => [device, value?.color === undefined ? value : { ...value, color: text }]));
  return { ...node, style, ...(devices && { breakpointStyles: devices }), children: node.children.map((child) => recolour(child, text)) };
}

const PAGE_COLOURS = new Set<unknown>(["background", "surface"]);

/** Boxes drawn in the page's own colour let the part's new background through. */
const seeThrough = (node: Node): Node => ({ ...node, style: PAGE_COLOURS.has(styleOf(node).background) ? { ...styleOf(node), background: "transparent" } : node.style, children: node.children.map(seeThrough) });

function drawColours(tree: Node[], { background, text }: { background?: string; text?: string }, skip: Match): Node[] {
  if (!background && !text) return tree;
  const [root, ...rest] = tree;
  if (root?.type !== "section") return tree;
  const children = root.children.map((child) => {
    if (skip(child)) return child;
    const clear = background ? seeThrough(child) : child;
    return text ? recolour(clear, text) : clear;
  });
  const { gradient: _, ...style } = styleOf(root);
  return [{ ...root, children, style: { ...(background ? style : styleOf(root)), ...(background && { background }), ...(text && { color: text }) } }, ...rest];
}

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------

/** The outermost row or grid around the logo, and the boxes around it. */
export function headerBarPath(nodes: readonly Node[]): Node[] | null {
  const path = pathTo(nodes, hasRole("logo"));
  const at = path?.findIndex((node) => node.type === "hFlex" || node.type === "grid") ?? -1;
  return path && at >= 0 ? path.slice(0, at + 1) : null;
}

/** `storeWelcome`: Tallaby Classic's strip with the store's name is its announcement bar. */
const isAnnouncement: Match = (node) => hasRole("announcement")(node) || hasRole("storeWelcome")(node);
const holdsAnnouncement: Match = (node) => isAnnouncement(node) || contains(node.children, isAnnouncement);

/** The theme's own announcement bar goes: the outermost box around it that doesn't hold the logo too. */
function withoutThemeBar(tree: Node[]): Node[] {
  const holdsLogo: Match = (node) => hasRole("logo")(node) || contains(node.children, hasRole("logo"));
  return withoutNodes(tree, (node) => node.type !== "section" && holdsAnnouncement(node) && !holdsLogo(node));
}

/** The seller's announcement bar; null when it is off or says nothing. */
export function announcementBar(id: string, bar: HeaderDesign["bar"], locale: string, storeDefault?: string): Node | null {
  const words = bar.messages.map((message) => chromeText(message, locale, storeDefault)).filter(Boolean);
  if (bar.mode !== "on" || !words.length) return null;
  const style = { fontSize: "sm", fontWeight: "medium", textAlign: "center" };
  const messages = words.map((text, i): Node => {
    const line = textNode(`${id}-bar-${i}`, text, style);
    return bar.href ? { id: `${id}-bar-link-${i}`, type: "linkBlock", props: { href: bar.href }, style: { hover: { opacity: 75 } }, children: [line] } : line;
  });
  const row: Node = bar.moving
    ? { id: `${id}-bar-row`, type: "marquee", props: { speed: 30 }, style: { gap: 48 }, children: messages }
    : { id: `${id}-bar-row`, type: "hFlex", props: {}, style: { gap: 32, justifyContent: "center", alignItems: "center" }, children: messages };
  const box: Node = {
    id: `${id}-bar`,
    type: "div",
    props: {},
    style: { background: bar.background ?? "foreground", color: bar.color ?? "background", paddingTop: 8, paddingBottom: 8, paddingStart: 16, paddingEnd: 16 },
    children: [row],
  };
  return bar.device ? onDevice(box, bar.device === "desktop" ? "mobile" : "desktop", false) : box;
}

/** The announcement bar as the header's first row. */
export function withAnnouncementBar(tree: Node[], id: string, bar: HeaderDesign["bar"], locale: string, storeDefault?: string): Node[] {
  if (bar.mode === "theme") return tree;
  const [root, ...rest] = withoutThemeBar(tree);
  const box = announcementBar(id, bar, locale, storeDefault);
  return root?.type === "section" && box ? [{ ...root, children: [box, ...root.children] }, ...rest] : [root!, ...rest];
}

const FONT_WEIGHT = { normal: "normal", semibold: "semibold", bold: "bold" } as const;
/** "Make it stand out": the red of a sale. */
export const HIGHLIGHT_COLOR = "#dc2626";
const HIGHLIGHT = { color: HIGHLIGHT_COLOR, fontWeight: "bold" };

/** The words of a menu: their size and weight. */
function menuText(menu: Node, { size, weight }: HeaderDesign["menu"]): Node {
  if (!size && !weight) return menu;
  const style = { ...(size && { fontSize: size }), ...(weight && { fontWeight: FONT_WEIGHT[weight] }) };
  return { ...menu, children: mapNodes(menu.children, (node) => (TEXT_TYPES.has(node.type) || node.type === "textLink" ? withStyle(node, style) : node)) };
}

/** What a menu item is called and where it leads when the store's data isn't at hand. */
const DEFAULT_LABEL = {
  categories: { ar: "الأقسام", en: "Categories" },
  brands: { ar: "العلامات التجارية", en: "Brands" },
} as const;
/** `storeDefault`: where a text missing in `locale` is looked for next (F-144a); unset, `locale`'s own chain. */
export function menuItemLabel(item: ChromeMenuItem, locale: string, storeDefault?: string): string {
  if (item.type === "link") return chromeText(item.label, locale, storeDefault);
  if (!("name" in item)) return chromeText(item.label, locale, storeDefault) || chromeText(DEFAULT_LABEL[item.type], locale, storeDefault);
  return chromeText(item.label, locale, storeDefault) || chromeText(item.name, locale, storeDefault);
}
export function menuItemHref(item: ChromeMenuItem): string {
  switch (item.type) {
    case "link":
      return item.href;
    case "category":
      return `/products?category=${encodeURIComponent(item.categoryId)}`;
    case "brand":
      return `/products?brand=${encodeURIComponent(item.brandId)}`;
    case "categories":
      return "/products";
    case "brands":
      return "/brands";
  }
}

function menuNode(item: ChromeMenuItem, stencil: Node | undefined, id: string, panel: HeaderDesign["menu"]["panel"], locale: string, storeDefault?: string): Node {
  const plain = linkLike(stencil, id, menuItemHref(item), menuItemLabel(item, locale, storeDefault));
  const trigger = item.highlight ? { ...plain, children: mapNodes(plain.children, (node) => (TEXT_TYPES.has(node.type) ? withStyle(node, HIGHLIGHT) : node)), style: { ...styleOf(plain), color: HIGHLIGHT.color } } : plain;
  if (item.type === "link" && !item.links?.length) return trigger;
  const subs = item.type === "link" ? (item.links ?? []) : [];
  return {
    id: `${id}-nav`,
    type: "navItem",
    props: {
      kind: item.type === "link" ? "links" : item.type,
      panel,
      // A name the seller typed wins over the store's own.
      ...(item.type !== "link" && chromeText(item.label, locale, storeDefault) && { label: chromeText(item.label, locale, storeDefault) }),
      ...(item.type === "category" && { ref: item.categoryId, open: item.open === true }),
      ...(item.type === "brand" && { ref: item.brandId }),
    },
    children: [trigger, ...subs.map((link) => linkNode(`${id}-s-${link.id}`, link.href, chromeText(link.label, locale, storeDefault)))],
  };
}

const isMenu: Match = (node) => node.props.role === "menu";
const menuLinkCount = (menu: Node) => menu.children.filter((child) => MENU_LINK_TYPES.has(child.type)).length;

/** Every menu of the header with whether computers show it, in the order they are drawn. */
function menusIn(nodes: readonly Node[], shown = true): { node: Node; desktop: boolean }[] {
  return nodes.flatMap((node) => {
    const here = shown && shownOn(node, "desktop");
    return isMenu(node) ? [{ node, desktop: here }] : menusIn(node.children, here);
  });
}

function order(nodes: readonly Node[]): Node[] {
  return nodes.flatMap((node) => [node, ...order(node.children)]);
}

/** The seller's menu in the place and look of the theme's. */
function withMenu(tree: Node[], id: string, menu: HeaderDesign["menu"], locale: string, storeDefault?: string): Node[] {
  const own = menu.mode === "custom" ? menu.items : [];
  const fill = (node: Node, items: ChromeMenuItem[], at: string): Node => {
    const links = node.children.filter((child) => child.type === "linkBlock" || child.type === "textLink");
    // Not the first: themes often draw it as the page the visitor is on.
    const stencil = links[1] ?? links[0];
    return menuText({ ...node, children: items.map((item) => menuNode(item, stencil, `${id}-${at}-${item.id}`, menu.panel, locale, storeDefault)) }, menu);
  };
  const menus = menusIn(tree);
  if (!own.length) return menu.size || menu.weight ? mapNodes(tree, (node) => (isMenu(node) ? menuText(node, menu) : node)) : tree;
  if (!menus.length) {
    const row = fill({ id: `${id}-nav`, type: "hFlex", props: { role: "menu" }, style: { gap: 24, alignItems: "center" }, children: [] }, own, "m0");
    const [root, ...rest] = tree;
    return insertBeside(tree, hasRole("logo"), row, true) ?? (root?.type === "section" ? [{ ...root, children: [...root.children, row] }, ...rest] : tree);
  }
  const shown = menus.filter((entry) => entry.desktop).map((entry) => entry.node);
  const drawn = order(tree);
  const logo = drawn.findIndex(hasRole("logo"));
  const [first, second] = shown;
  // A logo between two menus: half of the items on each side.
  const split = shown.length === 2 && logo > drawn.indexOf(first!) && logo < drawn.indexOf(second!);
  const main = shown.reduce<Node | undefined>((best, node) => (best && menuLinkCount(best) >= menuLinkCount(node) ? best : node), undefined) ?? menus[0]!.node;
  const half = Math.ceil(own.length / 2);
  return mapNodes(tree, (node) => {
    const at = menus.findIndex((entry) => entry.node === node);
    if (at < 0) return node;
    const key = `m${at}`;
    if (split && node === first) return fill(node, own.slice(0, half), key);
    if (split && node === second) return fill(node, own.slice(half), key);
    // A second menu of the theme (a row of help links) stays; rows for small screens repeat the whole menu.
    return node === main || !menus[at]!.desktop ? fill(node, own, key) : menuText(node, menu);
  });
}

const TOOL_MATCH: Record<HeaderTool, Match> = { search: (node) => isWideSearch(node) || isSearchIcon(node), wishlist: isWishlist, account: isAccount };

function toolNode(tool: HeaderTool, id: string, locale: string): Node {
  if (tool === "account") return { id: `${id}-account`, type: "accountLink", props: {}, children: [] };
  const [icon, href, ar, en] = tool === "search" ? ["search", "/products", "بحث", "Search"] : ["heart", "/profile/wishlist", "المفضلة", "Wishlist"];
  return {
    id: `${id}-${tool}`,
    type: "linkBlock",
    props: { href, label: appLocaleFor(locale) === "en" ? en : ar },
    style: { width: "44px", paddingTop: 11, paddingBottom: 9, paddingStart: 0, paddingEnd: 0, radius: 999, textAlign: "center", hover: { opacity: 70 } },
    children: [{ id: `${id}-${tool}-icon`, type: "icon", props: { name: icon }, style: { fontSize: "lg" }, children: [] }],
  };
}

/** Search, wishlist and account as the seller set them per device; a theme without one gets it beside the cart. */
export function withHeaderTools(tree: Node[], id: string, settings: HeaderDesign["tools"], locale: string): Node[] {
  let nodes = tree;
  for (const tool of HEADER_TOOLS) {
    const set = settings[tool];
    if (!set) continue;
    const match = TOOL_MATCH[tool];
    if (!contains(nodes, match)) {
      if (!set.desktop && !set.mobile) continue;
      const added = onDevice(onDevice(toolNode(tool, id, locale), "desktop", set.desktop === true), "mobile", set.mobile === true);
      nodes = insertBeside(nodes, isCart, added, false) ?? insertBeside(nodes, isMenu, added, true) ?? insertBeside(nodes, hasRole("logo"), added, true) ?? nodes;
      continue;
    }
    for (const device of ["desktop", "mobile"] as const) {
      const want = set[device];
      if (want === undefined || drawnOn(nodes, match, device) === want) continue;
      // Hidden: every one of them (a wide box and an icon). Shown: the first is enough.
      nodes = want ? (replaceFirst(nodes, match, (node) => onDevice(node, device, true)) ?? nodes) : mapNodes(nodes, (node) => (match(node) ? onDevice(node, device, false) : node));
    }
  }
  return nodes;
}

/** What a phone's one-row header would move into the menu but the seller wants in the bar. */
export const keptOnPhones = (tools: HeaderDesign["tools"]): ReadonlySet<HeaderTool> => new Set(HEADER_TOOLS.filter((tool) => tools[tool]?.mobile === true));

/** The header's menu, size and width. (The bar, the icons and the colours come after the store's own tools are in.) */
export function drawHeaderLayout(tree: Node[], id: string, design: HeaderDesign, locale: string, storeDefault?: string): Node[] {
  let nodes = withMenu(tree, id, design.menu, locale, storeDefault);
  const path = design.space !== undefined || design.fullWidth ? headerBarPath(nodes) : null;
  for (const step of path ?? []) {
    const bar = step === path!.at(-1);
    if (bar && design.space !== undefined) {
      const space = { paddingTop: design.space, paddingBottom: design.space };
      nodes = replaceFirst(nodes, (node) => node.id === step.id, (node) => withDeviceStyle(withStyle(node, space), "tablet", space))!;
    }
    if (step.type === "container" && design.fullWidth) nodes = replaceFirst(nodes, (node) => node.id === step.id, (node) => withStyle(node, { maxWidth: "100%" }))!;
  }
  return nodes;
}

export const drawHeaderColours = (tree: Node[], design: HeaderDesign): Node[] => drawColours(tree, design.colors, holdsAnnouncement);

/** Groups the seller added to the phone menu, unless the header's own menu already has them. */
export function phoneGroups(links: readonly Node[], id: string, phone: HeaderDesign["phone"], locale: string, storeDefault?: string): Node[] {
  return (["categories", "brands"] as const)
    .filter((kind) => phone[kind] && !links.some((link) => link.type === "navItem" && link.props.kind === kind))
    .map((kind) => ({ ...menuNode({ id: kind, type: kind }, undefined, `${id}-mg-${kind}`, "list", locale, storeDefault), props: { kind, sheet: true } }));
}

// ---------------------------------------------------------------------------
// Footer
// ---------------------------------------------------------------------------

const COPYRIGHT_RE = /©|حقوق|rights reserved/i;
export const isCopyright: Match = (node) =>
  node.props.role === "copyright" || ((node.type === "text" || node.type === "paragraph") && typeof node.props.text === "string" && COPYRIGHT_RE.test(node.props.text));

const isTitle: Match = (node) => node.type === "heading" || node.type === "text";

/** A titled column of links, as every theme's footer builds it: with the `menu` role or just by its shape. */
const isLinkColumn: Match = (node) =>
  (node.type === "vFlex" || node.type === "div") && node.children.length > 1 && isTitle(node.children[0]!) && node.children.slice(1).every((child) => child.type === "linkBlock" || child.type === "textLink");

/** A titled column of contact details (a phone or mail icon beside each line). */
const isContactColumn: Match = (node) =>
  node.type === "vFlex" &&
  node.children.length > 1 &&
  isTitle(node.children[0]!) &&
  node.children[0]!.props.role !== "storeName" &&
  node.children.slice(1).some((child) => iconsIn(child).some((icon) => icon === "phone" || icon === "mail")) &&
  !contains(node.children, (child) => child.type === "storeForm");
export const isColumn: Match = (node) => isLinkColumn(node) || isContactColumn(node);

/** On phones, columns that open in place take one row each, whatever room the theme gave its cells. */
function oneRowEach(nodes: readonly Node[]): Node[] {
  const collapses: Match = (node) => node.type === "navColumn" && node.props.collapse === true;
  return mapNodes(nodes, (box) =>
    box.type === "grid" && box.children.some(collapses)
      ? withDeviceStyle({ ...box, children: box.children.map((child) => withDeviceStyle(child, "mobile", { colSpan: 1 })) }, "mobile", { columns: 1, gap: 12 })
      : box,
  );
}

function parentOf(nodes: readonly Node[], match: Match): Node | null {
  for (const node of nodes) {
    const found = node.children.some(match) ? node : parentOf(node.children, match);
    if (found) return found;
  }
  return null;
}

/** Puts `added` into the footer's first container, before the copyright line; else at its end. */
function beforeCopyright(tree: Node[], added: Node): Node[] {
  const put = (box: Node): Node => {
    const at = box.children.findIndex((child) => isCopyright(child) || contains(child.children, isCopyright));
    return { ...box, children: at < 0 ? [...box.children, added] : [...box.children.slice(0, at), added, ...box.children.slice(at)] };
  };
  return replaceFirst(tree, (node) => node.type === "container", put) ?? replaceFirst(tree, (node) => node.type === "section", put) ?? tree;
}

const COLUMN_TITLE_SIZES = new Set<unknown>([undefined, "xs", "sm", "md", "lg", "xl"]);

function columnNode(column: FooterColumn, like: Node | undefined, id: string, collapse: boolean, locale: string, storeDefault?: string): Node {
  const key = `${id}-c-${column.id}`;
  const title = chromeText(column.title, locale, storeDefault);
  const own = like && relabel(copy(like.children[0]!, `${key}-h`), title);
  // A title drawn as a giant word fits the theme's two columns, not a row of them.
  const heading: Node = own
    ? COLUMN_TITLE_SIZES.has(styleOf(own).fontSize)
      ? own
      : withStyle(own, { fontSize: "md" })
    : { id: `${key}-h`, type: "heading", props: { text: title, level: "h4" }, style: { fontSize: "sm", fontWeight: "semibold", marginBottom: 6 }, children: [] };
  const stencil = like?.children[1];
  const words = stencil && findFirst([stencil], (node) => TEXT_TYPES.has(node.type) || node.type === "textLink");
  const { hover: _, ...wordStyle } = words ? styleOf(words) : { fontSize: "sm" };
  const body: Node[] =
    column.type === "links"
      ? (column.links ?? []).map((link) => linkLike(stencil, `${key}-${link.id}`, link.href, chromeText(link.label, locale, storeDefault)))
      : column.type === "text"
        ? [{ id: `${key}-t`, type: "paragraph", props: { text: chromeText(column.text, locale, storeDefault) }, style: wordStyle, children: [] }]
        : [linkLike(stencil, `${key}-l`, column.type === "brands" ? "/brands" : "/products", title)];
  return {
    id: key,
    type: "navColumn",
    props: { source: column.type, collapse, ...((column.type === "categories" || column.type === "brands") && { limit: column.limit ?? COLUMN_LIMIT.default }) },
    style: like?.style ?? { gap: 8 },
    ...(like?.breakpointStyles && { breakpointStyles: like.breakpointStyles }),
    children: [heading, ...body],
  };
}

function withColumns(tree: Node[], id: string, { columns, accordion }: FooterDesign, locale: string, storeDefault?: string): Node[] {
  if (columns.mode !== "custom" || !columns.items.length) {
    return accordion ? oneRowEach(mapNodes(tree, (node) => (isColumn(node) ? { ...node, type: "navColumn", props: { source: "links", collapse: true } } : node))) : tree;
  }
  const like = findFirst(tree, isLinkColumn) ?? undefined;
  const added = columns.items.map((column) => columnNode(column, like, id, accordion, locale, storeDefault));
  const box = like && parentOf(tree, isLinkColumn);
  if (!box) {
    const count = added.length;
    return beforeCopyright(tree, {
      id: `${id}-columns`,
      type: "grid",
      props: {},
      style: { columns: count, gap: 40, marginTop: 32, marginBottom: 32 },
      breakpointStyles: { tablet: { columns: Math.min(3, count) }, mobile: { columns: accordion ? 1 : Math.min(2, count), gap: 24 } },
      children: added,
    });
  }
  const old = box.children.filter(isColumn).length;
  const children = box.children.flatMap((child) => (child === like ? added : isColumn(child) ? [] : [child]));
  const was = styleOf(box).columns;
  const cells = children.length;
  // A grid keeps the room it gave its other cells (a wide first cell), and gains or loses one per column.
  const now = typeof was === "number" && was >= box.children.length ? was - old + added.length : cells;
  const next: Node = {
    ...box,
    children,
    ...(box.type === "grid" && { style: { ...styleOf(box), columns: Math.min(12, Math.max(1, now)) } }),
  };
  const others = replaceFirst(tree, (node) => node === box, () => next)!;
  // Columns the theme keeps in another row are part of the same menu.
  const mine = new Set(added.map((node) => node.id));
  const own = withoutNodes(others, (node) => isColumn(node) && !mine.has(node.id));
  return accordion ? oneRowEach(own) : own;
}

/** The theme's own footer columns as the seller's, so editing starts from what the store shows now. */
export function footerColumnsOf(footer: SectionInstance, defaultLocale: "ar" | "en"): FooterColumn[] {
  const other = defaultLocale === "ar" ? "en" : "ar";
  const words = (node: Node) => ({ [defaultLocale]: linkText(node, defaultLocale), [other]: linkText(node, other) });
  const columns: Node[] = [];
  const walk = (nodes: readonly Node[]) => nodes.forEach((node) => (isColumn(node) ? columns.push(node) : walk(node.children)));
  walk(footer.componentTree ?? []);
  return columns.slice(0, MAX_FOOTER_COLUMNS).map((column, i): FooterColumn => {
    const base = { id: `t${i}`, title: words({ ...column, children: column.children.slice(0, 1) }) };
    if (isContactColumn(column)) return { ...base, type: "contact" };
    const links = column.children.slice(1).flatMap((link, j) => (typeof link.props.href === "string" ? [{ id: `t${i}-${j}`, href: link.props.href, label: words(link) }] : []));
    return { ...base, type: "links", links };
  });
}

const FOOTER_SPACE = {
  compact: { base: [32, 20], mobile: [28, 16] },
  normal: { base: [64, 28], mobile: [40, 20] },
  roomy: { base: [104, 40], mobile: [64, 28] },
} as const;

function setText(node: Node, text: string): Node {
  const { translations: _, ...props } = node.props;
  return { ...node, props: { ...props, text } };
}

const isTagline: Match = (node) => node.props.role === "tagline";

/** The seller's footer: columns, about text, social links, payment logos, copyright, space and colours. */
export function drawFooterDesign(tree: Node[], id: string, design: FooterDesign, locale: string, year = new Date().getFullYear(), storeDefault?: string): Node[] {
  let nodes = withColumns(tree, id, design, locale, storeDefault);
  const about = chromeText(design.about.text, locale, storeDefault);
  if (!design.about.show) nodes = withoutNodes(nodes, isTagline);
  else if (about) {
    const line: Node = { id: `${id}-about`, type: "paragraph", props: { role: "tagline", text: about }, style: { fontSize: "sm", lineHeight: "relaxed", maxWidth: "320px", opacity: 85 }, children: [] };
    nodes =
      replaceFirst(nodes, isTagline, (node) => setText(node, about)) ??
      insertBeside(nodes, hasRole("logo"), line, true) ??
      insertBeside(nodes, hasRole("storeName"), line, true) ??
      beforeCopyright(nodes, line);
  }
  if (!design.social) nodes = withoutNodes(nodes, hasRole("social"));
  if (!design.payments) nodes = withoutNodes(nodes, hasRole("payments"));
  const copyright = chromeText(design.copyright, locale, storeDefault).replaceAll("{year}", String(year));
  if (copyright) {
    nodes =
      replaceFirst(nodes, isCopyright, (node) => setText(node, copyright)) ??
      beforeCopyright(nodes, { id: `${id}-copyright`, type: "text", props: { role: "copyright", text: copyright }, style: { fontSize: "xs", opacity: 80, marginTop: 24 }, children: [] });
  }
  if (design.space) {
    const { base, mobile } = FOOTER_SPACE[design.space];
    const pad = ([paddingTop, paddingBottom]: readonly [number, number]) => ({ paddingTop, paddingBottom });
    nodes = nodes.map((root, i) => (i === 0 && root.type === "section" ? withDeviceStyle(withStyle(root, pad(base)), "mobile", pad(mobile)) : root));
  }
  return drawColours(nodes, design.colors, () => false);
}

// ---------------------------------------------------------------------------
// Convert to code
// ---------------------------------------------------------------------------

/**
 * The drawn tree without the two elements above, for "Convert to code"
 * (`code/from-tree`): a drop-down becomes its own link, a list of categories
 * or brands the link to all of them, and a moving bar stands still. The
 * dashboard says so before converting.
 */
export function withoutNavElements(nodes: readonly Node[]): Node[] {
  return nodes.map((node) => {
    if (node.type === "navItem") return withoutNavElements(node.children.slice(0, 1))[0]!;
    const children = withoutNavElements(node.children);
    if (node.type === "navColumn") return { ...node, type: "vFlex", props: {}, children };
    if (node.type === "marquee" && node.id.endsWith("-bar-row")) return { ...node, type: "hFlex", props: {}, style: { gap: 32, justifyContent: "center", alignItems: "center" }, children };
    return { ...node, children };
  });
}
