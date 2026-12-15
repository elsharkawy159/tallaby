/**
 * Story: a few words and a photo side by side (the photo side is the
 * `mediaSide` option, `start` or `end` of the reading direction; on a phone the
 * photo comes first). Every part is optional: with no photo the words take the
 * whole row, with no words the photo stands alone, with neither nothing is drawn.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { bi, tr } from "../snippets/i18n";

const SETTINGS = [
  { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line above the heading"), default: bi("قصتنا", "Our story") },
  { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("نختار كل قطعة بعناية", "Every piece, chosen with care") },
  { id: "text", type: "textarea", label: bi("النص", "Text"), default: bi("نبدأ من التفاصيل الصغيرة، ونجهّز كل طلب بنفس الاهتمام قبل أن يصل إلى باب بيتك.", "We start with the small details and prepare every order with the same attention before it reaches your door.") },
  { id: "button", type: "text", label: bi("نص الزر", "Button text"), default: bi("اعرف المزيد", "Learn more") },
  { id: "link", type: "url", label: bi("رابط الزر", "Button link") },
  { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
  { id: "image_alt", type: "text", label: bi("وصف الصورة", "Image description"), default: bi("", "") },
];

const MARKUP = (side: string) => `{%- assign s = section.settings -%}
{%- assign has_img = false -%}{%- if s.image != blank -%}{%- assign has_img = true -%}{%- endif -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign has_copy = false -%}{%- if s.eyebrow != blank or s.heading != blank or s.text != blank or has_btn -%}{%- assign has_copy = true -%}{%- endif -%}
{%- if has_copy or has_img -%}
<section class="st st--media-${side}{% unless has_img %} st--noimg{% endunless %}{% unless has_copy %} st--nocopy{% endunless %}" dir="{{ shop.dir }}" aria-label="${tr("قصتنا", "Our story")}">
<div class="wrap st__inner">
{%- if has_img -%}<div class="st__media"><img data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 768px) 50vw, 100vw"></div>{%- endif -%}
{%- if has_copy -%}<div class="st__text">
{%- if s.eyebrow != blank -%}<p class="st__eyebrow" data-setting="eyebrow">{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="st__title" data-setting="heading">{{ s.heading }}</h2>{%- endif -%}
{%- if s.text != blank -%}<p class="st__body" data-setting="text">{{ s.text }}</p>{%- endif -%}
{%- if has_btn -%}<a class="button st__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}
</div>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.st { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.st *, .st *::before, .st *::after { box-sizing: border-box; }
.st__inner { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(24px, 4vw, 72px); align-items: center; padding-block: clamp(48px, 7vw, 120px); }
.st__media { min-inline-size: 0; overflow: hidden; border-radius: var(--sf-radius); aspect-ratio: 4 / 5; background: color-mix(in srgb, var(--sf-ink) 7%, transparent); }
.st__media img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.st__text { display: flex; flex-direction: column; align-items: flex-start; gap: clamp(12px, 1.4vw, 20px); min-inline-size: 0; max-inline-size: 36rem; }
.st__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-muted); }
.st__title { font-size: clamp(30px, 3.6vw, 60px); }
.st__body { font-size: clamp(16px, 1.2vw, 19px); color: var(--sf-muted); max-inline-size: 34em; }
.st__btn { margin-block-start: 6px; }
.st__btn:hover { filter: brightness(1.08); }
.st--noimg .st__inner { justify-items: center; text-align: center; }
.st--noimg .st__text { align-items: center; }
.st--nocopy .st__media { aspect-ratio: 16 / 9; }
@media (min-width: 768px) {
  .st:not(.st--noimg):not(.st--nocopy) .st__inner { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .st--media-end:not(.st--noimg) .st__media { order: 1; }
  .st__media { aspect-ratio: 4 / 5; }
  .st--nocopy .st__media { aspect-ratio: 16 / 9; }
}`;

export function story(opts: { mediaSide?: "start" | "end" } = {}): KitSection {
  const side = opts.mediaSide === "end" ? "end" : "start";
  return {
    markup: MARKUP(side),
    css: CSS,
    schema: { name: bi(`قصتنا (الصورة ${side === "start" ? "في البداية" : "في النهاية"})`, `Story (image at ${side})`), settings: SETTINGS },
  };
}
