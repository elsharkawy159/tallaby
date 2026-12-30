/**
 * The size guide (Razaz's second signature section, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2): body mists
 * and perfumes come small for a bag, in the usual size for every day, and in
 * gift boxes. The section shows the three as photos stepping up on pastel
 * acrylic risers: the smallest lowest, the gift highest, so the sizes read at
 * a glance without a single number.
 *
 * - A heading (`heading`, `line`), then up to three sizes: each a photo
 *   (`size_N_image`), a name (`size_N_title`), a short line (`size_N_line`)
 *   and an optional link (`size_N_link`, no default). Under each photo a
 *   rounded riser, taller for each size in turn (decoration, `aria-hidden`).
 * - `button` + `link` (no default) draw one button under them.
 * - Phone: the three sit side by side in a row that swipes; the risers are
 *   lower. Computer (800px+): three columns aligned at the foot, so the
 *   photos step up. Headings centred.
 *
 * Every part hides on its own: a size with no name, line or photo is
 * skipped, the heading hides when empty, and the section draws nothing with
 * neither a heading nor a size. It names no volume, no count and no lasting
 * time: every word is the seller's (settings). Logical properties only; no
 * `:has()`, no script. Motion marks (F-148a): the heading, the line and each
 * size in turn. No React here.
 */
import type { KitSection } from "../../../kit/compose";
import { bi, tr } from "../../../kit/snippets/i18n";
import { MO, moWords } from "../../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../../kit/styles/base";

export const SIZE_COUNT = 3;

const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);
const sizeShown = (n: number) => `s.size_${n}_title != blank or s.size_${n}_line != blank or s.size_${n}_image != blank`;

const SIZE = (n: number) => `{%- if ${sizeShown(n)} -%}
<li class="sg__item sg__item--${n}"${MO.item}>
{%- if s.size_${n}_link != blank -%}<a class="sg__size" href="{{ s.size_${n}_link }}">{%- else -%}<div class="sg__size">{%- endif -%}
{%- if s.size_${n}_image != blank -%}<span class="sg__pic"><img data-setting="size_${n}_image" src="{{ s.size_${n}_image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 800px) 28vw, 62vw"></span>{%- endif -%}
<span class="sg__riser" aria-hidden="true"></span>
{%- if s.size_${n}_title != blank -%}<span class="sg__name" data-setting="size_${n}_title">{{ s.size_${n}_title }}</span>{%- endif -%}
{%- if s.size_${n}_line != blank -%}<span class="sg__text" data-setting="size_${n}_line">{{ s.size_${n}_line }}</span>{%- endif -%}
{%- if s.size_${n}_link != blank -%}</a>{%- else -%}</div>{%- endif -%}
</li>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_sizes = false -%}{%- if ${range(SIZE_COUNT).map(sizeShown).join(" or ")} -%}{%- assign has_sizes = true -%}{%- endif -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- if s.heading != blank or has_sizes -%}
<section class="sg" dir="{{ shop.dir }}" aria-label="${tr("الأحجام", "Sizes")}">
<div class="wrap sg__wrap">
{%- if s.heading != blank or s.line != blank -%}<div class="sg__head">
{%- if s.heading != blank -%}<h2 class="sg__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="sg__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
{%- if has_sizes -%}<ul class="sg__list">
${range(SIZE_COUNT).map(SIZE).join("\n")}
</ul>{%- endif -%}
{%- if has_btn -%}<div class="sg__foot"${MO.text}><a class="button sg__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a></div>{%- endif -%}
</div>
</section>
{%- endif -%}`;

/** The risers' fills: the accent, the shelf and a light brand tint, so they follow any theme's colours. */
const RISERS = [
  "var(--sf-sun, color-mix(in srgb, var(--sf-brand) 30%, var(--sf-paper, #fff)))",
  "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 8%, var(--sf-paper, #fff)))",
  "color-mix(in srgb, var(--sf-brand) 26%, var(--sf-paper, #fff))",
];

const CSS = `${BASE_CSS}
.sg { box-sizing: border-box; }
.sg *, .sg *::before, .sg *::after { box-sizing: border-box; }
.sg__wrap { display: flex; flex-direction: column; gap: clamp(24px, 3.4vw, 48px); }
.sg__head { display: flex; flex-direction: column; align-items: center; gap: 10px; max-inline-size: 40rem; margin-inline: auto; text-align: center; }
.sg__title { font-size: clamp(30px, 4vw, 52px); font-weight: 600; line-height: 1.15; }
.sg__line { color: var(--sf-muted); font-size: clamp(15px, 1.15vw, 17px); }
.sg__list { display: flex; align-items: flex-end; gap: 14px; margin: 0; padding: 0; list-style: none; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
.sg__list::-webkit-scrollbar { display: none; }
.sg__item { flex: 0 0 auto; inline-size: min(62vw, 260px); scroll-snap-align: start; }
.sg__size { display: flex; flex-direction: column; align-items: center; gap: 8px; color: inherit; text-align: center; text-decoration: none; }
a.sg__size:focus-visible { outline: 3px solid var(--sf-ink); outline-offset: 4px; }
.sg__pic { display: block; inline-size: 100%; aspect-ratio: 4 / 5; overflow: hidden; border-radius: max(18px, var(--sf-radius)) max(18px, var(--sf-radius)) 0 0; background: var(--sf-paper, #fff); }
.sg__pic img { inline-size: 100%; block-size: 100%; object-fit: cover; transition: transform 0.6s ease; }
a.sg__size:hover .sg__pic img { transform: scale(1.04); }
.sg__riser { display: block; inline-size: 100%; block-size: var(--sg-rise, 16px); margin-block-start: -8px; border-radius: 0 0 max(18px, var(--sf-radius)) max(18px, var(--sf-radius)); background: var(--sg-fill); }
.sg__item--1 { --sg-rise: 16px; --sg-fill: ${RISERS[0]}; }
.sg__item--2 { --sg-rise: 32px; --sg-fill: ${RISERS[1]}; }
.sg__item--3 { --sg-rise: 48px; --sg-fill: ${RISERS[2]}; }
.sg__name { margin-block-start: 6px; font-family: var(--sf-font-heading); font-size: clamp(22px, 2vw, 30px); font-weight: 600; line-height: 1.2; overflow-wrap: anywhere; }
.sg__text { max-inline-size: 30ch; color: var(--sf-muted); font-size: 15px; line-height: 1.55; overflow-wrap: anywhere; }
.sg__foot { display: flex; justify-content: center; }
@media (min-width: 800px) {
  .sg__list { display: grid; grid-template-columns: repeat(${SIZE_COUNT}, minmax(0, 1fr)); gap: clamp(20px, 2.6vw, 40px); overflow-x: visible; scroll-snap-type: none; }
  .sg__item { inline-size: auto; }
  .sg__item--1 { --sg-rise: 28px; }
  .sg__item--2 { --sg-rise: 76px; }
  .sg__item--3 { --sg-rise: 124px; }
}
@media (prefers-reduced-motion: reduce) { .sg__pic img { transition: none; } a.sg__size:hover .sg__pic img { transform: none; } }`;

const TEXT = (id: string, ar: string, en: string, value: readonly [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(value[0], value[1]) });
const AREA = (id: string, ar: string, en: string) => ({ id, type: "textarea", label: bi(ar, en), default: bi("", "") });

/** Three sizes, as names only: the seller writes the lines and the photos. */
export const SIZE_DEFAULTS: readonly (readonly [string, string])[] = [
  ["للسفر", "Travel"],
  ["لكل يوم", "Everyday"],
  ["للهدايا", "Gifts"],
];

export function sizeGuide(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("دليل الأحجام", "Size guide"),
      settings: [
        TEXT("heading", "العنوان", "Heading", ["حجم لكل استخدام", "A size for every use"]),
        AREA("line", "سطر تحت العنوان", "Line under the heading"),
        ...range(SIZE_COUNT).flatMap((n) => [
          TEXT(`size_${n}_title`, `الحجم ${n}: الاسم`, `Size ${n}: name`, SIZE_DEFAULTS[n - 1]!),
          AREA(`size_${n}_line`, `الحجم ${n}: النص`, `Size ${n}: text`),
          { id: `size_${n}_image`, type: "image_picker", label: bi(`الحجم ${n}: الصورة`, `Size ${n}: photo`) },
          { id: `size_${n}_link`, type: "url", label: bi(`الحجم ${n}: الرابط`, `Size ${n}: link`) },
        ]),
        TEXT("button", "نص الزر", "Button text"),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link") },
      ],
    },
  };
}
