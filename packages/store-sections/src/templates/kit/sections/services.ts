/**
 * Services: what the store does besides selling, one `item` block each
 * (icon, title, line, a value such as a price or a time, and where it leads),
 * under an optional heading. Every name, price, time and area is text the
 * seller types; contact items link to the store's own WhatsApp, phone or
 * email (`shop.*_url`), never to a number written in the section. An item
 * with nothing to show is skipped; with none left the section draws nothing.
 *
 * - `layout`: `cards` (ruled cells: an icon disc, name, line, value and an
 *   arrow), `menu` (a price list: `group` blocks start a column of ruled rows,
 *   name then value), `plans` (cards with a value, a ticked list from the
 *   line's lines and a button; `highlight` lifts one), `areas` (two columns of
 *   names, each with a dot and its status in words, `highlight` = available),
 *   `steps` (numbered steps with a value chip) or `channels` (large tiles for
 *   the store's WhatsApp, phone and email, showing its own number; a channel
 *   the store has not set is skipped).
 * - `contact` of an item: `link` (its `link`), `whatsapp`, `phone`, `email`.
 * - `columns` (2–4), `tone` (`page`, `shelf`), `align` (`start`, `center`).
 *   `button` + `contact`/`link`: one link under the items. `item_button`: the
 *   plans' button text.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const svg = (inner: string) =>
  `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

/** [value, svg, ar, en]: the icons an item can pick. */
export const SERVICE_ICONS: [string, string, string, string][] = [
  ["tool", svg(`<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L4 16.8 7.2 20l5.3-5.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4 2.6-2.6Z"/>`), "أدوات", "Tools"],
  ["box", svg(`<path d="M4 8l8-4 8 4v8l-8 4-8-4V8Z"/><path d="M4 8l8 4 8-4"/><path d="M12 12v8"/>`), "صندوق", "Box"],
  ["home", svg(`<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-6h4v6"/>`), "منزل", "Home"],
  ["chat", svg(`<path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4 3v-3H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/>`), "محادثة", "Chat"],
  ["phone", svg(`<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1Z"/>`), "هاتف", "Phone"],
  ["mail", svg(`<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>`), "بريد", "Email"],
  ["shield", svg(`<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3Z"/><path d="M9 12l2 2 4-4"/>`), "درع", "Shield"],
  ["refresh", svg(`<path d="M20 6v5h-5"/><path d="M4 18v-5h5"/><path d="M6.3 9A7 7 0 0 1 19 11"/><path d="M17.7 15A7 7 0 0 1 5 13"/>`), "تبديل", "Exchange"],
  ["clock", svg(`<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>`), "ساعة", "Clock"],
  ["ruler", svg(`<path d="M3 17L17 3l4 4L7 21l-4-4Z"/><path d="M7 13l2 2"/><path d="M10 10l2 2"/><path d="M13 7l2 2"/>`), "مقاسات", "Measure"],
  ["sparkle", svg(`<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Z"/>`), "لمعة", "Sparkle"],
  ["check", svg(`<path d="M5 12.5l4.5 4.5L19 7.5"/>`), "علامة صح", "Tick"],
];
const ICON_OF = (field: string) =>
  `{%- case ${field} -%}${SERVICE_ICONS.map(([value, icon]) => `{%- when "${value}" -%}${icon}`).join("")}{%- else -%}${SERVICE_ICONS[0]![1]}{%- endcase -%}`;

const TICK = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const ARROW = `<svg class="sv__arrow" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>`;

/** `href`: where an item (`f`) leads: the store's own contact link, or its typed link. */
const HREF = `{%- assign href = "" -%}{%- case f.contact -%}{%- when "whatsapp" -%}{%- assign href = shop.whatsapp_url -%}{%- when "phone" -%}{%- assign href = shop.phone_url -%}{%- when "email" -%}{%- assign href = shop.email_url -%}{%- else -%}{%- assign href = f.link -%}{%- endcase -%}`;

/** `d`: block `b` is an item that draws (a channel also needs a link). */
const DRAWN = `{%- assign d = false -%}{%- if b.type == "item" -%}{%- assign f = b.settings -%}${HREF}{%- if f.title != blank or f.line != blank -%}{%- assign d = true -%}{%- endif -%}{%- if s.layout == "channels" and href == blank -%}{%- assign d = false -%}{%- endif -%}{%- if s.layout == "menu" and f.title == blank -%}{%- assign d = false -%}{%- endif -%}{%- endif -%}`;

const TITLE = (cls: string) =>
  `{%- if f.title != blank -%}<h3 class="${cls}" data-setting="{{ b.id }}.title">{%- if href != blank -%}<a class="sv__link" href="{{ href }}">{{ f.title }}</a>{%- else -%}{{ f.title }}{%- endif -%}</h3>{%- endif -%}`;
const LINE = `{%- if f.line != blank -%}<p class="sv__line" data-setting="{{ b.id }}.line">{{ f.line }}</p>{%- endif -%}`;
const VALUE = (cls: string) => `{%- if f.value != blank -%}<span class="${cls}" data-setting="{{ b.id }}.value">{{ f.value }}</span>{%- endif -%}`;

const CARD = `<li class="sv__item"${MO.item}><span class="sv__icon">${ICON_OF("f.icon")}</span><div class="sv__text">${TITLE("sv__title")}${LINE}</div>
{%- if f.value != blank or href != blank -%}<div class="sv__foot">${VALUE("sv__value")}{%- if href != blank -%}${ARROW}{%- endif -%}</div>{%- endif -%}</li>`;

const PLAN = `<li class="sv__item sv__plan{% if f.highlight %} sv__plan--on{% endif %}">
{%- if f.badge != blank -%}<span class="sv__badge" data-setting="{{ b.id }}.badge">{{ f.badge }}</span>{%- endif -%}
{%- if f.title != blank -%}<h3 class="sv__title" data-setting="{{ b.id }}.title">{{ f.title }}</h3>{%- endif -%}
${VALUE("sv__price")}
{%- if f.line != blank -%}{%- assign perks = f.line | newline_to_br | split: "<br />" -%}<ul class="sv__perks" data-setting="{{ b.id }}.line">{%- for p in perks -%}{%- assign t = p | strip -%}{%- if t != blank -%}<li>${TICK}<span>{{ t }}</span></li>{%- endif -%}{%- endfor -%}</ul>{%- endif -%}
{%- if href != blank and s.item_button != blank -%}<a class="button sv__plan-btn" href="{{ href }}" data-setting="item_button">{{ s.item_button }}</a>{%- endif -%}</li>`;

const AREA = `<li class="sv__item sv__area{% if f.highlight %} sv__area--on{% endif %}"><span class="sv__dot" aria-hidden="true"></span>${TITLE("sv__title")}${VALUE("sv__status")}</li>`;

const STEP = `<li class="sv__item sv__step"><span class="sv__num" aria-hidden="true"></span><div class="sv__text">${TITLE("sv__title")}${LINE}${VALUE("sv__chip")}</div></li>`;

const CHANNEL = `{%- assign detail = "" -%}{%- case f.contact -%}{%- when "whatsapp" -%}{%- assign detail = shop.whatsapp_number -%}{%- when "phone" -%}{%- assign detail = shop.phone -%}{%- when "email" -%}{%- assign detail = shop.email -%}{%- endcase -%}
<li class="sv__item sv__channel"><span class="sv__icon">${ICON_OF("f.icon")}</span><div class="sv__text">${TITLE("sv__title")}
{%- if detail != blank -%}<p class="sv__detail" dir="ltr">{{ detail }}</p>{%- else -%}${VALUE("sv__detail")}{%- endif -%}${LINE}</div>${ARROW}</li>`;

const ITEMS = `{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- case s.layout -%}{%- when "plans" -%}${PLAN}{%- when "areas" -%}${AREA}{%- when "steps" -%}${STEP}{%- when "channels" -%}${CHANNEL}{%- else -%}${CARD}{%- endcase -%}{%- endif -%}{%- endfor -%}`;

/** The price menu: a `group` block opens a column; rows before any group get a column with no heading. */
const MENU = `<div class="sv__menu">{%- assign open = false -%}{%- for b in section.blocks -%}
{%- if b.type == "group" and b.settings.title != blank -%}{%- if open -%}</ul></div>{%- endif -%}<div class="sv__group"><h3 class="sv__group-title" data-setting="{{ b.id }}.title">{{ b.settings.title }}</h3><ul class="sv__rows" role="list">{%- assign open = true -%}
{%- else -%}${DRAWN}{%- if d -%}{%- unless open -%}<div class="sv__group"><ul class="sv__rows" role="list">{%- assign open = true -%}{%- endunless -%}<li class="sv__row"${MO.item}>${TITLE("sv__title")}${VALUE("sv__value")}</li>{%- endif -%}{%- endif -%}
{%- endfor -%}{%- if open -%}</ul></div>{%- endif -%}</div>`;

const MORE = `{%- if has_btn -%}<p class="sv__more"><a class="sv__btn" href="{{ more_href }}" data-setting="button">{{ s.button }}${ARROW}</a></p>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
{%- assign more_href = "" -%}{%- case s.contact -%}{%- when "whatsapp" -%}{%- assign more_href = shop.whatsapp_url -%}{%- when "phone" -%}{%- assign more_href = shop.phone_url -%}{%- else -%}{%- assign more_href = s.link -%}{%- endcase -%}
{%- assign has_btn = false -%}{%- if s.button != blank and more_href != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign has_head = false -%}{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}{%- assign has_head = true -%}{%- endif -%}
<section class="sv sv--{{ s.layout }} sv--c{{ s.columns }} sv--tone-{{ s.tone }} sv--align-{{ s.align }}" dir="{{ shop.dir }}" aria-label="${tr("الخدمات", "Services")}">
<div class="wrap sv__wrap">
{%- if has_head or s.layout == "areas" and has_btn -%}<header class="sv__head">
{%- if s.eyebrow != blank -%}<p class="sv__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="sv__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="sv__intro" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.layout == "areas" -%}${MORE}{%- endif -%}</header>{%- endif -%}
{%- if s.layout == "menu" -%}${MENU}{%- else -%}<ul class="sv__list" role="list">${ITEMS}</ul>{%- endif -%}
{%- if s.layout != "areas" -%}${MORE}{%- endif -%}
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const LINE_C = "color-mix(in srgb, var(--sf-ink) 12%, transparent)";
const RADIUS = "calc(var(--sf-radius, 8px) + 10px)";

const CSS = `${BASE_CSS}
.sv { --sv-bg: ${PAPER}; --sv-card: ${SHELF}; --sv-line: ${LINE_C}; box-sizing: border-box; background: var(--sv-bg); color: var(--sf-ink); }
.sv *, .sv *::before, .sv *::after { box-sizing: border-box; }
.sv--tone-shelf { --sv-bg: ${SHELF}; --sv-card: ${PAPER}; }
.sv__wrap { display: grid; gap: clamp(24px, 3vw, 44px); counter-reset: sv; }
.sv__head { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; max-inline-size: 44rem; }
.sv--align-center .sv__head { align-items: center; margin-inline: auto; text-align: center; }
.sv__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.sv__intro { color: var(--sf-muted); max-inline-size: 36em; }
.sv__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; padding: 0; list-style: none; }
.sv__item { position: relative; display: flex; flex-direction: column; gap: 10px; min-inline-size: 0; counter-increment: sv; }
.sv__text { display: flex; flex-direction: column; gap: 6px; min-inline-size: 0; }
.sv__title { font-size: clamp(16px, 1.4vw, 20px); color: inherit; }
.sv__line { font-size: 15px; line-height: 1.6; color: var(--sf-muted); }
.sv__link { text-decoration: none; }
.sv__link::after { content: ""; position: absolute; inset: 0; }
.sv__item:focus-within { outline: 3px solid var(--sf-ink); outline-offset: 2px; }
.sv__link:focus-visible { outline: none; }
.sv__icon { flex: none; display: grid; place-items: center; inline-size: 50px; block-size: 50px; border-radius: 50%; background: var(--sf-brand); color: var(--sf-brand-ink); }
.sv__arrow { flex: none; color: var(--sf-brand); transition: transform 0.2s ease; }
.sv[dir="rtl"] .sv__arrow { transform: scaleX(-1); }
.sv__more { display: flex; }
.sv--align-center .sv__more { justify-content: center; }
.sv__btn { display: inline-flex; align-items: center; gap: 8px; min-block-size: 44px; font-weight: 600; text-decoration: underline; text-underline-offset: 0.25em; }
/* Cards: ruled cells */
.sv--cards .sv__list { gap: 1px; overflow: hidden; border: 1px solid var(--sv-line); border-radius: ${RADIUS}; background: var(--sv-line); }
.sv--cards .sv__item { padding: clamp(16px, 2.4vw, 28px); background: var(--sv-bg); transition: background-color 0.2s ease; }
.sv--cards .sv__item:hover { background: var(--sv-card); }
.sv--cards .sv__text { flex: 1; }
.sv__foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-block-start: 14px; border-block-start: 1px solid var(--sv-line); }
.sv__value { font-weight: 600; }
.sv__item:hover .sv__arrow { transform: translateX(4px); }
.sv[dir="rtl"] .sv__item:hover .sv__arrow { transform: scaleX(-1) translateX(4px); }
/* Menu: a price list */
.sv__menu { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(28px, 3vw, 40px) clamp(32px, 5vw, 72px); padding-block-start: clamp(16px, 2vw, 24px); border-block-start: 3px solid var(--sf-ink); }
.sv__group { display: grid; gap: 6px; align-content: start; }
.sv__group-title { font-size: 14px; font-weight: 600; color: var(--sf-muted); font-family: inherit; }
.sv__rows { margin: 0; padding: 0; list-style: none; }
.sv__row { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; padding-block: 14px; border-block-end: 1px solid var(--sv-line); }
.sv__row .sv__title { font-size: 17px; font-weight: 500; font-family: inherit; }
.sv__row .sv__value { flex: none; font-variant-numeric: tabular-nums; }
/* Plans */
.sv--plans .sv__list { grid-template-columns: minmax(0, 1fr); gap: 16px; align-items: stretch; }
.sv__plan { gap: 14px; padding: clamp(22px, 2.6vw, 32px); border: 1px solid var(--sv-line); border-radius: ${RADIUS}; background: var(--sv-bg); }
.sv__plan--on { order: -1; border-color: var(--sf-brand); background: var(--sf-brand); color: var(--sf-brand-ink); }
.sv__plan--on .sv__title { color: inherit; }
.sv__badge { align-self: flex-start; padding: 4px 12px; border-radius: 999px; background: color-mix(in srgb, var(--sf-brand) 12%, transparent); color: var(--sf-brand); font-size: 13px; font-weight: 600; }
.sv__plan--on .sv__badge { background: var(--sf-brand-ink); color: var(--sf-brand); }
.sv__price { font-family: var(--sf-font-heading); font-size: clamp(28px, 3vw, 42px); font-weight: 700; line-height: 1.1; }
.sv__perks { display: grid; gap: 10px; flex: 1; margin: 0; padding: 0; list-style: none; font-size: 15px; }
.sv__perks li { display: flex; align-items: flex-start; gap: 10px; }
.sv__perks svg { flex: none; margin-block-start: 4px; color: var(--sf-brand); }
.sv__plan--on .sv__perks svg { color: inherit; }
.sv__plan-btn { margin-block-start: 6px; }
.sv__plan--on .sv__plan-btn { background: ${PAPER}; color: var(--sf-ink); }
/* Areas: names with a dot and their status in words */
.sv--areas .sv__list { gap: 0 clamp(16px, 3vw, 40px); }
.sv__area { flex-direction: row; align-items: center; gap: 10px; padding-block: 14px; border-block-end: 1px solid var(--sv-line); }
.sv__area .sv__title { flex: 1; font-size: 16px; font-weight: 500; font-family: inherit; }
.sv__dot { flex: none; inline-size: 10px; block-size: 10px; border: 2px solid var(--sf-brand); border-radius: 50%; }
.sv__area--on .sv__dot { background: var(--sf-brand); }
.sv__status { font-size: 13px; color: var(--sf-muted); }
/* Steps */
.sv--steps .sv__list { grid-template-columns: minmax(0, 1fr); gap: 24px; }
.sv__step { flex-direction: row; align-items: flex-start; gap: 16px; }
.sv__num { flex: none; display: grid; place-items: center; inline-size: 44px; block-size: 44px; border-radius: 50%; background: var(--sf-brand); color: var(--sf-brand-ink); font-weight: 700; }
.sv__num::before { content: counter(sv); }
.sv[dir="rtl"] .sv__num::before { content: counter(sv, arabic-indic); }
.sv__chip { align-self: flex-start; margin-block-start: 4px; padding: 4px 12px; border-radius: 999px; background: var(--sv-card); font-size: 13px; font-weight: 600; }
/* Channels: large tiles */
.sv--channels .sv__list { grid-template-columns: minmax(0, 1fr); gap: 12px; }
.sv__channel { flex-direction: row; align-items: center; gap: 16px; padding: clamp(20px, 2.6vw, 32px); border-radius: ${RADIUS}; background: var(--sv-card); }
.sv__channel:first-child { background: var(--sf-brand); color: var(--sf-brand-ink); }
.sv__channel:first-child .sv__icon { background: var(--sf-brand-ink); color: var(--sf-brand); }
.sv__channel:first-child .sv__title, .sv__channel:first-child .sv__arrow { color: inherit; }
.sv__channel:first-child .sv__line { color: inherit; opacity: 0.85; }
.sv__channel .sv__text { flex: 1; }
.sv__detail { font-size: clamp(17px, 1.6vw, 22px); font-weight: 600; text-align: start; }
@media (min-width: 700px) {
  .sv--cards .sv__list, .sv--channels .sv__list, .sv--plans .sv__list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sv__menu { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sv--steps .sv__list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sv__channel { flex-direction: column; align-items: flex-start; min-block-size: 240px; }
  .sv__channel .sv__arrow { align-self: flex-end; }
}
@media (min-width: 900px) {
  .sv--areas .sv__wrap { grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr); align-items: start; gap: clamp(32px, 5vw, 80px); }
  .sv--plans .sv__plan--on { order: 0; transform: translateY(-10px); }
}
@media (min-width: 1024px) {
  .sv--c3:not(.sv--areas) .sv__list { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .sv--c4:not(.sv--areas):not(.sv--plans) .sv__list { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .sv--c4.sv--plans .sv__list { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .sv--steps.sv--c3 .sv__step, .sv--steps.sv--c4 .sv__step { flex-direction: column; }
}
@media (prefers-reduced-motion: reduce) {
  .sv__arrow, .sv--cards .sv__item { transition: none; }
  .sv--plans .sv__plan--on { transform: none; }
}`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function services(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("الخدمات", "Services"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [
          ["cards", "خانات بخطوط رفيعة", "Ruled cards"], ["menu", "قائمة أسعار", "Price list"], ["plans", "باقات", "Plans"],
          ["areas", "مناطق الخدمة", "Service areas"], ["steps", "خطوات مرقمة", "Numbered steps"], ["channels", "طرق التواصل", "Contact channels"],
        ]),
        { id: "columns", type: "range", label: bi("عدد الأعمدة على الشاشة الكبيرة", "Columns on large screens"), min: 2, max: 4, step: 1, default: 4 },
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        choice("align", ["مكان العنوان", "Heading position"], [["start", "في البداية", "Start"], ["center", "في المنتصف", "Centre"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        TEXT("button", "نص الرابط تحت الخدمات", "Link text under the services"),
        choice("contact", ["الرابط يفتح", "The link opens"], [["link", "الرابط المكتوب", "The link below"], ["whatsapp", "واتساب المتجر", "The store's WhatsApp"], ["phone", "الاتصال بهاتف المتجر", "A call to the store's phone"]]),
        { id: "link", type: "url", label: bi("الرابط", "Link"), default: "/contact" },
        TEXT("item_button", "نص زر الباقة", "Plan button text"),
      ],
      blocks: [
        {
          type: "item", name: bi("خدمة", "Service"),
          settings: [
            { id: "icon", type: "select", label: bi("الأيقونة", "Icon"), default: "tool", options: SERVICE_ICONS.map(([value, , ar, en]) => ({ value, label: bi(ar, en) })) },
            TEXT("title", "الاسم", "Name"),
            { id: "line", type: "textarea", label: bi("الوصف (في الباقات: ميزة في كل سطر)", "Description (plans: one perk per line)"), default: bi("", "") },
            TEXT("value", "السعر أو المدة أو الحالة (تكتبه أنت)", "Price, time or status (you write it)"),
            choice("contact", ["يفتح", "Opens"], [["link", "الرابط المكتوب", "The link below"], ["whatsapp", "واتساب المتجر", "The store's WhatsApp"], ["phone", "الاتصال بهاتف المتجر", "A call to the store's phone"], ["email", "بريد المتجر", "The store's email"]]),
            { id: "link", type: "url", label: bi("الرابط", "Link") },
            { id: "highlight", type: "checkbox", label: bi("مميزة (الباقات: بلون المتجر، المناطق: متاحة)", "Highlighted (plans: brand colour; areas: available)"), default: false },
            TEXT("badge", "شارة فوق الباقة (اكتب ما هو صحيح فقط)", "Badge on a plan (only what is true)"),
          ],
        },
        {
          type: "group", name: bi("مجموعة في قائمة الأسعار", "Price list group"),
          settings: [TEXT("title", "اسم المجموعة", "Group name")],
        },
      ],
      max_blocks: 24,
    },
  };
}
