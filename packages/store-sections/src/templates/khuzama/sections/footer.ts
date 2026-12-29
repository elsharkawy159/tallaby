/**
 * Khuzama's footer (bespoke, `ft--arch`): the page closes the way a small
 * boutique's window does, on the brand colour under a shallow arch. Everything
 * is centred, as on a shop sign: the store's name set large in the heading
 * face, its about line, the social links, then one row of the store's pages
 * and the contact details, and a base row with the copyright, the payment
 * methods and the tools (language, dark mode, account, app). The arch is the
 * footer's own top edge (two equal elliptical corners), so it reads the same
 * in both directions. The storefront adds only the Tallaby credit after it
 * and skips the tools it draws itself (kit README, "Header and footer").
 *
 * Same settings as the kit footer (`kit/sections/footer.ts`), from the kit's
 * shared chrome snippets: the about line (else the store description), the
 * copyright line, the logo text, the parts to show, and `link` blocks that
 * replace the store's pages. Logical properties only (RTL-safe), no script,
 * no motion (chrome never moves). No React here.
 */
import type { KitSection } from "../../kit/compose";
import { brandMarkup, field, LINK_BLOCK, linkLoop, paymentsMarkup, socialAndPayCss, socialMarkup, toggle } from "../../kit/snippets/chrome";
import { bi, tr } from "../../kit/snippets/i18n";
import { BASE_CSS } from "../../kit/styles/base";

const element = (type: string) => `{% store_element '${type}', class: 'ft__el' %}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign about = s.about | default: shop.description -%}
{%- assign has_contact = false -%}{%- if shop.phone or shop.email or shop.whatsapp_url or shop.address -%}{%- assign has_contact = true -%}{%- endif -%}
<footer class="ft ft--arch" dir="{{ shop.dir }}">
<div class="ft__in">
${brandMarkup("ft", 220)}
{%- if about != blank -%}<p class="ft__about" data-setting="about">{{ about }}</p>{%- endif -%}
${socialMarkup("ft")}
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

/** Soft text and lines on the brand colour: its own text colour mixed in, so they follow any theme. */
const soft = (amount: number) => `color-mix(in srgb, var(--sf-brand-ink) ${amount}%, var(--sf-brand))`;
/** How deep the arch dips at the sides. */
const ARCH = "clamp(36px, 7vw, 96px)";

const CSS = `${BASE_CSS}
.ft { box-sizing: border-box; margin-block-start: clamp(24px, 4vw, 56px); background: var(--sf-brand); color: var(--sf-brand-ink); border-start-start-radius: 50% ${ARCH}; border-start-end-radius: 50% ${ARCH}; }
.ft *, .ft *::before, .ft *::after { box-sizing: border-box; }
.ft__in { display: flex; flex-direction: column; align-items: center; gap: 18px; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: calc(${ARCH} + 24px) 24px; padding-inline: clamp(20px, 4vw, 64px); text-align: center; }
.ft__brand { display: inline-flex; align-items: center; max-inline-size: 100%; color: inherit; text-decoration: none; }
.ft__name { max-inline-size: 100%; font-family: var(--sf-font-heading); font-size: clamp(36px, 6vw, 84px); font-weight: 800; line-height: 1.08; overflow-wrap: anywhere; }
.ft__logo { block-size: 60px; inline-size: auto; max-inline-size: 100%; object-fit: contain; }
.ft__about { max-inline-size: 40ch; color: ${soft(88)}; }
.ft a:focus-visible { outline-color: currentColor; }
.ft__row { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0 22px; }
.ft__row--contact { font-size: 15px; color: ${soft(88)}; }
.ft__link { display: inline-flex; align-items: center; min-block-size: 44px; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
.ft__link:hover { text-decoration: underline; text-underline-offset: 0.25em; }
.ft__base { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 12px 24px; inline-size: 100%; margin-block-start: clamp(12px, 2.5vw, 32px); padding-block-start: 20px; border-block-start: 1px solid ${soft(26)}; }
.ft__copy { font-size: 14px; color: ${soft(84)}; overflow-wrap: anywhere; }
.ft__tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 4px; }
.ft__tools:empty { display: none; }
.ft__el { min-block-size: 44px; }
${socialAndPayCss("ft")}
.ft__social { justify-content: center; }
.ft__social a:hover { background: var(--sf-brand-ink); color: var(--sf-brand); border-color: var(--sf-brand-ink); }`;

const SCHEMA = {
  name: bi("الفوتر (قوس)", "Footer (arch)"),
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

export function archFooter(): KitSection {
  return { markup: MARKUP, css: CSS, schema: SCHEMA, style: false, motion: false };
}
