/**
 * The seller's header and footer settings from the dashboard's Header & footer
 * page (ROADMAP.md F-134): announcement bar, menu with drop-downs, icons per
 * device, colours, size, sticky, phone menu groups, footer columns and texts.
 *
 * Stored on the header or footer instance as `props.chromeDesign` (a draft
 * until Publish, like the other header options; no migration) and drawn over
 * any theme by `drawChrome` (`chrome-draw.ts`), never saved into the tree. Only
 * what the seller changed is stored, so a header or footer without it draws
 * exactly as before, and "Reset" is removing it.
 *
 * Never trusts the stored value: unknown keys, bad colours, unsafe links and
 * ids of the wrong shape are dropped, and every list is capped.
 */
import type { SectionInstance } from "./schema";
import { safeHref } from "../core/links";
import { cleanLanguageTexts, firstText } from "../core/language";
import { fallbackChain, type StoreLanguage } from "./store-languages";

export const CHROME_DESIGN_PROP = "chromeDesign";

/** The words in each store language (Arabic and English, and any other store language since F-144a). */
export type ChromeText = Partial<Record<StoreLanguage, string>>;
export type ChromeDevice = "desktop" | "mobile";

export const MAX_BAR_MESSAGES = 5;
export const MAX_MENU_ITEMS = 12;
export const MAX_SUB_LINKS = 20;
export const MAX_FOOTER_COLUMNS = 5;
export const MAX_COLUMN_LINKS = 15;

/** A plain link of a drop-down or a footer column. */
export type ChromeLink = { id: string; href: string; label: ChromeText };

/**
 * One item of the header menu. `name`: what the category or brand was called
 * when it was picked, for the dashboard's lists; the store shows its name now
 * unless the seller typed a `label`.
 */
export type ChromeMenuItem =
  | { id: string; type: "link"; href: string; label: ChromeText; links?: ChromeLink[]; highlight?: boolean }
  | { id: string; type: "category"; categoryId: string; name: ChromeText; label?: ChromeText; /** Opens its sub-categories. */ open?: boolean; highlight?: boolean }
  | { id: string; type: "brand"; brandId: string; name: ChromeText; label?: ChromeText; highlight?: boolean }
  | { id: string; type: "categories" | "brands"; label?: ChromeText; highlight?: boolean };

export const FOOTER_COLUMN_TYPES = ["links", "categories", "brands", "contact", "text"] as const;
export type FooterColumnType = (typeof FOOTER_COLUMN_TYPES)[number];
export type FooterColumn = { id: string; type: FooterColumnType; title: ChromeText; links?: ChromeLink[]; text?: ChromeText; /** Categories or brands shown. */ limit?: number };

/** Header icons that can be shown or hidden on each device (the cart always shows). */
export const HEADER_TOOLS = ["search", "wishlist", "account"] as const;
export type HeaderTool = (typeof HEADER_TOOLS)[number];

export type HeaderDesign = {
  bar: {
    /** `theme` (default): the theme's own announcement bar, if it has one. */
    mode: "theme" | "on" | "off";
    messages: ChromeText[];
    href?: string;
    background?: string;
    color?: string;
    /** The messages move sideways without stopping. */
    moving: boolean;
    /** Only on this device; both when absent. */
    device?: ChromeDevice;
  };
  menu: {
    mode: "theme" | "custom";
    items: ChromeMenuItem[];
    /** How a drop-down opens: a list under the item, or columns across the header. */
    panel: "list" | "columns";
    size?: "sm" | "md" | "lg";
    weight?: "normal" | "semibold" | "bold";
  };
  tools: Partial<Record<HeaderTool, Partial<Record<ChromeDevice, boolean>>>>;
  colors: { background?: string; text?: string };
  /** The bar's space above and below on computers, in pixels. */
  space?: number;
  fullWidth?: boolean;
  /** `auto` (default): hides on scroll down, comes back on scroll up. */
  sticky: "auto" | "always" | "off";
  /** Groups added to the phone menu, each opening in place. */
  phone: { categories: boolean; brands: boolean };
};

export type FooterDesign = {
  colors: { background?: string; text?: string };
  columns: { mode: "theme" | "custom"; items: FooterColumn[] };
  /** On phones each column is a title that opens in place. */
  accordion: boolean;
  about: { show: boolean; text?: ChromeText };
  social: boolean;
  payments: boolean;
  copyright?: ChromeText;
  /** The space above and below the footer. */
  space?: "compact" | "normal" | "roomy";
};

export const DEFAULT_HEADER_DESIGN: HeaderDesign = {
  bar: { mode: "theme", messages: [], moving: false },
  menu: { mode: "theme", items: [], panel: "list" },
  tools: {},
  colors: {},
  sticky: "auto",
  phone: { categories: false, brands: false },
};

export const DEFAULT_FOOTER_DESIGN: FooterDesign = {
  colors: {},
  columns: { mode: "theme", items: [] },
  accordion: false,
  about: { show: true },
  social: true,
  payments: true,
};

export const HEADER_SPACE = { min: 0, max: 40 } as const;
export const COLUMN_LIMIT = { min: 1, max: 24, default: 6 } as const;

const ID = /^[A-Za-z0-9_-]{1,64}$/;
/** Plain hex only: the page's colour field gives nothing else. */
const HEX = /^#[0-9a-f]{6}$/i;

type Raw = Record<string, unknown>;
const record = (value: unknown): Raw => (typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Raw) : {});
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const maybe = <T extends string>(value: unknown, options: readonly T[]): T | undefined => options.find((option) => option === value);
const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T => maybe(value, options) ?? fallback;
const id = (value: unknown) => (typeof value === "string" && ID.test(value) ? value : null);
const number = (value: unknown, { min, max }: { min: number; max: number }) =>
  typeof value === "number" && Number.isFinite(value) ? Math.round(Math.min(max, Math.max(min, value))) : undefined;

function text(value: unknown, max = 80): ChromeText | undefined {
  const out = cleanLanguageTexts(record(value), (words) => (typeof words === "string" ? words.replace(/\s+/g, " ").trim().slice(0, max) : ""));
  return Object.keys(out).length ? out : undefined;
}

function colors(background: unknown, ink: unknown): { background?: string; text?: string } {
  const hex = (color: unknown) => (typeof color === "string" && HEX.test(color) ? color.toLowerCase() : undefined);
  const behind = hex(background);
  const words = hex(ink);
  return { ...(behind && { background: behind }), ...(words && { text: words }) };
}

/** Entries with their own id, once each, at most `max`. */
function entries<T extends { id: string }>(value: unknown, max: number, read: (raw: Raw, id: string) => T | null): T[] {
  const out: T[] = [];
  const seen = new Set<string>();
  for (const entry of list(value)) {
    if (out.length === max) break;
    const raw = record(entry);
    const key = id(raw.id);
    const item = key && !seen.has(key) ? read(raw, key) : null;
    if (!item) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

function readLink(raw: Raw, key: string): ChromeLink | null {
  const href = safeHref(raw.href);
  const label = text(raw.label);
  return href && label ? { id: key, href, label } : null;
}

function readMenuItem(raw: Raw, key: string): ChromeMenuItem | null {
  const label = text(raw.label);
  const highlight = raw.highlight === true && { highlight: true };
  switch (raw.type) {
    case "link": {
      const plain = readLink(raw, key);
      const links = entries(raw.links, MAX_SUB_LINKS, readLink);
      return plain && { ...plain, type: "link", ...(links.length > 0 && { links }), ...highlight };
    }
    case "category": {
      const categoryId = id(raw.categoryId);
      return categoryId ? { id: key, type: "category", categoryId, name: text(raw.name) ?? {}, ...(label && { label }), ...(raw.open === true && { open: true }), ...highlight } : null;
    }
    case "brand": {
      const brandId = id(raw.brandId);
      return brandId ? { id: key, type: "brand", brandId, name: text(raw.name) ?? {}, ...(label && { label }), ...highlight } : null;
    }
    case "categories":
    case "brands":
      return { id: key, type: raw.type, ...(label && { label }), ...highlight };
    default:
      return null;
  }
}

function readTools(value: unknown): HeaderDesign["tools"] {
  const raw = record(value);
  const out: HeaderDesign["tools"] = {};
  for (const tool of HEADER_TOOLS) {
    const devices = record(raw[tool]);
    const shown: Partial<Record<ChromeDevice, boolean>> = {};
    for (const device of ["desktop", "mobile"] as const) {
      const on = devices[device];
      if (typeof on === "boolean") shown[device] = on;
    }
    if (Object.keys(shown).length) out[tool] = shown;
  }
  return out;
}

type HasProps = Pick<SectionInstance, "props">;

/** The header's settings, complete: what the seller never changed has its default. */
export function readHeaderDesign(header: HasProps | null | undefined): HeaderDesign {
  const raw = record(header?.props[CHROME_DESIGN_PROP]);
  if (!Object.keys(raw).length) return DEFAULT_HEADER_DESIGN;
  const bar = record(raw.bar);
  const menu = record(raw.menu);
  const phone = record(raw.phone);
  const barColors = colors(bar.background, bar.color);
  const href = safeHref(bar.href);
  const device = maybe(bar.device, ["desktop", "mobile"]);
  const size = maybe(menu.size, ["sm", "md", "lg"]);
  const weight = maybe(menu.weight, ["normal", "semibold", "bold"]);
  const space = number(raw.space, HEADER_SPACE);
  const own = record(raw.colors);
  return {
    bar: {
      mode: oneOf(bar.mode, ["theme", "on", "off"], "theme"),
      messages: list(bar.messages)
        .flatMap((message) => text(message, 160) ?? [])
        .slice(0, MAX_BAR_MESSAGES),
      moving: bar.moving === true,
      ...(href && { href }),
      ...(barColors.background && { background: barColors.background }),
      ...(barColors.text && { color: barColors.text }),
      ...(device && { device }),
    },
    menu: {
      mode: oneOf(menu.mode, ["theme", "custom"], "theme"),
      items: entries(menu.items, MAX_MENU_ITEMS, readMenuItem),
      panel: oneOf(menu.panel, ["list", "columns"], "list"),
      ...(size && { size }),
      ...(weight && { weight }),
    },
    tools: readTools(raw.tools),
    colors: colors(own.background, own.text),
    ...(space !== undefined && { space }),
    ...(raw.fullWidth === true && { fullWidth: true }),
    sticky: oneOf(raw.sticky, ["auto", "always", "off"], "auto"),
    phone: { categories: phone.categories === true, brands: phone.brands === true },
  };
}

function readColumn(raw: Raw, key: string): FooterColumn | null {
  const type = maybe(raw.type, FOOTER_COLUMN_TYPES);
  const title = text(raw.title, 60);
  if (!type || !title) return null;
  const links = type === "links" ? entries(raw.links, MAX_COLUMN_LINKS, readLink) : [];
  const body = type === "text" ? text(raw.text, 600) : undefined;
  const limit = type === "categories" || type === "brands" ? number(raw.limit, COLUMN_LIMIT) : undefined;
  return { id: key, type, title, ...(links.length > 0 && { links }), ...(body && { text: body }), ...(limit !== undefined && { limit }) };
}

/** The footer's settings, complete. */
export function readFooterDesign(footer: HasProps | null | undefined): FooterDesign {
  const raw = record(footer?.props[CHROME_DESIGN_PROP]);
  if (!Object.keys(raw).length) return DEFAULT_FOOTER_DESIGN;
  const columns = record(raw.columns);
  const about = record(raw.about);
  const own = record(raw.colors);
  const aboutText = text(about.text, 600);
  const copyright = text(raw.copyright, 200);
  const space = maybe(raw.space, ["compact", "normal", "roomy"]);
  return {
    colors: colors(own.background, own.text),
    columns: { mode: oneOf(columns.mode, ["theme", "custom"], "theme"), items: entries(columns.items, MAX_FOOTER_COLUMNS, readColumn) },
    accordion: raw.accordion === true,
    about: { show: about.show !== false, ...(aboutText && { text: aboutText }) },
    social: raw.social !== false,
    payments: raw.payments !== false,
    ...(copyright && { copyright }),
    ...(space && { space }),
  };
}

function withDesign<T extends object>(instance: SectionInstance, design: T, read: (instance: HasProps) => T, defaults: T): SectionInstance {
  const { [CHROME_DESIGN_PROP]: _, ...props } = instance.props;
  // Read back, so only clean values are ever stored, and only the groups that differ from the default.
  const clean = read({ props: { [CHROME_DESIGN_PROP]: design } });
  const changed = Object.entries(clean).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify((defaults as Raw)[key]));
  return { ...instance, props: changed.length ? { ...props, [CHROME_DESIGN_PROP]: Object.fromEntries(changed) } : props };
}

/** The header with these settings; the prop is dropped when nothing differs from the theme. */
export const setHeaderDesign = (header: SectionInstance, design: HeaderDesign): SectionInstance => withDesign(header, design, readHeaderDesign, DEFAULT_HEADER_DESIGN);
export const setFooterDesign = (footer: SectionInstance, design: FooterDesign): SectionInstance => withDesign(footer, design, readFooterDesign, DEFAULT_FOOTER_DESIGN);

/**
 * The words in a language, else in the store's default (`storeDefault`, the
 * language asked when not given), else English, else Arabic: for Arabic and
 * English the same as "this language, else the other one".
 */
export const chromeText = (value: ChromeText | undefined, locale: string, storeDefault: string = locale): string =>
  firstText(value, fallbackChain(locale, storeDefault));
