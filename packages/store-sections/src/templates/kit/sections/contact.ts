/**
 * Contact (library section, ROADMAP F-146f): the store's own contact details,
 * read from the store (`shop.whatsapp_url`, `shop.phone`, `shop.email`,
 * `shop.social`), never typed into the section; a detail the store has not set
 * is left out. Only the address, opening hours and a map link are typed, by
 * the seller (empty until then). The contact form is one of the store's forms
 * (`{% store_element 'form' %}`, Website › Forms) through the `form` setting;
 * library presets hold the kind `contact`, which the dashboard binds to the
 * store's contact form. With nothing to draw the section draws nothing. The
 * contact page (`contact-page`) is separate.
 *
 * - `layout`: `classic` (a message card with WhatsApp and call buttons beside
 *   the details as rows, an optional photo and form), `form` (the head and
 *   ticked `item` lines beside the form; the details stand in for a missing
 *   form), `strip` (one rounded strip of equal cells), `big` (the details in
 *   very large tappable type), `bento` (a big brand WhatsApp tile and small
 *   tiles), `whatsapp` (a brand band with one big WhatsApp button) or
 *   `router` (option tiles from `item` blocks, each to the store's WhatsApp,
 *   phone, email or a link; an option with nowhere to go is skipped).
 * - `button` (WhatsApp) and `button_2` (call): buttons to the store's own
 *   WhatsApp and phone (classic, bento, whatsapp).
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const svg = (inner: string, size = 22) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = {
  whatsapp: svg(`<path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4 3v-3H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/>`),
  phone: svg(`<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1Z"/>`),
  email: svg(`<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>`),
  address: svg(`<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>`),
  hours: svg(`<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>`),
  link: svg(`<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>`),
};
const TICK = svg(`<path d="M5 12.5l4.5 4.5L19 7.5"/>`, 18);
const ARROW = `<span class="cn__arrow" aria-hidden="true">${svg(`<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>`, 20)}</span>`;

/** One detail: an icon, a fixed label and the value, a link when it has one. */
const channel = (kind: string, label: string, value: string, href?: string) => {
  const inner = `<span class="cn__icon">${ICON[kind as keyof typeof ICON]}</span><span class="cn__ch-text"><span class="cn__label">${label}</span><span class="cn__value">${value}</span></span>`;
  return href
    ? `<li class="cn__ch cn__ch--${kind}"><a class="cn__ch-link" href="${href}">${inner}${ARROW}</a></li>`
    : `<li class="cn__ch cn__ch--${kind}"><div class="cn__ch-link">${inner}</div></li>`;
};

const CHANNELS = `{%- if n_ch > 0 -%}<ul class="cn__channels" role="list">
{%- if shop.whatsapp_url != blank and s.layout != "bento" -%}${channel("whatsapp", tr("واتساب", "WhatsApp"), `{%- if shop.whatsapp_number != blank -%}<span dir="ltr">{{ shop.whatsapp_number }}</span>{%- else -%}${tr("راسلنا", "Message us")}{%- endif -%}`, "{{ shop.whatsapp_url }}")}{%- endif -%}
{%- if shop.phone != blank and shop.phone_url != blank -%}${channel("phone", tr("الهاتف", "Phone"), `<span dir="ltr">{{ shop.phone }}</span>`, "{{ shop.phone_url }}")}{%- endif -%}
{%- if shop.email != blank and shop.email_url != blank -%}${channel("email", tr("البريد الإلكتروني", "Email"), `<span dir="ltr">{{ shop.email }}</span>`, "{{ shop.email_url }}")}{%- endif -%}
{%- if s.address != blank -%}{%- if s.map_link != blank -%}${channel("address", tr("العنوان", "Address"), `<span data-setting="address">{{ s.address }}</span>`, "{{ s.map_link }}")}{%- else -%}${channel("address", tr("العنوان", "Address"), `<span data-setting="address">{{ s.address }}</span>`)}{%- endif -%}{%- endif -%}
{%- if s.hours != blank -%}${channel("hours", tr("مواعيد العمل", "Opening hours"), `<span data-setting="hours">{{ s.hours }}</span>`)}{%- endif -%}
</ul>{%- endif -%}`;

const SOCIAL = `{%- if has_social -%}<ul class="cn__social" aria-label="${tr("تابعنا", "Follow us")}">{%- for p in shop.social -%}<li><a href="{{ p.url }}" aria-label="{{ p.name }}">{%- if p.icon -%}{{ p.icon }}{%- else -%}{{ p.name }}{%- endif -%}</a></li>{%- endfor -%}</ul>{%- endif -%}`;

const HEAD = `{%- if has_head -%}<header class="cn__head">
{%- if s.eyebrow != blank -%}<p class="cn__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="cn__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="cn__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</header>{%- endif -%}`;

const WA_BTN = `{%- if has_wa_btn -%}<a class="button cn__btn cn__btn--wa" href="{{ shop.whatsapp_url }}">${ICON.whatsapp}<span data-setting="button">{{ s.button }}</span></a>{%- endif -%}`;
const CALL_BTN = `{%- if has_call_btn -%}<a class="button cn__btn cn__btn--call" href="{{ shop.phone_url }}">${ICON.phone}<span data-setting="button_2">{{ s.button_2 }}</span></a>{%- endif -%}`;
const BUTTONS = `{%- if has_wa_btn or has_call_btn -%}<div class="cn__actions">${WA_BTN}${CALL_BTN}</div>{%- endif -%}`;

const FORM = `{%- if s.form != blank -%}<div class="cn__form">{% store_element 'form', form: s.form, layout: 'stacked' %}</div>{%- endif -%}`;
const MEDIA = `{%- if s.image != blank -%}<div class="cn__media"><img data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 45vw, 100vw"></div>{%- endif -%}`;

/** `href` of item `f`: the store's own contact, or its typed link. */
const HREF = `{%- assign href = "" -%}{%- case f.contact -%}{%- when "whatsapp" -%}{%- assign href = shop.whatsapp_url -%}{%- when "phone" -%}{%- assign href = shop.phone_url -%}{%- when "email" -%}{%- assign href = shop.email_url -%}{%- else -%}{%- assign href = f.link -%}{%- endcase -%}`;
/** `d`: block `b` is an item that draws (a router option also needs somewhere to go). */
const DRAWN = `{%- assign d = false -%}{%- if b.type == "item" -%}{%- assign f = b.settings -%}${HREF}{%- if f.title != blank -%}{%- assign d = true -%}{%- endif -%}{%- if s.layout == "router" and href == blank -%}{%- assign d = false -%}{%- endif -%}{%- endif -%}`;

const POINTS = `{%- if n_items > 0 -%}<ul class="cn__points" role="list">{%- for b in section.blocks -%}${DRAWN}{%- if d -%}<li class="cn__point"${MO.item}>${TICK}<span data-setting="{{ b.id }}.title">{{ f.title }}</span></li>{%- endif -%}{%- endfor -%}</ul>{%- endif -%}`;
const OPTIONS = `{%- if n_items > 0 -%}<ul class="cn__options" role="list">{%- for b in section.blocks -%}${DRAWN}{%- if d -%}<li class="cn__option"${MO.item}><a class="cn__option-link" href="{{ href }}"><span class="cn__option-text"><span class="cn__option-title" data-setting="{{ b.id }}.title">{{ f.title }}</span>{%- if f.line != blank -%}<span class="cn__option-line" data-setting="{{ b.id }}.line">{{ f.line }}</span>{%- endif -%}</span>${ARROW}</a></li>{%- endif -%}{%- endfor -%}</ul>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_head = false -%}{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}{%- assign has_head = true -%}{%- endif -%}
{%- assign n_ch = 0 -%}
{%- if shop.whatsapp_url != blank -%}{%- assign n_ch = n_ch | plus: 1 -%}{%- endif -%}
{%- if shop.phone != blank and shop.phone_url != blank -%}{%- assign n_ch = n_ch | plus: 1 -%}{%- endif -%}
{%- if shop.email != blank and shop.email_url != blank -%}{%- assign n_ch = n_ch | plus: 1 -%}{%- endif -%}
{%- if s.address != blank -%}{%- assign n_ch = n_ch | plus: 1 -%}{%- endif -%}
{%- if s.hours != blank -%}{%- assign n_ch = n_ch | plus: 1 -%}{%- endif -%}
{%- assign has_social = false -%}{%- if s.show_social and shop.social.size > 0 -%}{%- assign has_social = true -%}{%- endif -%}
{%- assign has_wa_btn = false -%}{%- if s.button != blank and shop.whatsapp_url != blank -%}{%- assign has_wa_btn = true -%}{%- endif -%}
{%- assign has_call_btn = false -%}{%- if s.button_2 != blank and shop.phone_url != blank -%}{%- assign has_call_btn = true -%}{%- endif -%}
{%- assign n_items = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign n_items = n_items | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- assign has_form = false -%}{%- if s.form != blank -%}{%- if s.layout == "classic" or s.layout == "form" -%}{%- assign has_form = true -%}{%- endif -%}{%- endif -%}
{%- assign show = false -%}
{%- case s.layout -%}
{%- when "whatsapp" -%}{%- if has_head or has_wa_btn -%}{%- assign show = true -%}{%- endif -%}
{%- when "router" -%}{%- if n_items > 0 -%}{%- assign show = true -%}{%- endif -%}
{%- when "form" -%}{%- if has_form or n_ch > 0 -%}{%- assign show = true -%}{%- endif -%}
{%- else -%}{%- if n_ch > 0 or has_form or has_social -%}{%- assign show = true -%}{%- endif -%}
{%- endcase -%}
{%- assign show_ch = true -%}{%- if s.layout == "whatsapp" or s.layout == "router" -%}{%- assign show_ch = false -%}{%- endif -%}{%- if s.layout == "form" and has_form -%}{%- assign show_ch = false -%}{%- endif -%}
{%- if show -%}
<section class="cn cn--{{ s.layout }}{% if has_form %} cn--has-form{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("تواصل معنا", "Contact us")}">
<div class="wrap cn__wrap">
{%- case s.layout -%}
{%- when "form" -%}<div class="cn__copy">${HEAD}${POINTS}</div>{%- if has_form -%}${FORM}{%- else -%}<div class="cn__details">{%- endif -%}
{%- when "strip", "big" -%}${HEAD}
{%- when "bento" -%}${HEAD}<div class="cn__bento">{%- if shop.whatsapp_url != blank -%}<a class="cn__wa-tile" href="{{ shop.whatsapp_url }}"><span class="cn__icon cn__icon--big">${ICON.whatsapp}</span><span class="cn__label">${tr("واتساب", "WhatsApp")}</span>{%- if shop.whatsapp_number != blank -%}<span class="cn__wa-number" dir="ltr">{{ shop.whatsapp_number }}</span>{%- endif -%}{%- if s.button != blank -%}<span class="button cn__btn" data-setting="button">{{ s.button }}</span>{%- endif -%}</a>{%- endif -%}
{%- when "whatsapp" -%}<div class="cn__band"><div class="cn__copy">${HEAD}${WA_BTN}</div><span class="cn__art" aria-hidden="true">${svg(`<path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4 3v-3H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01"/>`, 96)}</span></div>
{%- when "router" -%}${HEAD}${OPTIONS}
{%- else -%}<div class="cn__card">${HEAD}${BUTTONS}</div><div class="cn__details">
{%- endcase -%}
{%- if show_ch -%}${CHANNELS}{%- if s.layout == "bento" -%}</div>{%- endif -%}${SOCIAL}{%- endif -%}
{%- case s.layout -%}
{%- when "form" -%}{%- unless has_form -%}</div>{%- endunless -%}
{%- when "strip", "big", "bento", "whatsapp", "router" -%}
{%- else -%}${MEDIA}</div>${FORM}
{%- endcase -%}
</div>
</section>
{%- endif -%}`;

const LINE = "color-mix(in srgb, var(--sf-ink) 14%, transparent)";
const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const RADIUS = "calc(var(--sf-radius, 8px) + 12px)";

const CSS = `${BASE_CSS}
.cn { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.cn *, .cn *::before, .cn *::after { box-sizing: border-box; }
.cn__wrap { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(20px, 3vw, 40px); align-items: start; }
.cn__head { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; min-inline-size: 0; }
.cn__eyebrow { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.cn__eyebrow::before { content: ""; inline-size: 8px; block-size: 8px; border-radius: 50%; background: currentColor; }
.cn__heading { font-size: clamp(28px, 3.4vw, 48px); line-height: 1.2; }
.cn__line { font-size: clamp(16px, 1.3vw, 18px); color: var(--sf-muted); max-inline-size: 34em; line-height: 1.7; }
.cn__copy, .cn__card, .cn__details { display: flex; flex-direction: column; align-items: flex-start; gap: 18px; min-inline-size: 0; }
.cn__details { align-items: stretch; }
.cn__actions { display: flex; flex-wrap: wrap; gap: 10px; }
.cn__btn { display: inline-flex; align-items: center; gap: 8px; }
.cn__btn svg { flex: none; inline-size: 20px; block-size: 20px; }
.cn__btn--call { background: transparent; color: var(--sf-ink); border: 1px solid currentColor; }
.cn__channels { display: grid; grid-template-columns: minmax(0, 1fr); margin: 0; padding: 0; list-style: none; min-inline-size: 0; }
.cn__ch { min-inline-size: 0; }
.cn__ch-link { display: flex; align-items: center; gap: 14px; block-size: 100%; padding-block: 14px; color: inherit; text-decoration: none; }
a.cn__ch-link:hover .cn__value { color: var(--sf-brand); }
a.cn__ch-link:focus-visible, .cn__option-link:focus-visible, .cn__wa-tile:focus-visible { outline: 2px solid var(--sf-brand); outline-offset: 3px; }
.cn__icon { flex: none; display: grid; place-items: center; inline-size: 46px; block-size: 46px; border-radius: 14px; background: color-mix(in srgb, var(--sf-brand) 14%, var(--sf-paper, #fff)); color: var(--sf-brand); }
.cn__ch-text { display: flex; flex-direction: column; gap: 2px; flex: 1; min-inline-size: 0; }
.cn__label { font-size: 13px; color: var(--sf-muted); }
.cn__value { font-weight: 600; overflow-wrap: anywhere; }
.cn__arrow { flex: none; display: inline-flex; color: var(--sf-muted); }
[dir="rtl"] .cn__arrow svg { transform: scaleX(-1); }
.cn__social { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; list-style: none; }
.cn__social a { display: inline-grid; place-items: center; min-block-size: 44px; min-inline-size: 44px; padding-inline: 12px; border: 1px solid ${LINE}; border-radius: 999px; text-decoration: none; font-size: 14px; }
.cn__social svg { inline-size: 20px; block-size: 20px; }
.cn__social a:hover { background: var(--sf-brand); color: var(--sf-brand-ink); border-color: var(--sf-brand); }
.cn__form { inline-size: 100%; min-inline-size: 0; padding: clamp(18px, 2.6vw, 32px); border: 1px solid ${LINE}; border-radius: ${RADIUS}; background: var(--sf-paper, #fff); text-align: start; }
.cn__media { overflow: hidden; border-radius: ${RADIUS}; aspect-ratio: 16 / 10; background: ${SHELF}; }
.cn__media img { inline-size: 100%; block-size: 100%; object-fit: cover; }
/* Classic */
.cn__card { padding: clamp(24px, 3vw, 40px); border-radius: ${RADIUS}; background: ${SHELF}; }
.cn--classic .cn__channels { gap: 10px; }
.cn--classic .cn__ch-link { padding: 12px 14px; border: 1px solid ${LINE}; border-radius: calc(var(--sf-radius, 8px) + 6px); }
.cn--classic .cn__form { grid-column: 1 / -1; }
/* Form */
.cn--form .cn__form { background: ${SHELF}; border-color: transparent; }
.cn__points { display: grid; gap: 12px; margin: 0; padding: 0; list-style: none; }
.cn__point { display: flex; align-items: center; gap: 10px; font-weight: 600; }
.cn__point svg { flex: none; color: var(--sf-brand); }
.cn--form .cn__channels { gap: 0; border-block-start: 1px solid ${LINE}; }
.cn--form .cn__ch, .cn--big .cn__ch { border-block-end: 1px solid ${LINE}; }
/* Strip */
.cn--strip .cn__channels { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; overflow: hidden; border: 1px solid ${LINE}; border-radius: ${RADIUS}; background: ${LINE}; }
.cn--strip .cn__ch { background: var(--sf-paper, #fff); }
.cn--strip .cn__ch-link { flex-direction: column; align-items: flex-start; gap: 10px; padding: clamp(16px, 2vw, 24px); }
.cn--strip .cn__arrow { display: none; }
/* Big type */
.cn--big .cn__channels { border-block-start: 1px solid ${LINE}; }
.cn--big .cn__icon { display: none; }
.cn--big .cn__ch-link { padding-block: clamp(16px, 2.2vw, 28px); }
.cn--big .cn__value { font-family: var(--sf-font-heading); font-size: clamp(26px, 5vw, 64px); font-weight: 700; line-height: 1.15; }
.cn--big .cn__label { font-size: 14px; }
/* Bento */
.cn__bento { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
.cn__wa-tile { display: flex; flex-direction: column; align-items: flex-start; justify-content: flex-end; gap: 10px; min-block-size: 240px; padding: clamp(24px, 3vw, 40px); border-radius: ${RADIUS}; background: var(--sf-brand); color: var(--sf-brand-ink); text-decoration: none; }
.cn__wa-tile .cn__label { color: inherit; opacity: 0.85; font-size: 15px; }
.cn__wa-number { font-family: var(--sf-font-heading); font-size: clamp(26px, 3.6vw, 44px); font-weight: 700; }
.cn__wa-tile .cn__btn { margin-block-start: 8px; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.cn__icon--big { inline-size: 64px; block-size: 64px; border-radius: 50%; margin-block-end: auto; background: color-mix(in srgb, var(--sf-brand-ink) 18%, transparent); color: inherit; }
.cn__icon--big svg { inline-size: 32px; block-size: 32px; }
.cn--bento .cn__channels { gap: 14px; }
.cn--bento .cn__ch-link { padding: 18px; border-radius: ${RADIUS}; background: ${SHELF}; }
/* WhatsApp band */
.cn__band { display: grid; grid-template-columns: minmax(0, 1fr); align-items: center; gap: 24px; padding: clamp(28px, 4.4vw, 64px); border-radius: calc(var(--sf-radius, 8px) + 18px); background: var(--sf-brand); color: var(--sf-brand-ink); }
.cn__band .cn__heading, .cn__band .cn__eyebrow { color: inherit; }
.cn__band .cn__line { color: inherit; opacity: 0.88; }
.cn__band .cn__btn { min-block-size: 56px; padding-inline: 28px; font-size: 17px; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.cn__art { display: none; justify-self: center; opacity: 0.9; }
/* Router */
.cn__options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; }
.cn__option-link { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; block-size: 100%; min-block-size: 132px; padding: clamp(16px, 2.4vw, 28px); border: 1px solid ${LINE}; border-radius: ${RADIUS}; background: ${SHELF}; color: inherit; text-decoration: none; }
.cn__option-link:hover { border-color: var(--sf-brand); }
.cn__option-text { display: flex; flex-direction: column; gap: 4px; min-inline-size: 0; }
.cn__option-title { font-family: var(--sf-font-heading); font-size: clamp(17px, 1.6vw, 22px); font-weight: 700; overflow-wrap: anywhere; }
.cn__option-line { font-size: 14px; color: var(--sf-muted); }
@media (min-width: 760px) {
  .cn--strip .cn__channels { grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
  .cn--bento .cn__bento { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); align-items: stretch; }
  .cn--bento .cn__channels { align-content: start; }
  .cn__band { grid-template-columns: minmax(0, 1fr) auto; }
  .cn__art { display: block; }
}
@media (min-width: 900px) {
  .cn--classic .cn__wrap { grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); gap: clamp(24px, 4vw, 56px); }
  .cn--form .cn__wrap { grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: clamp(24px, 4vw, 56px); align-items: center; }
}
@media (prefers-reduced-motion: reduce) { .cn * { transition: none; } }`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

/** The section's own address, else the store's (Store settings › General). */
const withStoreAddress = (markup: string) => `{%- assign address = section.settings.address | default: shop.address -%}\n${markup.replaceAll("s.address", "address")}`;

/** `storeAddress: false` keeps Classic's captured v11 source byte for byte (CLAUDE.md rule 12). */
export function contact({ storeAddress = true }: { storeAddress?: boolean } = {}): KitSection {
  return {
    markup: storeAddress ? withStoreAddress(MARKUP) : MARKUP,
    css: CSS,
    schema: {
      name: bi("تواصل معنا", "Contact"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [
          ["classic", "بطاقة وبيانات التواصل", "Card and contact details"], ["form", "نموذج التواصل", "Contact form"],
          ["strip", "شريط", "Strip"], ["big", "خط كبير", "Big type"], ["bento", "مربعات", "Tiles"],
          ["whatsapp", "شريط واتساب", "WhatsApp band"], ["router", "اختيارات", "Options"],
        ]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        TEXT("button", "زر واتساب المتجر (يظهر إن كان للمتجر واتساب)", "Store WhatsApp button (shows if your store has WhatsApp)"),
        TEXT("button_2", "زر الاتصال بهاتف المتجر", "Store phone button"),
        TEXT("address", "العنوان (اكتبه إن كان لك مكان يزوره العملاء)", "Address (if customers can visit you)"),
        { id: "map_link", type: "url", label: bi("رابط الخريطة للعنوان", "Map link for the address") },
        TEXT("hours", "مواعيد العمل", "Opening hours"),
        { id: "show_social", type: "checkbox", label: bi("إظهار روابط التواصل الاجتماعي", "Show social links"), default: true },
        { id: "form", type: "form", label: bi("النموذج (من نماذج الموقع)", "Form (from your website forms)") },
        { id: "image", type: "image_picker", label: bi("الصورة (بطاقة وبيانات التواصل)", "Image (card and contact details)") },
        TEXT("image_alt", "وصف الصورة", "Image description"),
      ],
      blocks: [
        {
          type: "item", name: bi("سطر أو اختيار", "Line or option"),
          settings: [
            TEXT("title", "النص", "Text"),
            TEXT("line", "سطر تحته (اختيارات)", "Line under it (options)"),
            choice("contact", ["يفتح (اختيارات)", "Opens (options)"], [["whatsapp", "واتساب المتجر", "The store's WhatsApp"], ["phone", "الاتصال بهاتف المتجر", "A call to the store's phone"], ["email", "بريد المتجر", "The store's email"], ["link", "الرابط المكتوب", "The link below"]]),
            { id: "link", type: "url", label: bi("الرابط", "Link"), default: "/contact" },
          ],
        },
      ],
      max_blocks: 8,
    },
  };
}
