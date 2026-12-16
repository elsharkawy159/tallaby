/**
 * Burum's age strip (bespoke section, spec §3.2 "kidswear: an age-group strip
 * that links to categories"): little clothes are bought by age first, so the
 * shop sets its age groups side by side as tall arched tiles in soft colours,
 * each with a small garment drawing standing on a dashed line. From one tile
 * to the next the drawing grows, like marks on a height chart: that is the
 * whole picture, so it holds for any store and needs no photo.
 *
 * - `age` blocks (up to 6): `label` (the group's name, both languages, empty by
 *   default), `note` (an optional small line under it, for the sizes the
 *   seller writes; empty by default, so the strip never claims a range of its
 *   own), `link` (else the section's `link`), `color` (the tile), `ink` (dark
 *   or light words on it) and `figure` (bodysuit, T-shirt, dress or hoodie).
 *   A block with no label is skipped; a tile with no link at all is a plain
 *   tile, not a link.
 * - Eyebrow, heading, line and a "view all" link (needs `button` and `link`)
 *   are settings; each hides when empty; with no heading and no tile nothing
 *   is drawn.
 * Tiles enter one after another (Motion: the theme sets `scale`). No script
 * (`CLAUDE.md` rule 9). RTL-safe: logical properties only; the drawings are
 * symmetrical, so they never need mirroring.
 */
import type { KitSection } from "../../kit/compose";
import { choice } from "../../kit/snippets/hero-parts";
import { bi } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

const OK = `b.type == "age" and b.settings.label != blank`;

/** The garment drawings, symmetrical line art on a 64 × 64 box (stroke only, `currentColor`). */
const FIGURES: Record<string, string> = {
  bodysuit:
    '<path d="M23 9 L13 14 L8 24 L15 27.5 L19 22 L19 43 Q19 49 25 51 L27.5 57 L36.5 57 L39 51 Q45 49 45 43 L45 22 L49 27.5 L56 24 L51 14 L41 9 Q32 16 23 9 Z"/><path d="M27.5 57 Q32 54 36.5 57"/>',
  tee: '<path d="M23 10 L11 16 L6 28 L15 31 L18 25 L18 56 L46 56 L46 25 L49 31 L58 28 L53 16 L41 10 Q32 17 23 10 Z"/>',
  dress: '<path d="M25.5 8 L23.5 18 Q19 21 20 26 L10 56 Q32 60 54 56 L44 26 Q45 21 40.5 18 L38.5 8 Q32 12.5 25.5 8 Z"/><path d="M20 26 Q32 29 44 26"/>',
  hoodie:
    '<path d="M24 11 Q32 3 40 11 L51 16 L57 41 L49 43 L46 30 L46 57 L18 57 L18 30 L15 43 L7 41 L13 16 Z"/><path d="M24 11 Q32 21 40 11"/><path d="M24 44 L40 44 L42 52 L22 52 Z"/>',
};

const figure = Object.entries(FIGURES)
  .map(([key, paths], i) => `{%- ${i === 0 ? "if" : "elsif"} b.settings.figure == "${key}" -%}${svg(paths)}`)
  .join("")
  .concat("{%- endif -%}");

function svg(paths: string): string {
  return `<svg class="ag__svg" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
}

const TILE_INNER = `<span class="ag__fig">${figure}</span>
<span class="ag__words"><span class="ag__label" data-setting="{{ b.id }}.label">{{ b.settings.label }}</span>{%- if b.settings.note != blank -%}<span class="ag__note" data-setting="{{ b.id }}.note">{{ b.settings.note }}</span>{%- endif -%}</span>`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n_age = 0 -%}{%- for b in section.blocks -%}{%- if ${OK} -%}{%- assign n_age = n_age | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- if s.heading != blank or n_age > 0 -%}
<section class="ag ag--align-{{ s.align }}" dir="{{ shop.dir }}">
<div class="wrap ag__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank or has_btn -%}<div class="ag__head">
{%- if s.eyebrow != blank -%}<p class="ag__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="ag__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="ag__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if has_btn -%}<a class="link ag__all" href="{{ s.link }}" data-setting="button"${MO.text}>{{ s.button }}</a>{%- endif -%}
</div>{%- endif -%}
{%- if n_age > 0 -%}<ul class="ag__list" style="--ag-n: {{ n_age }}">
{%- for b in section.blocks -%}{%- if ${OK} -%}
{%- assign href = b.settings.link | default: s.link -%}
<li class="ag__item"${MO.item}>{%- if href != blank -%}<a class="ag__tile ag__tile--{{ b.settings.ink }}" href="{{ href }}" style="--ag-c: {{ b.settings.color }}" {{ b.attributes }}>${TILE_INNER}</a>{%- else -%}<span class="ag__tile ag__tile--{{ b.settings.ink }}" style="--ag-c: {{ b.settings.color }}" {{ b.attributes }}>${TILE_INNER}</span>{%- endif -%}</li>
{%- endif -%}{%- endfor -%}
</ul>{%- endif -%}
</div>
</section>
{%- endif -%}`;

/** The drawing's growth per place: the first tile's figure is the smallest, the sixth the tallest. */
const GROWTH = [0, 1, 2, 3, 4, 5].map((g) => `.ag__item:nth-child(${g + 1}) { --ag-g: ${g}; }`).join("\n");

const CSS = `${BASE_CSS}
.ag { box-sizing: border-box; color: var(--sf-ink); }
.ag *, .ag *::before, .ag *::after { box-sizing: border-box; }
.ag__wrap { display: grid; gap: clamp(22px, 3vw, 40px); }
.ag__head { display: grid; gap: 10px; justify-items: start; }
.ag--align-center .ag__head { justify-items: center; text-align: center; }
.ag__eyebrow { font-size: 15px; font-weight: 600; color: var(--sf-muted); }
.ag__title { max-inline-size: 20ch; font-size: clamp(28px, 3.6vw, 52px); font-weight: 600; line-height: 1.2; }
.ag__line { max-inline-size: 36em; color: var(--sf-muted); }
.ag__all { font-weight: 600; }
.ag__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(12px, 1.8vw, 24px); margin: 0; padding: 0; list-style: none; }
@media (min-width: 900px) { .ag__list { grid-template-columns: repeat(var(--ag-n, 4), minmax(0, 1fr)); } }
.ag__item { min-inline-size: 0; }
${GROWTH}
.ag__tile { display: flex; flex-direction: column; aspect-ratio: 3 / 4; padding: clamp(14px, 1.6vw, 22px); border-radius: 999px 999px var(--sf-radius) var(--sf-radius); background: var(--ag-c, var(--sf-shelf)); color: var(--sf-ink); text-align: center; text-decoration: none; }
.ag__tile--light { color: #fff; }
.ag__fig { display: flex; flex: 1 1 auto; align-items: flex-end; justify-content: center; min-block-size: 0; padding-block-start: 22%; border-block-end: 1.5px dashed color-mix(in srgb, currentColor 34%, transparent); }
.ag__svg { display: block; inline-size: calc(30% + var(--ag-g, 0) * 9%); max-inline-size: 78%; block-size: auto; overflow: visible; transition: translate 0.3s ease; }
.ag__words { display: grid; gap: 4px; padding-block-start: clamp(10px, 1.2vw, 16px); }
.ag__label { font-family: var(--sf-font-heading); font-size: clamp(18px, 2vw, 26px); font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; }
.ag__note { font-size: 14px; line-height: 1.4; opacity: 0.84; overflow-wrap: anywhere; }
a.ag__tile:hover .ag__svg { translate: 0 -6px; }
a.ag__tile:hover .ag__label { text-decoration: underline; text-underline-offset: 0.22em; }
.ag__tile:focus-visible { outline: 3px solid var(--sf-ink); outline-offset: 4px; }
@media (prefers-reduced-motion: reduce) { .ag__svg { transition: none; } a.ag__tile:hover .ag__svg { translate: none; } }`;

const AGE_BLOCK = {
  type: "age",
  name: bi("فئة عمرية", "Age group"),
  settings: [
    { id: "label", type: "text", label: bi("اسم الفئة", "Group name"), default: bi("", "") },
    { id: "note", type: "text", label: bi("سطر صغير (مثل المقاسات)", "Small line (such as the sizes)"), default: bi("", "") },
    { id: "link", type: "url", label: bi("الرابط (وإلا رابط القسم)", "Link (else the section's link)") },
    { id: "color", type: "color", label: bi("لون البطاقة", "Tile colour"), default: "#f6ecd0" },
    choice("ink", ["لون الكلام", "Text colour"], [["dark", "غامق", "Dark"], ["light", "فاتح", "Light"]]),
    choice("figure", ["الرسم", "Drawing"], [
      ["bodysuit", "بدلة رضيع", "Bodysuit"],
      ["tee", "تيشيرت", "T-shirt"],
      ["dress", "فستان", "Dress"],
      ["hoodie", "هودي", "Hoodie"],
    ]),
  ],
};

export function ageStrip(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("التسوّق حسب العمر", "Shop by age"),
      settings: [
        { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line over the heading"), default: bi("", "") },
        { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("تسوّق حسب العمر", "Shop by age") },
        { id: "line", type: "text", label: bi("الوصف", "Description"), default: bi("", "") },
        { id: "button", type: "text", label: bi("نص الرابط", "Link text"), default: bi("", "") },
        { id: "link", type: "url", label: bi("الرابط", "Link") },
        choice("align", ["مكان العنوان", "Heading position"], [["center", "في المنتصف", "Centred"], ["start", "في البداية", "At the start"]]),
      ],
      blocks: [AGE_BLOCK],
      max_blocks: 6,
    },
  };
}

/** The drawings this section offers, for tests. */
export const AGE_FIGURES = Object.keys(FIGURES);
