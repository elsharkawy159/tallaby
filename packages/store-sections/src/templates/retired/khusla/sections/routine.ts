/**
 * The routine (Khusla's signature section, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2): hair care as
 * a sequence, wash, condition, mask, style, each step one tap from the
 * category that holds its products.
 *
 * - A heading (`eyebrow`, `heading`, `line`), then up to four numbered steps
 *   in an `<ol>` (`step_N_title`, `step_N_line`, `step_N_image`): the numbers
 *   are a CSS counter (Arabic-Indic on an Arabic page), joined on a computer by
 *   one thin rule, since the steps really are an order.
 * - Step N links to the Nth category of `categories` (a `collection_list` the
 *   seller picks; by default the store's first four), with the words
 *   `cta` + the category's own name. A step with no photo of its own shows
 *   its category's photo; with neither it shows its words only.
 * - Under the steps, optional chips: the categories the seller picks in
 *   `types` (hair types, for example), with a short heading (`types_heading`).
 *   No default list, so a store shows chips only once it has such categories.
 * - `tone`: on the brand colour (default), the soft shelf colour or the page.
 *
 * Every part hides on its own: a step with no title and no line is skipped,
 * the steps list hides with none, the chips hide with no category picked, and
 * the section draws nothing with neither a heading nor a step. Nothing here
 * states a result, an ingredient or a time: every word is the seller's
 * (settings). Logical properties only; no `:has()`, no script.
 * Motion marks (F-148a): the heading (word by word when asked), the lines and
 * each step in turn; no scroll effect, nothing pins (sticky steps are the
 * cinematic level's). No React here.
 */
import type { KitSection } from "../../../kit/compose";
import { choice } from "../../../kit/snippets/hero-parts";
import { bi, tr } from "../../../kit/snippets/i18n";
import { MO, moWords } from "../../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../../kit/styles/base";

export const ROUTINE_STEPS = 4;
export const ROUTINE_TONES = ["brand", "shelf", "page"] as const;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, var(--sf-paper, #fff)))";
const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);
/** The gap between two steps on a computer; the rule between their numbers crosses it. */
const GAP = "clamp(16px, 2vw, 28px)";

const stepShown = (n: number) => `s.step_${n}_title != blank or s.step_${n}_line != blank`;

const STEP = (n: number) => `{%- if ${stepShown(n)} -%}
{%- assign t_cat = nil -%}{%- for c in s.categories -%}{%- if forloop.index == ${n} -%}{%- assign t_cat = c -%}{%- endif -%}{%- endfor -%}
{%- assign t_img = s.step_${n}_image -%}{%- if t_img == blank and t_cat -%}{%- assign t_img = t_cat.image -%}{%- endif -%}
<li class="rt__step"${MO.item}>
<div class="rt__mark" aria-hidden="true"><span class="rt__num"></span></div>
{%- if t_img != blank -%}<div class="rt__pic"><img class="rt__img"{% if s.step_${n}_image != blank %} data-setting="step_${n}_image"{% endif %} src="{{ t_img | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 22vw, 88px"></div>{%- endif -%}
<div class="rt__body">
{%- if s.step_${n}_title != blank -%}<h3 class="rt__title" data-setting="step_${n}_title">{{ s.step_${n}_title }}</h3>{%- endif -%}
{%- if s.step_${n}_line != blank -%}<p class="rt__text" data-setting="step_${n}_line">{{ s.step_${n}_line }}</p>{%- endif -%}
{%- if t_cat -%}<a class="rt__link" href="{{ t_cat.url }}">{%- if s.cta != blank -%}<span data-setting="cta">{{ s.cta }}</span> {% endif -%}{{ t_cat.title }}</a>{%- endif -%}
</div>
</li>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_steps = false -%}{%- if ${range(ROUTINE_STEPS).map(stepShown).join(" or ")} -%}{%- assign has_steps = true -%}{%- endif -%}
{%- if s.heading != blank or has_steps -%}
<section class="rt rt--{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("روتين العناية", "The routine")}">
<div class="wrap rt__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<div class="rt__head">
{%- if s.eyebrow != blank -%}<p class="rt__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="rt__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="rt__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
{%- if has_steps -%}<ol class="rt__steps">
${range(ROUTINE_STEPS).map(STEP).join("\n")}
</ol>{%- endif -%}
{%- if s.types.size > 0 -%}<nav class="rt__types" aria-label="{% if s.types_heading != blank %}{{ s.types_heading }}{% else %}${tr("الأقسام", "Categories")}{% endif %}"${MO.text}>
{%- if s.types_heading != blank -%}<p class="rt__types-title" data-setting="types_heading">{{ s.types_heading }}</p>{%- endif -%}
<ul class="rt__chips">{%- for c in s.types -%}<li><a class="rt__chip" href="{{ c.url }}">{{ c.title }}</a></li>{%- endfor -%}</ul>
</nav>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.rt { --rt-bg: var(--sf-brand); --rt-fg: var(--sf-brand-ink); --rt-soft: color-mix(in srgb, var(--sf-brand-ink) 80%, var(--sf-brand)); --rt-link: var(--sf-brand-ink); --rt-line: color-mix(in srgb, var(--sf-brand-ink) 30%, transparent); --rt-edge: color-mix(in srgb, var(--sf-brand-ink) 60%, transparent); box-sizing: border-box; background: var(--rt-bg); color: var(--rt-fg); }
.rt--shelf, .rt--page { --rt-fg: var(--sf-ink); --rt-soft: var(--sf-muted); --rt-link: var(--sf-brand); --rt-line: var(--sf-line, color-mix(in srgb, var(--sf-ink) 18%, transparent)); --rt-edge: color-mix(in srgb, var(--sf-ink) 45%, transparent); }
.rt--shelf { --rt-bg: ${SHELF}; }
.rt--page { --rt-bg: var(--sf-paper, #fff); }
.rt *, .rt *::before, .rt *::after { box-sizing: border-box; }
.rt h2, .rt h3 { color: var(--rt-fg); }
.rt a:focus-visible { outline-color: var(--rt-fg); }
.rt__wrap { display: flex; flex-direction: column; gap: clamp(28px, 4vw, 52px); }
.rt__head { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; max-inline-size: 42rem; }
.rt__eyebrow { font-size: 14px; font-weight: 600; color: var(--rt-soft); }
.rt__line { color: var(--rt-soft); font-size: clamp(15px, 1.1vw, 17px); }
.rt__steps { display: grid; grid-template-columns: minmax(0, 1fr); margin: 0; padding: 0; list-style: none; counter-reset: rt-step; border-block-start: 1px solid var(--rt-line); }
.rt__step { counter-increment: rt-step; display: flex; align-items: flex-start; gap: 14px; min-inline-size: 0; padding-block: 18px; border-block-end: 1px solid var(--rt-line); }
.rt__mark { flex: none; display: flex; align-items: center; }
.rt__num { display: grid; place-items: center; inline-size: 36px; block-size: 36px; border: 1.5px solid var(--rt-edge); border-radius: 999px; font-family: var(--sf-font-heading); font-size: 15px; font-weight: 700; line-height: 1; }
.rt__num::before { content: counter(rt-step); }
.rt[dir="rtl"] .rt__num::before { content: counter(rt-step, arabic-indic); }
.rt__pic { flex: none; inline-size: 88px; aspect-ratio: 4 / 5; overflow: hidden; border-radius: var(--sf-radius); background: color-mix(in srgb, var(--rt-fg) 10%, transparent); }
.rt__img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.rt__body { flex: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; min-inline-size: 0; }
.rt__title { font-size: clamp(19px, 1.6vw, 24px); font-weight: 700; line-height: 1.35; }
.rt__text { color: var(--rt-soft); font-size: 15px; line-height: 1.6; white-space: pre-line; }
.rt__link { display: inline-flex; align-items: center; min-block-size: 44px; color: var(--rt-link); font-weight: 600; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.32em; overflow-wrap: anywhere; }
.rt__link span { padding-inline-end: 0.3em; }
.rt__types { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 18px; }
.rt__types-title { font-family: var(--sf-font-heading); font-size: 16px; font-weight: 600; }
.rt__chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; list-style: none; }
.rt__chip { display: inline-flex; align-items: center; min-block-size: 44px; padding-inline: 18px; border: 1px solid var(--rt-edge); border-radius: 999px; color: var(--rt-fg); font-size: 15px; font-weight: 600; text-decoration: none; transition: background-color 0.15s ease; }
.rt__chip:hover { background: color-mix(in srgb, var(--rt-fg) 12%, transparent); }
@media (min-width: 900px) {
  .rt__steps { grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: ${GAP}; border: 0; }
  .rt__step { flex-direction: column; gap: 16px; padding: 0; border: 0; }
  .rt__mark { align-self: stretch; gap: 12px; }
  .rt__mark::after { content: ""; flex: 1; block-size: 1px; margin-inline-end: calc(-1 * ${GAP}); background: var(--rt-line); }
  .rt__step:last-child .rt__mark::after { visibility: hidden; }
  .rt__pic { align-self: stretch; inline-size: auto; }
  .rt__types { padding-block-start: 24px; border-block-start: 1px solid var(--rt-line); }
}
@media (prefers-reduced-motion: reduce) { .rt__chip { transition: none; } }`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });
const AREA = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "textarea", label: bi(ar, en), default: bi(...value) });

/** The four steps of a hair routine, as names only: the seller writes the lines. */
const STEP_DEFAULTS: readonly (readonly [string, string])[] = [
  ["الغسل", "Wash"],
  ["البلسم", "Condition"],
  ["الماسك", "Mask"],
  ["التصفيف", "Style"],
];

export function routine(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("روتين العناية", "The routine"),
      settings: [
        choice("tone", ["اللون", "Colour"], [["brand", "لون المتجر", "Brand colour"], ["shelf", "لون هادئ", "Soft"], ["page", "لون الصفحة", "Page"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading", ["روتين العناية بالشعر", "The hair care routine"]),
        AREA("line", "سطر تحت العنوان", "Line under the heading"),
        { id: "categories", type: "collection_list", label: bi("قسم كل خطوة بالترتيب", "Each step's category, in order"), limit: ROUTINE_STEPS, default: { source: "all", limit: ROUTINE_STEPS } },
        TEXT("cta", "كلمة قبل اسم القسم", "Word before the category name", ["تسوّق", "Shop"]),
        ...STEP_DEFAULTS.flatMap((title, i) => {
          const n = i + 1;
          return [
            TEXT(`step_${n}_title`, `الخطوة ${n}: العنوان`, `Step ${n}: title`, [title[0], title[1]]),
            AREA(`step_${n}_line`, `الخطوة ${n}: النص`, `Step ${n}: text`),
            { id: `step_${n}_image`, type: "image_picker", label: bi(`الخطوة ${n}: الصورة (وإلا صورة القسم)`, `Step ${n}: photo (else the category's)`) },
          ];
        }),
        TEXT("types_heading", "عنوان الأقسام الإضافية", "Extra categories: heading", ["حسب نوع الشعر", "By hair type"]),
        { id: "types", type: "collection_list", label: bi("أقسام إضافية تظهر كأزرار (مثل أنواع الشعر)", "Extra categories shown as chips (hair types, for example)"), limit: 8 },
      ],
    },
  };
}
