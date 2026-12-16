/**
 * Steps: a heading and up to four numbered steps (a title and one line each)
 * in reading order, such as a care routine or how to order, with an optional
 * wide photo between the heading and the steps. The numbers are a CSS counter
 * (Arabic-Indic digits on an Arabic page) on an ordered list, so they are only
 * drawn when the content really is a sequence. A step with no title and no
 * line is skipped; with no step left nothing is drawn, so a heading or a photo
 * never stands alone. 1 across on a phone, 2 from 600px, 4 from 1000px.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const DEFAULTS: [[string, string], [string, string]][] = [
  [["اختر", "Choose"], ["تصفّح المنتجات واختر ما يناسبك.", "Browse the products and pick what suits you."]],
  [["أضف إلى السلة", "Add to cart"], ["أضف المنتجات إلى سلتك.", "Add the products to your cart."]],
  [["أكمل الطلب", "Place your order"], ["أكمل بيانات الطلب في خطوة واحدة.", "Complete your order details in one step."]],
  [["", ""], ["", ""]],
];

const SETTINGS = [
  { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان (اختياري)", "Small line above the heading (optional)"), default: bi("", "") },
  { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("خطوة بخطوة", "Step by step") },
  { id: "line", type: "text", label: bi("الوصف (اختياري)", "Description (optional)"), default: bi("", "") },
  { id: "image", type: "image_picker", label: bi("صورة عريضة (اختيارية)", "Wide image (optional)") },
  { id: "image_alt", type: "text", label: bi("وصف الصورة", "Image description"), default: bi("", "") },
  ...DEFAULTS.flatMap(([title, line], i) => [
    { id: `title_${i + 1}`, type: "text", label: bi(`الخطوة ${i + 1}: العنوان`, `Step ${i + 1}: title`), default: bi(title[0], title[1]) },
    { id: `line_${i + 1}`, type: "text", label: bi(`الخطوة ${i + 1}: السطر`, `Step ${i + 1}: line`), default: bi(line[0], line[1]) },
  ]),
];

const step = (i: number) =>
  `{%- if s.title_${i} != blank or s.line_${i} != blank -%}<li class="sp__item"${MO.item}>{%- if s.title_${i} != blank -%}<h3 class="sp__name" data-setting="title_${i}">{{ s.title_${i} }}</h3>{%- endif -%}{%- if s.line_${i} != blank -%}<p class="sp__text" data-setting="line_${i}">{{ s.line_${i} }}</p>{%- endif -%}</li>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign any = false -%}{%- if s.title_1 != blank or s.line_1 != blank or s.title_2 != blank or s.line_2 != blank or s.title_3 != blank or s.line_3 != blank or s.title_4 != blank or s.line_4 != blank -%}{%- assign any = true -%}{%- endif -%}
{%- if any -%}
<section class="sp{% if s.image == blank %} sp--noimg{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الخطوات", "Steps")}">
<div class="wrap sp__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<div class="sp__head">
{%- if s.eyebrow != blank -%}<p class="sp__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="sp__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="sp__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
{%- if s.image != blank -%}<div class="sp__media"${MO.media}><img data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 1440px) 1360px, 100vw"></div>{%- endif -%}
<ol class="sp__list">
${[1, 2, 3, 4].map(step).join("\n")}
</ol>
</div>
</section>
{%- endif -%}`;

const LINE = "color-mix(in srgb, var(--sf-ink) 14%, transparent)";

const CSS = `${BASE_CSS}
.sp { box-sizing: border-box; background: var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff))); color: var(--sf-ink); }
.sp *, .sp *::before, .sp *::after { box-sizing: border-box; }
.sp__wrap { display: flex; flex-direction: column; gap: clamp(24px, 3.4vw, 48px); padding-block: clamp(48px, 6vw, 104px); }
.sp__head { display: flex; flex-direction: column; gap: 10px; max-inline-size: 40rem; }
.sp__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-muted); }
.sp__line { font-size: clamp(16px, 1.2vw, 19px); color: var(--sf-muted); }
.sp__media { overflow: hidden; border-radius: var(--sf-radius); aspect-ratio: 4 / 3; background: color-mix(in srgb, var(--sf-ink) 7%, transparent); }
.sp__media img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.sp__list { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(20px, 2.4vw, 32px) clamp(20px, 3vw, 48px); margin: 0; padding: 0; list-style: none; counter-reset: sp-step; }
.sp__item { display: flex; flex-direction: column; gap: 6px; min-inline-size: 0; padding-block-start: 14px; border-block-start: 1px solid ${LINE}; counter-increment: sp-step; }
.sp__item::before { content: counter(sp-step); font-family: var(--sf-font-heading); font-size: clamp(40px, 4.4vw, 68px); font-weight: 600; line-height: 1.1; color: var(--sf-brand); font-variant-numeric: lining-nums; }
[dir="rtl"] .sp__item::before { content: counter(sp-step, arabic-indic); }
.sp__name { font-size: clamp(19px, 1.6vw, 24px); }
.sp__text { font-size: 15px; color: var(--sf-muted); }
@media (min-width: 600px) {
  .sp__list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sp__media { aspect-ratio: 21 / 9; }
}
@media (min-width: 1000px) {
  .sp__list { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .sp__media { aspect-ratio: 3 / 1; }
}`;

export function steps(): KitSection {
  return { markup: MARKUP, css: CSS, schema: { name: bi("الخطوات (مرقّمة، ٢-٤)", "Steps (numbered, 2-4)"), settings: SETTINGS } };
}
