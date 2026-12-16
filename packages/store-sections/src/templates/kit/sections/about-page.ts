/**
 * About page: a large title, the story in paragraphs beside an optional photo,
 * then two optional lists the seller adds as blocks: values (a title and a
 * line) set as ruled rows, and stats (a figure and a label) set as big numbers.
 * Every part is optional; with nothing to draw the section draws nothing.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { bi, tr } from "../snippets/i18n";
import { MO } from "../snippets/motion-parts";
import { HEAD_FLAG, headSettings, pageCss, pageHead, paragraphs } from "../snippets/page-parts";

const SETTINGS = [
  ...headSettings(["من نحن", "About us"]),
  { id: "text", type: "textarea", label: bi("القصة (كل سطر فقرة)", "Story (one paragraph per line)"), default: bi("نبدأ من التفاصيل الصغيرة، ونجهّز كل طلب بنفس الاهتمام قبل أن يصل إلى باب بيتك.", "We start with the small details and prepare every order with the same attention before it reaches your door.") },
  { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
  { id: "image_alt", type: "text", label: bi("وصف الصورة", "Image description"), default: bi("", "") },
];

const BLOCKS = [
  { type: "value", name: bi("قيمة", "Value"), settings: [
    { id: "title", type: "text", label: bi("العنوان", "Title"), default: bi("", "") },
    { id: "text", type: "textarea", label: bi("النص", "Text"), default: bi("", "") },
  ] },
  { type: "stat", name: bi("رقم", "Stat"), settings: [
    { id: "figure", type: "text", label: bi("الرقم", "Figure"), default: bi("", "") },
    { id: "label", type: "text", label: bi("الوصف", "Label"), default: bi("", "") },
  ] },
];

const MARKUP = `{%- assign s = section.settings -%}
${HEAD_FLAG}
{%- assign has_text = false -%}{%- if s.text != blank -%}{%- assign has_text = true -%}{%- endif -%}
{%- assign has_img = false -%}{%- if s.image != blank -%}{%- assign has_img = true -%}{%- endif -%}
{%- assign n_val = 0 -%}{%- assign n_stat = 0 -%}
{%- for b in section.blocks -%}
{%- if b.type == "value" -%}{%- if b.settings.title != blank or b.settings.text != blank -%}{%- assign n_val = n_val | plus: 1 -%}{%- endif -%}
{%- elsif b.type == "stat" -%}{%- if b.settings.figure != blank -%}{%- assign n_stat = n_stat | plus: 1 -%}{%- endif -%}{%- endif -%}
{%- endfor -%}
{%- if has_head or has_text or has_img or n_val > 0 or n_stat > 0 -%}
<section class="ab" dir="{{ shop.dir }}" aria-label="${tr("من نحن", "About us")}">
<div class="wrap ab__inner">
${pageHead("ab")}
{%- if has_text or has_img -%}<div class="ab__story{% unless has_img %} ab__story--noimg{% endunless %}{% unless has_text %} ab__story--notext{% endunless %}">
{%- if has_text -%}<div class="ab__text" data-setting="text"${MO.text}>${paragraphs("s.text", "p")}</div>{%- endif -%}
{%- if has_img -%}<div class="ab__media"${MO.media}><img data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 40vw, 100vw"></div>{%- endif -%}
</div>{%- endif -%}
{%- if n_stat > 0 -%}<ul class="ab__stats">
{%- for b in section.blocks -%}{%- if b.type == "stat" and b.settings.figure != blank -%}<li class="ab__stat"${MO.item} {{ b.attributes }}><span class="ab__figure" data-setting="{{ b.id }}.figure">{{ b.settings.figure }}</span>{%- if b.settings.label != blank -%}<span class="ab__stat-label" data-setting="{{ b.id }}.label">{{ b.settings.label }}</span>{%- endif -%}</li>{%- endif -%}{%- endfor -%}
</ul>{%- endif -%}
{%- if n_val > 0 -%}<ul class="ab__values">
{%- for b in section.blocks -%}{%- if b.type == "value" -%}{%- if b.settings.title != blank or b.settings.text != blank -%}<li class="ab__value"${MO.item} {{ b.attributes }}>{%- if b.settings.title != blank -%}<h2 class="ab__value-title" data-setting="{{ b.id }}.title">{{ b.settings.title }}</h2>{%- endif -%}{%- if b.settings.text != blank -%}<p class="ab__value-text" data-setting="{{ b.id }}.text">{{ b.settings.text }}</p>{%- endif -%}</li>{%- endif -%}{%- endif -%}{%- endfor -%}
</ul>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
${pageCss("ab")}
.ab__story { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(24px, 4vw, 64px); align-items: start; }
.ab__text { display: flex; flex-direction: column; gap: 1.1em; min-inline-size: 0; max-inline-size: 38rem; font-size: clamp(17px, 1.3vw, 20px); line-height: 1.8; }
.ab__text p { overflow-wrap: anywhere; }
.ab__text p:first-child { font-size: clamp(20px, 1.8vw, 28px); line-height: 1.6; font-family: var(--sf-font-heading); }
.ab__media { min-inline-size: 0; overflow: hidden; border-radius: var(--sf-radius); aspect-ratio: 4 / 5; background: color-mix(in srgb, var(--sf-ink) 7%, transparent); }
.ab__media img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.ab__story--notext .ab__media { aspect-ratio: 16 / 9; }
.ab__stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr)); gap: clamp(20px, 3vw, 48px); margin: 0; padding: 0; padding-block: clamp(20px, 2.4vw, 36px); list-style: none; border-block: 1px solid color-mix(in srgb, var(--sf-ink) 16%, transparent); }
.ab__stat { display: flex; flex-direction: column; gap: 6px; min-inline-size: 0; }
.ab__figure { font-family: var(--sf-font-heading); font-size: clamp(40px, 5.4vw, 88px); font-weight: 700; line-height: 1.05; overflow-wrap: anywhere; }
.ab__stat-label { font-size: 15px; color: var(--sf-muted); overflow-wrap: anywhere; }
.ab__values { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
.ab__value { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px 48px; padding-block: clamp(18px, 2vw, 28px); border-block-end: 1px solid color-mix(in srgb, var(--sf-ink) 16%, transparent); }
.ab__value-title { font-size: clamp(20px, 1.8vw, 28px); }
.ab__value-text { color: var(--sf-muted); max-inline-size: 34em; }
@media (min-width: 900px) {
  .ab__story:not(.ab__story--noimg):not(.ab__story--notext) { grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); }
  .ab__story--noimg .ab__text, .ab__story--notext .ab__media { max-inline-size: none; }
  .ab__value { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); align-items: baseline; }
}`;

export function aboutPage(): KitSection {
  return { markup: MARKUP, css: CSS, schema: { name: bi("صفحة من نحن", "About page"), settings: SETTINGS, blocks: BLOCKS } };
}
