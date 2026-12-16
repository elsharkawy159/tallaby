/**
 * Pieces the content pages (about, contact, FAQ) share, as build-time strings:
 * the page head (a large title and one line under it, start-aligned, closed by
 * a hairline), a paragraph splitter, and the two-column page frame. `pre` is the
 * page's BEM block (`ab`, `ct`, `fq`), so each page keeps its own class names.
 * Logical properties only, no animation.
 */
import { bi } from "./i18n";
import { MO, moWords } from "./motion-parts";

/** The heading and the line under it, both optional (cleared = hidden). */
export const headSettings = (heading: [string, string], line: [string, string] = ["", ""]) => [
  { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi(heading[0], heading[1]) },
  { id: "line", type: "text", label: bi("سطر تحت العنوان", "Line under the heading"), default: bi(line[0], line[1]) },
];

/** True when the head has something to draw: assigns `has_head`. */
export const HEAD_FLAG = `{%- assign has_head = false -%}{%- if s.heading != blank or s.line != blank -%}{%- assign has_head = true -%}{%- endif -%}`;

/** The page head. The only `h1` on a content page. */
export const pageHead = (pre: string): string =>
  `{%- if has_head -%}<header class="${pre}__head">{%- if s.heading != blank -%}<h1 class="${pre}__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>{%- endif -%}{%- if s.line != blank -%}<p class="${pre}__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}</header>{%- endif -%}`;

/** Prints `source` (a Liquid expression) as one `<p>` per non-empty line. `tmp` names the loop variables. */
export const paragraphs = (source: string, tmp: string): string =>
  `{%- assign ${tmp}_list = ${source} | split: "\n" -%}{%- for ${tmp}_line in ${tmp}_list -%}{%- assign ${tmp}_text = ${tmp}_line | strip -%}{%- if ${tmp}_text != blank -%}<p>{{ ${tmp}_text }}</p>{%- endif -%}{%- endfor -%}`;

/** The frame and head every content page starts with. */
export const pageCss = (pre: string): string => `
.${pre} { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.${pre} *, .${pre} *::before, .${pre} *::after { box-sizing: border-box; }
.${pre}__inner { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(28px, 5vw, 88px); padding-block: clamp(48px, 7vw, 112px); }
.${pre}__head { display: flex; flex-direction: column; gap: clamp(12px, 1.4vw, 20px); min-inline-size: 0; padding-block-end: clamp(20px, 2.4vw, 36px); border-block-end: 1px solid color-mix(in srgb, var(--sf-ink) 16%, transparent); }
.${pre}__title { font-size: clamp(34px, 4.4vw, 68px); font-weight: 700; line-height: 1.2; }
.${pre}__line { font-size: clamp(17px, 1.3vw, 20px); color: var(--sf-muted); max-inline-size: 30em; }
`.trim();
