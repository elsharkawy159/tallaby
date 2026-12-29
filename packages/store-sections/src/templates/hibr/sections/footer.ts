/**
 * Hibr's footer (bespoke, `ft--proof`): the page closes on a print proof, on
 * the page colour. A colour bar runs across its top edge, the chips of the
 * theme's inks (the brand, the accent, the ink and their tints, read from the
 * `--sf-*` tokens, so it follows any colours a seller picks), as a printer's
 * proof sheet carries one; a registration cross marks each of its top
 * corners. Then the store's name set large, its about line and social links,
 * the pages and contact columns, and a base row with the copyright, the
 * payment methods and the tools (language, dark mode, account, app). The
 * storefront adds only the Tallaby credit after it and skips the tools it
 * draws itself (kit README, "Header and footer").
 *
 * Same settings as the kit footer (`kit/sections/footer.ts`), from the kit's
 * shared chrome snippets: the about line (else the store description), the
 * copyright line, the logo text, the parts to show, and `link` blocks that
 * replace the store's pages. The colour bar is an even pattern, so it reads
 * the same in both directions; no numbers, no letters. Logical properties
 * only (RTL-safe), no script, no motion (chrome never moves).
 */
import type { KitSection } from "../../kit/compose";
import { brandMarkup, field, LINK_BLOCK, linkLoop, paymentsMarkup, socialAndPayCss, socialMarkup, toggle } from "../../kit/snippets/chrome";
import { bi, tr } from "../../kit/snippets/i18n";
import { BASE_CSS } from "../../kit/styles/base";

const element = (type: string) => `{% store_element '${type}', class: 'ft__el' %}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign about = s.about | default: shop.description -%}
{%- assign has_contact = false -%}{%- if shop.phone or shop.email or shop.whatsapp_url or shop.address -%}{%- assign has_contact = true -%}{%- endif -%}
<footer class="ft ft--proof" dir="{{ shop.dir }}">
<div class="ft__bar" aria-hidden="true"></div>
<div class="ft__in">
<span class="ft__reg ft__reg--s" aria-hidden="true"></span><span class="ft__reg ft__reg--e" aria-hidden="true"></span>
<div class="ft__grid">
<div class="ft__intro">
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

/** The proof's colour bar: eight chips of the theme's inks and their tints, repeated across the page. */
const CHIPS = [
  "var(--sf-brand)",
  "color-mix(in srgb, var(--sf-brand) 55%, var(--sf-paper, #fff))",
  "var(--sf-sun, var(--sf-brand))",
  "color-mix(in srgb, var(--sf-sun, var(--sf-brand)) 50%, var(--sf-paper, #fff))",
  "var(--sf-ink)",
  "color-mix(in srgb, var(--sf-ink) 60%, var(--sf-paper, #fff))",
  "color-mix(in srgb, var(--sf-ink) 30%, var(--sf-paper, #fff))",
  "var(--sf-muted)",
];
/** One chip's size, in px. */
const CHIP = 22;
const BAR = `linear-gradient(90deg, ${CHIPS.map((c, i) => `${c} ${(i * 100) / CHIPS.length}% ${((i + 1) * 100) / CHIPS.length}%`).join(", ")})`;
const LINE = "var(--sf-line, color-mix(in srgb, var(--sf-ink) 18%, transparent))";

const CSS = `${BASE_CSS}
.ft { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); border-block-start: 1px solid ${LINE}; }
.ft *, .ft *::before, .ft *::after { box-sizing: border-box; }
.ft__bar { block-size: ${CHIP}px; background-image: ${BAR}; background-size: ${CHIP * CHIPS.length}px 100%; background-repeat: repeat-x; background-position: center top; }
.ft__in { position: relative; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: clamp(40px, 5vw, 76px) 20px; padding-inline: clamp(20px, 4vw, 64px); }
.ft__reg { position: absolute; inset-block-start: 14px; inline-size: 22px; block-size: 22px; border: 1.5px solid var(--sf-ink); border-radius: 50%; background: linear-gradient(var(--sf-ink), var(--sf-ink)) center / 100% 1.5px no-repeat, linear-gradient(var(--sf-ink), var(--sf-ink)) center / 1.5px 100% no-repeat; opacity: 0.7; }
.ft__reg--s { inset-inline-start: 8px; }
.ft__reg--e { inset-inline-end: 8px; }
.ft__grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 32px; }
.ft__intro { display: grid; gap: 16px; align-content: start; justify-items: start; }
.ft__brand { display: inline-flex; align-items: center; max-inline-size: 100%; color: inherit; text-decoration: none; }
.ft__name { max-inline-size: 100%; font-family: var(--sf-font-heading); font-size: clamp(36px, 5vw, 72px); font-weight: 700; line-height: 1.1; color: var(--sf-brand); overflow-wrap: anywhere; }
.ft__logo { block-size: 52px; inline-size: auto; max-inline-size: 100%; object-fit: contain; }
.ft__about { max-inline-size: 40ch; color: var(--sf-muted); }
.ft__col { display: flex; flex-direction: column; align-items: flex-start; }
.ft__h { margin-block-end: 6px; font-family: var(--sf-font-heading); font-size: 20px; font-weight: 700; }
.ft__link { display: inline-flex; align-items: center; min-block-size: 44px; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
.ft__link:hover { color: var(--sf-brand); text-decoration: underline; }
.ft a:focus-visible { outline-color: currentColor; }
.ft__base { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; margin-block-start: clamp(28px, 4vw, 56px); padding-block-start: 20px; border-block-start: 1.5px dashed ${LINE}; }
.ft__copy { font-size: 14px; color: var(--sf-muted); overflow-wrap: anywhere; }
.ft__tools { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.ft__tools:empty { display: none; }
.ft__el { min-block-size: 44px; }
${socialAndPayCss("ft")}
@media (min-width: 700px) { .ft__grid { grid-template-columns: minmax(0, 2fr) repeat(2, minmax(0, 1fr)); } }`;

const SCHEMA = {
  name: bi("الفوتر (ورقة تجربة الطباعة)", "Footer (print proof)"),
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

export function proofFooter(): KitSection {
  return { markup: MARKUP, css: CSS, schema: SCHEMA, style: false, motion: false };
}
