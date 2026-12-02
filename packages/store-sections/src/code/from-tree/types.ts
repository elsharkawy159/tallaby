/** Shared types and helpers of "Convert to code" (ROADMAP F-121). See `index.ts`. */
import type { ComponentNode } from "../../config/schema";
import type { RenderContext } from "../../core/types";

export type ConvertBlocker = "carousel" | "video" | "countdown" | "search" | "products" | "storeData" | "motion" | "form" | "element" | "tooBig";
export type Locale = "ar" | "en";
export type Text = { ar: string; en: string };
export type Decls = Record<string, string>;
/** What the renderer always gives an element type, as CSS. `phone` is below 768px. */
export type BaseCss = { css: Decls; phone?: Decls; hover?: Decls };

/** What a handler draws its node with. */
export type DrawContext = {
  options: { defaultLocale: Locale };
  /** The section's first class name; every class is `<block>__<part>`. */
  block: string;
  /** The node's own class. */
  name: string;
  /** `class="…"` and the node's entrance motion (`data-reveal`). */
  attrs: string;
  /** Only the entrance motion, with a space before it, for a wrapper the renderer puts it on. */
  motion: string;
  /** The line's indent. */
  pad: string;
  depth: number;
  /** The page's first section: its photos load at once. */
  first: boolean;
  /** The node's children, drawn at `depth`. */
  kids: (depth: number) => string;
  /** `<tag …>children</tag>`. */
  box: (tag: string) => string;
  /** A field name and label for the node's content: its role, else its type with a number. Call once per node. */
  fieldBase: () => { id: string; label: Text };
  /** Adds a schema field and answers its Liquid path (`section.settings.title`). */
  addField: (id: string, def: { type: string; label: Text } & Record<string, unknown>, value: unknown) => string;
  /** Adds a helper class `<block>__<part>` (reserve the part in `HELPER_PARTS`) and answers its name. */
  helper: (part: string, css: Decls, state?: string) => string;
};

export type NodeHandler = {
  /** The renderer's own look of this type. */
  base: BaseCss | ((node: ComponentNode) => BaseCss);
  /** Why this very node can't look the same, or null. */
  blocker?: (node: ComponentNode) => ConvertBlocker | null;
  draw: (node: ComponentNode, d: DrawContext) => string;
};
export type Handlers = Record<string, NodeHandler>;

/** Parts the converter's own helper classes use: no element takes their names. */
export const HELPER_PARTS = ["button-box", "link", "text-link", "svg", "svg--arrow"];

/** A store with no contact details: a demo phone or link answers null then, any other text undefined. */
export const NO_CONTACT = { store: { name: "", contact: {} } } as unknown as RenderContext;

export const str = (value: unknown) => (typeof value === "string" ? value : "");
export const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24).replace(/-+$/, "");
export const suffix = (label: Text, ar: string, en: string): Text => ({ ar: `${label.ar}: ${ar}`, en: `${label.en} ${en}` });

/** A localized prop: the node's own value is the store's default language, the other sits in `translations`. */
export function textOf(node: ComponentNode, prop: string, defaultLocale: Locale): Text {
  const own = str(node.props[prop]);
  const other: Locale = defaultLocale === "ar" ? "en" : "ar";
  const translated = str((node.props.translations as Record<string, Record<string, unknown>> | undefined)?.[other]?.[prop]) || own;
  return defaultLocale === "ar" ? { ar: own, en: translated } : { ar: translated, en: own };
}
