/**
 * Buqja's footer (bespoke, `ft--ribbon`): the page closes on the brand colour
 * like the lid of a wrapped box: a twine ribbon runs across its top edge with
 * a bow at the centre (drawn in CSS, symmetric, so it reads the same in both
 * directions); then, centred, the store's name, its about line and social
 * links; the pages and contact columns side by side; and a base row with the
 * copyright, the payment methods and the tools (language, dark mode, account,
 * app). The storefront adds only the Tallaby credit after it and skips the
 * tools it draws itself (kit README, "Header and footer").
 *
 * Same settings as the kit footer (`kit/sections/footer.ts`), from the kit's
 * shared chrome snippets: the about line (else the store description), the
 * copyright line, the logo text, the parts to show, and `link` blocks that
 * replace the store's pages. Logical properties only (RTL-safe), no script,
 * no motion (chrome never moves).
 */
import type { KitSection } from "../../../kit/compose";
import { brandMarkup, field, LINK_BLOCK, linkLoop, paymentsMarkup, socialAndPayCss, socialMarkup, toggle } from "../../../kit/snippets/chrome";
import { bi, tr } from "../../../kit/snippets/i18n";
import { BASE_CSS } from "../../../kit/styles/base";

const element = (type: string) => `{% store_element '${type}', class: 'ft__el' %}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign about = s.about | default: shop.description -%}
{%- assign has_contact = false -%}{%- if shop.phone or shop.email or shop.whatsapp_url or shop.address -%}{%- assign has_contact = true -%}{%- endif -%}
<footer class="ft ft--ribbon" dir="{{ shop.dir }}">
<div class="ft__ribbon" aria-hidden="true"><span class="ft__bow"></span></div>
<div class="ft__in">
<div class="ft__intro">
${brandMarkup("ft", 180)}
{%- if about != blank -%}<p class="ft__about" data-setting="about">{{ about }}</p>{%- endif -%}
${socialMarkup("ft")}
</div>
{%- if s.show_pages or s.show_contact and has_contact -%}<div class="ft__cols">
{%- if s.show_pages -%}<nav class="ft__col" aria-label="${tr("الصفحات", "Pages")}"><p class="ft__h">${tr("الصفحات", "Pages")}</p>${linkLoop("ft__link")}</nav>{%- endif -%}
{%- if s.show_contact and has_contact -%}<nav class="ft__col" aria-label="${tr("تواصل", "Contact")}"><p class="ft__h">${tr("تواصل معنا", "Contact")}</p>
{%- if shop.phone -%}<a class="ft__link" href="{{ shop.phone_url }}" dir="ltr">{{ shop.phone }}</a>{%- endif -%}
{%- if shop.whatsapp_url -%}<a class="ft__link" href="{{ shop.whatsapp_url }}">WhatsApp</a>{%- endif -%}
{%- if shop.email -%}<a class="ft__link" href="{{ shop.email_url }}">{{ shop.email }}</a>{%- endif -%}
{%- if shop.address -%}<span class="ft__link">{{ shop.address }}</span>{%- endif -%}
</nav>{%- endif -%}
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

/** Lines and soft text on the brand colour: its own ink mixed in, so they follow any theme's brand colour. */
const LINE = "color-mix(in srgb, var(--sf-brand-ink) 24%, transparent)";
const SOFT = "color-mix(in srgb, var(--sf-brand-ink) 80%, var(--sf-brand))";
/** The ribbon: the theme's accent (twine), else a light tint of the brand ink. */
const RIBBON = "var(--sf-sun, color-mix(in srgb, var(--sf-brand-ink) 55%, var(--sf-brand)))";
/** The ribbon's width and the strip it runs through, in px. */
const BAND = 14;
const STRIP = 64;

const CSS = `${BASE_CSS}
.ft { box-sizing: border-box; background: var(--sf-brand); color: var(--sf-brand-ink); }
.ft *, .ft *::before, .ft *::after { box-sizing: border-box; }
.ft__ribbon { position: relative; block-size: ${STRIP}px; background-image: linear-gradient(transparent ${(STRIP - BAND) / 2}px, ${RIBBON} ${(STRIP - BAND) / 2}px, ${RIBBON} ${(STRIP + BAND) / 2}px, transparent ${(STRIP + BAND) / 2}px); }
.ft__ribbon::before, .ft__ribbon::after { content: ""; position: absolute; inset-block-start: ${STRIP / 2 - 15}px; inset-inline-start: 50%; inline-size: 40px; block-size: 30px; border: ${Math.round(BAND / 2)}px solid ${RIBBON}; border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%; }
.ft__ribbon::before { margin-inline-start: -44px; transform: rotate(-14deg); }
.ft__ribbon::after { margin-inline-start: 4px; transform: rotate(14deg); }
.ft__bow { position: absolute; z-index: 1; inset-block-start: ${STRIP / 2 - 10}px; inset-inline-start: 50%; inline-size: 20px; block-size: 20px; margin-inline-start: -10px; border-radius: 6px; background: ${RIBBON}; box-shadow: 0 0 0 3px var(--sf-brand); }
.ft__in { max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: clamp(20px, 3vw, 40px) 20px; padding-inline: clamp(20px, 4vw, 64px); }
.ft__intro { display: grid; justify-items: center; gap: 14px; text-align: center; }
.ft__brand { display: inline-flex; align-items: center; max-inline-size: 100%; color: inherit; text-decoration: none; }
.ft__name { max-inline-size: 100%; font-family: var(--sf-font-heading); font-size: clamp(26px, 3vw, 40px); font-weight: 700; line-height: 1.25; overflow-wrap: anywhere; }
.ft__logo { block-size: 48px; inline-size: auto; max-inline-size: 100%; object-fit: contain; }
.ft__about { max-inline-size: 46ch; color: ${SOFT}; }
.ft__cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 24px 40px; max-inline-size: 560px; margin-inline: auto; margin-block-start: clamp(28px, 4vw, 48px); padding-block-start: clamp(20px, 3vw, 32px); border-block-start: 1px solid ${LINE}; }
.ft__col { display: flex; flex-direction: column; align-items: center; text-align: center; }
.ft__h { margin-block-end: 4px; font-family: var(--sf-font-heading); font-weight: 700; }
.ft__link { display: inline-flex; align-items: center; min-block-size: 44px; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
.ft__link:hover { text-decoration: underline; }
.ft a:focus-visible { outline-color: currentColor; }
.ft__base { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 12px 20px; margin-block-start: clamp(24px, 4vw, 44px); padding-block-start: 20px; border-block-start: 1px solid ${LINE}; text-align: center; }
.ft__copy { font-size: 14px; color: ${SOFT}; overflow-wrap: anywhere; }
.ft__tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 4px; }
.ft__tools:empty { display: none; }
.ft__el { min-block-size: 44px; }
${socialAndPayCss("ft")}
.ft__social { justify-content: center; }
@media (min-width: 900px) { .ft__base { justify-content: space-between; } }`;

const SCHEMA = {
  name: bi("الفوتر (شريط وفيونكة)", "Footer (ribbon)"),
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

export function ribbonFooter(): KitSection {
  return { markup: MARKUP, css: CSS, schema: SCHEMA, style: false, motion: false };
}
