/**
 * What the three kit heroes share, as build-time strings (the renderer blocks
 * `render` and `include`): the settings, the text block, the picture and the
 * base CSS. Each hero adds its own composition on top (`sections/hero-*.ts`).
 *
 * Every part is optional and hides cleanly when its setting is empty: no
 * heading, no button without a link, no `<img>` without an image, and a hero
 * with nothing set draws nothing at all.
 */
import { bi, tr } from "./i18n";

/** The settings every hero has; `tall` adds the phone crop. All optional, defaults in both languages. */
export const heroSettings = (tall: boolean) => [
  { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("اكتشف مجموعتنا الجديدة", "Discover the new collection") },
  { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("قطع مختارة بعناية، جاهزة للتوصيل لباب بيتك.", "Carefully chosen pieces, delivered to your door.") },
  { id: "button", type: "text", label: bi("نص الزر", "Button text"), default: bi("تسوّق الآن", "Shop now") },
  { id: "link", type: "url", label: bi("رابط الزر", "Button link")},
  { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
  ...(tall ? [{ id: "image_tall", type: "image_picker", label: bi("صورة الهاتف (قصّة طولية)", "Phone image (tall crop)") }] : []),
  { id: "image_alt", type: "text", label: bi("وصف الصورة", "Image description"), default: bi("", "") },
];

/** Flags every hero template reads: which parts the seller filled in. */
export const HERO_FLAGS = `{%- assign s = section.settings -%}
{%- assign has_img = false -%}{%- if s.image != blank or s.image_tall != blank -%}{%- assign has_img = true -%}{%- endif -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign has_copy = false -%}{%- if s.heading != blank or s.line != blank or has_btn -%}{%- assign has_copy = true -%}{%- endif -%}`;

/** Heading, line and button; each only when set. Nothing at all when none is. */
export const HERO_TEXT = `{%- if has_copy -%}<div class="hr__text">
{%- if s.heading != blank -%}<h1 class="hr__title">{{ s.heading }}</h1>{%- endif -%}
{%- if s.line != blank -%}<p class="hr__line">{{ s.line }}</p>{%- endif -%}
{%- if has_btn -%}<a class="button hr__btn" href="{{ s.link }}">{{ s.button }}</a>{%- endif -%}
</div>{%- endif -%}`;

/**
 * The hero photo. It is the page's biggest picture, so it is never lazy
 * (`loading="eager"`): the cleaner keeps no `fetchpriority`, so eager plus
 * `decoding="async"` is as far as markup can go. With a phone crop each crop
 * is its own `<img>`, shown on its side of 700px: the host resizes only an
 * `<img>` (a `<source>` would serve the phone crop at full size), and each
 * photo is 1px wide where it is hidden, so a device fetches only the smallest
 * copy of the other crop. One image serves both when there is no phone crop.
 * `phone` is how wide the photo is drawn under 700px.
 */
export const heroPicture = (sizes: string, phone = "100vw"): string => `{%- if has_img -%}
<picture>{%- if s.image_tall != blank and s.image != blank -%}
<img class="hr__img hr__img--wide" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="eager" decoding="async" sizes="(max-width: 699px) 1px, ${sizes}">
<img class="hr__img hr__img--tall" src="{{ s.image_tall | image_url }}" alt="{{ s.image_alt }}" loading="eager" decoding="async" sizes="(min-width: 700px) 1px, ${phone}">
{%- else -%}
<img class="hr__img" src="{%- if s.image != blank -%}{{ s.image | image_url }}{%- else -%}{{ s.image_tall | image_url }}{%- endif -%}" alt="{{ s.image_alt }}" loading="eager" decoding="async" sizes="${sizes}">
{%- endif -%}
</picture>{%- endif -%}`;

/** The whole section: nothing drawn when nothing is set. `inner` lets a hero wrap its parts in a container. */
export const heroMarkup = (variant: string, parts: { media: string; inner?: boolean; mediaFirst?: boolean }): string => {
  const media = `{%- if has_img -%}<div class="hr__media">${parts.media}</div>{%- endif -%}`;
  const body = parts.mediaFirst ? `${media}\n${HERO_TEXT}` : `${HERO_TEXT}\n${media}`;
  return `${HERO_FLAGS}
{%- if has_copy or has_img -%}
<section class="hr hr--${variant}{% unless has_img %} hr--noimg{% endunless %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
${parts.inner ? `<div class="hr__inner">${body}</div>` : body}
</section>
{%- endif -%}`;
};

/** Base CSS of every hero (`.hr`): text, button, picture and the soft rise that honours reduced motion. */
export const HERO_CSS = `
.hr { box-sizing: border-box; position: relative; overflow: hidden; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.hr *, .hr *::before, .hr *::after { box-sizing: border-box; }
.hr__text { display: flex; flex-direction: column; align-items: flex-start; gap: clamp(14px, 1.6vw, 24px); min-inline-size: 0; }
.hr__title { max-inline-size: 14em; }
.hr__line { max-inline-size: 34em; font-size: clamp(17px, 1.4vw, 22px); color: var(--sf-muted); }
.hr__btn { margin-block-start: 6px; text-align: center; }
.hr__btn:hover { filter: brightness(1.08); }
.hr__media { min-inline-size: 0; }
.hr__media picture { display: block; block-size: 100%; }
.hr__img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.hr__img--tall { display: none; }
@media (max-width: 699px) { .hr__img--wide { display: none; } .hr__img--tall { display: block; } }
@keyframes hr-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: no-preference) {
  .hr__text > * { animation: hr-rise 0.7s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
  .hr__text > :nth-child(2) { animation-delay: 0.08s; }
  .hr__text > :nth-child(3) { animation-delay: 0.16s; }
}`.trim();
