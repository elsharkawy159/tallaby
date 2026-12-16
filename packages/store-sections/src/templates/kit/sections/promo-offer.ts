/**
 * Promo: one announcement of the seller's, as a banner, a panel, a ticket or
 * a big figure (F-146f). Every word is the seller's own: the library presets
 * announce something new, never a discount; `value` (a figure or a word),
 * `code` (a coupon code) and `ends_at` (a countdown) are empty unless the
 * seller sets their own. The countdown is the store's countdown element; it
 * hides itself once the date has passed. Nothing set draws nothing.
 *
 * - `layout`: `banner` (a rounded photo panel inside the page width, the
 *   words, countdown and button centred on a dark fade at its foot), `deal`
 *   (a tinted panel: the photo, the words with the value as a badge, then the
 *   countdown and the button), `ticket` (a ticket: a coloured stub with the
 *   value, or a tag mark when it is empty, and the words and code beside it)
 *   or `figure` (a framed panel: the value very large over an accent bar,
 *   the words and button beside it).
 * - `tone`: `page` or `shelf` (the deal panel and the page around the others).
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const ACCENT = "var(--sf-accent, color-mix(in srgb, var(--sf-brand) 45%, var(--sf-paper, #fff)))";
const RADIUS = "max(18px, calc(var(--sf-radius, 8px) * 3))";
const LINE = "color-mix(in srgb, var(--sf-ink) 14%, transparent)";
const TAG = `<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12V4h8l10 10-8 8L3 12Z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>`;

const EYEBROW = `{%- if s.eyebrow != blank -%}<p class="po__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}`;
const HEADING = `{%- if s.heading != blank -%}<h2 class="po__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const LINE_TEXT = `{%- if s.line != blank -%}<p class="po__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}`;
const VALUE = (cls: string) => `{%- if s.value != blank -%}<span class="${cls}" data-setting="value">{{ s.value }}</span>{%- endif -%}`;
const VALUE_LINE = `{%- if s.value_line != blank -%}<span class="po__value-line" data-setting="value_line">{{ s.value_line }}</span>{%- endif -%}`;
const CODE = `{%- if s.code != blank -%}<p class="po__code"><span class="po__code-label">${tr("الكود", "Code")}</span> <b data-setting="code">{{ s.code }}</b></p>{%- endif -%}`;
const COUNT = `{%- if s.ends_at != blank -%}{% store_element 'countdown', ends_at: s.ends_at, caption: s.countdown_caption, class: 'po__count' %}{%- endif -%}`;
const BUTTON = `{%- if has_btn -%}<a class="button po__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}`;
const PHOTO = `{%- if s.image != blank -%}<div class="po__photo"${MO.media}><img data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 768px) 60vw, 100vw"></div>{%- endif -%}`;

const BODY = `{%- case s.layout -%}
{%- when "deal" -%}${PHOTO}<div class="po__words">${EYEBROW}${HEADING}${LINE_TEXT}${VALUE("po__badge")}${CODE}</div>{%- if s.ends_at != blank or has_btn -%}<div class="po__end">${COUNT}${BUTTON}</div>{%- endif -%}
{%- when "ticket" -%}<div class="po__stub">{%- if s.value != blank -%}${VALUE("po__value")}${VALUE_LINE}{%- else -%}<span class="po__mark">${TAG}</span>{%- endif -%}</div><div class="po__words">${EYEBROW}${HEADING}${LINE_TEXT}${CODE}${COUNT}${BUTTON}</div>
{%- when "figure" -%}{%- if s.value != blank -%}<div class="po__figure">${VALUE("po__value")}<span class="po__bar" aria-hidden="true"></span>${VALUE_LINE}</div>{%- endif -%}<div class="po__words">${EYEBROW}${HEADING}${LINE_TEXT}${CODE}${COUNT}${BUTTON}</div>
{%- else -%}${PHOTO}<div class="po__words">${EYEBROW}${HEADING}${LINE_TEXT}${VALUE("po__badge")}${CODE}${COUNT}${BUTTON}</div>
{%- endcase -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank or s.value != blank or s.code != blank or s.ends_at != blank or has_btn or s.image != blank -%}
<section class="po po--{{ s.layout }} po--tone-{{ s.tone }}{% if s.image == blank %} po--noimg{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("إعلان", "Announcement")}">
<div class="wrap po__wrap"><div class="po__box">${BODY}</div></div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.po { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.po *, .po *::before, .po *::after { box-sizing: border-box; }
.po--tone-shelf { background: ${SHELF}; }
.po__box { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); overflow: hidden; border-radius: ${RADIUS}; }
.po__words { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; min-inline-size: 0; }
.po__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.po__heading { font-size: clamp(28px, 3.4vw, 52px); font-weight: 800; }
.po__line { color: var(--sf-muted); font-size: clamp(16px, 1.2vw, 18px); max-inline-size: 34em; }
.po__photo { overflow: hidden; background: color-mix(in srgb, var(--sf-ink) 8%, transparent); }
.po__photo img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.po__badge { display: inline-flex; padding: 6px 16px; border-radius: 999px; background: ${ACCENT}; color: var(--sf-ink); font-weight: 700; }
.po__code { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 16px; border: 2px dashed var(--sf-brand); border-radius: 14px; font-size: 15px; }
.po__code-label { color: var(--sf-muted); }
.po__code b { font-weight: 800; }
.po__btn { transition: filter 0.2s ease; }
.po__btn:hover { filter: brightness(1.08); }
.po__value { font-family: var(--sf-font-heading); font-size: clamp(56px, 9vw, 128px); font-weight: 800; line-height: 1; overflow-wrap: anywhere; }
.po__value-line { font-size: 18px; font-weight: 600; }
/* Banner: words on a dark fade over the photo */
.po--banner .po__box { min-block-size: 460px; align-items: end; background: #1b1814; color: #fff; }
.po--banner .po__photo { position: absolute; inset: 0; }
.po--banner .po__photo::after { content: ""; position: absolute; inset: 0; background: linear-gradient(to top, rgb(10 8 6 / 0.84) 0%, rgb(10 8 6 / 0.55) 50%, rgb(10 8 6 / 0.25) 100%); }
.po--banner .po__words { position: relative; align-items: center; padding: 40px 20px 32px; text-align: center; }
.po--banner .po__heading, .po--banner .po__eyebrow { color: #fff; }
.po--banner .po__line { color: rgb(255 255 255 / 0.9); }
.po--banner .po__code { border-color: rgb(255 255 255 / 0.8); }
.po--banner .po__code-label { color: rgb(255 255 255 / 0.8); }
.po--banner .po__btn { background: #fff; color: #1b1814; }
.po--banner a:focus-visible { outline-color: #fff; }
.po--banner .po__count { color: #fff; }
.po--banner.po--noimg .po__box { min-block-size: 0; }
/* Deal: a tinted panel in three parts */
.po--deal .po__box { gap: 24px; padding: 20px; background: ${SHELF}; }
.po--tone-shelf.po--deal .po__box { background: var(--sf-paper, #fff); }
.po--deal .po__photo { aspect-ratio: 1 / 1; border-radius: calc(${RADIUS} - 6px); }
.po--deal .po__end { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; }
/* Ticket: a stub and the words, with a dashed cut */
.po--ticket .po__box { max-inline-size: 960px; margin-inline: auto; padding: 12px; border: 2px solid ${LINE}; background: var(--sf-paper, #fff); box-shadow: 0 14px 36px color-mix(in srgb, var(--sf-ink) 10%, transparent); }
.po__stub { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-block-size: 140px; padding: 24px; border-radius: calc(${RADIUS} - 8px); background: var(--sf-brand); color: var(--sf-brand-ink); text-align: center; }
.po__stub .po__value { font-size: clamp(48px, 6vw, 80px); }
.po__mark { display: grid; place-items: center; }
.po--ticket .po__words { padding: 20px 12px 16px; }
/* Figure: a very large value over an accent bar */
.po--figure .po__box { gap: 24px; padding: 28px 22px; border: 1px solid ${LINE}; }
.po__figure { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
.po__bar { display: block; inline-size: 100%; min-inline-size: 120px; block-size: 14px; border-radius: 999px; background: ${ACCENT}; }
@media (min-width: 768px) {
  .po--banner .po__box { min-block-size: 0; aspect-ratio: 21 / 9; }
  .po--banner.po--noimg .po__box { aspect-ratio: auto; }
  .po--banner .po__words { padding: 48px 24px; }
  .po--deal:not(.po--noimg) .po__box { grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 1fr); align-items: center; gap: 40px; padding: 32px; }
  .po--deal.po--noimg .po__box { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); align-items: center; gap: 40px; padding: 32px; }
  .po--ticket .po__box { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); }
  .po--ticket .po__words { justify-content: center; padding: 24px 32px; border-inline-start: 2px dashed ${LINE}; margin-inline-start: 24px; }
  .po--figure .po__box { display: flex; align-items: center; gap: 56px; padding: 56px; }
  .po--figure .po__figure { flex: none; max-inline-size: 40%; }
}
@media (prefers-reduced-motion: reduce) { .po__btn { transition: none; } }`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function promoOffer(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("إعلان", "Announcement"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [["banner", "بانر بصورة", "Photo banner"], ["deal", "لوحة بثلاثة أجزاء", "Panel in three parts"], ["ticket", "تذكرة", "Ticket"], ["figure", "رقم أو كلمة كبيرة", "Big figure or word"]]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("سطر تحت العنوان", "Line under the heading"), default: bi("", "") },
        TEXT("value", "رقم أو كلمة كبيرة (عرضك أنت، اتركه فارغًا إن لم يوجد)", "Big figure or word (your own offer; leave empty if none)"),
        TEXT("value_line", "سطر تحت الرقم", "Line under the figure"),
        TEXT("code", "كود الخصم (كودك أنت، يظهر إن كتبته)", "Coupon code (your own; shown only if set)"),
        { id: "ends_at", type: "datetime", label: bi("العد التنازلي حتى (اختياري)", "Count down to (optional)") },
        TEXT("countdown_caption", "نص العداد", "Countdown text"),
        TEXT("button", "نص الزر", "Button text"),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link") },
        { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
        TEXT("image_alt", "وصف الصورة", "Image description"),
      ],
    },
  };
}
