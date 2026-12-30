/**
 * Ghilaf's footer (bespoke, `ft--sticker`): the page closes on the brand
 * colour like a sticker sheet. A row of die-cut shapes (circles, capsules
 * and rounded squares, slightly turned, in the accent, the shelf colour and
 * the page colour) runs along its
 * top edge, drawn in CSS and hidden from screen readers; then the store's name
 * on a white die-cut label, its about line and social links, the pages and
 * contact columns, and a base row with the copyright, the payment methods and
 * the tools (language, dark mode, account, app). The storefront adds only the
 * Tallaby credit after it and skips the tools it draws itself (kit README,
 * "Header and footer").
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

/** The die-cut shapes of the sticker row: their kind, in order (the CSS gives each its colour and turn). */
export const STICKER_SHAPES = ["dot", "pill", "tile", "dot", "pill", "dot", "tile", "pill"] as const;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign about = s.about | default: shop.description -%}
{%- assign has_contact = false -%}{%- if shop.phone or shop.email or shop.whatsapp_url or shop.address -%}{%- assign has_contact = true -%}{%- endif -%}
<footer class="ft ft--sticker" dir="{{ shop.dir }}">
<div class="ft__sheet" aria-hidden="true">${STICKER_SHAPES.map((shape) => `<span class="ft__cut ft__cut--${shape}"></span>`).join("")}</div>
<div class="ft__in">
<div class="ft__grid">
<div class="ft__intro">
<div class="ft__label">${brandMarkup("ft", 180)}</div>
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

/** Lines and soft text on the brand colour: its own ink mixed in, so they follow any theme's brand colour. */
const LINE = "color-mix(in srgb, var(--sf-brand-ink) 24%, transparent)";
const SOFT = "color-mix(in srgb, var(--sf-brand-ink) 82%, var(--sf-brand))";
const PAPER = "var(--sf-paper, #fff)";
const ACCENT = "var(--sf-sun, var(--sf-shelf, #eee))";
const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-brand-ink) 70%, var(--sf-brand)))";

const CSS = `${BASE_CSS}
.ft { box-sizing: border-box; background: var(--sf-brand); color: var(--sf-brand-ink); }
.ft *, .ft *::before, .ft *::after { box-sizing: border-box; }
.ft__sheet { display: flex; align-items: center; justify-content: center; gap: clamp(10px, 2vw, 28px); overflow: hidden; padding-block: 22px 18px; padding-inline: 12px; border-block-end: 1px dashed ${LINE}; }
.ft__cut { flex: none; display: block; block-size: 34px; box-shadow: 0 0 0 3px color-mix(in srgb, var(--sf-brand-ink) 90%, transparent); }
.ft__cut--dot { inline-size: 34px; border-radius: 50%; }
.ft__cut--pill { inline-size: 68px; border-radius: 999px; }
.ft__cut--tile { inline-size: 34px; border-radius: 30%; }
.ft__cut:nth-child(3n + 1) { background: ${ACCENT}; transform: rotate(-8deg); }
.ft__cut:nth-child(3n + 2) { background: ${SHELF}; transform: rotate(6deg); }
.ft__cut:nth-child(3n) { background: ${PAPER}; transform: rotate(-3deg); }
.ft__cut:nth-child(n + 6) { display: none; }
.ft__in { max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: clamp(32px, 5vw, 64px) 20px; padding-inline: clamp(20px, 4vw, 64px); }
.ft__grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 32px; }
.ft__intro { display: grid; gap: 16px; align-content: start; justify-items: start; }
.ft__label { display: inline-flex; max-inline-size: 100%; padding-block: 10px; padding-inline: 20px; border-radius: var(--sf-radius); background: ${PAPER}; color: var(--sf-ink); box-shadow: 0 0 0 3px color-mix(in srgb, var(--sf-brand-ink) 90%, transparent); transform: rotate(-2deg); }
.ft__brand { display: inline-flex; align-items: center; max-inline-size: 100%; color: inherit; text-decoration: none; }
.ft__name { max-inline-size: 100%; font-family: var(--sf-font-heading); font-size: clamp(24px, 3vw, 40px); font-weight: 800; line-height: 1.25; overflow-wrap: anywhere; }
.ft__logo { block-size: 44px; inline-size: auto; max-inline-size: 100%; object-fit: contain; }
.ft__about { max-inline-size: 40ch; color: ${SOFT}; }
.ft__col { display: flex; flex-direction: column; align-items: flex-start; }
.ft__h { margin-block-end: 6px; font-family: var(--sf-font-heading); font-weight: 700; }
.ft__link { display: inline-flex; align-items: center; min-block-size: 44px; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
.ft__link:hover { text-decoration: underline; }
.ft a:focus-visible { outline-color: currentColor; }
.ft__label a:focus-visible { outline-color: var(--sf-ink); }
.ft__base { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; margin-block-start: clamp(28px, 4vw, 56px); padding-block-start: 20px; border-block-start: 1px dashed ${LINE}; }
.ft__copy { font-size: 14px; color: ${SOFT}; overflow-wrap: anywhere; }
.ft__tools { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.ft__tools:empty { display: none; }
.ft__el { min-block-size: 44px; }
${socialAndPayCss("ft")}
@media (min-width: 700px) {
  .ft__grid { grid-template-columns: minmax(0, 2fr) repeat(2, minmax(0, 1fr)); }
  .ft__cut:nth-child(n + 6) { display: block; }
  .ft__cut { block-size: 44px; }
  .ft__cut--dot, .ft__cut--tile { inline-size: 44px; }
  .ft__cut--pill { inline-size: 92px; }
}`;

const SCHEMA = {
  name: bi("الفوتر (ملصقات)", "Footer (stickers)"),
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

export function stickerFooter(): KitSection {
  return { markup: MARKUP, css: CSS, schema: SCHEMA, style: false, motion: false };
}
