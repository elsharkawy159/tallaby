/**
 * Siyyan's footer (bespoke, `ft--pair`): the page closes on two halves, like
 * the two pieces of a set. The start half is the brand colour with the
 * store's name set large, the about line and the social links; the end half is
 * the ink colour with the pages and contact columns and a base row with the
 * copyright, the payment methods and the tools (language, dark mode, account,
 * app). On a phone the halves stack. The storefront adds only the Tallaby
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
<footer class="ft ft--pair" dir="{{ shop.dir }}">
<div class="ft__half ft__half--brand"><div class="ft__in">
${brandMarkup("ft", 200)}
{%- if about != blank -%}<p class="ft__about" data-setting="about">{{ about }}</p>{%- endif -%}
${socialMarkup("ft")}
</div></div>
<div class="ft__half ft__half--ink"><div class="ft__in">
<div class="ft__cols">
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
</div></div>
</footer>`;

/** Lines and soft text on a colour: the colour's own text colour mixed in, so they follow any theme. */
const soft = (ink: string, bg: string, amount: number) => `color-mix(in srgb, ${ink} ${amount}%, ${bg})`;

const CSS = `${BASE_CSS}
.ft { box-sizing: border-box; display: grid; grid-template-columns: minmax(0, 1fr); background: var(--sf-ink); color: var(--sf-paper, #fff); }
.ft *, .ft *::before, .ft *::after { box-sizing: border-box; }
.ft__half { min-inline-size: 0; }
.ft__half--brand { background: var(--sf-brand); color: var(--sf-brand-ink); }
.ft__in { display: grid; gap: 20px; align-content: start; justify-items: start; block-size: 100%; padding-block: clamp(40px, 6vw, 88px) 24px; padding-inline: clamp(20px, 4vw, 64px); }
.ft__brand { display: inline-flex; align-items: center; max-inline-size: 100%; color: inherit; text-decoration: none; }
.ft__name { max-inline-size: 100%; font-family: var(--sf-font-heading); font-size: clamp(34px, 5vw, 72px); font-weight: 700; line-height: 1.1; overflow-wrap: anywhere; }
.ft__logo { block-size: 56px; inline-size: auto; max-inline-size: 100%; object-fit: contain; }
.ft__about { max-inline-size: 36ch; color: ${soft("var(--sf-brand-ink)", "var(--sf-brand)", 88)}; }
.ft__half--brand a:focus-visible { outline-color: currentColor; }
.ft__half--ink .ft__in { justify-items: stretch; }
.ft__cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 24px 32px; }
.ft__col { display: flex; flex-direction: column; align-items: flex-start; }
.ft__h { margin-block-end: 6px; font-weight: 700; }
.ft__link { display: inline-flex; align-items: center; min-block-size: 44px; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
.ft__link:hover { text-decoration: underline; }
.ft__half--ink a:focus-visible { outline-color: currentColor; }
.ft__base { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; margin-block-start: clamp(20px, 3vw, 40px); padding-block-start: 20px; border-block-start: 1px solid ${soft("var(--sf-paper, #fff)", "transparent", 22)}; }
.ft__copy { font-size: 14px; color: ${soft("var(--sf-paper, #fff)", "var(--sf-ink)", 80)}; overflow-wrap: anywhere; }
.ft__tools { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.ft__tools:empty { display: none; }
.ft__el { min-block-size: 44px; }
${socialAndPayCss("ft")}
.ft__half--brand .ft__social a:hover { background: var(--sf-brand-ink); color: var(--sf-brand); border-color: var(--sf-brand-ink); }
@media (min-width: 800px) { .ft { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); } }`;

const SCHEMA = {
  name: bi("الفوتر (نصفان)", "Footer (two halves)"),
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

export function pairFooter(): KitSection {
  return { markup: MARKUP, css: CSS, schema: SCHEMA, style: false, motion: false };
}
