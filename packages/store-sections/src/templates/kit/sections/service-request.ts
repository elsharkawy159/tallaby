/**
 * Service request: a heading and a short line beside or above one of the
 * store's forms (`{% store_element 'form' %}`, Website › Forms) and a button
 * to the store's own WhatsApp, phone or a link. Requests arrive in the
 * dashboard; nothing here books a slot or computes a price. `item` blocks are
 * short lines the seller types (a ticked benefit, a visit window, a
 * condition with its value). With no text, no item and no form the section
 * draws nothing; a button whose contact the store has not set is left out.
 *
 * - `layout`: `form` (the heading at the start, the form in a card at the
 *   end), `tile` (a brand tile with an icon, the heading and ticked items,
 *   beside the form), `booking` (one centred column: heading, items as chips
 *   under `list_title`, a `note` line, the button, then the form), `trade` (a
 *   soft tile of items, name and value, beside a brand tile with a big
 *   `figure`) or `band` (a brand band: heading and line, then the big
 *   `figure` with its `figure_caption` and the button).
 * - `contact`: where the button leads: `link`, `whatsapp` or `phone`. A
 *   `link` button is the fallback of the form: it shows only while no form
 *   is set (the store's WhatsApp or phone shows beside the form).
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";
import { SERVICE_ICONS } from "./services";

const TICK = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const CLOCK = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>`;
const ICON = `{%- case s.icon -%}${SERVICE_ICONS.map(([value, icon]) => `{%- when "${value}" -%}${icon}`).join("")}{%- else -%}${SERVICE_ICONS[0]![1]}{%- endcase -%}`;

const DRAWN = `{%- assign d = false -%}{%- if b.type == "item" and b.settings.title != blank -%}{%- assign d = true -%}{%- endif -%}`;
const ITEM_TITLE = `<span class="sr__item-title" data-setting="{{ b.id }}.title">{{ b.settings.title }}</span>`;
const ITEM_VALUE = `{%- if b.settings.value != blank -%}<span class="sr__item-value" data-setting="{{ b.id }}.value">{{ b.settings.value }}</span>{%- endif -%}`;

/** The items, drawn as the layout wants them. */
const ITEMS = `{%- if n > 0 -%}
{%- if s.list_title != blank -%}<p class="sr__list-title" data-setting="list_title">{{ s.list_title }}</p>{%- endif -%}
<ul class="sr__items" role="list">{%- for b in section.blocks -%}${DRAWN}{%- if d -%}<li class="sr__item"${MO.item}>{%- if s.layout == "tile" -%}${TICK}{%- endif -%}${ITEM_TITLE}${ITEM_VALUE}</li>{%- endif -%}{%- endfor -%}</ul>
{%- endif -%}`;

const HEAD = `{%- if s.eyebrow != blank -%}<p class="sr__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="sr__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="sr__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}`;

const NOTE = `{%- if s.note != blank -%}<p class="sr__note">${CLOCK}<span data-setting="note">{{ s.note }}</span></p>{%- endif -%}`;
const BUTTON = `{%- if has_btn -%}<p class="sr__cta"><a class="button sr__btn" href="{{ btn_href }}" data-setting="button">{{ s.button }}</a></p>{%- endif -%}`;
const FIGURE = `{%- if s.figure != blank -%}<p class="sr__figure">{%- if s.figure_label != blank -%}<span class="sr__figure-label" data-setting="figure_label">{{ s.figure_label }}</span>{%- endif -%}<span class="sr__big" data-setting="figure">{{ s.figure }}</span>{%- if s.figure_caption != blank -%}<span class="sr__figure-caption" data-setting="figure_caption">{{ s.figure_caption }}</span>{%- endif -%}</p>{%- endif -%}`;
const FORM = `{%- if s.form != blank -%}<div class="sr__form">{% store_element 'form', form: s.form %}</div>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- assign btn_href = "" -%}{%- case s.contact -%}{%- when "whatsapp" -%}{%- assign btn_href = shop.whatsapp_url -%}{%- when "phone" -%}{%- assign btn_href = shop.phone_url -%}{%- else -%}{%- assign btn_href = s.link -%}{%- endcase -%}
{%- assign has_btn = false -%}{%- if s.button != blank and btn_href != blank -%}{%- assign has_btn = true -%}{%- endif -%}{%- if s.form != blank and s.contact != "whatsapp" and s.contact != "phone" -%}{%- assign has_btn = false -%}{%- endif -%}
{%- assign has_text = false -%}{%- if s.heading != blank or s.line != blank or s.eyebrow != blank -%}{%- assign has_text = true -%}{%- endif -%}
{%- if has_text or n > 0 or s.form != blank or s.figure != blank -%}
<section class="sr sr--{{ s.layout }}{% if s.form != blank %} sr--has-form{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("طلب خدمة", "Service request")}">
<div class="wrap sr__wrap">
{%- case s.layout -%}
{%- when "tile" -%}<div class="sr__tile sr__tile--brand"><span class="sr__icon">${ICON}</span>${HEAD}${ITEMS}${BUTTON}</div>${FORM}
{%- when "booking" -%}<div class="sr__column">${HEAD}${ITEMS}<div class="sr__bar">${NOTE}${BUTTON}</div>${FORM}</div>
{%- when "trade" -%}<div class="sr__tile">${HEAD}${ITEMS}</div>{%- if s.figure != blank or has_btn -%}<div class="sr__tile sr__tile--brand sr__tile--figure">${FIGURE}${NOTE}${BUTTON}</div>{%- endif -%}${FORM}
{%- when "band" -%}<div class="sr__band"><div class="sr__copy">${HEAD}${ITEMS}</div>{%- if s.figure != blank or has_btn -%}<div class="sr__side">${FIGURE}${BUTTON}</div>{%- endif -%}</div>${FORM}
{%- else -%}<div class="sr__copy">${HEAD}${ITEMS}${NOTE}${BUTTON}</div>${FORM}
{%- endcase -%}
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const LINE = "color-mix(in srgb, var(--sf-ink) 12%, transparent)";
const RADIUS = "calc(var(--sf-radius, 8px) + 14px)";

const CSS = `${BASE_CSS}
.sr { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.sr *, .sr *::before, .sr *::after { box-sizing: border-box; }
.sr__wrap { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(16px, 2.4vw, 28px); align-items: start; }
.sr__copy, .sr__column, .sr__tile { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; min-inline-size: 0; }
.sr__eyebrow { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.sr__eyebrow::before { content: ""; inline-size: 8px; block-size: 8px; border-radius: 50%; background: currentColor; }
.sr__heading { font-size: clamp(30px, 3.6vw, 54px); line-height: 1.15; }
.sr__line { font-size: clamp(16px, 1.3vw, 18px); color: var(--sf-muted); max-inline-size: 34em; }
.sr__list-title { font-size: 14px; font-weight: 600; color: var(--sf-muted); }
.sr__items { display: grid; gap: 10px; inline-size: 100%; margin: 0; padding: 0; list-style: none; }
.sr__item { display: flex; align-items: center; gap: 10px; }
.sr__item-title { flex: 1; }
.sr__item-value { flex: none; font-weight: 700; }
.sr__note { display: inline-flex; align-items: center; gap: 10px; font-weight: 600; }
.sr__note svg { flex: none; color: var(--sf-muted); }
.sr__cta { display: flex; }
.sr__form { inline-size: 100%; min-inline-size: 0; padding: clamp(18px, 2.4vw, 28px); border: 1px solid ${LINE}; border-radius: ${RADIUS}; background: var(--sf-paper, #fff); text-align: start; }
/* Form: the heading at the start, the form at the end */
.sr--form .sr__copy { padding-block: clamp(4px, 1vw, 12px); }
.sr--form .sr__form { background: ${SHELF}; border-color: transparent; }
/* Tile: a brand tile beside the form */
.sr__tile { padding: clamp(24px, 3vw, 40px); border-radius: ${RADIUS}; background: ${SHELF}; }
.sr__tile--brand { background: var(--sf-brand); color: var(--sf-brand-ink); }
.sr__tile--brand .sr__heading, .sr__tile--brand .sr__line, .sr__tile--brand .sr__eyebrow, .sr__tile--brand .sr__list-title { color: inherit; }
.sr__tile--brand .sr__line, .sr__tile--brand .sr__list-title { opacity: 0.85; }
.sr__tile--brand .sr__btn { background: ${PAPER}; color: var(--sf-ink); }
.sr__icon { display: grid; place-items: center; inline-size: 60px; block-size: 60px; border-radius: 50%; background: color-mix(in srgb, var(--sf-brand-ink) 16%, transparent); }
.sr__icon svg { inline-size: 30px; block-size: 30px; }
.sr--tile .sr__item svg { flex: none; }
.sr--tile .sr__form { border-width: 2px; }
/* Booking: one centred column, the items as chips */
.sr--booking .sr__wrap { justify-items: center; }
.sr__column { inline-size: min(100%, 760px); gap: 18px; }
.sr--booking .sr__items { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.sr--booking .sr__item { justify-content: center; min-block-size: 52px; padding: 10px 12px; border-radius: calc(var(--sf-radius, 8px) + 4px); background: ${SHELF}; font-weight: 600; text-align: center; }
.sr--booking .sr__item-title { flex: none; }
.sr__bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 24px; inline-size: 100%; }
.sr__bar:empty { display: none; }
/* Trade: the items with their values, a brand tile with a big figure */
.sr--trade .sr__item { justify-content: space-between; padding-block: 12px; border-block-end: 1px solid ${LINE}; }
.sr__tile--figure { justify-content: space-between; }
.sr__figure { display: flex; flex-direction: column; gap: 4px; }
.sr__figure-label { font-size: 15px; font-weight: 600; opacity: 0.85; }
.sr__big { font-family: var(--sf-font-heading); font-size: clamp(56px, 9vw, 128px); font-weight: 700; line-height: 0.95; }
.sr__figure-caption { font-size: 17px; font-weight: 600; }
/* Band: a brand band */
.sr__band { display: grid; gap: 24px; padding: clamp(28px, 4vw, 56px); border-radius: ${RADIUS}; background: var(--sf-brand); color: var(--sf-brand-ink); }
.sr__band .sr__heading, .sr__band .sr__line, .sr__band .sr__eyebrow { color: inherit; }
.sr__band .sr__line { opacity: 0.88; }
.sr__band .sr__btn { background: ${PAPER}; color: var(--sf-ink); }
.sr__side { display: flex; flex-direction: column; align-items: flex-start; gap: 16px; }
@media (min-width: 700px) {
  .sr--booking .sr__items { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (min-width: 900px) {
  .sr--has-form.sr--form .sr__wrap, .sr--has-form.sr--tile .sr__wrap { grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: clamp(24px, 4vw, 56px); align-items: center; }
  .sr--has-form.sr--tile .sr__wrap { align-items: stretch; gap: 16px; }
  .sr--trade .sr__wrap { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 16px; align-items: stretch; }
  .sr--trade .sr__form { grid-column: 1 / -1; }
  .sr__band { grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); align-items: center; gap: clamp(24px, 4vw, 64px); }
  .sr__side { align-items: flex-end; text-align: end; }
}`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function serviceRequest(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("طلب خدمة", "Service request"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [
          ["form", "عنوان ونموذج", "Heading and form"], ["tile", "مربع ملون ونموذج", "Brand tile and form"], ["booking", "عمود في المنتصف", "Centred column"],
          ["trade", "قائمة ومربع برقم كبير", "List and big figure tile"], ["band", "شريط ملون", "Brand band"],
        ]),
        { id: "icon", type: "select", label: bi("الأيقونة (مربع ملون)", "Icon (brand tile)"), default: "tool", options: SERVICE_ICONS.map(([value, , ar, en]) => ({ value, label: bi(ar, en) })) },
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        TEXT("list_title", "عنوان القائمة", "List title"),
        TEXT("note", "سطر بأيقونة ساعة (مثل أيام العمل، تكتبه أنت)", "Line with a clock (such as your working days)"),
        TEXT("figure_label", "سطر فوق الرقم الكبير", "Line above the big figure"),
        TEXT("figure", "رقم كبير (اكتبه فقط إن كان صحيحًا)", "Big figure (only if it is true)"),
        TEXT("figure_caption", "سطر تحت الرقم الكبير", "Line under the big figure"),
        TEXT("button", "نص الزر", "Button text"),
        choice("contact", ["الزر يفتح", "The button opens"], [["link", "الرابط المكتوب", "The link below"], ["whatsapp", "واتساب المتجر", "The store's WhatsApp"], ["phone", "الاتصال بهاتف المتجر", "A call to the store's phone"]]),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link"), default: "/contact" },
        { id: "form", type: "form", label: bi("النموذج (من نماذج الموقع)", "Form (from your website forms)") },
      ],
      blocks: [
        {
          type: "item", name: bi("سطر", "Line"),
          settings: [TEXT("title", "النص", "Text"), TEXT("value", "القيمة (اختياري)", "Value (optional)")],
        },
      ],
      max_blocks: 9,
    },
  };
}
