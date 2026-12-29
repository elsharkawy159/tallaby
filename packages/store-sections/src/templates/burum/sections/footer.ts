/**
 * Burum's footer (bespoke, `ft--hem`): the page ends on the brand colour under
 * a scalloped edge, like the hem of a baby blanket, with everything centred:
 * the store's name large, the line about the store, the social links, the
 * pages in one row, the contact details, then a base row with the payment
 * methods and the tools (language, dark mode, account, app). The storefront
 * adds only the Tallaby credit after it and skips the tools it draws itself
 * (kit README, "Header and footer").
 *
 * Same settings as the kit footer (`kit/sections/footer.ts`), from the kit's
 * shared chrome snippets: the about line (else the store description), the
 * copyright line, the logo text, the parts to show, and `link` blocks that
 * replace the store's pages. The scallops are a CSS gradient in the page
 * colour (symmetrical, so RTL needs nothing). Logical properties only, no
 * script, no motion.
 */
import type { KitSection } from "../../kit/compose";
import { brandMarkup, field, LINK_BLOCK, linkLoop, paymentsMarkup, socialAndPayCss, socialMarkup, toggle } from "../../kit/snippets/chrome";
import { bi, tr } from "../../kit/snippets/i18n";
import { BASE_CSS } from "../../kit/styles/base";

const element = (type: string) => `{% store_element '${type}', class: 'ft__el' %}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign about = s.about | default: shop.description -%}
{%- assign has_contact = false -%}{%- if shop.phone or shop.email or shop.whatsapp_url or shop.address -%}{%- assign has_contact = true -%}{%- endif -%}
<footer class="ft ft--hem" dir="{{ shop.dir }}">
<div class="ft__in">
<div class="ft__intro">
${brandMarkup("ft", 200)}
{%- if about != blank -%}<p class="ft__about" data-setting="about">{{ about }}</p>{%- endif -%}
${socialMarkup("ft")}
</div>
{%- if s.show_pages -%}<nav class="ft__row" aria-label="${tr("الصفحات", "Pages")}">${linkLoop("ft__link")}</nav>{%- endif -%}
{%- if s.show_contact and has_contact -%}<div class="ft__row ft__contact" aria-label="${tr("تواصل معنا", "Contact")}">
{%- if shop.phone -%}<a class="ft__link" href="{{ shop.phone_url }}" dir="ltr">{{ shop.phone }}</a>{%- endif -%}
{%- if shop.whatsapp_url -%}<a class="ft__link" href="{{ shop.whatsapp_url }}">WhatsApp</a>{%- endif -%}
{%- if shop.email -%}<a class="ft__link" href="{{ shop.email_url }}">{{ shop.email }}</a>{%- endif -%}
{%- if shop.address -%}<span class="ft__link">{{ shop.address }}</span>{%- endif -%}
</div>{%- endif -%}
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

/** Soft words and lines on the brand colour: its ink mixed in, so they follow any theme's colours. */
const SOFT = "color-mix(in srgb, var(--sf-brand-ink) 84%, var(--sf-brand))";
const LINE = "color-mix(in srgb, var(--sf-brand-ink) 26%, transparent)";

const CSS = `${BASE_CSS}
.ft { box-sizing: border-box; background: var(--sf-brand); color: var(--sf-brand-ink); }
.ft *, .ft *::before, .ft *::after { box-sizing: border-box; }
.ft::before { content: ""; display: block; block-size: 14px; background: radial-gradient(circle at 50% 0, var(--sf-paper, #fff) 13px, transparent 13.5px) 0 0 / 28px 14px repeat-x; }
.ft__in { display: grid; justify-items: center; gap: clamp(22px, 3vw, 32px); max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: clamp(40px, 6vw, 72px) 20px; padding-inline: clamp(20px, 4vw, 64px); text-align: center; }
.ft__intro { display: grid; justify-items: center; gap: 16px; }
.ft__brand { display: inline-flex; align-items: center; max-inline-size: 100%; color: inherit; text-decoration: none; }
.ft__name { max-inline-size: 100%; font-family: var(--sf-font-heading); font-size: clamp(30px, 4.4vw, 56px); font-weight: 600; line-height: 1.15; overflow-wrap: anywhere; }
.ft__logo { block-size: 56px; inline-size: auto; max-inline-size: 100%; object-fit: contain; }
.ft__about { max-inline-size: 44ch; color: ${SOFT}; }
.ft__row { display: flex; flex-wrap: wrap; justify-content: center; column-gap: clamp(14px, 2.4vw, 32px); }
.ft__link { display: inline-flex; align-items: center; min-block-size: 44px; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
.ft__link:hover { text-decoration: underline; text-underline-offset: 0.22em; }
.ft__contact .ft__link { color: ${SOFT}; }
.ft a:focus-visible { outline-color: currentColor; }
.ft__social { justify-content: center; }
.ft__base { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 12px 20px; inline-size: 100%; padding-block-start: 20px; border-block-start: 1px solid ${LINE}; }
.ft__copy { font-size: 14px; color: ${SOFT}; overflow-wrap: anywhere; }
.ft__tools { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.ft__tools:empty { display: none; }
.ft__el { min-block-size: 44px; }
${socialAndPayCss("ft")}`;

const SCHEMA = {
  name: bi("الفوتر (حافة مموجة)", "Footer (scalloped hem)"),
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

export function hemFooter(): KitSection {
  return { markup: MARKUP, css: CSS, schema: SCHEMA, style: false, motion: false };
}
