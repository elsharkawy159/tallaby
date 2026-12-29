/**
 * Contact page: a title and the store's own contact details beside the store's
 * contact form, drawn by the platform (`{% store_element 'form' %}`), never by
 * markup. The `form` setting holds the form kind `contact`; a theme sets it
 * (`section("contact", file, { form: "contact" })`), `templateFormNeeds`
 * reports it and `prepareTemplateForStore` swaps it for the store's form id.
 * Without a usable form the form column is hidden; with no details either (no
 * phone, email, WhatsApp, address or hours) its column is too, and a page
 * with neither draws nothing.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { bi, tr } from "../snippets/i18n";
import { HEAD_FLAG, headSettings, pageCss, pageHead } from "../snippets/page-parts";

const SETTINGS = [
  ...headSettings(["تواصل معنا", "Contact us"], ["اكتب لنا وسنرد عليك.", "Write to us and we will reply."]),
  { id: "address", type: "text", label: bi("العنوان", "Address"), default: bi("", "") },
  { id: "hours", type: "text", label: bi("مواعيد العمل", "Opening hours"), default: bi("", "") },
  { id: "form", type: "form", label: bi("نموذج التواصل", "Contact form") },
];

const DETAIL = (cls: string, label: string, value: string, setting?: string) => `<div class="ct__row ${cls}"><dt class="ct__label">${label}</dt><dd class="ct__value"${setting ? ` data-setting="${setting}"` : ""}>${value}</dd></div>`;

const MARKUP = `{%- assign s = section.settings -%}{%- assign address = s.address | default: shop.address -%}
${HEAD_FLAG}
{%- assign has_form = false -%}{%- if s.form != blank -%}{%- assign has_form = true -%}{%- endif -%}
{%- assign has_details = false -%}{%- if shop.phone != blank or shop.email != blank or shop.whatsapp_url != blank or address != blank or s.hours != blank -%}{%- assign has_details = true -%}{%- endif -%}
{%- if has_head or has_form or has_details -%}
<section class="ct" dir="{{ shop.dir }}" aria-label="${tr("تواصل معنا", "Contact us")}">
<div class="wrap ct__inner">
<div class="ct__side">
${pageHead("ct")}
{%- if has_details -%}<dl class="ct__details">
{%- if shop.phone != blank and shop.phone_url != blank -%}${DETAIL("ct__row--phone", tr("الهاتف", "Phone"), `<a href="{{ shop.phone_url }}" dir="ltr">{{ shop.phone }}</a>`)}{%- endif -%}
{%- if shop.whatsapp_url != blank -%}${DETAIL("ct__row--whatsapp", "WhatsApp", `<a href="{{ shop.whatsapp_url }}">{%- if shop.whatsapp_number != blank -%}<span dir="ltr">{{ shop.whatsapp_number }}</span>{%- else -%}${tr("راسلنا", "Message us")}{%- endif -%}</a>`)}{%- endif -%}
{%- if shop.email != blank and shop.email_url != blank -%}${DETAIL("ct__row--email", tr("البريد", "Email"), `<a href="{{ shop.email_url }}" dir="ltr">{{ shop.email }}</a>`)}{%- endif -%}
{%- if address != blank -%}${DETAIL("ct__row--address", tr("العنوان", "Address"), "{{ address }}", "address")}{%- endif -%}
{%- if s.hours != blank -%}${DETAIL("ct__row--hours ct__hours", tr("مواعيد العمل", "Hours"), "{{ s.hours }}", "hours")}{%- endif -%}
</dl>{%- endif -%}
</div>
{%- if has_form -%}<div class="ct__form">{% store_element 'form', form: s.form, layout: 'stacked' %}</div>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
${pageCss("ct")}
.ct__side { display: flex; flex-direction: column; gap: clamp(24px, 3vw, 44px); min-inline-size: 0; }
.ct__details { display: flex; flex-direction: column; margin: 0; }
.ct__row { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; padding-block: 16px; border-block-end: 1px solid color-mix(in srgb, var(--sf-ink) 12%, transparent); }
.ct__label { font-size: 14px; color: var(--sf-muted); }
.ct__value { margin: 0; font-family: var(--sf-font-heading); font-size: clamp(18px, 1.6vw, 24px); font-weight: 600; line-height: 1.5; overflow-wrap: anywhere; }
.ct__value a { text-decoration: none; }
.ct__value a:hover { text-decoration: underline; }
.ct__form { min-inline-size: 0; padding: clamp(20px, 3vw, 40px); border: 1px solid color-mix(in srgb, var(--sf-ink) 16%, transparent); border-radius: var(--sf-radius); text-align: start; }
@media (min-width: 900px) {
  .ct__inner { grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); align-items: start; }
  .ct__row { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); align-items: baseline; gap: 16px; }
}`;

export function contactPage(): KitSection {
  return { markup: MARKUP, css: CSS, schema: { name: bi("صفحة التواصل", "Contact page"), settings: SETTINGS } };
}
