/**
 * Haffa's footer (bespoke, `ft--selvedge`): the page ends like the edge of a
 * bolt of denim. A pale selvedge band runs across the top, with the brand
 * colour as its thread and a row of stitches under it; below it the footer is
 * raw indigo: the store's name set large with the about line and the social
 * links, then the pages and contact columns, then a base row with the
 * copyright, the payment methods and the tools (language, dark mode, account,
 * app). On a phone everything stacks. The storefront adds only the Tallaby
 * credit after it and skips the tools it draws itself (kit README, "Header and
 * footer").
 *
 * Same settings as the kit footer (`kit/sections/footer.ts`), from the kit's
 * shared chrome snippets: the about line (else the store description), the
 * copyright line, the logo text, the parts to show, and `link` blocks that
 * replace the store's pages. Logical properties only (RTL-safe), no script.
 */
import type { KitSection } from "../../kit/compose";
import { brandMarkup, field, LINK_BLOCK, linkLoop, paymentsMarkup, socialAndPayCss, socialMarkup, toggle } from "../../kit/snippets/chrome";
import { bi, tr } from "../../kit/snippets/i18n";
import { BASE_CSS } from "../../kit/styles/base";

const element = (type: string) => `{% store_element '${type}', class: 'ft__el' %}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign about = s.about | default: shop.description -%}
{%- assign has_contact = false -%}{%- if shop.phone or shop.email or shop.whatsapp_url or shop.address -%}{%- assign has_contact = true -%}{%- endif -%}
<footer class="ft ft--selvedge" dir="{{ shop.dir }}">
<div class="ft__edge" aria-hidden="true"></div>
<div class="wrap ft__in">
<div class="ft__lead">
${brandMarkup("ft", 200)}
{%- if about != blank -%}<p class="ft__about" data-setting="about">{{ about }}</p>{%- endif -%}
${socialMarkup("ft")}
</div>
{%- if s.show_pages -%}<nav class="ft__col" aria-label="${tr("الصفحات", "Pages")}"><p class="ft__h">${tr("الصفحات", "Pages")}</p>${linkLoop("ft__link")}</nav>{%- endif -%}
{%- if s.show_contact and has_contact -%}<nav class="ft__col" aria-label="${tr("تواصل", "Contact")}"><p class="ft__h">${tr("تواصل معنا", "Contact")}</p>
{%- if shop.phone -%}<a class="ft__link" href="{{ shop.phone_url }}" dir="ltr">{{ shop.phone }}</a>{%- endif -%}
{%- if shop.whatsapp_url -%}<a class="ft__link" href="{{ shop.whatsapp_url }}">WhatsApp</a>{%- endif -%}
{%- if shop.email -%}<a class="ft__link" href="{{ shop.email_url }}">{{ shop.email }}</a>{%- endif -%}
{%- if shop.address -%}<span class="ft__link">{{ shop.address }}</span>{%- endif -%}
</nav>{%- endif -%}
<div class="ft__base">
<p class="ft__copy" data-setting="copyright">{%- if s.copyright != blank -%}{{ s.copyright }}{%- else -%}© {{ shop.name }}{%- endif -%}</p>
${paymentsMarkup("ft")}
<div class="ft__tools">
{%- if s.show_language -%}${element("language_switch")}{%- endif -%}
{%- if s.show_theme -%}${element("theme_switch")}{%- endif -%}
{%- if s.show_account -%}${element("account_button")}{%- endif -%}
{%- if s.show_app -%}${element("app_button")}{%- endif -%}
</div>
</div>
</div>
</footer>`;

/** Soft text and lines on the indigo: the paper colour mixed into the ink, so they follow any theme. */
const soft = (amount: number) => `color-mix(in srgb, var(--sf-paper, #fff) ${amount}%, var(--sf-ink))`;
/** The selvedge band: pale cloth, the brand thread, then a row of stitches. */
const EDGE = `linear-gradient(var(--sf-brand), var(--sf-brand)) 0 5px / 100% 3px no-repeat,
  repeating-linear-gradient(to right, ${soft(55)} 0 7px, transparent 7px 12px) 0 13px / 100% 1.5px no-repeat,
  ${soft(92)}`;

const CSS = `${BASE_CSS}
.ft { box-sizing: border-box; background: var(--sf-ink); color: var(--sf-paper, #fff); }
.ft *, .ft *::before, .ft *::after { box-sizing: border-box; }
.ft__edge { block-size: 20px; background: ${EDGE}; }
.ft__in { display: grid; grid-template-columns: minmax(0, 1fr); gap: 32px; padding-block: clamp(40px, 6vw, 80px) 24px; }
.ft__lead { display: grid; gap: 18px; align-content: start; justify-items: start; }
.ft__brand { display: inline-flex; align-items: center; max-inline-size: 100%; color: inherit; text-decoration: none; }
.ft__name { max-inline-size: 100%; font-family: var(--sf-font-heading); font-size: clamp(36px, 5vw, 68px); font-weight: 900; line-height: 1.05; overflow-wrap: anywhere; }
.ft__logo { block-size: 56px; inline-size: auto; max-inline-size: 100%; object-fit: contain; }
.ft__about { max-inline-size: 38ch; color: ${soft(82)}; }
.ft__col { display: flex; flex-direction: column; align-items: flex-start; }
.ft__h { margin-block-end: 6px; padding-block-end: 8px; border-block-end: 2px solid var(--sf-brand); font-weight: 700; }
.ft__link { display: inline-flex; align-items: center; min-block-size: 44px; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
.ft__link:hover { text-decoration: underline; text-underline-offset: 0.22em; }
.ft a:focus-visible { outline-color: currentColor; }
.ft__base { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; padding-block-start: 20px; border-block-start: 1px solid ${soft(24)}; }
.ft__copy { font-size: 14px; color: ${soft(78)}; overflow-wrap: anywhere; }
.ft__tools { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.ft__tools:empty { display: none; }
.ft__el { min-block-size: 44px; }
${socialAndPayCss("ft")}
@media (min-width: 640px) { .ft__in { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ft__lead, .ft__base { grid-column: 1 / -1; } }
@media (min-width: 960px) { .ft__in { grid-template-columns: minmax(0, 2fr) repeat(2, minmax(0, 1fr)); column-gap: clamp(32px, 4vw, 72px); } .ft__lead { grid-column: auto; } }`;

const SCHEMA = {
  name: bi("الفوتر (طرف القماش)", "Footer (selvedge edge)"),
  settings: [
    field("about", "نبذة قصيرة (وإلا وصف المتجر)", "Short about text (else the store description)", ["", ""], "textarea"),
    field("copyright", "نص الحقوق", "Copyright text"),
    field("logo_text", "نص الشعار (إن لم يوجد شعار)", "Logo text (when there is no logo)"),
    toggle("show_pages", "إظهار الصفحات", "Show pages", true),
    toggle("show_contact", "إظهار بيانات التواصل", "Show contact details", true),
    toggle("show_social", "إظهار روابط التواصل الاجتماعي", "Show social links", true),
    toggle("show_payments", "إظهار طرق الدفع", "Show payment methods", true),
    toggle("show_language", "إظهار تبديل اللغة", "Show language switch", true),
    toggle("show_theme", "إظهار تبديل الوضع الداكن", "Show dark mode switch", false),
    toggle("show_account", "إظهار الحساب", "Show account", false),
    toggle("show_app", "إظهار زر التطبيق", "Show app button", true),
  ],
  blocks: [LINK_BLOCK],
};

export function selvedgeFooter(): KitSection {
  return { markup: MARKUP, css: CSS, schema: SCHEMA, style: false, motion: false };
}
