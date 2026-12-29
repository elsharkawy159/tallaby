/**
 * Mahd's footer (bespoke, `ft--pegs`): the page closes on a nursery's peg
 * rail. A wooden rail runs across its top edge with round pegs along it, in
 * the accent colour (`--sf-sun`, so it follows any colours a seller picks),
 * as a rail on a nursery wall holds the little hangers. Under it, on the soft
 * shelf colour, everything is centred: the store's name, its about line and
 * social links, the pages and the contact details as two quiet rows of links,
 * then a base row with the copyright, the payment methods and the tools
 * (language, dark mode, account, app). The storefront adds only the Tallaby
 * credit after it and skips the tools it draws itself (kit README, "Header and
 * footer").
 *
 * Same settings as the kit footer (`kit/sections/footer.ts`), from the kit's
 * shared chrome snippets: the about line (else the store description), the
 * copyright line, the logo text, the parts to show, and `link` blocks that
 * replace the store's pages. The rail is an even pattern, so it reads the same
 * in both directions. Logical properties only (RTL-safe), no script, no
 * motion (chrome never moves).
 */
import type { KitSection } from "../../kit/compose";
import { brandMarkup, field, LINK_BLOCK, linkLoop, paymentsMarkup, socialAndPayCss, socialMarkup, toggle } from "../../kit/snippets/chrome";
import { bi, tr } from "../../kit/snippets/i18n";
import { BASE_CSS } from "../../kit/styles/base";

const element = (type: string) => `{% store_element '${type}', class: 'ft__el' %}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign about = s.about | default: shop.description -%}
{%- assign has_contact = false -%}{%- if shop.phone or shop.email or shop.whatsapp_url or shop.address -%}{%- assign has_contact = true -%}{%- endif -%}
<footer class="ft ft--pegs" dir="{{ shop.dir }}">
<div class="ft__rail" aria-hidden="true"></div>
<div class="ft__in">
<div class="ft__intro">
${brandMarkup("ft", 200)}
{%- if about != blank -%}<p class="ft__about" data-setting="about">{{ about }}</p>{%- endif -%}
${socialMarkup("ft")}
</div>
{%- if s.show_pages -%}<nav class="ft__row" aria-label="${tr("الصفحات", "Pages")}">${linkLoop("ft__link")}</nav>{%- endif -%}
{%- if s.show_contact and has_contact -%}<nav class="ft__row ft__row--contact" aria-label="${tr("تواصل معنا", "Contact")}">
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

/** The space between two pegs, in px. */
const PEG_STEP = 96;
const WOOD = "var(--sf-sun, var(--sf-brand))";
const WOOD_DARK = `color-mix(in srgb, ${WOOD} 72%, var(--sf-ink))`;
const LINE = "var(--sf-line, color-mix(in srgb, var(--sf-ink) 18%, transparent))";
const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, var(--sf-paper, #fff)))";

const CSS = `${BASE_CSS}
.ft { box-sizing: border-box; background: ${SHELF}; color: var(--sf-ink); }
.ft *, .ft *::before, .ft *::after { box-sizing: border-box; }
.ft__rail { block-size: 34px; background-color: var(--sf-paper, #fff); background-image: radial-gradient(circle at 50% 22px, ${WOOD} 0 7px, ${WOOD_DARK} 7.5px 8.5px, transparent 9px), linear-gradient(to bottom, transparent 8px, ${WOOD} 8px 20px, ${WOOD_DARK} 20px 22px, transparent 22px); background-size: ${PEG_STEP}px 100%, 100% 100%; background-repeat: repeat-x, no-repeat; background-position: center top, center top; }
.ft__in { display: flex; flex-direction: column; align-items: center; gap: clamp(22px, 3vw, 34px); max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: clamp(40px, 5vw, 72px) 20px; padding-inline: clamp(20px, 4vw, 64px); text-align: center; }
.ft__intro { display: flex; flex-direction: column; align-items: center; gap: 14px; }
.ft__brand { display: inline-flex; align-items: center; max-inline-size: 100%; color: inherit; text-decoration: none; }
.ft__name { max-inline-size: 100%; font-family: var(--sf-font-heading); font-size: clamp(30px, 4vw, 52px); font-weight: 700; line-height: 1.15; color: var(--sf-ink); overflow-wrap: anywhere; }
.ft__logo { block-size: 52px; inline-size: auto; max-inline-size: 100%; object-fit: contain; }
.ft__about { max-inline-size: 42ch; color: var(--sf-muted); }
.ft__social { justify-content: center; }
.ft__row { display: flex; flex-wrap: wrap; justify-content: center; gap: 0 22px; }
.ft__row--contact { padding-block-start: 6px; border-block-start: 1px solid ${LINE}; }
.ft__link { display: inline-flex; align-items: center; min-block-size: 44px; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
.ft__link:hover { color: var(--sf-brand); text-decoration: underline; text-underline-offset: 0.22em; }
.ft a:focus-visible { outline-color: currentColor; }
.ft__base { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 14px 24px; inline-size: 100%; padding-block-start: 20px; border-block-start: 1px solid ${LINE}; }
.ft__copy { font-size: 15px; color: var(--sf-muted); overflow-wrap: anywhere; }
.ft__pay { justify-content: center; }
.ft__tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 4px; }
.ft__tools:empty { display: none; }
.ft__el { min-block-size: 44px; }
${socialAndPayCss("ft")}`;

const SCHEMA = {
  name: bi("الفوتر (علّاقة خشبية)", "Footer (peg rail)"),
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

export function pegFooter(): KitSection {
  return { markup: MARKUP, css: CSS, schema: SCHEMA, style: false, motion: false };
}
