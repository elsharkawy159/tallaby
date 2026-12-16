/**
 * Fabric and fit (Tiraz's signature section, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2): one garment
 * laid flat, up close, before a shopper picks a piece.
 *
 * - A photo (`image`, 4:5) with up to four numbered dots (`note_N_x`,
 *   `note_N_y`: percent from the photo's left and top; a photo doesn't mirror
 *   in Arabic, so the dots don't either: the photo box is `dir="ltr"`). Each
 *   dot opens its note (`note_N_title`, `note_N_text`) through the platform's
 *   hotspot runtime (`data-sf-hotspot="text"`, `photo-tools.client.ts`); until
 *   it runs, hover and focus open it (`data-hs-static`). No script of ours.
 * - Beside the photo, the heading (`eyebrow`, `heading`, `line`), the same
 *   notes as a numbered legend (the numbers key a dot to its note, so a phone
 *   reads every note without tapping). No button: the cuts and the grids
 *   around it are the way on (and the renderer's 40 settings are spent).
 * - Under both, on the soft band, the fit guide: up to three cuts
 *   (`fit_N_cut`: slim, regular, relaxed or boxy, each drawn as a shirt
 *   outline in the brand colour; `fit_N_title`, `fit_N_line`),
 *   with a heading (`fit_heading`) and a closing line (`fit_note`).
 *
 * Every part hides on its own: a note with no title and no text is skipped
 * (dot and legend row), a cut with no title and no line is skipped, the band
 * hides with no cut, and the section draws nothing with neither a photo nor a
 * heading. Nothing here states a fabric, size or measurement: every word is
 * the seller's (settings). Logical properties only; no `:has()`.
 * Motion marks (F-148a): the photo unmasks as one piece (its dots with it),
 * headings, lines and rows reveal; no scroll effect, so the dots stay put.
 * No React here.
 */
import type { KitSection } from "../../kit/compose";
import { choice } from "../../kit/snippets/hero-parts";
import { bi, tr } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

export const FABRIC_NOTES = 4;
export const FABRIC_CUTS = 3;
export const CUTS = ["slim", "regular", "relaxed", "boxy"] as const;
export type Cut = (typeof CUTS)[number];

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, var(--sf-paper, #fff)))";
const LINE = "var(--sf-line, color-mix(in srgb, var(--sf-ink) 20%, transparent))";
const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

/** A shirt outline per cut: the body widens and squares from slim to boxy; the placket line is the same. */
const OUTLINES: Readonly<Record<Cut, string>> = {
  slim: "M23 6 15 9 5 22l6 6 6-5 2 45h26l2-45 6 5 6-6-10-13-8-3c-3 5-15 5-18 0Z",
  regular: "M22 6 14 9 4 22l6 6 6-5v45h32V23l6 5 6-6-10-13-8-3c-3 5-17 5-20 0Z",
  relaxed: "M21 6 11 10 2 24l7 6 6-5-1 43h36l-1-43 6 5 7-6-9-14-10-4c-3 5-19 5-22 0Z",
  boxy: "M20 6 9 10 1 25l7 5 6-4v38h36V26l6 4 7-5-8-15-11-4c-3 5-21 5-24 0Z",
};
const svg = (cut: Cut) =>
  `<svg class="ff__shape" viewBox="0 0 64 72" width="64" height="72" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="${OUTLINES[cut]}"/><path d="M32 10v58" stroke-dasharray="2 3"/></svg>`;
const SHAPE = CUTS.map((cut, i) => `{%- ${i === 0 ? "if" : "elsif"} t_cut == "${cut}" -%}${svg(cut)}`).join("") + `{%- else -%}${svg("regular")}{%- endif -%}`;

const noteShown = (n: number) => `s.note_${n}_title != blank or s.note_${n}_text != blank`;
const cutShown = (n: number) => `s.fit_${n}_title != blank or s.fit_${n}_line != blank`;

const DOT = (n: number) => `{%- if ${noteShown(n)} -%}<div class="ff__spot" data-sf-hotspot="text" data-hs-static style="--x: {{ s.note_${n}_x }}%; --y: {{ s.note_${n}_y }}%">
<button type="button" class="ff__dot" data-sf-hotspot-dot aria-label="{% if s.note_${n}_title != blank %}{{ s.note_${n}_title }}{% else %}{{ 'show_details' | t }}{% endif %}" aria-expanded="false" aria-controls="ff-note-${n}"></button>
<div class="ff__pop{% if s.note_${n}_y > 50 %} ff__pop--above{% endif %}" id="ff-note-${n}" data-sf-hotspot-pop role="group"><div class="ff__card" dir="{{ shop.dir }}">
{%- if s.note_${n}_title != blank -%}<p class="ff__pop-title">{{ s.note_${n}_title }}</p>{%- endif -%}
{%- if s.note_${n}_text != blank -%}<p class="ff__pop-text">{{ s.note_${n}_text }}</p>{%- endif -%}
</div></div></div>{%- endif -%}`;

const ROW = (n: number) => `{%- if ${noteShown(n)} -%}<li class="ff__note"${MO.item}><div class="ff__note-body">
{%- if s.note_${n}_title != blank -%}<p class="ff__note-title" data-setting="note_${n}_title">{{ s.note_${n}_title }}</p>{%- endif -%}
{%- if s.note_${n}_text != blank -%}<p class="ff__note-text" data-setting="note_${n}_text">{{ s.note_${n}_text }}</p>{%- endif -%}
</div></li>{%- endif -%}`;

const CUT = (n: number) => `{%- if ${cutShown(n)} -%}{%- assign t_cut = s.fit_${n}_cut -%}<li class="ff__cut"${MO.item}>
<div class="ff__cut-in">
${SHAPE}<div class="ff__cut-words">
{%- if s.fit_${n}_title != blank -%}<p class="ff__cut-title" data-setting="fit_${n}_title">{{ s.fit_${n}_title }}</p>{%- endif -%}
{%- if s.fit_${n}_line != blank -%}<p class="ff__cut-line" data-setting="fit_${n}_line">{{ s.fit_${n}_line }}</p>{%- endif -%}
</div></div></li>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- if s.image != blank or s.heading != blank -%}
{%- assign has_notes = false -%}{%- if ${range(FABRIC_NOTES).map(noteShown).join(" or ")} -%}{%- assign has_notes = true -%}{%- endif -%}
{%- assign has_cuts = false -%}{%- if ${range(FABRIC_CUTS).map(cutShown).join(" or ")} -%}{%- assign has_cuts = true -%}{%- endif -%}
<section class="ff{% if s.image == blank %} ff--noimg{% endif %} ff--media-{{ s.media_side }}" dir="{{ shop.dir }}" aria-label="${tr("الخامة والقصّة", "Fabric and fit")}">
<div class="wrap ff__wrap">
<div class="ff__top">
{%- if s.image != blank -%}<div class="ff__frame" dir="ltr"${MO.media}>
<img class="ff__img" data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 52vw, 100vw">
${range(FABRIC_NOTES).map(DOT).join("\n")}
</div>{%- endif -%}
<div class="ff__copy">
{%- if s.eyebrow != blank -%}<p class="ff__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="ff__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="ff__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if has_notes -%}<ol class="ff__notes">
${range(FABRIC_NOTES).map(ROW).join("\n")}
</ol>{%- endif -%}
</div>
</div>
{%- if has_cuts -%}<div class="ff__fit">
{%- if s.fit_heading != blank -%}<h3 class="ff__fit-title" data-setting="fit_heading"${MO.text}>{{ s.fit_heading }}</h3>{%- endif -%}
<ul class="ff__cuts">
${range(FABRIC_CUTS).map(CUT).join("\n")}
</ul>
{%- if s.fit_note != blank -%}<p class="ff__fit-note" data-setting="fit_note"${MO.text}>{{ s.fit_note }}</p>{%- endif -%}
</div>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.ff { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.ff *, .ff *::before, .ff *::after { box-sizing: border-box; }
.ff__wrap { display: flex; flex-direction: column; gap: clamp(28px, 4vw, 56px); }
.ff__top { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(24px, 4vw, 64px); align-items: center; }
.ff__frame { position: relative; inline-size: 100%; aspect-ratio: 4 / 5; overflow: hidden; border-radius: var(--sf-radius); background: ${SHELF}; counter-reset: ff-dot; }
.ff__img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; }
.ff__copy { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; min-inline-size: 0; }
.ff__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.ff__line { max-inline-size: 34em; color: var(--sf-muted); font-size: clamp(15px, 1.1vw, 17px); }
.ff__notes { align-self: stretch; display: grid; margin: 8px 0 0; padding: 0; list-style: none; counter-reset: ff-row; border-block-start: 1px solid ${LINE}; }
.ff__note { display: grid; grid-template-columns: 32px minmax(0, 1fr); gap: 14px; align-items: start; padding-block: 14px; border-block-end: 1px solid ${LINE}; counter-increment: ff-row; }
.ff__note::before { content: counter(ff-row); display: grid; place-items: center; inline-size: 32px; block-size: 32px; border: 1px solid var(--sf-brand); border-radius: 999px; color: var(--sf-brand); font-family: var(--sf-font-heading); font-size: 14px; font-weight: 700; line-height: 1; }
[dir="rtl"] .ff__note::before { content: counter(ff-row, arabic-indic); }
.ff__note-body { display: flex; flex-direction: column; gap: 2px; min-inline-size: 0; }
.ff__note-title { font-family: var(--sf-font-heading); font-size: clamp(16px, 1.25vw, 19px); font-weight: 600; line-height: 1.45; }
.ff__note-text { color: var(--sf-muted); font-size: 15px; line-height: 1.6; white-space: pre-line; }
.ff__spot { display: contents; }
.ff__dot { position: absolute; z-index: 2; inset-inline-start: var(--x); inset-block-start: var(--y); translate: -50% -50%; display: grid; place-items: center; inline-size: 34px; block-size: 34px; padding: 0; border: 2px solid var(--sf-paper, #fff); border-radius: 999px; background: var(--sf-brand); color: var(--sf-brand-ink); cursor: pointer; box-shadow: 0 0 0 5px color-mix(in srgb, var(--sf-paper, #fff) 35%, transparent), 0 6px 16px rgb(0 0 0 / 0.22); counter-increment: ff-dot; font-family: var(--sf-font-heading); font-size: 14px; font-weight: 700; line-height: 1; }
.ff__dot::before { content: counter(ff-dot); }
.ff[dir="rtl"] .ff__dot::before { content: counter(ff-dot, arabic-indic); }
.ff__dot::after { content: ""; position: absolute; inset: -8px; border-radius: inherit; }
.ff__dot:focus-visible { outline: 3px solid var(--sf-ink); outline-offset: 3px; }
[data-hs-open] > .ff__dot { background: var(--sf-ink); }
.ff__pop { --w: min(15rem, calc(100% - 16px)); position: absolute; z-index: 3; inline-size: var(--w); inset-inline-start: clamp(8px, calc(var(--x) - var(--w) / 2), calc(100% - var(--w) - 8px)); inset-block-start: calc(var(--y) + 24px); max-block-size: calc(100% - var(--y) - 32px); display: flex; flex-direction: column; visibility: hidden; opacity: 0; transition: opacity 0.15s ease, visibility 0.15s ease; }
.ff__pop--above { inset-block-start: auto; inset-block-end: calc(100% - var(--y) + 24px); max-block-size: calc(var(--y) - 32px); }
[data-hs-open] > .ff__pop, [data-hs-static]:hover > .ff__pop, [data-hs-static]:focus-within > .ff__pop { visibility: visible; opacity: 1; }
.ff__card { min-block-size: 0; overflow-y: auto; padding: 12px 14px; border-radius: var(--sf-radius); border-inline-start: 3px solid var(--sf-brand); background: var(--sf-paper, #fff); color: var(--sf-ink); text-align: start; box-shadow: 0 10px 24px rgb(0 0 0 / 0.16); }
.ff__pop-title { font-family: var(--sf-font-heading); font-size: 14px; font-weight: 600; line-height: 1.4; }
.ff__pop-text { margin-block-start: 4px; font-size: 14px; line-height: 1.6; color: var(--sf-muted); white-space: pre-line; }
.ff__fit { display: flex; flex-direction: column; gap: 18px; padding: clamp(20px, 3vw, 40px); border-radius: var(--sf-radius); background: ${SHELF}; }
.ff__fit-title { font-size: clamp(18px, 1.5vw, 22px); }
.ff__cuts { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; margin: 0; padding: 0; list-style: none; }
.ff__cut { display: flex; min-inline-size: 0; }
.ff__cut-in { flex: 1; display: grid; grid-template-columns: 56px minmax(0, 1fr); gap: 14px; align-items: center; min-inline-size: 0; padding: 12px 14px; border: 1px solid ${LINE}; border-radius: var(--sf-radius); background: var(--sf-paper, #fff); color: var(--sf-ink); text-decoration: none; }
.ff__shape { inline-size: 56px; block-size: auto; color: var(--sf-brand); }
.ff__cut-words { display: flex; flex-direction: column; gap: 2px; min-inline-size: 0; }
.ff__cut-title { font-family: var(--sf-font-heading); font-size: 16px; font-weight: 600; line-height: 1.45; }
.ff__cut-line { color: var(--sf-muted); font-size: 14px; line-height: 1.55; }
.ff__fit-note { color: var(--sf-muted); font-size: 14px; }
@media (min-width: 700px) {
  .ff__cuts { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(12px, 1.6vw, 20px); }
  .ff__cut-in { grid-template-columns: minmax(0, 1fr); justify-items: center; text-align: center; padding: 22px 16px; }
  .ff__shape { inline-size: 64px; }
}
@media (min-width: 900px) {
  .ff__top { grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); }
  .ff--media-end .ff__frame { order: 2; }
  .ff--noimg .ff__top { grid-template-columns: minmax(0, 1fr); }
  .ff--noimg .ff__copy { max-inline-size: 44rem; }
}
@media (prefers-reduced-motion: reduce) { .ff__pop { transition: none; } }`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });
const AREA = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "textarea", label: bi(ar, en), default: bi(...value) });
const PERCENT = (id: string, ar: string, en: string, value: number) => ({ id, type: "range", label: bi(ar, en), min: 0, max: 100, step: 1, unit: "%", default: value });

/** Where the four default dots sit on a shirt laid flat with its collar at the top (from the left, from the top). */
const NOTE_DEFAULTS: readonly { at: [number, number]; title: [string, string]; text: [string, string] }[] = [
  { at: [50, 12], title: ["الياقة", "The collar"], text: ["شكل الياقة في صور كل منتج.", "Each product's photos show its collar."] },
  { at: [50, 40], title: ["الأزرار", "The buttons"], text: ["", ""] },
  { at: [91, 90], title: ["الكُمّ", "The cuff"], text: ["", ""] },
  { at: [28, 58], title: ["الخامة", "The cloth"], text: ["خامة كل قطعة في صفحتها.", "Each piece's page names its cloth."] },
];
const CUT_DEFAULTS: readonly { cut: Cut; title: [string, string] }[] = [
  { cut: "slim", title: ["قصّة ضيّقة", "Slim"] },
  { cut: "regular", title: ["قصّة عادية", "Regular"] },
  { cut: "relaxed", title: ["قصّة واسعة", "Relaxed"] },
];
const CUT_OPTIONS: readonly (readonly [Cut, string, string])[] = [
  ["slim", "ضيّقة", "Slim"],
  ["regular", "عادية", "Regular"],
  ["relaxed", "واسعة", "Relaxed"],
  ["boxy", "مربّعة", "Boxy"],
];

export function fabricFit(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("الخامة والقصّة", "Fabric and fit"),
      settings: [
        choice("media_side", ["مكان الصورة على الكمبيوتر", "Photo side on a computer"], [["start", "في البداية", "At the start"], ["end", "في النهاية", "At the end"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading", ["الخامة والقصّة", "Cloth and cut"]),
        AREA("line", "سطر تحت العنوان", "Line under the heading"),
        { id: "image", type: "image_picker", label: bi("صورة القطعة مفرودة", "Photo of the piece laid flat") },
        TEXT("image_alt", "وصف الصورة", "Photo description"),
        ...NOTE_DEFAULTS.flatMap(({ at, title, text }, i) => {
          const n = i + 1;
          return [
            TEXT(`note_${n}_title`, `النقطة ${n}: العنوان`, `Dot ${n}: title`, title),
            AREA(`note_${n}_text`, `النقطة ${n}: النص`, `Dot ${n}: text`, text),
            PERCENT(`note_${n}_x`, `النقطة ${n}: من اليسار`, `Dot ${n}: from the left`, at[0]),
            PERCENT(`note_${n}_y`, `النقطة ${n}: من الأعلى`, `Dot ${n}: from the top`, at[1]),
          ];
        }),
        TEXT("fit_heading", "دليل القصّات: العنوان", "Fit guide: heading", ["اختر القصّة", "Choose your cut"]),
        ...CUT_DEFAULTS.flatMap(({ cut, title }, i) => {
          const n = i + 1;
          return [
            choice(`fit_${n}_cut`, [`القصّة ${n}: الرسم`, `Cut ${n}: drawing`], CUT_OPTIONS, cut),
            TEXT(`fit_${n}_title`, `القصّة ${n}: الاسم`, `Cut ${n}: name`, title),
            TEXT(`fit_${n}_line`, `القصّة ${n}: الوصف`, `Cut ${n}: description`),
          ];
        }),
        TEXT("fit_note", "دليل القصّات: سطر أخير", "Fit guide: closing line"),
      ],
    },
  };
}
