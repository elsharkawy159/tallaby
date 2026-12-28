/**
 * What may sit above the store's header (owner, 2026-12-28: "seller can't put
 * hero section into header/navbar"). The header stays at the top of every page
 * while scrolling, so a tall section moved into it covers the page. Only a
 * thin bar goes there: at most two lines of text, links, buttons, icons or a
 * countdown (a marquee or a swipe of short texts counts as its tallest slide),
 * with no photo, video, product or form, and no large fixed height or padding.
 *
 * An allowlist: an element type this file doesn't know is not a bar. A code
 * section's lines can't be counted, so it is a bar only when its code has no
 * heading, media, form, product or full-screen height. Pure.
 */
import type { ComponentNode } from "@workspace/store-sections";

/** Lines a bar may stack: an announcement, and one line under it. */
const MAX_LINES = 2;
/** The tallest min-height, and the largest top or bottom padding, a bar's elements may set (px); 64 is a new section's own padding. */
const MAX_MIN_HEIGHT = 120;
const MAX_PADDING = 64;

const LINE_TYPES = new Set(["text", "heading", "paragraph", "button", "link", "countdown"]);
const MARK_TYPES = new Set(["icon", "divider"]);
/** Children beside each other, or one shown at a time: as tall as the tallest. */
const ROW_TYPES = new Set(["hFlex", "marquee", "carousel"]);
/** Children under each other. */
const STACK_TYPES = new Set(["section", "div", "container", "vFlex", "slide", "linkBlock"]);

const TALL_MARKUP = /<(?:h[1-3]|img|picture|video|iframe|form)\b|\bproducts?\b|\bcollections?\b|image_(?:url|tag)/i;
const TALL_CSS = /\burl\(|\d(?:[sdl]?vh|vmax)\b/i;
const TALL_SETTINGS = new Set(["image_picker", "video", "video_url", "product", "product_list", "collection", "collection_list"]);

const text = (value: unknown) => (typeof value === "string" ? value : "");

function settingTypes(schema: unknown): string[] {
  const { settings, blocks } = (schema ?? {}) as { settings?: unknown; blocks?: unknown };
  const own = Array.isArray(settings) ? settings.map((setting) => text((setting as { type?: unknown } | null)?.type)) : [];
  return [...own, ...(Array.isArray(blocks) ? blocks.flatMap(settingTypes) : [])];
}

function isThinCode(props: Record<string, unknown>): boolean {
  return !TALL_MARKUP.test(text(props.source)) && !TALL_CSS.test(text(props.css)) && !settingTypes(props.schema).some((type) => TALL_SETTINGS.has(type));
}

function isTallStyle(style: unknown): boolean {
  const { minHeight, paddingTop, paddingBottom } = (style ?? {}) as Record<string, unknown>;
  const over = (value: unknown, max: number) => typeof value === "number" && value > max;
  return over(minHeight, MAX_MIN_HEIGHT) || over(paddingTop, MAX_PADDING) || over(paddingBottom, MAX_PADDING);
}

/** The lines the element stacks on a wide screen; Infinity for anything a bar can't hold. */
function linesOf(node: ComponentNode): number {
  if (isTallStyle(node.style) || Object.values(node.breakpointStyles ?? {}).some(isTallStyle)) return Infinity;
  if (LINE_TYPES.has(node.type)) return 1;
  if (MARK_TYPES.has(node.type)) return 0;
  if (node.type === "code") return isThinCode(node.props) ? 1 : Infinity;
  const lines = node.children.map(linesOf);
  if (ROW_TYPES.has(node.type)) return Math.max(0, ...lines);
  if (STACK_TYPES.has(node.type)) return lines.reduce((sum, n) => sum + n, 0);
  return Infinity;
}

/** Whether a section's tree is thin enough to sit above the header on every page. */
export function isThinBar(tree: readonly ComponentNode[] | undefined): boolean {
  return Boolean(tree?.length) && tree!.reduce((sum, node) => sum + linesOf(node), 0) <= MAX_LINES;
}
