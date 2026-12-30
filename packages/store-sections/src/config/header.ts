/**
 * The site header never has vertical padding on phones (owner, 2026-10-20,
 * asked again 2026-10-23): the header's root section gets padding-top and
 * padding-bottom 0 at the mobile breakpoint, whatever the design or the seller
 * set. Stored sites from before `0084` still carry the section's 40px mobile
 * default, and the DB copies of templates are the master copy, so this runs
 * on save (`sanitizeSiteConfig`) and wherever a header is drawn. Desktop and
 * tablet padding are kept. Never mutates its input.
 *
 * Header rows are centred on the cross axis (owner, 2026-10-27): a row that
 * sets no `alignItems` stretched its children, so menu links, the logo and the
 * cart or search icons sat at different heights. A row that sets one keeps it.
 */
import type { SectionInstance } from "./schema";
import { appLocaleFor } from "./store-languages";
import { applyMobileMenu, mobileMenuEntries, readMobileMenu, type MobileMenuConfig, type MobileMenuEntry } from "./mobile-menu";
import { readLogoHeights, type LogoDevice } from "./logo-size";
import { readFooterDesign, readHeaderDesign, type HeaderDesign, type HeaderTool } from "./chrome-design";
import { drawFooterDesign, drawHeaderColours, drawHeaderLayout, isCopyright, keptOnPhones, phoneGroups, withAnnouncementBar, withHeaderTools } from "./chrome-draw";
import {
  MENU_LINK_TYPES,
  TEXT_TYPES,
  contains,
  findFirst,
  hasRole,
  hasText,
  iconsIn,
  insertBeside,
  isAccount,
  isCart,
  isLink,
  isSearchIcon,
  isWideSearch,
  isWishlist,
  pathTo,
  replaceFirst,
  withoutNodes,
  type Node,
} from "./chrome-tree";

const FLUSH = { paddingTop: 0, paddingBottom: 0 };

function flushMobile(breakpoints: Record<string, Record<string, unknown>> | undefined): Record<string, Record<string, unknown>> | undefined {
  const mobile = breakpoints?.mobile;
  if (mobile?.paddingTop === 0 && mobile.paddingBottom === 0) return breakpoints;
  return { ...breakpoints, mobile: { ...mobile, ...FLUSH } };
}

export function flushHeaderOnMobile(header: SectionInstance): SectionInstance;
export function flushHeaderOnMobile(header: SectionInstance | null | undefined): SectionInstance | null | undefined;
export function flushHeaderOnMobile(header: SectionInstance | null | undefined): SectionInstance | null | undefined {
  if (!header) return header;
  const [root, ...rest] = header.componentTree ?? [];
  if (root?.type !== "section") return header;
  const breakpointStyles = flushMobile(root.breakpointStyles);
  const children = centerRows(root.children);
  if (breakpointStyles === root.breakpointStyles && children === root.children) return header;
  return { ...header, componentTree: [{ ...root, breakpointStyles, children }, ...rest] };
}

type TreeNode = NonNullable<SectionInstance["componentTree"]>[number];

/** Rows (`hFlex`) with no `alignItems` get `center`; the same array back when nothing changes. */
function centerRows(nodes: TreeNode[]): TreeNode[] {
  let changed = false;
  const next = nodes.map((node) => {
    // A page section moved above the header keeps its own design (see `TOP_BAR_PROP`).
    if (isTopBarRow(node)) return node;
    const children = centerRows(node.children ?? []);
    const style = node.style as Record<string, unknown> | undefined;
    const center = node.type === "hFlex" && style?.alignItems === undefined;
    if (!center && children === node.children) return node;
    changed = true;
    return { ...node, children, ...(center && { style: { ...style, alignItems: "center" } }) };
  });
  return changed ? next : nodes;
}

/**
 * A page section moved above the header (owner, 2026-11-26: "allow moving
 * sections above the header"): the editor puts its tree into the header as a
 * top row (a Box in place of its section root, ids and field names kept) and
 * marks that row with `props.pageSection`, which holds what the section needs
 * to go back to a page (`TopBarOrigin`). A top row before the header's bar is
 * an announcement bar: it stays shown on phones and scrolls with the sticky
 * header. The header's drawn pieces (logo, tools, burger, phone bar) never
 * reach into marked rows at the top of the header, and the header's row
 * centring skips them, so they draw as they did on the page. Headers without
 * one draw exactly as before.
 */
export const TOP_BAR_PROP = "pageSection";

/** What a moved section keeps for its way back to a page (only the keys it had). */
export type TopBarOrigin = { id: string; source?: string; style?: Record<string, unknown>; animation?: Record<string, unknown> };

/** Whether a node is a page section moved above the header (it carries a `TopBarOrigin`). */
export function isTopBarRow(node: { props: Record<string, unknown> }): boolean {
  const origin = node.props[TOP_BAR_PROP];
  return Boolean(origin && typeof origin === "object" && !Array.isArray(origin) && typeof (origin as { id?: unknown }).id === "string");
}

/** The marked rows at the very top of the header's root section, and the tree without them; null when it has none. */
function splitTopBars(tree: Node[]): { rows: Node[]; rest: Node[] } | null {
  const [root, ...others] = tree;
  if (root?.type !== "section") return null;
  const at = root.children.findIndex((child) => !isTopBarRow(child));
  const lead = at < 0 ? root.children.length : at;
  if (!lead) return null;
  return { rows: root.children.slice(0, lead), rest: [{ ...root, children: root.children.slice(lead) }, ...others] };
}

/** The header without the page sections moved above it: they stay when its design becomes code ("Convert to code"). */
export function withoutTopBars(header: SectionInstance): SectionInstance {
  const bars = header.componentTree && splitTopBars(header.componentTree);
  return bars ? { ...header, componentTree: bars.rest } : header;
}

/** Puts the rows back first in the root section (the inverse of `splitTopBars`). */
function joinTopBars(rows: Node[], tree: Node[]): Node[] {
  const [root, ...others] = tree;
  return [{ ...root!, children: [...rows, ...root!.children] }, ...others];
}

/**
 * The code element of a header or footer that is all code (ROADMAP.md F-119):
 * its root section holds only a `code` element, besides page sections moved
 * above the header. Null for every other header or footer, including one that
 * only has code in a row above it.
 */
export function chromeCodeNode(instance: SectionInstance | null | undefined): Node | null {
  const full = instance?.componentTree;
  const tree = full && (splitTopBars(full)?.rest ?? full);
  if (tree?.length !== 1) return null;
  const root = tree[0]!;
  if (root.type === "code") return root;
  return root.type === "section" && root.children.length === 1 && root.children[0]!.type === "code" ? root.children[0]! : null;
}

/**
 * Marks a header or footer the seller replaced with their own code (UI Blocks
 * or the Code Editor, ROADMAP.md F-119). Only such a header is drawn as the
 * code alone: one that came to be all code before F-119 has no mark and keeps
 * the logo, phone menu and tools drawn around it. "Back to original" removes it.
 */
export const CODE_PART_PROP = "codePart";

/** Whether the header or footer is the seller's own code (`CODE_PART_PROP`), with nothing else added to it since. */
export function isCodePart(instance: SectionInstance | null | undefined): boolean {
  return instance?.props[CODE_PART_PROP] === true && chromeCodeNode(instance) !== null;
}

/**
 * The tools a code header or footer draws itself, by their Liquid (F-121): the drawn ones after a code footer are then left out, and
 * the dark theme is loaded for its switch.
 */
const CODE_DRAWS = {
  languageSwitcher: /\{%-?\s*store_element\s+['"]language_switch['"]/,
  themeToggle: /\{%-?\s*store_element\s+['"]theme_switch['"]/,
  accountLink: /\{%-?\s*store_element\s+['"]account_button['"]/,
  appInstall: /\{%-?\s*store_element\s+['"]app_button['"]/,
} as const;

export function codePartDraws(instance: SectionInstance | null | undefined, what: keyof typeof CODE_DRAWS): boolean {
  const source = isCodePart(instance) && chromeCodeNode(instance)?.props.source;
  return typeof source === "string" && CODE_DRAWS[what].test(source);
}

/** Only the page sections moved above the header, for a header whose code may not be drawn; null when there are none. */
export function headerTopBars(header: SectionInstance): SectionInstance | null {
  const bars = header.componentTree && splitTopBars(header.componentTree);
  return bars ? { ...header, componentTree: [{ ...header.componentTree![0]!, children: bars.rows }] } : null;
}

/**
 * The language switcher of a translated store (owner, 2026-10-23): every
 * header shows it by default when the store has more than one language, and
 * the seller hides it from the builder (Navbar → Language switcher), which
 * stores `props.languageSwitcher: false` on the header. It is added where the
 * header is drawn, never saved, so every template and existing site gets it:
 * before the cart link, else after the menu, else after the logo, else at the
 * end of the header. A header that already holds one is left as it is.
 */
export const LANGUAGE_SWITCHER_PROP = "languageSwitcher";

/** Whether the seller left the switcher on (the default). */
export function languageSwitcherOn(header: SectionInstance | null | undefined): boolean {
  return header?.props[LANGUAGE_SWITCHER_PROP] !== false;
}

function hasSwitcher(nodes: Node[]): boolean {
  return nodes.some((node) => node.type === "languageSwitcher" || hasSwitcher(node.children));
}

export function withLanguageSwitcher(header: SectionInstance, translated: boolean): SectionInstance;
export function withLanguageSwitcher(header: SectionInstance | null | undefined, translated: boolean): SectionInstance | null | undefined;
export function withLanguageSwitcher(header: SectionInstance | null | undefined, translated: boolean): SectionInstance | null | undefined {
  const tree = header?.componentTree;
  if (!header || !tree?.length || !translated || !languageSwitcherOn(header) || hasSwitcher(tree)) return header;
  const switcher: Node = { id: `${header.id}-language`, type: "languageSwitcher", props: {}, children: [] };
  const [root, ...rest] = tree;
  const componentTree =
    insertBeside(tree, isCart, switcher, false) ??
    insertBeside(tree, hasRole("menu"), switcher, true) ??
    insertBeside(tree, hasRole("logo"), switcher, true) ??
    (root!.type === "section" ? [{ ...root!, children: [...root!.children, switcher] }, ...rest] : [...tree, switcher]);
  return { ...header, componentTree };
}

/**
 * Header and footer options (owner, 2026-10-24): the builder's Content tab
 * turns the store logo, the store name, the language switcher, a light/dark
 * theme toggle and a sign-in button on or off for the header and for the
 * footer. Each is stored on the instance's props only when it differs from
 * the default, and drawn where the header or footer is rendered
 * (`drawChrome`), never saved into the tree, so every template and existing
 * site gets them.
 *
 * - Logo: the store logo uploaded in Website › Design (`storeLogo` node, drawn
 *   from the store profile). In the header's logo link it takes the place of
 *   the design's mark (the first non-text piece before the store name), else
 *   it goes before the store name. Without a drawn logo the mark is dropped,
 *   so the brand is the store name alone (owner, 2026-10-24).
 * - Store name: beside an uploaded logo only when turned on (off by default:
 *   the logo replaces the name; owner, 2026-10-24). Never leaves the link empty.
 * - Bottom navigation (header only, on by default; owner, 2026-10-27): the
 *   phone bar Home, Shop, Cart, Profile, drawn by the host after the footer
 *   (ender/bottom-nav.tsx), never inside the header tree.
 * - Language switcher, theme toggle, sign-in: in the header beside the cart
 *   (as `withLanguageSwitcher` places the switcher); in the footer as one row
 *   after the social links, else at the end of the footer's container.
 */
export type ChromePart = "header" | "footer";
export const CHROME_OPTIONS = ["logo", "storeName", "languageSwitcher", "themeToggle", "account", "bottomNav"] as const;
export type ChromeOption = (typeof CHROME_OPTIONS)[number];

const CHROME_DEFAULTS: Record<ChromePart, Record<ChromeOption, boolean>> = {
  header: { logo: true, storeName: false, languageSwitcher: true, themeToggle: false, account: false, bottomNav: true },
  footer: { logo: true, storeName: false, languageSwitcher: false, themeToggle: false, account: false, bottomNav: false },
};

/** Whether an option is on for this header or footer (its default when the seller never changed it). */
export function chromeOptionOn(instance: SectionInstance | null | undefined, part: ChromePart, option: ChromeOption): boolean {
  const value = instance?.props[option];
  return typeof value === "boolean" ? value : CHROME_DEFAULTS[part][option];
}

/** The instance with the option set; the prop is dropped when it matches the default. */
export function setChromeOption(instance: SectionInstance, part: ChromePart, option: ChromeOption, on: boolean): SectionInstance {
  const { [option]: _, ...props } = instance.props;
  return { ...instance, props: on === CHROME_DEFAULTS[part][option] ? props : { ...props, [option]: on } };
}

/**
 * Puts the logo before the store name inside `nodes`, in place of a mark
 * beside it; with no logo, drops the mark. Null when there is no store name.
 */
function placeLogo(nodes: Node[], logo: Node | null, showName: boolean): Node[] | null {
  const index = nodes.findIndex(hasRole("storeName"));
  if (index >= 0) {
    const before = nodes.slice(0, index);
    const markAt = before.findIndex((node) => !TEXT_TYPES.has(node.type));
    const kept =
      markAt >= 0
        ? before.flatMap((node, i) => (i !== markAt ? [node] : logo ? [logo] : []))
        : logo
          ? [...before, logo]
          : before;
    return [...kept, ...(showName ? [nodes[index]!] : []), ...nodes.slice(index + 1)];
  }
  for (const [i, node] of nodes.entries()) {
    const children = placeLogo(node.children, logo, showName);
    if (children) return nodes.map((n, j) => (j === i ? { ...node, children } : n));
  }
  return null;
}

function withStoreLogo(tree: Node[], id: string, part: ChromePart, showName: boolean, heights: Partial<Record<LogoDevice, number>>): Node[] {
  if (contains(tree, (node) => node.type === "storeLogo")) return tree;
  // The seller's logo height (config/logo-size.ts) goes on the drawn node only when set, so other logos draw as before.
  const props = {
    size: part === "footer" ? "lg" : "md",
    ...(heights.desktop !== undefined && { height: heights.desktop }),
    ...(heights.mobile !== undefined && { heightMobile: heights.mobile }),
  };
  const logo: Node = { id: `${id}-logo`, type: "storeLogo", props, children: [] };
  // The header's logo link first; else the first store name (a footer's heading).
  return (
    replaceFirst(tree, hasRole("logo"), (link) => ({ ...link, children: placeLogo(link.children, logo, showName) ?? [logo, ...link.children] })) ??
    placeLogo(tree, logo, showName) ??
    tree
  );
}

/** The store name alone: the design's mark beside it is dropped (header logo link first, else the first store name). */
function withoutMark(tree: Node[]): Node[] {
  const out =
    replaceFirst(tree, hasRole("logo"), (link) => ({ ...link, children: placeLogo(link.children, null, true) ?? link.children })) ??
    placeLogo(tree, null, true) ??
    tree;
  // It only removes: the same count means there was no mark, so keep the input as is.
  return countNodes(out) === countNodes(tree) ? tree : out;
}

function countNodes(nodes: readonly Node[]): number {
  return nodes.reduce((sum, node) => sum + 1 + countNodes(node.children), 0);
}

/** The footer's tools row: after the social links, else at the end of its first container, else of the root section. */
function appendFooterTools(tree: Node[], row: Node): Node[] {
  return insertBeside(tree, hasRole("social"), row, true) ?? appendToFooter(tree, row);
}

/** Appends `row` at the end of the footer's first container, else of its root section. */
function appendToFooter(tree: Node[], row: Node): Node[] {
  const container = replaceFirst(tree, (node) => node.type === "container", (node) => ({ ...node, children: [...node.children, row] }));
  if (container) return container;
  const [root, ...rest] = tree;
  return root!.type === "section" ? [{ ...root!, children: [...root!.children, row] }, ...rest] : [...tree, row];
}

/**
 * The mobile burger menu (owner, 2026-10-27; docs/section-rules.md §5.6):
 * every header gets a `mobileMenu` node, shown under 768px, holding a copy of
 * the header's menu links (unstyled; the menu's look is drawn by the
 * renderer). The header's own menus are marked `collapse: "mobile"` so they
 * hide on phones. The burger goes first in the header's bar (the nearest row
 * or grid around the logo); in a grid it shares the first cell, so the column
 * count stays. Drawn, never saved.
 */
export const MOBILE_COLLAPSE = "mobile";

/** Plain copies of the links inside the header's menus, deduped by href and text. */
function menuLinks(nodes: readonly Node[], id: string): Node[] {
  const out: Node[] = [];
  const seen = new Set<string>();
  const strip = (node: Node, prefix: string): Node => ({
    id: `${prefix}-${node.id}`,
    type: node.type,
    props: node.type === "navItem" ? { ...node.props, sheet: true } : node.props,
    children: node.children.map((child) => strip(child, prefix)),
  });
  const collect = (list: readonly Node[], inMenu: boolean) => {
    for (const node of list) {
      const menu = inMenu || node.props.role === "menu";
      if (menu && MENU_LINK_TYPES.has(node.type)) {
        const { href, text } = node.type === "navItem" ? { href: node.children[0]?.props.href, text: textsIn(node) } : node.props;
        const key = `${String(href)}|${JSON.stringify(text ?? node.children.map((c) => c.props.text))}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push(strip(node, `${id}-mm`));
        }
        continue;
      }
      collect(node.children, menu);
    }
  };
  collect(nodes, false);
  return out;
}

function collapseMenus(nodes: Node[]): Node[] {
  return nodes.map((node) => ({
    ...node,
    ...(node.props.role === "menu" && { props: { ...node.props, collapse: MOBILE_COLLAPSE } }),
    children: collapseMenus(node.children),
  }));
}

/**
 * The header on phones is one row (docs/section-rules.md §5.6; owner,
 * 2026-10-27 "fix navbars on templates mobile screen", 2026-10-29 "cart on a
 * side, logo centred, burger + search + language on the other side"):
 * [burger · search · language] · logo · [cart]. The bar is the outermost row
 * or grid around the logo. Under 768px (breakpoint `hidden`, so desktop and
 * tablet are untouched):
 * - rows after the bar (category chips, department links, a second search or
 *   menu row) are hidden; rows before it (announcement bars) stay;
 * - in the bar, a wide search box or a search icon is hidden and a search icon
 *   goes into the start cell beside the burger, as do the language switch and
 *   theme toggle (copies; the ones by the cart hide); wishlist and account
 *   icons and a design's own menu icon are hidden (the burger sheet holds the
 *   account; Tallaby Classic keeps its account icon);
 * - the start cell (`<id>-mobile-start`) shows only on phones; a row bar is
 *   drawn as three columns (`split`: start, the logo in the middle, the rest
 *   in an end cell that is transparent from 768px up); a grid bar gets one
 *   column per cell still shown, the logo spanning the middle two of four;
 * - a tagline beside the store name in the logo is hidden;
 * - the bar's vertical padding is at most 10px (44px icons: a 64px header).
 */
const MOBILE_BAR_PADDING = 10;
/** `props.split` on a header bar: three columns on phones (start, logo, end). */
export const MOBILE_SPLIT = "mobile";
/** `props.group` on a drawn cell: a real box on phones only (`display: contents` from 768px up). */
export const MOBILE_GROUP = "mobile";

/** The style a node has on phones (mobile, else tablet, else desktop: tablet and mobile are max-width overrides). */
function mobileValue(node: Node, key: string): unknown {
  const bps = node.breakpointStyles;
  return bps?.mobile?.[key] ?? bps?.tablet?.[key] ?? (node.style as Record<string, unknown> | undefined)?.[key];
}

function withMobileStyle(node: Node, mobile: Record<string, unknown>): Node {
  return { ...node, breakpointStyles: { ...node.breakpointStyles, mobile: { ...node.breakpointStyles?.mobile, ...mobile } } };
}

const hideOnMobile = (node: Node): Node => (node.breakpointStyles?.mobile?.hidden === true ? node : withMobileStyle(node, { hidden: true }));
/** Shown on phones: not hidden there (`hidden` is per device) and not a collapsed menu. */
const shownOnMobile = (node: Node) => node.breakpointStyles?.mobile?.hidden !== true && node.props.collapse !== MOBILE_COLLAPSE;

function textsIn(node: Node): unknown[] {
  return TEXT_TYPES.has(node.type) ? [node.props.text] : node.children.flatMap(textsIn);
}
/** Icons that move into the burger sheet on phones: wishlist, account and a design's own (non-working) menu button. */
const SHEET_ICONS = new Set(["heart", "user", "menu"]);
const isSheetIcon = (node: Node) =>
  node.type === "accountLink" || (isLink(node) && !hasText(node) && iconsIn(node).length === 1 && SHEET_ICONS.has(iconsIn(node)[0]!));
/** Tallaby Classic's header (templates/classic/chrome.ts) keeps its account icon on phones (owner, 2026-10-27). */
const KEEPS_ACCOUNT_ON_MOBILE = new Set(["tallaby-header"]);

/** Drawn tools that move into the phone start cell, beside the burger. */
const START_TOOLS = new Set(["languageSwitcher", "themeToggle"]);
const BOXES = new Set(["hFlex", "vFlex", "grid", "div", "container"]);
/** Something is still drawn on phones: shown there, and a box only when something inside it is. */
const visibleOnMobile = (node: Node): boolean =>
  shownOnMobile(node) && (!BOXES.has(node.type) || node.children.some(visibleOnMobile));
const holdsLogo = (node: Node) => node.props.role === "logo" || contains(node.children, hasRole("logo"));

/**
 * Rewrites the bar's subtree for phones (see above). Returns the bar and what
 * moves into the start cell: a search icon (when the bar had a search) and
 * copies of the drawn language switch and theme toggle.
 */
function compactBar(bar: Node, id: string, locale: string, keep: ReadonlySet<HeaderTool>): { bar: Node; start: Node[] } {
  const keepAccount = KEEPS_ACCOUNT_ON_MOBILE.has(id) || keep.has("account");
  const kept = (node: Node) => (keepAccount && isAccount(node)) || (keep.has("wishlist") && isWishlist(node));
  let hadSearch = false;
  const tools: Node[] = [];
  const walk = (node: Node): Node => {
    if (!shownOnMobile(node)) return node;
    if (isWideSearch(node) || isSearchIcon(node)) {
      hadSearch = true;
      return hideOnMobile(node);
    }
    if (START_TOOLS.has(node.type)) {
      tools.push({ id: `${node.id}-mobile`, type: node.type, props: node.props, children: [] });
      return hideOnMobile(node);
    }
    if (isSheetIcon(node) && !kept(node)) return hideOnMobile(node);
    // A box left with nothing shown (a wide search's sized wrapper) hides with it, so no empty slot or
    // second line is left.
    const children = node.children.map(walk);
    if (
      node !== bar &&
      children.some((c, i) => c !== node.children[i]) &&
      children.every((c) => !shownOnMobile(c)) &&
      !contains(children, hasRole("logo"))
    ) {
      return hideOnMobile({ ...node, children });
    }
    // A tagline beside the store name goes on phones.
    if (node.children.some(hasRole("storeName"))) {
      return { ...node, children: children.map((c) => (TEXT_TYPES.has(c.type) && c.props.role !== "storeName" ? hideOnMobile(c) : c)) };
    }
    return children.some((c, i) => c !== node.children[i]) ? { ...node, children } : node;
  };
  const out = walk(bar);
  const search: Node[] = hadSearch
    ? [
        {
          id: `${id}-mobile-search`,
          type: "linkBlock",
          props: { href: "/products", label: appLocaleFor(locale) === "en" ? "Search" : "بحث" },
          style: { width: "44px", paddingTop: 11, paddingBottom: 9, paddingStart: 0, paddingEnd: 0, radius: 999, textAlign: "center" },
          children: [{ id: `${id}-mobile-search-icon`, type: "icon", props: { name: "search" }, style: { fontSize: "lg" }, children: [] }],
        },
      ]
    : [];
  const mobile: Record<string, unknown> = {};
  for (const key of ["paddingTop", "paddingBottom"] as const) {
    const value = mobileValue(out, key);
    if (typeof value === "number" && value > MOBILE_BAR_PADDING) mobile[key] = MOBILE_BAR_PADDING;
  }
  return { bar: Object.keys(mobile).length ? withMobileStyle(out, mobile) : out, start: [...search, ...tools] };
}

/** Puts the phone start cell first in the bar and lays the bar out as start · logo · end (see above). */
function splitBar(bar: Node, startCell: Node, id: string): Node {
  // Cells with nothing left on phones hide, so they take no column or gap.
  const cells = bar.children.map((c) => (visibleOnMobile(c) || holdsLogo(c) ? c : hideOnMobile(c)));
  const logoAt = cells.findIndex(holdsLogo);
  if (bar.type === "grid") {
    let children = [startCell, ...cells];
    const shown = children.filter(shownOnMobile);
    const mobile: Record<string, unknown> = { columns: Math.max(1, shown.length) };
    // A logo between two cells gets the middle half (4 columns, the logo spans 2), so a longer store
    // name stays on one line between the start icons and the cart.
    if (shown.length === 3 && holdsLogo(shown[1]!)) {
      mobile.columns = 4;
      // A link is drawn inside an <a> (the grid item), so a link logo gets a centred cell around it.
      const middle = shown[1]!;
      const cell: Node =
        middle.type === "linkBlock"
          ? { id: `${id}-logo-cell`, type: "hFlex", props: {}, style: { justifyContent: "center", alignItems: "center", wrap: false }, children: [middle] }
          : middle;
      children = children.map((c) => (c === middle ? withMobileStyle(cell, { colSpan: 2 }) : c));
    }
    return withMobileStyle({ ...bar, children }, mobile);
  }
  // A row: three columns when nothing but the start cell comes before the logo.
  if (logoAt < 0 || cells.slice(0, logoAt).some(shownOnMobile)) return { ...bar, children: [startCell, ...cells] };
  const end: Node = {
    id: `${id}-mobile-end`,
    type: "hFlex",
    props: { group: MOBILE_GROUP },
    style: { justifyContent: "end", alignItems: "center", gap: 4, wrap: false },
    children: cells.slice(logoAt + 1),
  };
  return withMobileStyle(
    { ...bar, props: { ...bar.props, split: MOBILE_SPLIT }, children: [startCell, ...cells.slice(0, logoAt + 1), end] },
    { gap: 8 },
  );
}

/** Hides, on phones, what follows the bar at every level up to the header's root (dividers stay). */
function hideAfter(nodes: Node[], path: readonly Node[]): Node[] {
  const [head, ...rest] = path;
  if (!head) return nodes;
  const at = nodes.indexOf(head);
  if (at < 0) return nodes;
  return nodes.map((node, i) => {
    if (i < at) return node;
    if (i === at) return rest.length ? { ...node, children: hideAfter(node.children, rest) } : node;
    return node.type === "divider" || !shownOnMobile(node) ? node : hideOnMobile(node);
  });
}

/** Links shown in the header only on larger screens (a row after the bar), for the burger sheet. */
function hiddenRowLinks(nodes: readonly Node[], path: readonly Node[], id: string): Node[] {
  const [head, ...rest] = path;
  if (!head) return [];
  const at = nodes.indexOf(head);
  const after = nodes.slice(at + 1).filter((node) => node.type !== "divider");
  const own = rest.length ? hiddenRowLinks(head.children, rest, id) : [];
  // Bound links (category chips) render only inside their list: leave them to the shop page.
  const plain = (node: Node): boolean => node.props.bind === undefined && node.children.every(plain);
  const links = menuLinks(
    after.map((node) => ({ ...node, props: { ...node.props, role: "menu" } })),
    id,
  ).filter((link) => plain(link) && hasText(link) && !isWideSearch(link) && !isCart(link));
  return [...own, ...links];
}

/** The burger sheet's links before the seller's changes: the header menus' links, then those of rows hidden on phones. */
function sheetLinks(tree: Node[], id: string): Node[] {
  const own = menuLinks(tree, id);
  const nodes = collapseMenus(tree);
  const path = pathTo(nodes, hasRole("logo"));
  const barAt = path?.findIndex((node) => node.type === "hFlex" || node.type === "grid") ?? -1;
  const extra = path && barAt >= 0 ? hiddenRowLinks(nodes, path.slice(0, barAt + 1), `${id}-x`) : [];
  const key = (link: Node) => `${String(link.props.href)}|${JSON.stringify(textsIn(link))}`;
  const seen = new Set(own.map(key));
  return [...own, ...extra.filter((link) => !seen.has(key(link)))];
}

/**
 * The rows of a header's burger sheet for the builder's Mobile menu card
 * (owner, F-74): the header's own links plus the seller's added ones, in the
 * sheet's order, hidden ones included. Empty for a header that draws its own
 * `mobileMenu` node.
 */
export function mobileMenuRows(header: SectionInstance | null | undefined, locale: string): MobileMenuEntry[] {
  const full = header?.componentTree;
  // Rows moved above the header are not part of its menu (as `drawChrome` draws it).
  const stored = full && (splitTopBars(full)?.rest ?? full);
  const design = readHeaderDesign(header);
  const tree = header && stored?.length ? drawHeaderLayout(stored, header.id, design, locale) : stored;
  // The seller's own code header gets no burger (`drawChrome`), so it has no sheet to edit.
  if (isCodePart(header)) return [];
  if (!header || !tree?.length || contains(tree, (node) => node.type === "mobileMenu")) return [];
  return mobileMenuEntries(withPhoneGroups(sheetLinks(tree, header.id), header.id, design.phone, locale), readMobileMenu(header), locale, header.id);
}

/** The sheet's links and the groups the seller added (all categories, all brands). */
const withPhoneGroups = (links: Node[], id: string, phone: HeaderDesign["phone"], locale: string, storeDefault?: string): Node[] => [
  ...links,
  ...phoneGroups(links, id, phone, locale, storeDefault),
];

function withMobileMenu(tree: Node[], id: string, locale: string, menu: MobileMenuConfig, design: HeaderDesign, storeDefault?: string): Node[] {
  if (contains(tree, (node) => node.type === "mobileMenu")) return tree;
  // The seller's order, names, hidden rows and added pages (config/mobile-menu.ts).
  const own = sheetLinks(tree, id);
  const links = applyMobileMenu(withPhoneGroups(own, id, design.phone, locale, storeDefault), menu, locale, id);
  let nodes = collapseMenus(tree);
  const path = pathTo(nodes, hasRole("logo"));
  const barAt = path?.findIndex((node) => node.type === "hFlex" || node.type === "grid") ?? -1;
  // A header with no links of its own lists the store's pages, before any group the seller added.
  const burger: Node = { id: `${id}-mobile-menu`, type: "mobileMenu", props: !own.length && links.length ? { pages: true } : {}, children: links };
  if (path && barAt >= 0) {
    const old = path[barAt]!;
    nodes = hideAfter(nodes, path.slice(0, barAt + 1));
    const { bar, start } = compactBar(pathTo(nodes, (node) => node.id === old.id)!.at(-1)!, id, locale, keptOnPhones(design.tools));
    // Phones only: the burger, then the search icon and the language switch.
    const startCell: Node = {
      id: `${id}-mobile-start`,
      type: "hFlex",
      props: {},
      style: { hidden: true, gap: 0, alignItems: "center", wrap: false },
      breakpointStyles: { tablet: { hidden: true }, mobile: { hidden: false } },
      children: [burger, ...start],
    };
    return replaceFirst(nodes, (node) => node.id === old.id, () => splitBar(bar, startCell, id))!;
  }
  const [root, ...rest] = nodes;
  return root!.type === "section" ? [{ ...root!, children: [burger, ...root!.children] }, ...rest] : [burger, ...nodes];
}

/**
 * The header's tools beside a cart whose row spreads its items (`between` or
 * `around`) or is a grid: they go into one group with the cart, so each one
 * does not take an equal share of the free space or a cell of its own (owner,
 * 2026-10-29: a big gap between the language switch and the cart). Null when
 * the cart's row packs its items (they go in as siblings) or there is no cart.
 */
const SPREAD = new Set(["between", "around"]);

function groupWithCart(nodes: Node[], tools: Node[], id: string): Node[] | null {
  const path = pathTo(nodes, isCart);
  const cart = path?.at(-1);
  const parent = path?.at(-2);
  if (!cart || !parent) return null;
  const spreads = parent.type === "grid" || (parent.type === "hFlex" && SPREAD.has(String((parent.style as Record<string, unknown> | undefined)?.justifyContent)));
  if (!spreads) return null;
  const group: Node = { id: `${id}-tools`, type: "hFlex", props: {}, style: { gap: 8, alignItems: "center", wrap: false }, children: [...tools, cart] };
  return replaceFirst(nodes, (node) => node === cart, () => group);
}

/** Where the platform credit links: the canonical www host (the apex 308-redirects to it). */
export const TALLABY_HOME = "https://www.tallaby.com";
/** A stored credit link: stores keep their own tree copies, so the old apex form must still match. */
const TALLABY_HREF_RE = /^https?:\/\/(www\.)?tallaby\.com\/?$/i;
/**
 * The Tallaby mark (teal tile, white "t") in the footer badge: an absolute URL
 * on tallaby.com's own app, so it loads on every storefront host (subdomains
 * and custom domains alike). It is not a storage image, so the storefront's
 * image optimizer passes it through as is.
 */
export const TALLABY_MARK_URL = "https://www.tallaby.com/logo-mark.png";
/** The footer badge's words (owner, 2026-11-12): Arabic «صمم عبر منصة طلبي». */
export const TALLABY_BADGE_TEXT: Record<string, string> = { ar: "صمم عبر منصة طلبي", en: "Built with Tallaby" };
/** The credit split at its last word: the lead-in and the brand name (underlined), e.g. «صمم عبر منصة» + «طلبي». */
export function splitTallabyCredit(words: string): { lead: string; brand: string } {
  const at = words.trim().lastIndexOf(" ");
  return at < 0 ? { lead: "", brand: words.trim() } : { lead: words.slice(0, at).trim(), brand: words.slice(at + 1).trim() };
}

/** A credit the tree carries itself (older templates): a tallaby.com link or the `poweredBy` role. */
const isTallabyCredit = (node: Node) =>
  node.props.role === "poweredBy" || (typeof node.props.href === "string" && TALLABY_HREF_RE.test(node.props.href.trim()));
/**
 * The Tallaby credit in every footer (owner, 2026-10-26; plain text again since
 * 2026-11-16): «صمم عبر منصة طلبي» / "Built with Tallaby" with only the brand
 * name underlined, linking to tallaby.com, beside the copyright line (else in
 * its own centred row at the end of the footer). It takes the footer's own text
 * colour; on phones it takes its own row under the copyright.
 * It is drawn here and never saved, so a seller cannot remove or edit it in
 * the builder; a credit the tree carries itself is dropped so it never shows
 * twice. Its text is in `locale`, the language shown.
 */
function withTallabyCredit(tree: Node[], id: string, locale: string): Node[] {
  const words = TALLABY_BADGE_TEXT[locale] ?? TALLABY_BADGE_TEXT.en!;
  const nodes = withoutNodes(tree, isTallabyCredit);
  const copyright = findFirst(nodes, isCopyright);
  const { lead, brand } = splitTallabyCredit(words);
  const credit: Node = {
    id: `${id}-powered-by`,
    type: "linkBlock",
    props: { href: TALLABY_HOME, label: words },
    style: {},
    children: [
      {
        id: `${id}-powered-by-row`,
        type: "hFlex",
        props: {},
        style: { gap: 4, alignItems: "baseline", wrap: false },
        children: [
          ...(lead ? [{ id: `${id}-powered-by-text`, type: "text", props: { text: lead }, style: { fontSize: "sm" }, children: [] } satisfies Node] : []),
          {
            id: `${id}-powered-by-brand`,
            type: "text",
            props: { text: brand },
            style: { fontSize: "sm", fontWeight: "semibold", underline: true },
            children: [],
          },
        ],
      },
    ],
  };
  if (copyright) {
    const from = copyright.style ?? {};
    const align = from.textAlign === "center" ? "center" : from.textAlign === "end" ? "end" : undefined;
    const legal: Node = {
      id: `${id}-legal`,
      type: "hFlex",
      props: {},
      style: { gap: 14, alignItems: "center", wrap: true, ...(align && { justifyContent: align }) },
      // Phones: the badge takes its own row under the copyright, lined up with it.
      breakpointStyles: { mobile: { direction: "column", alignItems: align ?? "start", gap: 12 } },
      children: [copyright, credit],
    };
    return replaceFirst(nodes, (node) => node === copyright, () => legal)!;
  }
  return appendToFooter(nodes, { id: `${id}-legal`, type: "hFlex", props: {}, style: { justifyContent: "center", marginTop: 24 }, children: [credit] });
}

/** The site colours a code footer is painted with, as the style tokens that mean the same. */
const CODE_COLOR_TOKENS: Record<string, string> = { brand: "primary", "brand-ink": "primaryInk", ink: "foreground", paper: "background", shelf: "secondary", surface: "surface", muted: "muted" };

function codeColor(value: string | undefined): string | undefined {
  const token = value && /^var\(\s*--sf-([a-z-]+)\s*[,)]/.exec(value)?.[1];
  if (token) return Object.hasOwn(CODE_COLOR_TOKENS, token) ? CODE_COLOR_TOKENS[token] : undefined;
  return value && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value) ? value : undefined;
}

/**
 * The background and text colour of a code footer, read from its own CSS: the
 * plain class rules of its <footer> element, outside any @media. Both or
 * neither, so the text drawn on it is always the footer's own pair.
 */
function codeFooterColors(code: Node): { background: string; color: string } | null {
  const { source, css } = code.props;
  if (typeof source !== "string" || typeof css !== "string") return null;
  const classes = new Set(/<footer\b[^>]*\bclass="([^"]*)"/.exec(source)?.[1]?.replace(/\{%[\s\S]*?%\}|\{\{[\s\S]*?\}\}/g, " ").split(/\s+/).filter(Boolean));
  let background: string | undefined;
  let color: string | undefined;
  let depth = 0;
  // Every "selector {", "declarations }" or closing brace, in order.
  for (const [, text = "", brace] of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]*)([{}])/g)) {
    if (brace === "{") {
      depth = depth === 0 && classes.has(text.trim().replace(/^\./, "")) && text.trim().startsWith(".") ? -1 : depth < 0 ? depth - 1 : depth + 1;
      continue;
    }
    if (depth === -1) {
      for (const [, name, value] of text.matchAll(/(?:^|;)\s*(background(?:-color)?|color)\s*:\s*([^;]+)/g)) {
        // A later rule that lets the seller's own colour win (`var(--footer-paper, …)`) keeps the plain one before it.
        if (/^var\(\s*--(?!sf-)/.test(value!.trim())) continue;
        if (name === "color") color = codeColor(value!.trim());
        else background = codeColor(value!.trim());
      }
    }
    depth = depth < 0 ? depth + 1 : Math.max(0, depth - 1);
  }
  return background && color ? { background, color } : null;
}

const withThemeIds = (node: Node): Node => ({ ...node, id: `theme-${node.id}`, children: node.children.map(withThemeIds) });

/**
 * The rows drawn after a code footer (its tools, the Tallaby credit): they stay
 * outside the code, so its CSS can't reach them, but read as its last lines
 * (owner, 2026-12-24): the footer's own colours, and room under the last one.
 */
function withCodeFooterRows(tree: Node[], code: Node, design?: { background?: string; text?: string }): Node[] {
  const [root, ...others] = tree;
  const inside = root?.type === "section";
  const rows = inside ? root.children : tree;
  const at = rows.findIndex((node) => node.id === code.id);
  if (at < 0 || at === rows.length - 1) return tree;
  // A theme's footer file takes the seller's own colours (F-148).
  const ofTheme = code.props.file === "footer";
  const own = ofTheme ? design : undefined;
  const read = codeFooterColors(code);
  const colors = own && (own.background || own.text) ? { ...read, ...(own.background && { background: own.background }), ...(own.text && { color: own.text }) } : read;
  // An id of their own: a page the shopper left stays in the document with its styles, and checkout draws the stored footer's rows.
  const dressed = rows.map((node, i) =>
    i <= at ? node : { ...(ofTheme ? withThemeIds(node) : node), style: { ...node.style, ...colors, justifyContent: "center", marginTop: 0, paddingTop: i === at + 1 ? 8 : 0, paddingBottom: i === rows.length - 1 ? 28 : 12 } },
  );
  return inside ? [{ ...root, children: dressed }, ...others] : dressed;
}

/** A link to the store's blog, in either language ("/blog", "/en/blog"); never one post. */
const isBlogLink = (node: Node) => typeof node.props.href === "string" && /^(\/(ar|en))?\/blog\/?$/.test(node.props.href.trim());

/**
 * The header or footer as it is drawn: its logo, store name and tools as the
 * seller set them (see above). `translated`: the store has more than one
 * language. `hasLogo`: the store uploaded a logo. `logoPlaceholder` (editor
 * only): without a logo, the logo node still goes in, beside the store name,
 * so the canvas can show its uploader there. `locale`: the language shown
 * (the footer's Tallaby badge; Arabic when not given). `appInstall`:
 * the footer gets the store app's Download application button.
 * `hideTallabyCredit`: the store has the Remove Tallaby badge app (F-110),
 * so the footer gets no credit (a credit the tree carries itself is still
 * dropped, so none shows); the caller reads it on the server, per store.
 * `hideBlog`: the store has no published post yet, so its blog links are not
 * drawn, burger menu included (owner, 2026-12-04); the editor keeps them. Never
 * mutates its input, and returns a header unchanged when nothing applies.
 */
export function drawChrome(
  instance: SectionInstance | null | undefined,
  part: ChromePart,
  opts: {
    translated: boolean;
    hasLogo: boolean;
    logoPlaceholder?: boolean;
    locale?: string;
    /** The store's default language: where a text missing in `locale` is looked for next (F-144a). Unset: `locale`'s own chain. */
    defaultLocale?: string;
    appInstall?: boolean;
    hideTallabyCredit?: boolean;
    hideBlog?: boolean;
  },
): SectionInstance | null | undefined {
  const full = instance?.componentTree;
  if (!instance || !full?.length) return instance;
  // The seller's own code header brings its own logo, menu and tools: nothing is drawn around it.
  // (Their code footer still gets the tools they turned on and the platform credit, after the code.)
  const locale = opts.locale ?? "ar";
  const storeDefault = opts.defaultLocale;
  const header = part === "header" ? readHeaderDesign(instance) : null;
  // (The seller's announcement bar is a row of its own above it.)
  if (header && isCodePart(instance)) return header.bar.mode === "on" ? { ...instance, componentTree: withAnnouncementBar(full, instance.id, header.bar, locale, storeDefault) } : instance;
  // Rows moved above the header (TOP_BAR_PROP) are set aside, then put back first as they are.
  const topBars = part === "header" ? splitTopBars(full) : null;
  const tree = topBars?.rest ?? full;
  const on = (option: ChromeOption) => chromeOptionOn(instance, part, option);
  // The seller's own header and footer settings (Header & footer page), over the theme's design.
  const footer = part === "footer" && !isCodePart(instance) ? readFooterDesign(instance) : null;
  let nodes = header ? drawHeaderLayout(tree, instance.id, header, locale, storeDefault) : footer ? drawFooterDesign(tree, instance.id, footer, locale, undefined, storeDefault) : tree;
  // After the seller's menus are drawn, so a blog link they added is hidden too until the first post.
  if (opts.hideBlog && contains(nodes, isBlogLink)) nodes = withoutNodes(nodes, isBlogLink);
  if (opts.hasLogo && on("logo")) nodes = withStoreLogo(nodes, instance.id, part, on("storeName"), readLogoHeights(instance));
  else if (opts.logoPlaceholder && on("logo")) nodes = withStoreLogo(nodes, instance.id, part, true, {});
  else nodes = withoutMark(nodes);
  const tools: Node[] = [];
  const tool = (type: "languageSwitcher" | "themeToggle" | "accountLink" | "appInstall", suffix: string) => {
    if (!contains(nodes, (node) => node.type === type) && !codePartDraws(instance, type)) tools.push({ id: `${instance.id}-${suffix}`, type, props: {}, children: [] });
  };
  if (opts.translated && on("languageSwitcher")) tool("languageSwitcher", "language");
  // A one-language store has no switch: one the tree carries itself (a template's, a saved one) is dropped too,
  // in the editor and on the storefront alike (owner, 2026-12-02).
  const isSwitcher = (node: Node) => node.type === "languageSwitcher";
  if (!opts.translated && contains(nodes, isSwitcher)) nodes = withoutNodes(nodes, isSwitcher);
  if (on("themeToggle")) tool("themeToggle", "theme");
  if (on("account")) tool("accountLink", "account");
  // The store app's "Download application" button (ROADMAP.md F-36): every footer, unless the store hid it.
  if (part === "footer" && opts.appInstall) tool("appInstall", "app");
  if (tools.length && part === "header") {
    // Before the cart (in this order), else after the menu, else after the logo, else at the end.
    const [root, ...rest] = nodes;
    const group = (list: Node[], at: (node: Node) => boolean, after: boolean): Node[] | null => {
      let out = insertBeside(list, at, tools[0]!, after);
      for (const [i, next] of tools.slice(1).entries()) out = out && insertBeside(out, (node) => node.id === tools[i]!.id, next, true);
      return out;
    };
    nodes =
      groupWithCart(nodes, tools, instance.id) ??
      group(nodes, isCart, false) ??
      group(nodes, hasRole("menu"), true) ??
      group(nodes, hasRole("logo"), true) ??
      (root!.type === "section" ? [{ ...root!, children: [...root!.children, ...tools] }, ...rest] : [...nodes, ...tools]);
  } else if (tools.length) {
    const row: Node = { id: `${instance.id}-tools`, type: "hFlex", props: {}, style: { gap: 8, alignItems: "center", marginTop: 16 }, children: tools };
    nodes = appendFooterTools(nodes, row);
  }
  if (header) {
    nodes = drawHeaderColours(withHeaderTools(nodes, instance.id, header.tools, locale), header);
    nodes = withMobileMenu(nodes, instance.id, locale, readMobileMenu(instance), header, storeDefault);
    nodes = withAnnouncementBar(nodes, instance.id, header.bar, locale, storeDefault);
  }
  if (part === "footer") {
    nodes = opts.hideTallabyCredit ? withoutNodes(nodes, isTallabyCredit) : withTallabyCredit(nodes, instance.id, locale);
    const code = isCodePart(instance) ? chromeCodeNode(instance) : null;
    if (code) nodes = withCodeFooterRows(nodes, code, readFooterDesign(instance).colors);
  }
  if (topBars) return { ...instance, componentTree: joinTopBars(topBars.rows, nodes) };
  return nodes === tree ? instance : { ...instance, componentTree: nodes };
}

/** Whether the header or footer offers the theme toggle (the storefront then loads the dark theme). */
export function chromeHasThemeToggle(header: SectionInstance | null | undefined, footer: SectionInstance | null | undefined): boolean {
  return (
    // The seller's own code header draws no toggle, unless its code does.
    Boolean(header?.componentTree?.length && !isCodePart(header) && chromeOptionOn(header, "header", "themeToggle")) ||
    Boolean(footer?.componentTree?.length && chromeOptionOn(footer, "footer", "themeToggle")) ||
    codePartDraws(header, "themeToggle") ||
    codePartDraws(footer, "themeToggle")
  );
}

/**
 * Whether the stored footer itself links to tallaby.com (docs/template-rules.md
 * §4.3). Every footer is drawn with the credit anyway (`drawChrome`).
 */
export function footerCreditsTallaby(footer: SectionInstance | null | undefined): boolean {
  const walk = (nodes: readonly { props: Record<string, unknown>; children: readonly unknown[] }[] | undefined): boolean =>
    (nodes ?? []).some((n) => {
      const href = n.props.href;
      return (typeof href === "string" && TALLABY_HREF_RE.test(href.trim())) || walk(n.children as typeof nodes);
    });
  return walk(footer?.componentTree);
}
