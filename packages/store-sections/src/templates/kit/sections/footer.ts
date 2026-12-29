/**
 * The kit footer, in three looks, as a Liquid code section. The storefront
 * adds only the Tallaby credit after a code footer; it skips the language,
 * theme, account and app tools that this section draws itself.
 */
import type { KitSection } from "../compose";
import { brandMarkup, field, LINK_BLOCK, linkLoop, paymentsMarkup, socialAndPayCss, socialMarkup, toggle } from "../snippets/chrome";
import { bi, tr } from "../snippets/i18n";
import { BASE_CSS } from "../styles/base";

export const FOOTER_VARIANTS = ["columns", "line", "brand"] as const;
export type FooterVariant = (typeof FOOTER_VARIANTS)[number];

const element = (type: string) => `{% store_element '${type}', class: 'ft__el' %}`;

const CONTACT = `{%- if s.show_contact and has_contact -%}<nav class="ft__col" aria-label="${tr("تواصل", "Contact")}"><p class="ft__h">${tr("تواصل معنا", "Contact")}</p>
{%- if shop.phone -%}<a class="ft__link" href="{{ shop.phone_url }}" dir="ltr">{{ shop.phone }}</a>{%- endif -%}
{%- if shop.whatsapp_url -%}<a class="ft__link" href="{{ shop.whatsapp_url }}">WhatsApp</a>{%- endif -%}
{%- if shop.email -%}<a class="ft__link" href="{{ shop.email_url }}">{{ shop.email }}</a>{%- endif -%}
{%- if shop.address -%}<span class="ft__link">{{ shop.address }}</span>{%- endif -%}
</nav>{%- endif -%}`;

const PAGES = `{%- if s.show_pages -%}<nav class="ft__col" aria-label="${tr("الصفحات", "Pages")}"><p class="ft__h">${tr("الصفحات", "Pages")}</p>${linkLoop("ft__link")}</nav>{%- endif -%}`;

const ABOUT = `{%- if about != blank -%}<p class="ft__about" data-setting="about">{{ about }}</p>{%- endif -%}`;

const BASE = `<div class="ft__base">
<p class="ft__copy" data-setting="copyright">{%- if s.copyright != blank -%}{{ s.copyright }}{%- else -%}© {{ shop.name }}{%- endif -%}</p>
${paymentsMarkup("ft")}
<div class="ft__tools">
{%- if s.show_language -%}${element("language_switch")}{%- endif -%}
{%- if s.show_theme -%}${element("theme_switch")}{%- endif -%}
{%- if s.show_account -%}${element("account_button")}{%- endif -%}
{%- if s.show_app -%}${element("app_button")}{%- endif -%}
</div>
</div>`;

const MARKUP = (variant: FooterVariant): string => {
  const body: Record<FooterVariant, string> = {
    columns: `<div class="ft__grid">
<div class="ft__intro">${brandMarkup("ft", 140)}${ABOUT}${socialMarkup("ft")}</div>
${PAGES}
${CONTACT}
</div>`,
    line: `<div class="ft__row">
${brandMarkup("ft", 140)}
${PAGES.replace('<p class="ft__h">', '<p class="ft__h ft__h--hidden">')}
${CONTACT.replace('<p class="ft__h">', '<p class="ft__h ft__h--hidden">')}
${socialMarkup("ft")}
</div>
${ABOUT}`,
    brand: `<div class="ft__word">${brandMarkup("ft", 360)}</div>
<div class="ft__grid">
<div class="ft__intro">${ABOUT}${socialMarkup("ft")}</div>
${PAGES}
${CONTACT}
</div>`,
  };
  return `{%- assign s = section.settings -%}
{%- assign about = s.about | default: shop.description -%}
{%- assign has_contact = false -%}{%- if shop.phone or shop.email or shop.whatsapp_url or shop.address -%}{%- assign has_contact = true -%}{%- endif -%}
<footer class="ft ft--${variant}" dir="{{ shop.dir }}">
<div class="ft__in">
${body[variant]}
${BASE}
</div>
</footer>`;
};

const LINE = "color-mix(in srgb, currentColor 22%, transparent)";

const CSS = (variant: FooterVariant): string => `${BASE_CSS}
.ft { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); border-block-start: 1px solid ${LINE}; }
.ft *, .ft *::before, .ft *::after { box-sizing: border-box; }
.ft__in { max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: clamp(32px, 5vw, 64px) 20px; padding-inline: clamp(20px, 4vw, 64px); }
.ft__brand { display: inline-flex; align-items: center; max-inline-size: 100%; text-decoration: none; }
.ft__name { max-inline-size: 100%; font-family: var(--sf-font-heading); font-size: clamp(22px, 2.4vw, 32px); font-weight: 700; line-height: 1.25; overflow-wrap: anywhere; }
.ft__logo { block-size: 44px; inline-size: auto; max-inline-size: 100%; object-fit: contain; }
.ft__grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 32px; }
.ft__intro { display: grid; gap: 16px; align-content: start; justify-items: start; }
.ft__about { max-inline-size: 38ch; color: var(--sf-muted); }
.ft__col { display: flex; flex-direction: column; align-items: flex-start; }
.ft__h { margin-block-end: 6px; font-weight: 700; }
.ft__h--hidden { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
.ft__link { display: inline-flex; align-items: center; min-block-size: 44px; text-decoration: none; overflow-wrap: anywhere; }
.ft__link:hover { text-decoration: underline; }
.ft__base { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; margin-block-start: clamp(28px, 4vw, 48px); padding-block-start: 20px; border-block-start: 1px solid ${LINE}; }
.ft__copy { font-size: 14px; color: var(--sf-muted); overflow-wrap: anywhere; }
.ft__tools { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.ft__tools:empty { display: none; }
.ft__el { min-block-size: 44px; }
${socialAndPayCss("ft")}
@media (min-width: 700px) { .ft__grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } .ft__intro { grid-column: span 1; } }
${VARIANT_CSS[variant]}`;

const VARIANT_CSS: Record<FooterVariant, string> = {
  columns: `@media (min-width: 960px) { .ft__grid { grid-template-columns: minmax(0, 2fr) repeat(2, minmax(0, 1fr)); } }`,
  line: `.ft__row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 28px; }
.ft__row .ft__col { flex-direction: row; flex-wrap: wrap; gap: 4px 20px; }
.ft__about { margin-block-start: 12px; }`,
  brand: `.ft { background: var(--sf-brand); color: var(--sf-brand-ink); border-block-start: 0; }
.ft__word { margin-block-end: clamp(24px, 4vw, 48px); }
.ft__word .ft__name { font-size: clamp(44px, 12vw, 168px); line-height: 1; font-weight: 800; }
.ft__word .ft__logo { block-size: clamp(64px, 14vw, 160px); }
.ft--brand .ft__about, .ft--brand .ft__copy { color: inherit; opacity: 0.85; }
.ft--brand .ft__social a:hover { background: var(--sf-brand-ink); color: var(--sf-brand); border-color: var(--sf-brand-ink); }`,
};

const SCHEMA = (variant: FooterVariant) => ({
  name: bi(`الفوتر (${{ columns: "أعمدة", line: "سطر", brand: "اسم المتجر" }[variant]})`, `Footer (${variant})`),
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
});

export function footerSection(variant: FooterVariant): KitSection {
  return { markup: MARKUP(variant), css: CSS(variant), schema: SCHEMA(variant), style: false, motion: false };
}
