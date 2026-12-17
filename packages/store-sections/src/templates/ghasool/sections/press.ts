/**
 * The ingredient press (Ghasool's signature section, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2): what a
 * soap, oil or scrub is made of, and where the shop keeps it.
 *
 * - A heading (`heading`, `line`), then up to five ingredient tiles shaped
 *   like soap bars: a round "stamped" photo (`ing_N_image`, decorative: the
 *   name follows), the name (`ing_N_title`), the seller's short line
 *   (`ing_N_line`) and, when the tile has a category, a pill naming it
 *   (`find_label` + the category's own name from the store). The whole tile
 *   then links to that category.
 * - Tile N opens the Nth category of the section's list (`categories`, a
 *   `collection_list`: the store's own categories by default, or the ones the
 *   seller picks, in order). With fewer categories than tiles, the extra tiles
 *   show unlinked, with no pill. Because it lists the store's own categories,
 *   "Use template" keeps the section (`templateEssentials`), and its links are
 *   the seller's from the first day.
 * - Under the tiles, optional: "how a bar is made" (`steps_heading`, up to
 *   three `step_N_title` / `step_N_line`) on the brand band, numbered because
 *   it is a sequence (a CSS counter, Arabic-Indic on an Arabic page).
 *
 * Every part hides on its own: a tile with no name is skipped, a step with no
 * title and no line is skipped, the steps band hides with no step, and the
 * section draws nothing with neither a tile nor a step. Nothing here states an
 * effect or a claim: every word is the seller's (settings). Phones swipe the
 * tiles sideways (one and a half in view); from 900px they stand in one row.
 * Logical properties only; no `:has()`; no script.
 * Motion marks (F-148a): the stamps unmask, the heading rises by words, the
 * tiles and steps reveal; no scroll effect. No React here.
 */
import type { KitSection } from "../../kit/compose";
import { bi, tr } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

export const PRESS_TILES = 5;
export const PRESS_STEPS = 3;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, var(--sf-paper, #fff)))";
const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

const tileShown = (n: number) => `s.ing_${n}_title != blank`;
const stepShown = (n: number) => `s.step_${n}_title != blank or s.step_${n}_line != blank`;

/** One ingredient tile: the Nth category of the list, its link and own name only when the list has one. */
const TILE = (n: number) => `{%- if ${tileShown(n)} -%}{%- assign t_url = "" -%}{%- assign t_cat = "" -%}
{%- for c in s.categories offset: ${n - 1} limit: 1 -%}{%- assign t_url = c.url -%}{%- assign t_cat = c.title -%}{%- endfor -%}
<li class="ip__item"${MO.item}>{%- if t_url != "" -%}<a class="ip__bar" href="{{ t_url }}">{%- else -%}<div class="ip__bar">{%- endif -%}
<span class="ip__seal"${MO.media}>{%- if s.ing_${n}_image != blank -%}<img class="ip__img" data-setting="ing_${n}_image" src="{{ s.ing_${n}_image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 150px, 128px">{%- endif -%}</span>
<span class="ip__words"><span class="ip__name" data-setting="ing_${n}_title">{{ s.ing_${n}_title }}</span>
{%- if s.ing_${n}_line != blank -%}<span class="ip__note" data-setting="ing_${n}_line">{{ s.ing_${n}_line }}</span>{%- endif -%}
{%- if t_cat != "" and s.find_label != blank -%}<span class="ip__find"><span data-setting="find_label">{{ s.find_label }}</span> <b>{{ t_cat }}</b></span>{%- endif -%}
</span>{%- if t_url != "" -%}</a>{%- else -%}</div>{%- endif -%}</li>{%- endif -%}`;

const STEP = (n: number) => `{%- if ${stepShown(n)} -%}<li class="ip__step"${MO.item}>
{%- if s.step_${n}_title != blank -%}<p class="ip__step-title" data-setting="step_${n}_title">{{ s.step_${n}_title }}</p>{%- endif -%}
{%- if s.step_${n}_line != blank -%}<p class="ip__step-line" data-setting="step_${n}_line">{{ s.step_${n}_line }}</p>{%- endif -%}
</li>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n_ing = 0 -%}${range(PRESS_TILES).map((n) => `{%- if ${tileShown(n)} -%}{%- assign n_ing = n_ing | plus: 1 -%}{%- endif -%}`).join("")}
{%- assign has_steps = false -%}{%- if ${range(PRESS_STEPS).map(stepShown).join(" or ")} -%}{%- assign has_steps = true -%}{%- endif -%}
{%- if n_ing > 0 or has_steps -%}
<section class="ip" dir="{{ shop.dir }}" aria-label="${tr("المكوّنات", "Ingredients")}">
<div class="wrap ip__wrap">
{%- if s.heading != blank or s.line != blank -%}<div class="ip__head">
{%- if s.heading != blank -%}<h2 class="ip__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="ip__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
{%- if n_ing > 0 -%}<ul class="ip__press" style="--ip-n: {{ n_ing }}">
${range(PRESS_TILES).map(TILE).join("\n")}
</ul>{%- endif -%}
{%- if has_steps -%}<div class="ip__make">
{%- if s.steps_heading != blank -%}<h3 class="ip__make-title" data-setting="steps_heading"${MO.text}>{{ s.steps_heading }}</h3>{%- endif -%}
<ol class="ip__steps">
${range(PRESS_STEPS).map(STEP).join("\n")}
</ol></div>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.ip { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.ip *, .ip *::before, .ip *::after { box-sizing: border-box; }
.ip__wrap { display: flex; flex-direction: column; gap: clamp(24px, 3.4vw, 48px); }
.ip__head { display: flex; flex-direction: column; gap: 10px; max-inline-size: 42rem; }
.ip__line { color: var(--sf-muted); font-size: clamp(15px, 1.1vw, 17px); }
.ip__press { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(210px, 64%); gap: 14px; margin: 0; padding: 8px 2px 12px; list-style: none; overflow-x: auto; scroll-snap-type: inline mandatory; overscroll-behavior-inline: contain; }
.ip__item { display: flex; min-inline-size: 0; scroll-snap-align: start; }
.ip__bar { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 18px; padding-block: 26px 22px; padding-inline: 18px; border-radius: max(14px, calc(var(--sf-radius) * 2.5)); background: ${SHELF}; color: var(--sf-ink); text-align: center; text-decoration: none; box-shadow: inset 0 1px 0 color-mix(in srgb, #ffffff 60%, transparent), inset 0 -3px 0 color-mix(in srgb, var(--sf-ink) 7%, transparent); transition: transform 0.2s ease; }
a.ip__bar:hover { transform: translateY(-3px); }
a.ip__bar:focus-visible { outline: 3px solid var(--sf-brand); outline-offset: 3px; }
.ip__seal { position: relative; display: block; inline-size: clamp(112px, 10.5vw, 148px); aspect-ratio: 1; margin-block-start: 8px; overflow: hidden; border-radius: 50%; background: color-mix(in srgb, var(--sf-ink) 8%, var(--sf-paper, #fff)); box-shadow: 0 0 0 6px var(--sf-paper, #fff), 0 0 0 7.5px color-mix(in srgb, var(--sf-brand) 55%, transparent); }
.ip__img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; }
.ip__words { display: flex; flex-direction: column; align-items: center; gap: 6px; min-inline-size: 0; }
.ip__name { font-family: var(--sf-font-heading); font-size: clamp(19px, 1.5vw, 23px); font-weight: 700; line-height: 1.4; }
.ip__note { max-inline-size: 22em; color: var(--sf-muted); font-size: 14px; line-height: 1.6; white-space: pre-line; }
.ip__find { margin-block-start: 8px; padding-block: 5px; padding-inline: 12px; border: 1px solid color-mix(in srgb, var(--sf-brand) 40%, transparent); border-radius: 999px; color: var(--sf-brand); font-size: 13px; font-weight: 600; line-height: 1.5; }
.ip__find b { font-weight: 700; }
a.ip__bar:hover .ip__find { background: var(--sf-brand); color: var(--sf-brand-ink); }
.ip__make { display: flex; flex-direction: column; gap: 6px; padding-block: clamp(22px, 3vw, 36px); padding-inline: clamp(20px, 3vw, 40px); border-radius: max(14px, calc(var(--sf-radius) * 2)); background: var(--sf-brand); color: var(--sf-brand-ink); }
.ip__make-title { color: inherit; font-size: clamp(20px, 1.8vw, 26px); }
.ip__steps { display: grid; grid-template-columns: minmax(0, 1fr); margin: 0; padding: 0; list-style: none; counter-reset: ip-step; }
.ip__step { display: grid; grid-template-columns: 44px minmax(0, 1fr); column-gap: 14px; align-content: start; padding-block: 16px; border-block-end: 1px dashed color-mix(in srgb, currentColor 40%, transparent); counter-increment: ip-step; }
.ip__step:last-child { border-block-end: 0; }
.ip__step::before { content: counter(ip-step); grid-row: 1 / span 2; display: grid; place-items: center; inline-size: 44px; aspect-ratio: 1; border: 1.5px solid currentColor; border-radius: 50%; font-family: var(--sf-font-heading); font-size: 17px; font-weight: 700; line-height: 1; }
.ip[dir="rtl"] .ip__step::before { content: counter(ip-step, arabic-indic); }
.ip__step > p { grid-column: 2; }
.ip__step-title { font-family: var(--sf-font-heading); font-size: 18px; font-weight: 700; line-height: 1.45; }
.ip__step-line { color: color-mix(in srgb, currentColor 84%, transparent); font-size: 15px; line-height: 1.6; }
@media (min-width: 760px) {
  .ip__steps { grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: clamp(16px, 2.6vw, 40px); }
  .ip__step { padding-block: 18px 4px; border-block-end: 0; border-block-start: 1px dashed color-mix(in srgb, currentColor 40%, transparent); }
}
@media (min-width: 900px) {
  .ip__press { grid-auto-flow: row; grid-template-columns: repeat(var(--ip-n, 5), minmax(0, 1fr)); gap: clamp(12px, 1.6vw, 22px); overflow: visible; padding: 8px 0 0; }
}
@media (prefers-reduced-motion: reduce) { .ip__bar { transition: none; } a.ip__bar:hover { transform: none; } }`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });
const AREA = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "textarea", label: bi(ar, en), default: bi(...value) });

/** Kit defaults: generic, true for any shop of the trade; the theme's own copy comes through its binds. */
const TILE_DEFAULTS: readonly [string, string][] = [
  ["زيت الزيتون", "Olive oil"],
  ["حبة البركة", "Black seed"],
  ["زبدة الشيا", "Shea butter"],
  ["الطين", "Clay"],
  ["الورد", "Rose"],
];

export function ingredientPress(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("مكوّنات المنتجات", "Ingredient press"),
      settings: [
        TEXT("heading", "العنوان", "Heading", ["تسوّق حسب المكوّن", "Shop by ingredient"]),
        AREA("line", "سطر تحت العنوان", "Line under the heading"),
        { id: "categories", type: "collection_list", label: bi("الأقسام التي تفتحها المكوّنات بالترتيب (الأول للمكوّن ١)", "Categories the ingredients open, in order (the first for ingredient 1)"), default: { source: "all", limit: PRESS_TILES }, limit: 12 },
        TEXT("find_label", "نص قبل اسم القسم", "Text before the category name", ["تجده في", "Find it in"]),
        ...TILE_DEFAULTS.flatMap((title, i) => {
          const n = i + 1;
          return [
            { id: `ing_${n}_image`, type: "image_picker", label: bi(`المكوّن ${n}: الصورة`, `Ingredient ${n}: photo`) },
            TEXT(`ing_${n}_title`, `المكوّن ${n}: الاسم`, `Ingredient ${n}: name`, title),
            AREA(`ing_${n}_line`, `المكوّن ${n}: سطر قصير`, `Ingredient ${n}: short line`),
          ];
        }),
        TEXT("steps_heading", "طريقة الصنع: العنوان", "How it is made: heading"),
        ...range(PRESS_STEPS).flatMap((n) => [
          TEXT(`step_${n}_title`, `الخطوة ${n}: العنوان`, `Step ${n}: title`),
          TEXT(`step_${n}_line`, `الخطوة ${n}: الوصف`, `Step ${n}: description`),
        ]),
      ],
    },
  };
}
