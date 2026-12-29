/**
 * Riwaq's footer (bespoke, `ft--rail`): the page closes on the ink colour
 * (abaya black in the theme) under a polished clothes rail, drawn in CSS: a
 * rounded rod with a finial at each end and a row of rings hanging from it
 * (a symmetric pattern, so it reads the same in both directions). Under it,
 * the store's name, its about line and social links, the pages and contact
 * columns, and a base row with the copyright, the payment methods and the
 * tools (language, dark mode, account, app). The storefront adds only the
 * Tallaby credit after it and skips the tools it draws itself (kit README,
 * "Header and footer").
 *
 * Same settings as the kit footer (`kit/sections/footer.ts`), from the kit's
 * shared chrome snippets: the about line (else the store description), the
 * copyright line, the logo text, the parts to show, and `link` blocks that
 * replace the store's pages. Logical properties only (RTL-safe), no script,
 * no motion (chrome never moves).
 */
import type { KitSection } from "../../kit/compose";
import { brandMarkup, field, LINK_BLOCK, linkLoop, paymentsMarkup, socialAndPayCss, socialMarkup, toggle } from "../../kit/snippets/chrome";
import { bi, tr } from "../../kit/snippets/i18n";
import { BASE_CSS } from "../../kit/styles/base";

const element = (type: string) => `{% store_element '${type}', class: 'ft__el' %}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign about = s.about | default: shop.description -%}
{%- assign has_contact = false -%}{%- if shop.phone or shop.email or shop.whatsapp_url or shop.address -%}{%- assign has_contact = true -%}{%- endif -%}
<footer class="ft ft--rail" dir="{{ shop.dir }}">
<div class="ft__rail" aria-hidden="true"><span class="ft__rod"></span></div>
<div class="ft__in">
<div class="ft__grid">
<div class="ft__intro">
${brandMarkup("ft", 180)}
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
</div>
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

/** The rail's metal: the theme's accent, lit from above. */
const METAL = "var(--sf-sun, #b8975a)";
const LIGHT = `color-mix(in srgb, ${METAL} 55%, #fff)`;
const DARK = `color-mix(in srgb, ${METAL} 62%, #000)`;
/** Lines and soft text on the ink colour: the paper mixed in, so they follow any theme's ink and paper. */
const LINE = "color-mix(in srgb, var(--sf-paper, #fff) 18%, transparent)";
const SOFT = "color-mix(in srgb, var(--sf-paper, #fff) 78%, var(--sf-ink))";
/** The rail's inline inset (the footer's own padding) and the distance between two rings, in px. */
const INSET = "clamp(20px, 4vw, 64px)";
const RING = 56;

const CSS = `${BASE_CSS}
.ft { box-sizing: border-box; background: var(--sf-ink); color: var(--sf-paper, #fff); }
.ft *, .ft *::before, .ft *::after { box-sizing: border-box; }
.ft__rail { position: relative; block-size: 52px; }
.ft__rail::before { content: ""; position: absolute; inset-inline: ${INSET}; inset-block-start: 22px; block-size: 7px; border-radius: 999px; background: linear-gradient(to bottom, ${LIGHT}, ${METAL} 55%, ${DARK}); }
.ft__rail::after { content: ""; position: absolute; inset-inline: calc(${INSET} + 28px); inset-block-start: 25px; block-size: 16px; background-image: radial-gradient(circle at 50% 0, transparent 0 6px, ${METAL} 6.5px 8px, transparent 8.5px); background-size: ${RING}px 16px; background-position: center top; background-repeat: repeat-x; }
.ft__rod::before, .ft__rod::after { content: ""; position: absolute; inset-block-start: 18px; inline-size: 15px; block-size: 15px; border-radius: 999px; background: radial-gradient(circle at 40% 35%, ${LIGHT} 0 2px, ${METAL} 5px, ${DARK} 100%); }
.ft__rod::before { inset-inline-start: calc(${INSET} - 8px); }
.ft__rod::after { inset-inline-end: calc(${INSET} - 8px); }
.ft__in { max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: clamp(28px, 4vw, 60px) 20px; padding-inline: ${INSET}; }
.ft__grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 32px; }
.ft__intro { display: grid; gap: 16px; align-content: start; justify-items: start; }
.ft__brand { display: inline-flex; align-items: center; max-inline-size: 100%; color: inherit; text-decoration: none; }
.ft__name { max-inline-size: 100%; font-family: var(--sf-font-heading); font-size: clamp(34px, 4vw, 56px); font-weight: 600; line-height: 1.1; overflow-wrap: anywhere; }
.ft__logo { block-size: 48px; inline-size: auto; max-inline-size: 100%; object-fit: contain; }
.ft__about { max-inline-size: 40ch; color: ${SOFT}; }
.ft__col { display: flex; flex-direction: column; align-items: flex-start; }
.ft__h { margin-block-end: 6px; font-family: var(--sf-font-heading); font-size: 22px; font-weight: 600; }
.ft__link { display: inline-flex; align-items: center; min-block-size: 44px; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
.ft__link:hover { text-decoration: underline; }
.ft a:focus-visible { outline-color: currentColor; }
.ft__base { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; margin-block-start: clamp(28px, 4vw, 56px); padding-block-start: 20px; border-block-start: 1px solid ${LINE}; }
.ft__copy { font-size: 14px; color: ${SOFT}; overflow-wrap: anywhere; }
.ft__tools { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.ft__tools:empty { display: none; }
.ft__el { min-block-size: 44px; }
${socialAndPayCss("ft")}
@media (min-width: 700px) { .ft__grid { grid-template-columns: minmax(0, 2fr) repeat(2, minmax(0, 1fr)); } }`;

const SCHEMA = {
  name: bi("الفوتر (حامل الملابس)", "Footer (clothes rail)"),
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

export function railFooter(): KitSection {
  return { markup: MARKUP, css: CSS, schema: SCHEMA, style: false, motion: false };
}
