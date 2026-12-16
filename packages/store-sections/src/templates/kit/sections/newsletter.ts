/**
 * Newsletter: a heading, a line and the store's own newsletter form, drawn by
 * the platform (`{% store_element 'form' %}`), never by markup. The `form`
 * setting holds the form kind `newsletter`; `prepareTemplateForStore` swaps it
 * for the store's own form id, and `templateFormNeeds` reports it so the
 * store gets that form made. Without a usable form the whole section is
 * hidden, since a heading with nothing to fill in would be a dead end.
 *
 * Runtime settings (F-146f; the defaults are the look themes had before):
 * - `layout`: `stack` (one centred column), `split` (the words at the start,
 *   the form at the end), `strip` (one slim band), `big` (a huge headline,
 *   then the line and the form on a ruled row), `photo` (a photo beside the
 *   words, on top on a phone), `banner` (a paper card over a photo; the photo
 *   is a strip over the card on a phone) or `letter` (a paper letter card
 *   signed with the store's name).
 * - `tone`: a soft brand `tint`, the `brand` colour, a `shelf` band or the
 *   `page` colour; `frame`: a full-width `band`, a rounded `card` in the page
 *   width, or `ruled` (two hairlines, no fill).
 * - `media_side` (photo layout), `form_layout` (`inline` or `stacked`),
 *   `icon` (a mail icon), `eyebrow`, `note` (a small line under the form),
 *   `signature` (the letter's sign-off), `image` and `image_alt` (drawn by
 *   the photo, banner and stack layouts; a band over the words in stack).
 * - `topic` blocks: chips that say what the emails are about.
 * No offers or promises in the defaults. No JavaScript.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moCss, moWords } from "../snippets/motion-parts";
import { SHELF_BG } from "../snippets/product-parts";

export type NewsletterLayout = "stack" | "split" | "strip" | "big" | "photo" | "banner" | "letter";

const MAIL = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M4 7l8 6 8-6"/></svg>`;

const TINT = "color-mix(in srgb, var(--sf-brand) 8%, var(--sf-paper, #fff))";
const RULE = "1px solid color-mix(in srgb, var(--sf-ink) 16%, transparent)";
const ON_BRAND_MUTED = "color-mix(in srgb, var(--sf-brand-ink) 82%, transparent)";

const SETTINGS = [
  { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("ابقَ على اطّلاع", "Stay in the loop") },
  { id: "line", type: "text", label: bi("الوصف", "Description"), default: bi("اشترك ليصلك جديدنا على بريدك.", "Subscribe and we will send you what is new.") },
  { id: "form", type: "form", label: bi("نموذج النشرة", "Newsletter form") },
  { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line over the heading"), default: bi("", "") },
  { id: "note", type: "text", label: bi("ملاحظة صغيرة تحت النموذج", "Small note under the form"), default: bi("", "") },
  choice("layout", ["الترتيب", "Layout"], [
    ["stack", "في المنتصف", "Centred"],
    ["split", "الكلام والنموذج جنب بعض", "Words beside the form"],
    ["strip", "شريط رفيع", "Slim strip"],
    ["big", "عنوان ضخم", "Huge heading"],
    ["photo", "صورة جنب الكلام", "Photo beside the words"],
    ["banner", "كارت فوق صورة", "Card over a photo"],
    ["letter", "رسالة", "Letter"],
  ]),
  choice("tone", ["اللون", "Colour"], [["tint", "لون المتجر الفاتح", "Light brand colour"], ["brand", "لون المتجر", "Brand colour"], ["shelf", "لون هادئ", "Soft"], ["page", "لون الصفحة", "Page"]]),
  choice("frame", ["الإطار", "Frame"], [["band", "بعرض الصفحة", "Full width"], ["card", "لوحة بأركان مدورة", "Rounded panel"], ["ruled", "خطين رفيعين", "Two hairlines"]]),
  choice("media_side", ["مكان الصورة", "Photo side"], [["start", "في البداية", "At the start"], ["end", "في النهاية", "At the end"]]),
  choice("form_layout", ["شكل النموذج", "Form layout"], [["inline", "في سطر واحد", "On one line"], ["stacked", "الخانات تحت بعض", "Fields stacked"]]),
  { id: "icon", type: "checkbox", label: bi("أيقونة البريد", "Mail icon"), default: false },
  { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
  { id: "image_alt", type: "text", label: bi("وصف الصورة", "Image description"), default: bi("", "") },
  { id: "signature", type: "text", label: bi("التوقيع (يظهر في شكل الرسالة، وبعده اسم المتجر)", "Sign-off (letter layout, the store's name follows)"), default: bi("مع التحية،", "Warm regards,") },
];

const TOPIC_OK = `b.type == "topic" and b.settings.label != blank`;

const MARKUP = `{%- assign s = section.settings -%}
{%- if s.form != blank -%}
{%- assign has_media = false -%}{%- if s.image != blank -%}{%- if s.layout == "photo" or s.layout == "banner" or s.layout == "stack" -%}{%- assign has_media = true -%}{%- endif -%}{%- endif -%}
{%- assign n_topics = 0 -%}{%- for b in section.blocks -%}{%- if ${TOPIC_OK} -%}{%- assign n_topics = n_topics | plus: 1 -%}{%- endif -%}{%- endfor -%}
<section class="nl nl--{{ s.layout }} nl--tone-{{ s.tone }} nl--frame-{{ s.frame }} nl--media-{{ s.media_side }}{% if has_media %} nl--has-media{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("النشرة البريدية", "Newsletter")}">
<div class="wrap nl__inner">
{%- if has_media -%}<div class="nl__media"${MO.media}><img data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 50vw, 100vw"></div>{%- endif -%}
<div class="nl__card">
<div class="nl__copy">
{%- if s.icon -%}<span class="nl__icon">${MAIL}</span>{%- endif -%}
{%- if s.eyebrow != blank -%}<p class="nl__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="nl__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="nl__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if n_topics > 0 -%}<ul class="nl__topics">{%- for b in section.blocks -%}{%- if ${TOPIC_OK} -%}<li class="nl__topic"${MO.item} data-setting="{{ b.id }}.label">{{ b.settings.label }}</li>{%- endif -%}{%- endfor -%}</ul>{%- endif -%}
{%- if s.layout == "letter" and s.signature != blank -%}<p class="nl__sign"><span data-setting="signature">{{ s.signature }}</span> <strong>{{ shop.name }}</strong></p>{%- endif -%}
</div>
<div class="nl__form">{% store_element 'form', form: s.form, layout: s.form_layout %}
{%- if s.note != blank -%}<p class="nl__note" data-setting="note">{{ s.note }}</p>{%- endif -%}</div>
</div>
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.nl { box-sizing: border-box; background: ${TINT}; color: var(--sf-ink); }
.nl *, .nl *::before, .nl *::after { box-sizing: border-box; }
.nl__inner { padding-block: clamp(48px, 6vw, 96px); }
.nl__card, .nl__copy { display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; }
.nl__title { font-size: clamp(28px, 3.2vw, 52px); max-inline-size: 18em; }
.nl__line { max-inline-size: 34em; color: var(--sf-muted); }
.nl__form { inline-size: min(100%, 32rem); margin-block-start: clamp(8px, 1.4vw, 16px); text-align: start; }
.nl__eyebrow { color: var(--sf-brand); font-size: 14px; font-weight: 700; }
.nl__icon { display: inline-grid; place-items: center; inline-size: 52px; block-size: 52px; border-radius: 50%; background: var(--sf-paper, #fff); color: var(--sf-brand); }
.nl__note { margin-block-start: 10px; color: var(--sf-muted); font-size: 13px; line-height: 1.5; }
.nl__topics { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin: 4px 0 0; padding: 0; list-style: none; }
.nl__topic { padding-block: 6px; padding-inline: 14px; border: 1px solid color-mix(in srgb, var(--sf-ink) 20%, transparent); border-radius: 999px; font-size: 14px; font-weight: 600; }
.nl--tone-brand { background: var(--sf-brand); color: var(--sf-brand-ink); }
.nl--tone-shelf { background: ${SHELF_BG}; }
.nl--tone-page { background: var(--sf-paper, #fff); }
.nl--tone-brand .nl__title { color: var(--sf-brand-ink); }
.nl--tone-brand .nl__line, .nl--tone-brand .nl__note { color: ${ON_BRAND_MUTED}; }
.nl--tone-brand .nl__eyebrow { color: var(--sf-brand-ink); }
.nl--tone-brand .nl__topic { border-color: ${ON_BRAND_MUTED}; }
.nl--tone-brand .nl__form { padding: clamp(16px, 2vw, 22px); border-radius: var(--sf-radius); background: var(--sf-paper, #fff); color: var(--sf-ink); }
.nl--tone-brand .nl__form .nl__note { color: var(--sf-muted); }
.nl--frame-card { background: var(--sf-paper, #fff); }
.nl--frame-card .nl__inner { padding-block: clamp(24px, 3.5vw, 56px); }
.nl--frame-card .nl__card { padding-block: clamp(28px, 4vw, 64px); padding-inline: clamp(20px, 4vw, 64px); border-radius: max(16px, calc(var(--sf-radius) * 2)); background: ${TINT}; }
.nl--frame-card.nl--tone-brand .nl__card { background: var(--sf-brand); }
.nl--frame-card.nl--tone-shelf .nl__card { background: ${SHELF_BG}; }
.nl--frame-card.nl--tone-page .nl__card { background: var(--sf-paper, #fff); border: ${RULE}; }
.nl--frame-ruled .nl__card { padding-block: clamp(28px, 3.5vw, 48px); border-block: ${RULE}; }
.nl--frame-ruled .nl__inner { padding-block: clamp(28px, 4vw, 64px); }
@media (min-width: 900px) {
  .nl--split .nl__card { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: center; gap: clamp(24px, 4vw, 64px); text-align: start; }
  .nl--split .nl__copy { align-items: flex-start; text-align: start; }
  .nl--split .nl__topics { justify-content: flex-start; }
  .nl--split .nl__form { inline-size: 100%; margin: 0; }
}
.nl--strip .nl__inner { padding-block: clamp(24px, 3vw, 40px); }
.nl--strip.nl--frame-card .nl__card { padding-block: clamp(20px, 2.6vw, 32px); }
.nl--strip .nl__title { font-size: clamp(22px, 2.2vw, 30px); }
@media (min-width: 900px) {
  .nl--strip .nl__card { flex-direction: row; flex-wrap: wrap; justify-content: space-between; gap: 16px 40px; text-align: start; }
  .nl--strip .nl__copy { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; column-gap: 16px; row-gap: 2px; text-align: start; flex: 1 1 22rem; }
  .nl--strip .nl__copy > :not(.nl__icon) { grid-column: 2; }
  .nl--strip .nl__icon { grid-row: 1 / span 4; }
  .nl--strip .nl__form { inline-size: min(100%, 30rem); margin: 0; }
}
.nl--big .nl__card { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; gap: 16px; text-align: start; }
.nl--big .nl__copy { display: contents; }
.nl--big .nl__title { max-inline-size: 16ch; font-size: clamp(40px, 7vw, 104px); line-height: 1.08; }
.nl--big .nl__line { padding-block-start: clamp(16px, 2vw, 28px); border-block-start: ${RULE}; font-size: clamp(17px, 1.5vw, 20px); }
.nl--big .nl__form { inline-size: 100%; margin: 0; }
.nl--big .nl__topics { justify-content: flex-start; }
@media (min-width: 900px) {
  .nl--big .nl__card { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: clamp(24px, 4vw, 64px); }
  .nl--big .nl__eyebrow, .nl--big .nl__title, .nl--big .nl__icon, .nl--big .nl__topics { grid-column: 1 / -1; }
  .nl--big .nl__line { grid-column: 1; }
  .nl--big .nl__form { grid-column: 2; padding-block-start: clamp(16px, 2vw, 28px); border-block-start: ${RULE}; }
}
.nl__media { overflow: hidden; border-radius: var(--sf-radius); background: color-mix(in srgb, var(--sf-ink) 7%, transparent); }
.nl__media img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.nl--photo .nl__inner { display: grid; gap: clamp(20px, 3vw, 40px); }
.nl--photo .nl__media { aspect-ratio: 16 / 10; }
.nl--stack .nl__media { inline-size: min(100%, 40rem); aspect-ratio: 16 / 9; margin-inline: auto; margin-block-end: clamp(20px, 3vw, 32px); }
.nl--photo.nl--has-media .nl__card { align-items: flex-start; text-align: start; }
.nl--photo.nl--has-media .nl__copy { align-items: flex-start; text-align: start; }
.nl--photo.nl--has-media .nl__topics { justify-content: flex-start; }
@media (min-width: 900px) {
  .nl--photo.nl--has-media .nl__inner { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: stretch; }
  .nl--photo .nl__media { aspect-ratio: auto; min-block-size: 360px; }
  .nl--photo.nl--media-end .nl__media { order: 2; }
  .nl--photo.nl--has-media .nl__card { justify-content: center; }
}
.nl--photo.nl--frame-card .nl__inner { padding-block: clamp(24px, 3.5vw, 56px); }
.nl--banner .nl__inner { display: grid; }
.nl--banner .nl__media { aspect-ratio: 16 / 9; border-end-start-radius: 0; border-end-end-radius: 0; }
.nl--banner .nl__card { padding-block: clamp(28px, 4vw, 48px); padding-inline: clamp(20px, 3vw, 44px); border-radius: var(--sf-radius); background: var(--sf-paper, #fff); color: var(--sf-ink); }
.nl--banner.nl--has-media .nl__card { border-start-start-radius: 0; border-start-end-radius: 0; }
.nl--banner .nl__title { color: var(--sf-ink); font-size: clamp(26px, 2.6vw, 40px); }
.nl--banner .nl__line, .nl--banner .nl__note { color: var(--sf-muted); }
.nl--banner .nl__eyebrow { color: var(--sf-brand); }
@media (min-width: 700px) {
  .nl--banner.nl--has-media .nl__inner { position: relative; place-items: center; min-block-size: clamp(420px, 44vw, 600px); }
  .nl--banner.nl--has-media .nl__media { position: absolute; inset-block: clamp(48px, 6vw, 96px); inset-inline: clamp(20px, 4vw, 64px); aspect-ratio: auto; border-radius: var(--sf-radius); }
  .nl--banner.nl--has-media .nl__card { position: relative; inline-size: min(100%, 34rem); margin-block: clamp(32px, 5vw, 72px); border-radius: var(--sf-radius); box-shadow: 0 18px 48px -24px rgb(10 8 6 / 0.45); }
}
.nl--letter .nl__card { inline-size: min(100%, 36rem); margin-inline: auto; padding-block: clamp(24px, 4vw, 44px); padding-inline: clamp(20px, 4vw, 44px); border-radius: max(16px, calc(var(--sf-radius) * 2)); background: var(--sf-paper, #fff); color: var(--sf-ink); box-shadow: 0 18px 44px -28px rgb(10 8 6 / 0.4); align-items: stretch; text-align: start; }
.nl--letter .nl__copy { align-items: flex-start; text-align: start; }
.nl--letter .nl__title { color: var(--sf-ink); font-size: clamp(26px, 2.6vw, 38px); }
.nl--letter .nl__line { color: var(--sf-ink); font-size: clamp(17px, 1.5vw, 19px); line-height: 1.75; }
.nl--letter .nl__eyebrow { color: var(--sf-brand); }
.nl--letter .nl__topics { justify-content: flex-start; }
.nl__sign { margin-block-start: 6px; color: var(--sf-muted); }
.nl__sign strong { color: var(--sf-ink); }
.nl--letter .nl__form { inline-size: 100%; margin: 0; padding-block-start: 18px; border-block-start: ${RULE}; background: none; padding-inline: 0; }
@keyframes nl-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: no-preference) { .nl__card { animation: nl-rise 0.6s cubic-bezier(0.2, 0.7, 0.2, 1) both; } }${moCss("\n.mo .nl__card { animation: none; }")}`;

/** `layout` sets the default of the `layout` setting (one composed file per set of defaults). */
export function newsletter(opts: { layout?: NewsletterLayout } = {}): KitSection {
  const settings = opts.layout ? SETTINGS.map((def) => (def.id === "layout" ? { ...def, default: opts.layout } : def)) : SETTINGS;
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("النشرة البريدية", "Newsletter"),
      settings,
      blocks: [{ type: "topic", name: bi("موضوع", "Topic"), settings: [{ id: "label", type: "text", label: bi("الموضوع", "Topic"), default: bi("", "") }] }],
      max_blocks: 8,
    },
  };
}
