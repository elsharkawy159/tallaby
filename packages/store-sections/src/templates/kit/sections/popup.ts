/**
 * Popup: a box that opens over the store's pages (ROADMAP F-146f). It asks
 * for that through the popup contract (`CODE_POPUP_ATTRS`,
 * `code/code-actions.ts`), which the storefront's first-party runtime
 * (`render/popup-runtime.client.tsx`) runs: no script here (`CLAUDE.md`
 * rule 9). In the editor canvas, which runs no popup runtime, it is drawn in
 * the page as a card so it can be edited; on the store it draws nothing until
 * it opens.
 *
 * Runtime settings:
 * - `trigger` (`enter`, `timer` after `delay` seconds, `exit` when leaving),
 *   `once` (`session`: once per visit, `visitor`: only once), `place`
 *   (`center`: a dialog, a bottom sheet on a phone; `corner`: a small card).
 * - `layout`: `card` (words in the middle, a photo band on top when set),
 *   `photo` (a photo beside the words, on top on a phone), `chat` (a
 *   WhatsApp chat card; nothing at all without the store's WhatsApp) or
 *   `code` (a dashed box with the seller's `prize` and `code`).
 * - `tone`: `page`, a soft brand `tint`, the `brand` colour or `shelf`.
 * - `image`, `image_alt`, `image_side`; `eyebrow`, `heading`, `line`; `form`
 *   (one of the store's forms); `button` with `action`: `link` (to `link`)
 *   or `whatsapp` (the store's own WhatsApp with `message` as the first
 *   message); `dismiss` (a "no thanks" button that closes it).
 * `prize` and `code` are the seller's own offer: empty by default and hidden
 * while empty, so no preset promises a discount. With nothing to show it
 * draws nothing.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { ICON_CLOSE } from "../snippets/icons";
import { SHELF_BG } from "../snippets/product-parts";

const WA = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4 3v-3H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01"/></svg>`;

const TINT = "color-mix(in srgb, var(--sf-brand) 9%, var(--sf-paper, #fff))";
const ON_BRAND_MUTED = "color-mix(in srgb, var(--sf-brand-ink) 82%, transparent)";
const LINE = "color-mix(in srgb, var(--sf-ink) 14%, transparent)";

const TEXT = (id: string, ar: string, en: string, def: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...def) });

const SETTINGS = [
  choice("trigger", ["متى تظهر", "When it opens"], [
    ["timer", "بعد ثوانٍ من فتح الصفحة", "Some seconds after the page opens"],
    ["enter", "أول ما تفتح الصفحة", "As soon as the page opens"],
    ["exit", "عند الخروج من الصفحة", "When the shopper is leaving"],
  ]),
  { id: "delay", type: "range", label: bi("عدد الثواني قبل ظهورها", "Seconds before it opens"), min: 0, max: 120, step: 5, unit: "s", default: 10 },
  choice("once", ["كم مرة تظهر", "How often"], [["session", "مرة في كل زيارة", "Once per visit"], ["visitor", "مرة واحدة فقط لكل زائر", "Only once per visitor"]]),
  choice("place", ["مكانها", "Where"], [["center", "في نص الشاشة", "In the middle"], ["corner", "كارت صغير في الركن", "Small card in the corner"]]),
  choice("layout", ["الشكل", "Layout"], [
    ["card", "كلام في المنتصف", "Words in the middle"],
    ["photo", "صورة جنب الكلام", "Photo beside the words"],
    ["chat", "محادثة واتساب", "WhatsApp chat"],
    ["code", "كود في مربع", "Code in a box"],
  ]),
  choice("tone", ["اللون", "Colour"], [["page", "لون الصفحة", "Page"], ["tint", "لون المتجر الفاتح", "Light brand colour"], ["brand", "لون المتجر", "Brand colour"], ["shelf", "لون هادئ", "Soft"]]),
  { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
  TEXT("image_alt", "وصف الصورة", "Image description"),
  choice("image_side", ["مكان الصورة", "Photo side"], [["start", "في البداية", "At the start"], ["end", "في النهاية", "At the end"]]),
  TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line over the heading"),
  TEXT("heading", "العنوان", "Heading", ["أهلًا بك", "Welcome"]),
  TEXT("line", "الوصف", "Description", ["تصفح أحدث منتجاتنا.", "Take a look at our newest products."]),
  TEXT("prize", "عرضك (مثل خصم أو هدية، اتركه فارغًا إن لم يوجد)", "Your offer (a discount or a gift; leave empty if none)"),
  TEXT("code", "كود العرض (اتركه فارغًا إن لم يوجد)", "Offer code (leave empty if none)"),
  { id: "form", type: "form", label: bi("النموذج", "Form") },
  TEXT("button", "نص الزر", "Button text", ["تسوق الآن", "Shop now"]),
  choice("action", ["الزر يفتح", "The button opens"], [["link", "رابط", "A link"], ["whatsapp", "واتساب المتجر", "The store's WhatsApp"]]),
  { id: "link", type: "url", label: bi("رابط الزر", "Button link"), default: "/products" },
  TEXT("message", "أول رسالة في واتساب", "First WhatsApp message"),
  TEXT("dismiss", "زر الإغلاق", "Close button", ["لا، شكرًا", "No thanks"]),
];

const MARKUP = `{%- assign s = section.settings -%}
{%- assign wa = "" -%}{%- if shop.whatsapp_url != blank -%}{%- assign wa = shop.whatsapp_url -%}{%- if s.message != blank -%}{%- assign enc = s.message | url_encode -%}{%- if wa contains "?" -%}{%- assign wa = wa | append: "&text=" | append: enc -%}{%- else -%}{%- assign wa = wa | append: "?text=" | append: enc -%}{%- endif -%}{%- endif -%}{%- endif -%}
{%- assign href = s.link -%}{%- if s.action == "whatsapp" or s.layout == "chat" -%}{%- assign href = wa -%}{%- endif -%}
{%- assign has_btn = false -%}{%- if s.button != blank and href != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign has_img = false -%}{%- if s.image != blank and s.layout != "chat" -%}{%- assign has_img = true -%}{%- endif -%}
{%- assign has_code = false -%}{%- if s.prize != blank or s.code != blank -%}{%- assign has_code = true -%}{%- endif -%}
{%- assign show = false -%}{%- if s.heading != blank or s.line != blank or has_img or has_code or has_btn or s.form != blank -%}{%- assign show = true -%}{%- endif -%}
{%- if s.layout == "chat" and wa == blank -%}{%- assign show = false -%}{%- endif -%}
{%- if show -%}
<div class="pu pu--{{ s.layout }} pu--tone-{{ s.tone }} pu--img-{{ s.image_side }} pu--at-{{ s.place }}{% if has_img %} pu--has-img{% endif %}" dir="{{ shop.dir }}" data-tl-popup="{{ s.trigger }}" data-tl-popup-delay="{{ s.delay | round }}" data-tl-popup-once="{{ s.once }}" data-tl-popup-place="{{ s.place }}">
<button type="button" class="pu__x" data-tl-popup-close aria-label="${tr("إغلاق", "Close")}">${ICON_CLOSE}</button>
{%- if has_img -%}<div class="pu__media"><img data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 700px) 420px, 100vw"></div>{%- endif -%}
<div class="pu__body">
{%- if s.layout == "chat" -%}<span class="pu__wa">${WA}</span>{%- endif -%}
<div class="pu__copy">
{%- if s.eyebrow != blank -%}<p class="pu__eyebrow" data-setting="eyebrow">{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="pu__title" data-setting="heading">{{ s.heading }}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="pu__line" data-setting="line">{{ s.line }}</p>{%- endif -%}
</div>
{%- if has_code -%}<div class="pu__code">{%- if s.prize != blank -%}<p class="pu__prize" data-setting="prize">{{ s.prize }}</p>{%- endif -%}{%- if s.code != blank -%}<p class="pu__code-row"><span class="pu__code-label">${tr("الكود", "Code")}</span> <span class="pu__code-value" dir="ltr" data-setting="code">{{ s.code }}</span></p>{%- endif -%}</div>{%- endif -%}
{%- if s.form != blank -%}<div class="pu__form">{% store_element 'form', form: s.form, layout: "stacked" %}</div>{%- endif -%}
{%- if has_btn -%}<a class="button pu__btn" href="{{ href }}">{%- if href == wa -%}${WA}{%- endif -%}<span data-setting="button">{{ s.button }}</span></a>{%- endif -%}
{%- if s.dismiss != blank -%}<button type="button" class="pu__dismiss" data-tl-popup-close data-setting="dismiss">{{ s.dismiss }}</button>{%- endif -%}
</div>
</div>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.pu { --tl-popup-w: 32rem; position: relative; box-sizing: border-box; display: grid; inline-size: min(calc(100% - 40px), var(--tl-popup-w)); margin-block: clamp(24px, 4vw, 48px); margin-inline: auto; padding: 0; border: 0; border-radius: max(16px, calc(var(--sf-radius) * 2)); background: var(--sf-paper, #fff); color: var(--sf-ink); text-align: center; box-shadow: 0 30px 70px -30px rgb(10 8 6 / 0.5), 0 0 0 1px ${LINE}; }
.pu *, .pu *::before, .pu *::after { box-sizing: border-box; }
.pu__x { position: absolute; inset-block-start: 10px; inset-inline-end: 10px; z-index: 1; display: grid; place-items: center; inline-size: 40px; block-size: 40px; padding: 0; border: 0; border-radius: 50%; background: color-mix(in srgb, var(--sf-paper, #fff) 88%, transparent); color: var(--sf-ink); cursor: pointer; }
.pu__x svg { inline-size: 20px; block-size: 20px; }
.pu__body { display: flex; flex-direction: column; align-items: center; gap: 14px; padding-block: clamp(36px, 4vw, 48px) clamp(24px, 3vw, 36px); padding-inline: clamp(22px, 4vw, 40px); }
.pu__copy { display: flex; flex-direction: column; align-items: center; gap: 8px; }
.pu__eyebrow { color: var(--sf-brand); font-size: 14px; font-weight: 700; }
.pu__title { font-size: clamp(24px, 2.4vw, 34px); max-inline-size: 16em; }
.pu__line { max-inline-size: 30em; color: var(--sf-muted); }
.pu__form { inline-size: 100%; text-align: start; }
.pu__btn { gap: 8px; inline-size: 100%; }
.pu__btn svg { inline-size: 20px; block-size: 20px; }
.pu__dismiss { min-block-size: 40px; margin-block-start: -6px; padding-inline: 12px; border: 0; background: none; color: var(--sf-muted); font: inherit; font-size: 14px; text-decoration: underline; text-underline-offset: 0.22em; cursor: pointer; }
.pu__media { overflow: hidden; background: color-mix(in srgb, var(--sf-ink) 7%, transparent); border-start-start-radius: inherit; border-start-end-radius: inherit; }
.pu__media img { inline-size: 100%; block-size: 100%; aspect-ratio: 16 / 9; object-fit: cover; }
.pu__code { inline-size: 100%; display: grid; gap: 6px; padding-block: 18px; padding-inline: 16px; border: 2px dashed color-mix(in srgb, var(--sf-brand) 55%, transparent); border-radius: var(--sf-radius); background: color-mix(in srgb, var(--sf-brand) 6%, transparent); }
.pu__prize { font-family: var(--sf-font-heading); font-size: clamp(28px, 3vw, 40px); font-weight: 700; line-height: 1.2; overflow-wrap: anywhere; }
.pu__code-row { display: flex; flex-wrap: wrap; justify-content: center; align-items: baseline; gap: 8px; color: var(--sf-muted); font-size: 14px; }
.pu__code-value { padding-block: 4px; padding-inline: 12px; border-radius: 8px; background: var(--sf-paper, #fff); color: var(--sf-ink); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 20px; font-weight: 700; user-select: all; }
.pu--tone-tint { background: ${TINT}; }
.pu--tone-shelf { background: ${SHELF_BG}; }
.pu--tone-brand { background: var(--sf-brand); color: var(--sf-brand-ink); }
.pu--tone-brand .pu__title, .pu--tone-brand .pu__eyebrow, .pu--tone-brand .pu__x { color: var(--sf-brand-ink); }
.pu--tone-brand .pu__x { background: color-mix(in srgb, var(--sf-brand-ink) 14%, transparent); }
.pu--tone-brand .pu__line, .pu--tone-brand .pu__dismiss { color: ${ON_BRAND_MUTED}; }
.pu--tone-brand .pu__btn { background: var(--sf-paper, #fff); color: var(--sf-ink); }
.pu--tone-brand .pu__form { padding: 16px; border-radius: var(--sf-radius); background: var(--sf-paper, #fff); color: var(--sf-ink); }
.pu--tone-brand .pu__code { border-color: ${ON_BRAND_MUTED}; background: color-mix(in srgb, var(--sf-brand-ink) 10%, transparent); }
.pu--tone-brand .pu__code-row { color: ${ON_BRAND_MUTED}; }
.pu--photo.pu--has-img { --tl-popup-w: 52rem; }
@media (min-width: 700px) {
  .pu--photo.pu--has-img { grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); }
  .pu--photo.pu--has-img .pu__media { border-start-end-radius: 0; border-end-start-radius: inherit; }
  .pu--photo.pu--has-img .pu__media img { aspect-ratio: auto; min-block-size: 380px; }
  .pu--photo.pu--img-end.pu--has-img .pu__media { order: 2; border-start-start-radius: 0; border-start-end-radius: inherit; border-end-start-radius: 0; border-end-end-radius: inherit; }
  .pu--photo.pu--has-img .pu__body { justify-content: center; align-items: flex-start; text-align: start; }
  .pu--photo.pu--has-img .pu__copy { align-items: flex-start; }
}
@media (max-width: 699px) { .pu--photo .pu__media img { aspect-ratio: 16 / 7; } }
.pu--chat, .pu--at-corner { --tl-popup-w: 23rem; }
.pu--chat .pu__body { align-items: stretch; gap: 12px; text-align: start; padding-block-start: 22px; }
.pu--chat .pu__wa { display: grid; place-items: center; inline-size: 48px; block-size: 48px; border-radius: 50%; background: #25d366; color: #fff; }
.pu--chat .pu__copy { align-items: flex-start; padding-block: 12px; padding-inline: 16px; border-radius: 18px; border-start-start-radius: 4px; background: ${SHELF_BG}; color: var(--sf-ink); }
.pu--chat .pu__title { font-size: clamp(18px, 1.6vw, 22px); color: var(--sf-ink); }
.pu--chat .pu__line { color: var(--sf-muted); font-size: 15px; }
.pu--chat .pu__eyebrow { color: var(--sf-muted); font-size: 13px; }
.pu--chat .pu__btn { background: #1f7a4d; color: #fff; }
.pu--at-corner .pu__body { padding-block: 22px; padding-inline: 20px; }
.pu--at-corner .pu__title { font-size: clamp(19px, 1.7vw, 24px); }`;

export function popup(): KitSection {
  return {
    style: false,
    motion: false,
    markup: MARKUP,
    css: CSS,
    schema: { name: bi("نافذة منبثقة", "Popup"), settings: SETTINGS },
  };
}
