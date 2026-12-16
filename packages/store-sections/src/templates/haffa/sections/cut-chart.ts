/**
 * Haffa's cut chart (bespoke section, spec §3.2): a jeans shopper's first
 * question is which cut is which. The chart answers it the way a pattern
 * cutter would: each cut drawn as a flat technical drawing, all of them
 * standing on one baseline at one scale, so a slim and a wide leg can be read
 * side by side; every drawing has its turned-up cuff with the selvedge thread
 * (the brand colour) and a hem measure under one leg (a line, never a number).
 * Under each drawing: the cut's name, one line about its shape, and one of the
 * store's own products in that cut, with its price.
 *
 * - `cut` blocks (up to 6): `shape` (the drawing: skinny, slim, straight,
 *   tapered, relaxed, wide, flare or cargo), `name` and `line` (empty line
 *   hides), `product` (`product_list`, limit 1: the store picks it, or a
 *   source), `link` (where the name goes: a category; else the section's
 *   `link`; with neither the name is plain text). A block with no name is
 *   skipped.
 * - Eyebrow, heading, line and a "view all" link (needs `button` and `link`)
 *   are settings; each part hides when empty, and with no heading and no cut
 *   nothing is drawn. `tone`: the page or the soft shelf colour.
 * On a phone the columns scroll sideways (scroll snap, no script); on a
 * computer they share the row with a hairline between them. The drawings are
 * symmetrical inline SVG, so they never need mirroring in RTL; everything else
 * uses logical properties. No script (`CLAUDE.md` rule 9).
 */
import type { KitSection } from "../../kit/compose";
import { choice } from "../../kit/snippets/hero-parts";
import { bi } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

/**
 * One cut as half-widths from the centre line on a 100 × 150 box: the waist (`w`, at y 8), the hip (`hp`, y 32), the
 * outer and inner seam at the knee (`ko`, `ki`, y 92) and at the hem (`o`, `i`, y 136), and the crotch (`cy`).
 */
type Cut = { w: number; hp: number; ko: number; ki: number; o: number; i: number; cy: number; pockets?: true };

export const CUTS: Readonly<Record<string, Cut>> = {
  skinny: { w: 21, hp: 25, ko: 19, ki: 5, o: 15, i: 6, cy: 48 },
  slim: { w: 21, hp: 25, ko: 21, ki: 4, o: 19, i: 5, cy: 48 },
  straight: { w: 21, hp: 25, ko: 23, ki: 3, o: 23, i: 3, cy: 48 },
  tapered: { w: 22, hp: 28, ko: 24, ki: 4, o: 18, i: 6, cy: 50 },
  relaxed: { w: 22, hp: 28, ko: 27, ki: 2, o: 27, i: 2, cy: 50 },
  wide: { w: 21, hp: 27, ko: 32, ki: 1, o: 39, i: 1, cy: 46 },
  flare: { w: 21, hp: 25, ko: 21, ki: 4, o: 33, i: 1, cy: 48 },
  cargo: { w: 22, hp: 28, ko: 27, ki: 3, o: 25, i: 4, cy: 50, pockets: true },
};

const WAIST = 8;
const HIP = 32;
const KNEE = 92;
const HEM = 136;
const CUFF = 127;

const n = (v: number) => String(Math.round(v * 10) / 10);
/** The x of the outer and inner seam of the end leg at `y` below the knee. */
const at = (c: Cut, y: number) => {
  const t = (y - KNEE) / (HEM - KNEE);
  return { out: c.ko + (c.o - c.ko) * t, inn: c.ki + (c.i - c.ki) * t };
};
const both = (dx: number) => [50 - dx, 50 + dx] as const;

/** The drawing of one cut: the body (raw indigo), the waistband and fly seams, the cuffs with their selvedge line, the hem measure. */
export function cutSvg(c: Cut): string {
  const body = [
    [50 - c.w, WAIST], [50 + c.w, WAIST], [50 + c.hp, HIP], [50 + c.ko, KNEE], [50 + c.o, HEM], [50 + c.i, HEM], [50 + c.ki, KNEE], [50, c.cy],
    [50 - c.ki, KNEE], [50 - c.i, HEM], [50 - c.o, HEM], [50 - c.ko, KNEE], [50 - c.hp, HIP],
  ].map(([x, y]) => `${n(x!)},${n(y!)}`).join(" ");
  const cuff = at(c, CUFF);
  const cuffs = [1, -1]
    .map((s) => `<polygon class="cc__cuff" points="${[[50 + s * cuff.inn, CUFF], [50 + s * cuff.out, CUFF], [50 + s * c.o, HEM], [50 + s * c.i, HEM]].map(([x, y]) => `${n(x!)},${n(y!)}`).join(" ")}"/>`)
    .join("");
  const line = at(c, CUFF + 1.6);
  const selvedge = [1, -1].map((s) => `M${n(50 + s * line.inn)} ${n(CUFF + 1.6)}H${n(50 + s * line.out)}`).join("");
  // The waistband seam is inset from the outline at its height (between the waist and the hip).
  const band = c.w + ((c.hp - c.w) * (15 - WAIST)) / (HIP - WAIST) - 1.2;
  const [bl, br] = both(band);
  const seams = `M${n(bl)} 15H${n(br)}M50 15V${n(c.cy - 10)}M50 ${n(c.cy - 10)}Q57 ${n(c.cy - 10)} 57 ${n(c.cy - 17)}V15`;
  const pockets = c.pockets
    ? [1, -1].map((s) => {
        const x0 = 50 + s * (c.ko - 2);
        const x1 = 50 + s * (c.ko - 11);
        return `<path class="cc__pocket" d="M${n(x0)} 62H${n(x1)}V82H${n(x0)}ZM${n(x0)} 66H${n(x1)}"/>`;
      }).join("")
    : "";
  const measure = `M${n(50 + c.i)} 143H${n(50 + c.o)}M${n(50 + c.i)} 140.5V145.5M${n(50 + c.o)} 140.5V145.5`;
  return `<svg class="cc__svg" viewBox="0 0 100 150" aria-hidden="true" focusable="false"><polygon class="cc__body" points="${body}"/>${cuffs}<path class="cc__seam" d="${seams}"/>${pockets}<path class="cc__selvedge" d="${selvedge}"/><path class="cc__measure" d="${measure}"/></svg>`;
}

const SHAPES = Object.keys(CUTS);
const DRAWING =
  SHAPES.map((shape, i) => `{%- ${i === 0 ? "if" : "elsif"} b.settings.shape == "${shape}" -%}${cutSvg(CUTS[shape]!)}`).join("") +
  `{%- else -%}${cutSvg(CUTS.straight!)}{%- endif -%}`;

const OK = `b.type == "cut" and b.settings.name != blank`;

const PRODUCT = `{%- assign p = nil -%}{%- for x in b.settings.product limit: 1 -%}{%- assign p = x -%}{%- endfor -%}
{%- if p -%}<a class="cc__pick" href="{{ p.url }}">
<span class="cc__frame">{%- if p.featured_image -%}<img src="{{ p.featured_image | image_url }}" alt="{{ p.featured_image.alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 8vw, 22vw">{%- endif -%}</span>
<span class="cc__pick-words"><span class="cc__pick-name">{{ p.title }}</span><span class="cc__price">{{ p.price | money }}{%- if p.on_sale -%} <s>{{ p.compare_at_price | money }}</s>{%- endif -%}</span></span>
</a>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n_cut = 0 -%}{%- for b in section.blocks -%}{%- if ${OK} -%}{%- assign n_cut = n_cut | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- if s.heading != blank or n_cut > 0 -%}
<section class="cc cc--tone-{{ s.tone }}" dir="{{ shop.dir }}">
<div class="wrap cc__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank or has_btn -%}<div class="cc__head">
{%- if s.eyebrow != blank -%}<p class="cc__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank or has_btn -%}<div class="cc__top">{%- if s.heading != blank -%}<h2 class="cc__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}{%- if has_btn -%}<a class="link cc__all" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}</div>{%- endif -%}
{%- if s.line != blank -%}<p class="cc__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
{%- if n_cut > 0 -%}<ul class="cc__row">
{%- for b in section.blocks -%}{%- if ${OK} -%}
{%- assign href = b.settings.link | default: s.link -%}
<li class="cc__cut" {{ b.attributes }}${MO.item}>
<span class="cc__fig">${DRAWING}</span>
<span class="cc__words">
{%- if href != blank -%}<a class="cc__name" href="{{ href }}" data-setting="{{ b.id }}.name">{{ b.settings.name }}</a>{%- else -%}<span class="cc__name" data-setting="{{ b.id }}.name">{{ b.settings.name }}</span>{%- endif -%}
{%- if b.settings.line != blank -%}<span class="cc__note" data-setting="{{ b.id }}.line">{{ b.settings.line }}</span>{%- endif -%}
</span>
${PRODUCT}
</li>
{%- endif -%}{%- endfor -%}
</ul>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.cc { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.cc *, .cc *::before, .cc *::after { box-sizing: border-box; }
.cc--tone-shelf { background: var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff))); }
.cc__wrap { display: grid; gap: clamp(24px, 3.4vw, 48px); }
.cc__head { display: grid; gap: 10px; justify-items: start; }
.cc__eyebrow { font-size: 15px; font-weight: 600; color: var(--sf-brand); }
.cc__top { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px 24px; inline-size: 100%; }
.cc__title { min-inline-size: 0; max-inline-size: 18ch; font-size: clamp(30px, 4.2vw, 64px); font-weight: 900; line-height: 1.1; }
.cc__all { font-weight: 600; }
.cc__line { max-inline-size: 36em; color: var(--sf-muted); }
.cc__row { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(62%, 1fr); gap: 0; margin: 0; padding: 0; list-style: none; overflow-x: auto; scroll-snap-type: x mandatory; overscroll-behavior-x: contain; scrollbar-width: thin;
  border-block-start: 1px solid color-mix(in srgb, var(--sf-ink) 22%, transparent); border-block-end: 1px solid color-mix(in srgb, var(--sf-ink) 22%, transparent); }
.cc__cut { display: flex; flex-direction: column; gap: 14px; min-inline-size: 0; padding-block: clamp(20px, 2.6vw, 32px); padding-inline: clamp(14px, 1.8vw, 28px); scroll-snap-align: start;
  border-inline-start: 1px solid color-mix(in srgb, var(--sf-ink) 14%, transparent); }
.cc__cut:first-child { border-inline-start: 0; }
.cc__fig { display: grid; place-items: end center; padding-block-end: 12px; border-block-end: 2px solid var(--sf-ink); }
.cc__svg { display: block; inline-size: min(100%, 132px); block-size: auto; overflow: visible; transition: translate 0.35s ease; }
.cc__body { fill: var(--sf-ink); }
.cc__cuff { fill: color-mix(in srgb, var(--sf-ink) 58%, var(--sf-paper, #fff)); }
.cc__seam, .cc__pocket { fill: none; stroke: color-mix(in srgb, var(--sf-paper, #fff) 55%, var(--sf-ink)); stroke-width: 0.9; stroke-dasharray: 2 1.6; stroke-linecap: round; }
.cc__selvedge { fill: none; stroke: var(--sf-brand); stroke-width: 1.4; }
.cc__measure { fill: none; stroke: var(--sf-muted); stroke-width: 0.9; stroke-linecap: round; }
.cc__cut:hover .cc__svg { translate: 0 -5px; }
.cc__words { display: grid; gap: 4px; }
.cc__name { justify-self: start; color: inherit; font-family: var(--sf-font-heading); font-size: clamp(20px, 1.9vw, 26px); font-weight: 800; line-height: 1.25; text-decoration: none; overflow-wrap: anywhere; }
a.cc__name:hover { color: var(--sf-brand); text-decoration: underline; text-underline-offset: 0.2em; }
.cc__note { color: var(--sf-muted); font-size: 15px; line-height: 1.5; overflow-wrap: anywhere; }
.cc__pick { display: grid; grid-template-columns: 64px minmax(0, 1fr); align-items: center; gap: 12px; margin-block-start: auto; padding: 8px; border-radius: var(--sf-radius); background: var(--sf-paper, #fff); color: inherit; text-decoration: none;
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--sf-ink) 12%, transparent); }
.cc--tone-page .cc__pick { background: var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 4%, var(--sf-paper, #fff))); }
.cc__frame { display: block; overflow: hidden; aspect-ratio: var(--sf-stage-ratio, 1 / 1); border-radius: calc(var(--sf-radius) * 0.7); background: var(--sf-stage-bg, #fff); }
.cc__frame img { inline-size: 100%; block-size: 100%; object-fit: var(--sf-stage-fit, cover); padding: var(--sf-stage-pad, 0px); }
.cc__pick-words { display: grid; gap: 2px; min-inline-size: 0; }
.cc__pick-name { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; font-size: 14px; font-weight: 600; line-height: 1.45; }
.cc__pick:hover .cc__pick-name { text-decoration: underline; text-underline-offset: 0.2em; }
.cc__price { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; font-size: 14px; font-weight: 700; font-variant-numeric: tabular-nums; }
.cc__price s { font-weight: 400; opacity: 0.75; }
.cc a:focus-visible { outline: 3px solid var(--sf-brand); outline-offset: 3px; }
@media (min-width: 640px) { .cc__row { grid-auto-columns: minmax(40%, 1fr); } }
@media (min-width: 900px) {
  .cc__row { grid-auto-flow: row; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); overflow: visible; }
  .cc__svg { inline-size: min(100%, 150px); }
}
@media (prefers-reduced-motion: reduce) { .cc__svg { transition: none; } .cc__cut:hover .cc__svg { translate: none; } }`;

const CUT_BLOCK = {
  type: "cut",
  name: bi("قصّة", "Cut"),
  settings: [
    choice("shape", ["الرسم", "Drawing"], [
      ["skinny", "ضيّق جدًا", "Skinny"],
      ["slim", "ضيّق", "Slim"],
      ["straight", "مستقيم", "Straight"],
      ["tapered", "يضيق عند الأسفل", "Tapered"],
      ["relaxed", "مريح", "Relaxed"],
      ["wide", "واسع", "Wide"],
      ["flare", "واسع عند الأسفل", "Flare"],
      ["cargo", "كارجو بجيوب جانبية", "Cargo with side pockets"],
    ]),
    { id: "name", type: "text", label: bi("اسم القصّة", "Cut name"), default: bi("", "") },
    { id: "line", type: "text", label: bi("سطر عن شكلها", "A line about its shape"), default: bi("", "") },
    { id: "product", type: "product_list", label: bi("منتج من هذه القصّة", "A product in this cut"), limit: 1, default: { source: "newest", limit: 1 } },
    { id: "link", type: "url", label: bi("رابط الاسم (وإلا رابط القسم)", "Name link (else the section's link)") },
  ],
};

export function cutChart(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("دليل القصّات", "Cut chart"),
      settings: [
        { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line over the heading"), default: bi("", "") },
        { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("اختر القصّة", "Choose your cut") },
        { id: "line", type: "text", label: bi("الوصف", "Description"), default: bi("", "") },
        { id: "button", type: "text", label: bi("نص رابط عرض الكل", "View-all text"), default: bi("", "") },
        { id: "link", type: "url", label: bi("الرابط", "Link") },
        choice("tone", ["اللون", "Colour"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
      ],
      blocks: [CUT_BLOCK],
      max_blocks: 6,
    },
  };
}
