/**
 * Order help (library section, ROADMAP F-146f; mapping in
 * `docs/plans/liquid-library/tracking.md`): how a shopper finds, follows,
 * reports, returns or rates an order. No section can read an order (Liquid
 * has no order object, and there is no guest order lookup), so this never
 * shows order data: it sends signed-in shoppers to their orders page (`link`,
 * `/profile/orders` by default, where the store shows the real status), and
 * everyone else to the store's own WhatsApp (`shop.whatsapp_url`, with a
 * typed first message) or one of the store's forms (`{% store_element 'form' %}`,
 * Website › Forms; presets hold the kinds `returns` and `feedback`, which the
 * dashboard binds to the store's form of that kind). With nothing to draw the
 * section draws nothing.
 *
 * - `layout`: `ask` (a centred panel: the orders page and WhatsApp buttons),
 *   `stages` (the stages an order goes through, as numbered `item` blocks on
 *   one line, stacked on phones), `problems` (one row per `item`, each opening
 *   the store's WhatsApp with its own `message`, else a call), `returns`
 *   (numbered `item` steps and the store's form, or the WhatsApp button
 *   without one), `reschedule` (the seller's
 *   delivery windows as `item` rows and the WhatsApp button) or `rate` (a big
 *   tick, a question and the store's form; the WhatsApp button stands in for
 *   a missing form).
 * - `tone`: the page colour or a `shelf` band.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const svg = (inner: string, size = 22) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

/** The icons an `item` may pick, and the fixed marks of the layouts. */
const ICONS: Record<string, string> = {
  truck: `<path d="M3 6h11v9H3z"/><path d="M14 9h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>`,
  package: `<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="M4 7.5l8 4.5 8-4.5"/><path d="M12 12v9"/>`,
  check: `<path d="M5 12.5l4.5 4.5L19 7.5"/>`,
  clock: `<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>`,
  pin: `<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>`,
  rotate: `<path d="M4 12a8 8 0 0 1 14-5.3L20 9"/><path d="M20 4v5h-5"/><path d="M20 12a8 8 0 0 1-14 5.3L4 15"/><path d="M4 20v-5h5"/>`,
  search: `<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>`,
  chat: `<path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4 3v-3H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/>`,
  star: `<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9L12 3.5Z"/>`,
  home: `<path d="M4 11l8-6.5 8 6.5"/><path d="M6 9.5V20h12V9.5"/>`,
};
const ICON_LABELS: [string, string, string][] = [
  ["truck", "شاحنة", "Truck"], ["package", "علبة", "Box"], ["check", "علامة صح", "Tick"], ["clock", "ساعة", "Clock"],
  ["pin", "مكان", "Location"], ["rotate", "استبدال", "Exchange"], ["search", "بحث", "Search"], ["chat", "رسالة", "Message"],
  ["star", "نجمة", "Star"], ["home", "بيت", "Home"],
];
/** The icon of item `f`, by its `icon` setting. */
const ITEM_ICON = `{%- case f.icon -%}${ICON_LABELS.map(([value]) => `{%- when "${value}" -%}${svg(ICONS[value]!)}`).join("")}{%- else -%}${svg(ICONS.check!)}{%- endcase -%}`;
const ARROW = `<span class="oh__arrow" aria-hidden="true">${svg(`<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>`, 20)}</span>`;

/** `wa`: the store's WhatsApp link with `msg` as its first message (blank when the store has no WhatsApp). */
const waWith = (msg: string) => `{%- assign wa = "" -%}{%- if shop.whatsapp_url != blank -%}{%- assign wa = shop.whatsapp_url -%}{%- if ${msg} != blank -%}{%- assign enc = ${msg} | url_encode -%}{%- if wa contains "?" -%}{%- assign wa = wa | append: "&text=" | append: enc -%}{%- else -%}{%- assign wa = wa | append: "?text=" | append: enc -%}{%- endif -%}{%- endif -%}{%- endif -%}`;

/** `href` of a problem row (item `f`): WhatsApp with its message, else a call. */
const ROW_HREF = `${waWith("f.message")}{%- assign href = wa -%}{%- if href == blank and shop.phone_url != blank -%}{%- assign href = shop.phone_url -%}{%- endif -%}`;
/** `d`: block `b` is an item that draws (a problem row also needs somewhere to go). */
const DRAWN = `{%- assign d = false -%}{%- if b.type == "item" -%}{%- assign f = b.settings -%}{%- if f.title != blank -%}{%- assign d = true -%}{%- endif -%}{%- if s.layout == "problems" and d -%}${ROW_HREF}{%- if href == blank -%}{%- assign d = false -%}{%- endif -%}{%- endif -%}{%- endif -%}`;

const HEAD = `{%- if has_head -%}<header class="oh__head">
{%- if s.eyebrow != blank -%}<p class="oh__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="oh__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="oh__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</header>{%- endif -%}`;

const ORDERS_BTN = `{%- if has_orders_btn -%}<a class="button oh__btn" href="{{ s.link }}">${svg(ICONS.package!, 20)}<span data-setting="button">{{ s.button }}</span></a>{%- endif -%}`;
const WA_BTN = `{%- if has_wa_btn -%}<a class="button oh__btn oh__btn--wa" href="{{ wa_main }}">${svg(ICONS.chat!, 20)}<span data-setting="button_2">{{ s.button_2 }}</span></a>{%- endif -%}`;
const BUTTONS = `{%- if has_orders_btn or has_wa_btn -%}<div class="oh__actions">${ORDERS_BTN}${WA_BTN}</div>{%- endif -%}`;
const NOTE = `{%- if s.note != blank -%}<p class="oh__note" data-setting="note">{{ s.note }}</p>{%- endif -%}`;
const FORM = `{%- if has_form -%}<div class="oh__form">{% store_element 'form', form: s.form, layout: 'stacked' %}</div>{%- endif -%}`;
const DISC = (icon: string) => `<span class="oh__disc" aria-hidden="true">${svg(ICONS[icon]!, 34)}</span>`;
const ITEMS_TITLE = `{%- if s.items_title != blank -%}<p class="oh__items-title" data-setting="items_title">{{ s.items_title }}</p>{%- endif -%}`;

const ITEM_TEXT = `<span class="oh__item-text"><span class="oh__item-title" data-setting="{{ b.id }}.title">{{ f.title }}</span>{%- if f.text != blank -%}<span class="oh__item-line" data-setting="{{ b.id }}.text">{{ f.text }}</span>{%- endif -%}{%- if f.note != blank -%}<span class="oh__item-note" data-setting="{{ b.id }}.note">{{ f.note }}</span>{%- endif -%}</span>`;

/**
 * The items, one loop for every layout (`n` is an item's 1-based number): a
 * number (returns) or the item's icon, the stage rule, and in `problems` a
 * link to WhatsApp (`href`) with a chat mark.
 */
const ITEMS = `{%- if n_items > 0 -%}<ol class="oh__items" role="list">{%- assign n = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign n = n | plus: 1 -%}
<li class="oh__item"${MO.item}>{%- if s.layout == "problems" -%}<a class="oh__row" href="{{ href }}">{%- else -%}<div class="oh__row">{%- endif -%}
<span class="oh__marker">{%- if s.layout == "returns" -%}<span class="oh__num" aria-hidden="true">{{ n | format_number }}</span>{%- else -%}<span class="oh__mark">${ITEM_ICON}</span>{%- endif -%}{%- if s.layout == "stages" and n < n_items -%}<span class="oh__rule" aria-hidden="true"></span>{%- endif -%}</span>
${ITEM_TEXT}{%- if s.layout == "problems" -%}<span class="oh__chat" aria-hidden="true">${svg(ICONS.chat!)}</span></a>{%- else -%}</div>{%- endif -%}</li>
{%- endif -%}{%- endfor -%}</ol>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_head = false -%}{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}{%- assign has_head = true -%}{%- endif -%}
${waWith("s.message")}{%- assign wa_main = wa -%}
{%- assign has_wa_btn = false -%}{%- if s.button_2 != blank and wa_main != blank -%}{%- assign has_wa_btn = true -%}{%- endif -%}
{%- assign has_orders_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_orders_btn = true -%}{%- endif -%}
{%- if s.layout == "problems" or s.layout == "reschedule" or s.layout == "rate" -%}{%- assign has_orders_btn = false -%}{%- endif -%}
{%- if s.layout == "stages" -%}{%- assign has_wa_btn = false -%}{%- endif -%}
{%- assign has_form = false -%}{%- if s.form != blank -%}{%- if s.layout == "returns" or s.layout == "rate" -%}{%- assign has_form = true -%}{%- endif -%}{%- endif -%}
{%- if has_form -%}{%- assign has_wa_btn = false -%}{%- endif -%}
{%- assign n_items = 0 -%}{%- unless s.layout == "ask" or s.layout == "rate" -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign n_items = n_items | plus: 1 -%}{%- endif -%}{%- endfor -%}{%- endunless -%}
{%- assign show = false -%}
{%- case s.layout -%}
{%- when "stages", "problems" -%}{%- if n_items > 0 -%}{%- assign show = true -%}{%- endif -%}
{%- when "returns" -%}{%- if has_form or has_wa_btn -%}{%- assign show = true -%}{%- endif -%}
{%- when "reschedule" -%}{%- if has_wa_btn or n_items > 0 -%}{%- assign show = true -%}{%- endif -%}
{%- when "rate" -%}{%- if has_form or has_wa_btn -%}{%- assign show = true -%}{%- endif -%}
{%- else -%}{%- if has_orders_btn or has_wa_btn -%}{%- assign show = true -%}{%- endif -%}
{%- endcase -%}
{%- if show -%}
<section class="oh oh--{{ s.layout }} oh--tone-{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("مساعدة في الطلب", "Order help")}">
<div class="wrap oh__wrap">
{%- case s.layout -%}{%- when "ask", "rate" -%}<div class="oh__panel">{%- when "problems" -%}<div class="oh__column">{%- else -%}<div class="oh__card">{%- endcase -%}
{%- if s.layout == "ask" -%}${DISC("truck")}{%- elsif s.layout == "rate" -%}${DISC("check")}{%- endif -%}
${HEAD}{%- if s.layout == "reschedule" and n_items > 0 -%}${ITEMS_TITLE}{%- endif -%}${ITEMS}${FORM}${BUTTONS}${NOTE}</div>
</div>
</section>
{%- endif -%}`;

const LINE = "color-mix(in srgb, var(--sf-ink) 14%, transparent)";
const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const TINT = "color-mix(in srgb, var(--sf-brand) 14%, var(--sf-paper, #fff))";
const RADIUS = "calc(var(--sf-radius, 8px) + 12px)";

const CSS = `${BASE_CSS}
.oh { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.oh *, .oh *::before, .oh *::after { box-sizing: border-box; }
.oh--tone-shelf { background: ${SHELF}; }
.oh__wrap { display: flex; justify-content: center; }
.oh__panel, .oh__card, .oh__column { display: flex; flex-direction: column; gap: 18px; inline-size: 100%; min-inline-size: 0; }
.oh__panel { max-inline-size: 600px; align-items: center; text-align: center; padding: clamp(26px, 4vw, 48px) clamp(20px, 4vw, 48px); border-radius: ${RADIUS}; background: ${SHELF}; }
.oh--tone-shelf .oh__panel, .oh--tone-shelf .oh__card { background: var(--sf-paper, #fff); }
.oh__card { max-inline-size: 860px; padding: clamp(22px, 3.6vw, 44px); border: 1px solid ${LINE}; border-radius: ${RADIUS}; background: var(--sf-paper, #fff); }
.oh--reschedule .oh__card { max-inline-size: 600px; }
.oh__column { max-inline-size: 680px; }
.oh__head { display: flex; flex-direction: column; gap: 10px; min-inline-size: 0; }
.oh__panel .oh__head { align-items: center; }
.oh__eyebrow { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.oh__eyebrow::before { content: ""; inline-size: 8px; block-size: 8px; border-radius: 50%; background: currentColor; }
.oh__heading { font-size: clamp(26px, 3.2vw, 42px); line-height: 1.2; }
.oh__line { font-size: clamp(16px, 1.3vw, 18px); color: var(--sf-muted); max-inline-size: 34em; line-height: 1.7; }
.oh__disc { display: grid; place-items: center; inline-size: 76px; block-size: 76px; border-radius: 50%; background: ${TINT}; color: var(--sf-brand); }
.oh--rate .oh__disc { inline-size: 96px; block-size: 96px; }
.oh__actions { display: flex; flex-direction: column; gap: 10px; inline-size: 100%; }
.oh__btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-block-size: 52px; }
.oh__btn svg { flex: none; }
.oh__btn--wa { background: transparent; color: var(--sf-ink); border: 1px solid currentColor; }
.oh--reschedule .oh__btn--wa, .oh--rate .oh__btn--wa { background: var(--sf-brand); color: var(--sf-brand-ink); border-color: var(--sf-brand); }
.oh__note { font-size: 14px; color: var(--sf-muted); line-height: 1.6; }
.oh__items { display: grid; gap: 10px; margin: 0; padding: 0; list-style: none; min-inline-size: 0; }
.oh__item-text { display: flex; flex-direction: column; gap: 3px; flex: 1; min-inline-size: 0; }
.oh__item-title { font-weight: 700; overflow-wrap: anywhere; }
.oh__item-line { font-size: 15px; color: var(--sf-muted); line-height: 1.6; }
.oh__item-note { font-size: 13px; font-weight: 600; color: var(--sf-brand); }
.oh__row { display: flex; align-items: center; gap: 14px; min-inline-size: 0; color: inherit; text-decoration: none; }
.oh__marker { display: flex; align-items: center; gap: 10px; flex: none; }
.oh__mark { display: grid; place-items: center; inline-size: 46px; block-size: 46px; border-radius: 14px; background: ${TINT}; color: var(--sf-brand); }
/* Stages */
.oh--stages .oh__items { gap: 22px; }
.oh--stages .oh__row { align-items: flex-start; }
.oh--stages .oh__mark { inline-size: 40px; block-size: 40px; border-radius: 50%; background: var(--sf-brand); color: var(--sf-brand-ink); }
.oh--stages .oh__mark svg { inline-size: 20px; block-size: 20px; }
.oh__rule { display: none; flex: 1; block-size: 3px; border-radius: 999px; background: ${LINE}; }
/* Problems */
.oh--problems .oh__row { min-block-size: 76px; padding: 12px 16px; border: 1px solid ${LINE}; border-radius: calc(var(--sf-radius, 8px) + 8px); background: var(--sf-paper, #fff); }
a.oh__row:hover { border-color: var(--sf-brand); }
a.oh__row:focus-visible, .oh__btn:focus-visible { outline: 2px solid var(--sf-brand); outline-offset: 3px; }
.oh__chat { flex: none; display: inline-flex; color: var(--sf-brand); }
/* Returns */
.oh--returns .oh__items { gap: 0; }
.oh--returns .oh__row { align-items: flex-start; padding-block: 18px; border-block-end: 1px solid ${LINE}; }
.oh--returns .oh__item:first-child .oh__row { padding-block-start: 4px; }
.oh__num { display: grid; place-items: center; inline-size: 32px; block-size: 32px; border-radius: 50%; background: var(--sf-ink); color: var(--sf-paper, #fff); font-size: 14px; font-weight: 700; }
.oh__form { inline-size: 100%; min-inline-size: 0; padding: clamp(18px, 2.6vw, 28px); border-radius: ${RADIUS}; background: ${SHELF}; text-align: start; }
.oh--tone-shelf .oh__form { background: color-mix(in srgb, var(--sf-ink) 4%, var(--sf-paper, #fff)); }
/* Reschedule */
.oh__items-title { font-size: 14px; font-weight: 600; color: var(--sf-muted); }
.oh--reschedule .oh__items { gap: 8px; }
.oh--reschedule .oh__row { min-block-size: 60px; padding-block: 8px; padding-inline: 8px 16px; border-radius: 14px; background: ${SHELF}; }
.oh--tone-shelf.oh--reschedule .oh__row { background: color-mix(in srgb, var(--sf-ink) 4%, var(--sf-paper, #fff)); }
.oh--reschedule .oh__mark { inline-size: 42px; block-size: 42px; border-radius: 12px; background: var(--sf-paper, #fff); }
@media (min-width: 640px) {
  .oh--ask .oh__actions { max-inline-size: 420px; }
  .oh--stages .oh__actions, .oh--reschedule .oh__actions { flex-direction: row; flex-wrap: wrap; }
}
@media (min-width: 900px) {
  .oh--stages .oh__items { grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 18px; }
  .oh--stages .oh__row { flex-direction: column; align-items: stretch; gap: 14px; }
  .oh__rule { display: block; }
  .oh--stages .oh__card { max-inline-size: none; }
}
@media (prefers-reduced-motion: reduce) { .oh * { transition: none; } }`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function orderHelp(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("مساعدة في الطلب", "Order help"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [
          ["ask", "فين طلبي؟", "Where is my order?"], ["stages", "مراحل الطلب", "Order stages"],
          ["problems", "مشكلة في الطلب", "Order problem"], ["returns", "طلب استرجاع", "Return request"],
          ["reschedule", "تغيير موعد التوصيل", "Change the delivery time"], ["rate", "قيّم طلبك", "Rate your order"],
        ]),
        choice("tone", ["اللون", "Colour"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        TEXT("button", "زر صفحة طلباتي (فين طلبي، مراحل الطلب)", "My orders button (where is my order, stages)"),
        { id: "link", type: "url", label: bi("رابط صفحة الطلبات", "Orders page link"), default: "/profile/orders" },
        TEXT("button_2", "زر واتساب المتجر (يظهر إن كان للمتجر واتساب)", "Store WhatsApp button (shows if your store has WhatsApp)"),
        TEXT("message", "أول رسالة في واتساب", "First WhatsApp message"),
        TEXT("items_title", "عنوان صغير فوق المواعيد", "Small title over the windows"),
        TEXT("note", "سطر صغير في الآخر", "Small line at the end"),
        { id: "form", type: "form", label: bi("النموذج (من نماذج الموقع)", "Form (from your website forms)") },
      ],
      blocks: [
        {
          type: "item", name: bi("مرحلة أو سطر", "Stage or line"),
          settings: [
            choice("icon", ["الأيقونة", "Icon"], ICON_LABELS),
            TEXT("title", "العنوان", "Title"),
            TEXT("text", "سطر تحته", "Line under it"),
            TEXT("note", "ملاحظة صغيرة", "Small note"),
            TEXT("message", "أول رسالة في واتساب (مشكلة في الطلب)", "First WhatsApp message (order problem)"),
          ],
        },
      ],
      max_blocks: 8,
    },
  };
}
