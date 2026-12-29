/**
 * Ghasool's footer (bespoke, `ft--bar`): the page closes on the soft shelf
 * colour with the store's name (or logo) pressed into a bar of soap, a
 * rounded block in the brand colour with a hairline pressed in along its
 * edge, like the stamp on a handmade bar; then the about line and social
 * links, the pages and contact columns, and a base row with the copyright,
 * the payment methods and the tools (language, dark mode, account, app). The
 * storefront adds only the Tallaby credit after it and skips the tools it
 * draws itself (kit README, "Header and footer").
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
<footer class="ft ft--bar" dir="{{ shop.dir }}">
<div class="ft__in">
<div class="ft__grid">
<div class="ft__intro">
<div class="ft__stamp">${brandMarkup("ft", 180)}</div>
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

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, var(--sf-paper, #fff)))";
const LINE = "color-mix(in srgb, var(--sf-ink) 18%, transparent)";

const CSS = `${BASE_CSS}
.ft { box-sizing: border-box; background: ${SHELF}; color: var(--sf-ink); }
.ft *, .ft *::before, .ft *::after { box-sizing: border-box; }
.ft__in { max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: clamp(40px, 6vw, 80px) 20px; padding-inline: clamp(20px, 4vw, 64px); }
.ft__grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 32px; }
.ft__intro { display: grid; gap: 18px; align-content: start; justify-items: start; }
.ft__stamp { position: relative; display: inline-flex; align-items: center; justify-content: center; max-inline-size: 100%; min-block-size: 96px; min-inline-size: min(100%, 220px); padding-block: 22px; padding-inline: 34px; border-radius: 28px; background: var(--sf-brand); color: var(--sf-brand-ink); box-shadow: inset 0 -4px 0 color-mix(in srgb, #000000 16%, transparent), inset 0 2px 0 color-mix(in srgb, #ffffff 18%, transparent); }
.ft__stamp::after { content: ""; position: absolute; inset: 8px; border: 1.5px solid color-mix(in srgb, var(--sf-brand-ink) 55%, transparent); border-radius: 20px; pointer-events: none; }
.ft__brand { display: inline-flex; align-items: center; max-inline-size: 100%; color: inherit; text-align: center; text-decoration: none; }
.ft__name { max-inline-size: 100%; font-family: var(--sf-font-heading); font-size: clamp(24px, 3vw, 38px); font-weight: 800; line-height: 1.25; overflow-wrap: anywhere; }
.ft__logo { block-size: 48px; inline-size: auto; max-inline-size: 100%; object-fit: contain; }
.ft__about { max-inline-size: 40ch; color: var(--sf-muted); }
.ft__col { display: flex; flex-direction: column; align-items: flex-start; }
.ft__h { margin-block-end: 6px; font-family: var(--sf-font-heading); font-weight: 700; color: var(--sf-brand); }
.ft__link { display: inline-flex; align-items: center; min-block-size: 44px; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
.ft__link:hover { text-decoration: underline; }
.ft__base { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; margin-block-start: clamp(28px, 4vw, 56px); padding-block-start: 20px; border-block-start: 1px solid ${LINE}; }
.ft__copy { font-size: 14px; color: var(--sf-muted); overflow-wrap: anywhere; }
.ft__tools { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.ft__tools:empty { display: none; }
.ft__el { min-block-size: 44px; }
${socialAndPayCss("ft")}
@media (min-width: 700px) { .ft__grid { grid-template-columns: minmax(0, 2fr) repeat(2, minmax(0, 1fr)); } }`;

const SCHEMA = {
  name: bi("الفوتر (ختم)", "Footer (stamp)"),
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

/** The footer with the store's name pressed into a bar of soap, on the shelf colour. */
export function stampFooter(): KitSection {
  return { markup: MARKUP, css: CSS, schema: SCHEMA, style: false, motion: false };
}
