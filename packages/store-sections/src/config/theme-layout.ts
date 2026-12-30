/**
 * `layout/theme.liquid` (theme files, F-148): what a theme adds around every
 * page. Tallaby draws the header, the page and the footer where the three
 * markers are, and the head, SEO, tracking and scripts are always Tallaby's.
 *
 * The Liquid around the markers is four separate parts, never a box around the
 * page: a page may hold a password or an address. Like all theme code, it isn't
 * drawn on checkout, orders, sign-in or account pages. Pure and browser-safe.
 */
import type { CodeIssue } from "../code/code-issues";
import type { SectionInstance } from "./schema";

export const LAYOUT_MARKERS = ["{% sections 'header-group' %}", "{{ content_for_layout }}", "{% sections 'footer-group' %}"] as const;
const MARKER_PATTERNS = [/\{%-?\s*sections\s+["']header-group["']\s*-?%\}/g, /\{\{-?\s*content_for_layout\s*-?\}\}/g, /\{%-?\s*sections\s+["']footer-group["']\s*-?%\}/g] as const;

/** What a theme without the file has: only the markers. */
export const DEFAULT_THEME_LAYOUT = `{% comment %}
  The frame of every page. Add Liquid above or below a marker: a line over the
  header, a strip under it, something before the footer.
  Keep the three markers, once each and in this order. Tallaby adds the head,
  SEO, tracking and scripts. Checkout and account pages don't use this file.
{% endcomment %}

${LAYOUT_MARKERS[0]}

${LAYOUT_MARKERS[1]}

${LAYOUT_MARKERS[2]}
`;

/** Above the header, between it and the page, between the page and the footer, below the footer. */
export type LayoutSlot = 0 | 1 | 2 | 3;
export const LAYOUT_SLOTS = [0, 1, 2, 3] as const satisfies readonly LayoutSlot[];

/** Where the four parts are in the text; null unless each marker is there once, in order. */
function slotRanges(source: string): [number, number][] | null {
  const ranges: [number, number][] = [];
  let from = 0;
  for (const pattern of MARKER_PATTERNS) {
    const found = [...source.matchAll(pattern)];
    if (found.length !== 1 || found[0]!.index < from) return null;
    ranges.push([from, found[0]!.index]);
    from = found[0]!.index + found[0]![0].length;
  }
  return [...ranges, [from, source.length]];
}

const isBlank = (part: string) => !part.replace(/\{%-?\s*comment\s*-?%\}[\s\S]*?\{%-?\s*endcomment\s*-?%\}|\{%-?\s*#[^%]*%\}|<!--[\s\S]*?-->/g, "").trim();

/** One part's Liquid; empty when it draws nothing or the file's markers are wrong. */
export function layoutSlotSource(source: string | undefined, slot: LayoutSlot): string {
  const range = source === undefined ? undefined : slotRanges(source)?.[slot];
  const part = range ? source!.slice(...range) : "";
  return isBlank(part) ? "" : part.trim();
}

/** The part as a section every renderer draws; null when it has nothing in it. */
export function layoutSection(theme: { layout?: string } | null | undefined, slot: LayoutSlot): SectionInstance | null {
  const source = layoutSlotSource(theme?.layout, slot);
  if (!source) return null;
  return {
    id: `theme-layout-${slot}`,
    sectionId: "custom-section",
    version: 1,
    props: {},
    componentTree: [
      {
        id: `theme-layout-${slot}-section`,
        type: "section",
        props: {},
        style: { paddingTop: 0, paddingBottom: 0 },
        // `file` marks it as the theme's: its stylesheet and snippets reach it.
        children: [{ id: `theme-layout-${slot}-code`, type: "code", props: { apiVersion: 1, file: "theme-layout", source, schema: { name: "Layout" }, settings: {}, blocks: [] }, children: [] }],
      },
    ],
  };
}

/** Everything but one part turned into spaces, so a problem in it keeps its line and column. */
export function layoutParts(source: string): { parts: string[]; issue?: undefined } | { parts?: undefined; issue: CodeIssue } {
  const ranges = slotRanges(source);
  if (!ranges) {
    const detail = LAYOUT_MARKERS.join(" ");
    return { issue: { code: "layout_markers", message: `Keep these three once each, in this order: ${detail}`, params: { detail }, line: 1, column: 1 } };
  }
  const blank = (text: string) => text.replace(/[^\n]/g, " ");
  return { parts: ranges.map(([from, to]) => blank(source.slice(0, from)) + source.slice(from, to)) };
}
