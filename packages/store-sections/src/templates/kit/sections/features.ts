/**
 * Features: short points about the store or a product, one `feature` block
 * each (an icon, a title, one line), under an optional heading. A point with
 * no title and no line is skipped; with none left the section draws nothing,
 * so a heading never stands alone.
 *
 * - `layout`: `row` (beside each other, the mark beside the text), `cards`
 *   (tinted cards, centred), `columns` (open centred columns), `ruled`
 *   (hairline cells), `side` (the heading in a start column, the points
 *   beside it), `band` (one line of titles on a coloured band), `bento` (the
 *   heading and button in a brand tile among the points; the last point widens
 *   so every row is full, for any number of points), `steps` (numbered
 *   circles), `orbit` (a round photo between two columns of points) or
 *   `photo` (a photo beside the heading and a list). Without a photo, `orbit`
 *   and `photo` fall back to a plain list.
 * - `marker`: what opens each point: `icon`, `number` (counted, Arabic-Indic
 *   digits on an Arabic page), `check` or `none`. `icon_style`: `plain`,
 *   `circle` or `square`.
 * - `tone`: the band, `page`, `shelf` or `brand`. `align`: heading and points
 *   `start` or `center`. `rules`: hairlines above and below the points.
 *   `highlight_last`: the last number in the brand colour (steps).
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { ICON_BOX, ICON_CHAT, ICON_HEART_LG, ICON_REFRESH, ICON_SHIELD, ICON_TRUCK } from "../snippets/icons";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const svg = (inner: string) =>
  `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

/** [value, svg, ar, en]: the icons a point can pick. */
const ICONS: [string, string, string, string][] = [
  ["check", svg(`<path d="M5 12.5l4.5 4.5L19 7.5"/>`), "علامة صح", "Tick"],
  ["ruler", svg(`<path d="M3 17L17 3l4 4L7 21l-4-4Z"/><path d="M7 13l2 2"/><path d="M10 10l2 2"/><path d="M13 7l2 2"/>`), "مقاسات", "Sizes"],
  ["tag", svg(`<path d="M3 12V4h8l10 10-8 8L3 12Z"/><circle cx="7.5" cy="7.5" r="1.5"/>`), "سعر", "Price tag"],
  ["phone", svg(`<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>`), "هاتف", "Phone"],
  ["chat", ICON_CHAT, "محادثة", "Chat"],
  ["truck", ICON_TRUCK, "شحن", "Shipping"],
  ["box", ICON_BOX, "طلب", "Parcel"],
  ["card", svg(`<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/>`), "دفع", "Payment"],
  ["refresh", ICON_REFRESH, "استبدال", "Exchange"],
  ["shield", ICON_SHIELD, "أمان", "Secure"],
  ["star", svg(`<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z"/>`), "نجمة", "Star"],
  ["leaf", svg(`<path d="M5 19c0-8 5-14 14-14 0 9-6 14-14 14Z"/><path d="M5 19l7-7"/>`), "ورقة شجر", "Leaf"],
  ["sparkle", svg(`<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Z"/>`), "لمعة", "Sparkle"],
  ["gift", svg(`<rect x="4" y="9" width="16" height="11" rx="1"/><path d="M3 9h18"/><path d="M12 9v11"/><path d="M12 9c-2-4-6-4-6-1.5S10 9 12 9Zm0 0c2-4 6-4 6-1.5S14 9 12 9Z"/>`), "هدية", "Gift"],
  ["heart", ICON_HEART_LG, "قلب", "Heart"],
];
const CHECK = ICONS[0]![1];

const ICON = `{%- case f.icon -%}${ICONS.map(([value, icon]) => `{%- when "${value}" -%}${icon}`).join("")}{%- else -%}${CHECK}{%- endcase -%}`;

/** The mark that opens a point: an icon, a counted number (CSS counter) or a tick. */
const MARK = `{%- if s.marker == "icon" -%}<span class="ft__mark ft__icon">${ICON}</span>{%- elsif s.marker == "number" -%}<span class="ft__mark ft__num" aria-hidden="true"></span>{%- elsif s.marker == "check" -%}<span class="ft__mark ft__check">${CHECK}</span>{%- endif -%}`;

const DRAWN = `{%- assign d = false -%}{%- if b.type == "feature" -%}{%- assign f = b.settings -%}{%- if f.title != blank or f.line != blank -%}{%- assign d = true -%}{%- endif -%}{%- endif -%}`;

const ITEM = `<li class="ft__item{% if orbit %}{% if i <= half %} ft__item--a{% else %} ft__item--b{% endif %}{% endif %}">${MARK}<div class="ft__text">{%- if f.title != blank -%}<h3 class="ft__title" data-setting="{{ b.id }}.title">{{ f.title }}</h3>{%- endif -%}{%- if f.line != blank -%}<p class="ft__line" data-setting="{{ b.id }}.line">{{ f.line }}</p>{%- endif -%}</div></li>`;

const IMG = (sizes: string) => `<img class="ft__img" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="${sizes}" data-setting="image">`;

/** Every drawn point once; in `orbit` the round photo is a list item of its own between the two halves. */
const ITEMS = `{%- assign i = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign i = i | plus: 1 -%}
{%- if orbit and i == rest -%}<li class="ft__circle"${MO.item}>${IMG("(min-width: 900px) 34vw, 80vw")}</li>{%- endif -%}${ITEM}{%- endif -%}{%- endfor -%}`;

const HEAD_TEXT = `{%- if s.eyebrow != blank -%}<p class="ft__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="ft__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="ft__intro" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}`;

const HEAD = `{%- if has_head -%}<header class="ft__head">${HEAD_TEXT}</header>{%- endif -%}`;

const BUTTON = `{%- if has_btn -%}<p class="ft__more"><a class="button ft__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a></p>{%- endif -%}`;

/**
 * The bento's last point takes what its row has left: `--ft-f2` columns of 2
 * (from 700px, the brand tile on a row of its own) and `--ft-f3` of 3 (from
 * 900px: the tile takes two, the point after it one, then 1 + 2, then rows of
 * three). Reads `n` (points drawn) and `has_head`/`has_btn` (the tile).
 */
const BENTO_FILL = `{%- assign f2 = 1 -%}{%- assign f3 = 1 -%}{%- assign m = n | modulo: 2 -%}{%- if m == 1 -%}{%- assign f2 = 2 -%}{%- endif -%}
{%- if has_head or has_btn -%}{%- if n == 2 -%}{%- assign f3 = 3 -%}{%- elsif n > 3 -%}{%- assign m = n | minus: 3 | modulo: 3 -%}{%- if m > 0 -%}{%- assign f3 = 4 | minus: m -%}{%- endif -%}{%- endif -%}
{%- else -%}{%- assign m = n | modulo: 3 -%}{%- if m > 0 -%}{%- assign f3 = 4 | minus: m -%}{%- endif -%}{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
{%- assign has_head = false -%}{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}{%- assign has_head = true -%}{%- endif -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign has_img = false -%}{%- assign orbit = false -%}{%- if s.image != blank -%}{%- if s.layout == "photo" -%}{%- assign has_img = true -%}{%- elsif s.layout == "orbit" and n > 1 -%}{%- assign has_img = true -%}{%- assign orbit = true -%}{%- endif -%}{%- endif -%}
{%- assign half = n | plus: 1 | divided_by: 2 | floor -%}{%- assign rest = half | plus: 1 -%}
<section class="ft ft--{{ s.layout }} ft--c{{ s.columns }} ft--m-{{ s.marker }} ft--i-{{ s.icon_style }} ft--tone-{{ s.tone }} ft--align-{{ s.align }}{% if s.rules %} ft--rules{% endif %}{% if s.highlight_last %} ft--last{% endif %}{% if has_img %} ft--img{% else %} ft--noimg{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("المميزات", "Features")}">
<div class="wrap ft__wrap">
{%- if s.layout == "photo" and has_img -%}<div class="ft__media">${IMG("(min-width: 900px) 45vw, 100vw")}</div>{%- endif -%}
<div class="ft__main">
{%- if s.layout == "bento" -%}
${BENTO_FILL}<ul class="ft__list" style="--ft-f2: {{ f2 }}; --ft-f3: {{ f3 }}">{%- if has_head or has_btn -%}<li class="ft__tile"${MO.item}>${HEAD_TEXT}${BUTTON}</li>{%- endif -%}${ITEMS}</ul>
{%- else -%}
${HEAD}<ul class="ft__list"{% if orbit %} style="--ft-half: {{ half }}"{% endif %}>${ITEMS}</ul>${BUTTON}
{%- endif -%}
</div>
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const LINE = "color-mix(in srgb, var(--sf-ink) 12%, transparent)";
const RADIUS = "calc(var(--sf-radius, 8px) + 8px)";

const CSS = `${BASE_CSS}
.ft { --ft-bg: ${PAPER}; --ft-ink: var(--sf-ink); --ft-muted: var(--sf-muted); --ft-line: ${LINE}; box-sizing: border-box; background: var(--ft-bg); color: var(--ft-ink); }
.ft *, .ft *::before, .ft *::after { box-sizing: border-box; }
.ft--tone-shelf { --ft-bg: ${SHELF}; }
.ft--tone-brand { --ft-bg: var(--sf-brand); --ft-ink: var(--sf-brand-ink); --ft-muted: color-mix(in srgb, var(--sf-brand-ink) 80%, transparent); --ft-line: color-mix(in srgb, var(--sf-brand-ink) 22%, transparent); }
.ft__wrap { display: grid; gap: clamp(24px, 3.4vw, 48px); padding-block: clamp(40px, 5vw, 88px); counter-reset: ft; }
.ft__main { display: grid; gap: clamp(24px, 3vw, 44px); min-inline-size: 0; }
.ft__head { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; max-inline-size: 44rem; }
.ft--align-center .ft__head { align-items: center; margin-inline: auto; text-align: center; }
.ft__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.ft--tone-brand .ft__eyebrow { color: inherit; opacity: 0.85; }
.ft__heading { color: inherit; }
.ft__intro { max-inline-size: 36em; color: var(--ft-muted); font-size: clamp(16px, 1.2vw, 18px); }
.ft__more { display: flex; }
.ft--align-center .ft__more { justify-content: center; }
.ft--tone-brand .ft__btn { background: ${PAPER}; color: var(--sf-ink); }
.ft__btn { transition: filter 0.2s ease; }
.ft__btn:hover { filter: brightness(1.08); }
/* Points */
.ft__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(20px, 2.6vw, 36px) clamp(16px, 2.6vw, 40px); margin: 0; padding: 0; list-style: none; }
.ft__item { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; min-inline-size: 0; counter-increment: ft; }
.ft--align-center .ft__item { align-items: center; text-align: center; }
.ft__text { display: flex; flex-direction: column; gap: 4px; min-inline-size: 0; }
.ft__title { font-size: clamp(16px, 1.3vw, 19px); color: inherit; }
.ft__line { font-size: 15px; line-height: 1.6; color: var(--ft-muted); }
.ft__mark { flex: none; display: grid; place-items: center; color: inherit; }
.ft__mark svg { display: block; }
.ft--i-circle .ft__icon, .ft--i-square .ft__icon { inline-size: 52px; block-size: 52px; background: color-mix(in srgb, var(--sf-brand) 10%, transparent); color: var(--sf-brand); }
.ft--i-circle .ft__icon { border-radius: 50%; }
.ft--i-square .ft__icon { border-radius: calc(var(--sf-radius, 8px) + 4px); }
.ft--tone-brand .ft__icon { background: color-mix(in srgb, var(--sf-brand-ink) 14%, transparent); color: inherit; }
.ft__check { inline-size: 26px; block-size: 26px; border-radius: 50%; background: var(--sf-brand); color: var(--sf-brand-ink); }
.ft__check svg { inline-size: 16px; block-size: 16px; stroke-width: 2.4; }
.ft--tone-brand .ft__check { background: var(--sf-brand-ink); color: var(--sf-brand); }
.ft__num::before { content: counter(ft); font-family: var(--sf-font-heading); font-size: clamp(30px, 3vw, 44px); font-weight: 700; line-height: 1; color: var(--sf-brand); font-variant-numeric: lining-nums; }
.ft[dir="rtl"] .ft__num::before { content: counter(ft, arabic-indic); }
.ft--tone-brand .ft__num::before { color: inherit; }
.ft--rules .ft__list { padding-block: clamp(20px, 2.6vw, 32px); border-block: 1px solid var(--ft-line); }
/* Row: the mark beside the text (above it on phones) */
.ft--row .ft__item { gap: 8px; }
/* Cards */
.ft--cards .ft__item { padding-block: clamp(22px, 2.6vw, 32px); padding-inline: clamp(12px, 1.6vw, 20px); border-radius: ${RADIUS}; background: ${SHELF}; }
.ft--tone-shelf.ft--cards .ft__item { background: ${PAPER}; }
.ft--tone-brand.ft--cards .ft__item { background: color-mix(in srgb, var(--sf-brand-ink) 10%, transparent); }
/* Columns: open, centred, one per line on phones */
.ft--columns .ft__list { grid-template-columns: minmax(0, 1fr); }
.ft--columns .ft__line { max-inline-size: 22rem; }
/* Ruled: hairline cells */
.ft--ruled .ft__list { gap: 1px; overflow: hidden; border: 1px solid var(--ft-line); border-radius: ${RADIUS}; background: var(--ft-line); }
.ft--ruled .ft__item { padding: clamp(18px, 2.4vw, 28px); background: var(--ft-bg); }
.ft--ruled .ft__num::before { content: counter(ft, decimal-leading-zero); font-size: clamp(34px, 3.6vw, 52px); font-weight: 600; }
.ft--ruled[dir="rtl"] .ft__num::before { content: counter(ft, arabic-indic); }
/* Side: the heading at the start, the points beside */
.ft--side .ft__list { grid-template-columns: minmax(0, 1fr); }
.ft--side .ft__item { padding-block-start: 18px; border-block-start: 1px solid var(--ft-line); }
.ft--side .ft__heading { font-size: clamp(30px, 3.6vw, 52px); }
/* Band: one line of titles */
.ft--band .ft__wrap { padding-block: clamp(16px, 2vw, 22px); }
.ft--band .ft__list { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 10px 26px; }
.ft--band .ft__item { flex-direction: row; align-items: center; gap: 8px; }
.ft--band .ft__item + .ft__item::before { content: "✦"; margin-inline-end: 18px; font-size: 11px; opacity: 0.6; }
.ft--band .ft__line { display: none; }
.ft--band .ft__title { font-size: 15px; font-weight: 600; }
.ft--band .ft__mark svg { inline-size: 20px; block-size: 20px; }
.ft--band.ft--i-circle .ft__icon, .ft--band.ft--i-square .ft__icon { inline-size: 34px; block-size: 34px; }
/* Bento: the heading tile and the points as tiles */
.ft--bento .ft__list { grid-template-columns: minmax(0, 1fr); gap: 12px; }
.ft--bento .ft__item, .ft__tile { padding: clamp(22px, 2.8vw, 36px); border-radius: ${RADIUS}; background: ${SHELF}; }
.ft--tone-shelf.ft--bento .ft__item { background: ${PAPER}; }
.ft__tile { display: flex; flex-direction: column; align-items: flex-start; justify-content: flex-end; gap: 12px; min-block-size: 240px; background: var(--sf-brand); color: var(--sf-brand-ink); }
.ft__tile .ft__eyebrow, .ft__tile .ft__intro { color: inherit; opacity: 0.85; }
.ft__tile .ft__heading { font-size: clamp(26px, 3vw, 42px); }
.ft__tile .ft__btn { background: ${PAPER}; color: var(--sf-ink); }
.ft--tone-brand .ft__tile { background: ${PAPER}; color: var(--sf-ink); }
.ft--tone-brand .ft__tile .ft__btn { background: var(--sf-brand); color: var(--sf-brand-ink); }
/* Steps: numbers in circles */
.ft--steps .ft__list { grid-template-columns: minmax(0, 1fr); }
.ft--steps .ft__num { inline-size: 68px; block-size: 68px; border: 2px solid var(--sf-brand); border-radius: 50%; background: var(--ft-bg); }
.ft--steps .ft__num::before { font-size: 26px; }
.ft--tone-brand.ft--steps .ft__num { border-color: currentColor; }
.ft--last .ft__item:last-child .ft__num { border-color: var(--sf-brand); background: var(--sf-brand); }
.ft--last .ft__item:last-child .ft__num::before { color: var(--sf-brand-ink); }
.ft--tone-brand.ft--last .ft__item:last-child .ft__num { border-color: var(--sf-brand-ink); background: var(--sf-brand-ink); }
.ft--tone-brand.ft--last .ft__item:last-child .ft__num::before { color: var(--sf-brand); }
/* Orbit: a round photo between two columns of points */
.ft__circle { grid-column: 1 / -1; order: -1; justify-self: center; inline-size: min(100%, 420px); aspect-ratio: 1; overflow: hidden; border: clamp(8px, 1vw, 12px) solid ${SHELF}; border-radius: 50%; background: ${SHELF}; }
.ft--tone-shelf .ft__circle { border-color: ${PAPER}; }
.ft__img { display: block; inline-size: 100%; block-size: 100%; object-fit: cover; }
.ft--orbit .ft__num { inline-size: 32px; block-size: 32px; border-radius: 50%; background: color-mix(in srgb, var(--sf-brand) 14%, transparent); }
.ft--orbit .ft__num::before { font-size: 14px; color: inherit; }
.ft--orbit .ft__list { gap: 24px 16px; }
/* Photo: a photo beside the heading and a list */
.ft__media { overflow: hidden; aspect-ratio: 4 / 3; border-radius: calc(var(--sf-radius, 8px) + 12px); background: ${SHELF}; }
.ft--photo .ft__list, .ft--photo.ft--noimg .ft__list { grid-template-columns: minmax(0, 1fr); gap: 14px; }
.ft--photo .ft__item { flex-direction: row; align-items: flex-start; gap: 12px; text-align: start; }
.ft--photo .ft__title { font-size: 16px; font-weight: 500; }
.ft--photo .ft__main { align-content: center; }
@media (min-width: 700px) {
  .ft--row .ft__item { flex-direction: row; gap: 14px; }
  .ft--align-center.ft--row .ft__item { flex-direction: column; }
  .ft--columns .ft__list, .ft--side .ft__list, .ft--steps .ft__list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ft--bento .ft__list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ft--bento .ft__tile { grid-column: 1 / -1; }
  .ft--bento .ft__item:last-child { grid-column: span var(--ft-f2, 1); }
}
@media (min-width: 900px) {
  .ft--side .ft__main { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); align-items: start; gap: clamp(32px, 5vw, 72px); }
  .ft--side .ft__head { position: sticky; inset-block-start: 96px; }
  .ft--side .ft__more { grid-column: 2; }
  .ft--bento .ft__list { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ft--bento .ft__tile { grid-column: span 2; min-block-size: 300px; }
  .ft--bento .ft__item:last-child { grid-column: span var(--ft-f3, 1); }
  .ft--bento .ft__tile ~ .ft__item:nth-child(4) { grid-column: span 2; }
  .ft--orbit.ft--img .ft__list { grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr) minmax(0, 1fr); grid-template-rows: repeat(var(--ft-half, 2), auto); grid-auto-flow: column; align-items: center; gap: 48px clamp(24px, 3vw, 48px); }
  .ft--orbit .ft__circle { grid-column: 2; grid-row: 1 / span var(--ft-half, 2); order: 0; }
  .ft--orbit .ft__item--a { grid-column: 1; align-items: flex-end; text-align: end; }
  .ft--orbit .ft__item--b { grid-column: 3; }
  .ft--photo.ft--img .ft__wrap { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: center; gap: clamp(40px, 5vw, 72px); }
  .ft--photo .ft__media { aspect-ratio: 4 / 5; }
}
@media (min-width: 1024px) {
  .ft--c3:not(.ft--side):not(.ft--bento):not(.ft--orbit):not(.ft--photo) .ft__list { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ft--c4:not(.ft--side):not(.ft--bento):not(.ft--orbit):not(.ft--photo) .ft__list { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
@media (prefers-reduced-motion: reduce) {
  .ft__btn { transition: none; }
}`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function features(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("المميزات", "Features"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [
          ["row", "صف واحد", "One row"], ["cards", "بطاقات", "Cards"], ["columns", "أعمدة مفتوحة", "Open columns"],
          ["ruled", "خانات بخطوط رفيعة", "Hairline cells"], ["side", "العنوان على الجانب", "Heading at the side"],
          ["band", "شريط بالعناوين فقط", "Band of titles"], ["bento", "مربعات بينتو", "Bento tiles"], ["steps", "خطوات مرقمة", "Numbered steps"],
          ["orbit", "حول صورة دائرية", "Around a round photo"], ["photo", "صورة بجانب قائمة", "Photo beside a list"],
        ]),
        { id: "columns", type: "range", label: bi("عدد الأعمدة على الشاشة الكبيرة", "Columns on large screens"), min: 2, max: 4, step: 1, default: 4 },
        choice("marker", ["ما يظهر قبل كل نقطة", "Before each point"], [["icon", "أيقونة", "Icon"], ["number", "رقم", "Number"], ["check", "علامة صح", "Tick"], ["none", "لا شيء", "Nothing"]]),
        choice("icon_style", ["شكل الأيقونة", "Icon style"], [["plain", "بدون خلفية", "Plain"], ["circle", "في دائرة", "In a circle"], ["square", "في مربع", "In a square"]]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand colour"]]),
        choice("align", ["المحاذاة", "Alignment"], [["start", "في البداية", "Start"], ["center", "في المنتصف", "Centre"]]),
        { id: "rules", type: "checkbox", label: bi("خط رفيع فوق النقاط وتحتها", "Hairlines above and below the points"), default: false },
        { id: "highlight_last", type: "checkbox", label: bi("آخر رقم بلون المتجر", "Last number in the brand colour"), default: false },
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        TEXT("button", "نص الزر", "Button text"),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link") },
        { id: "image", type: "image_picker", label: bi("الصورة (حول صورة دائرية، صورة بجانب قائمة)", "Photo (round photo, photo beside a list)") },
        TEXT("image_alt", "وصف الصورة", "Image description"),
      ],
      blocks: [
        {
          type: "feature", name: bi("ميزة", "Feature"),
          settings: [
            { id: "icon", type: "select", label: bi("الأيقونة", "Icon"), default: "check", options: ICONS.map(([value, , ar, en]) => ({ value, label: bi(ar, en) })) },
            TEXT("title", "العنوان", "Title"),
            { id: "line", type: "textarea", label: bi("السطر", "Line"), default: bi("", "") },
          ],
        },
      ],
      max_blocks: 8,
    },
  };
}
