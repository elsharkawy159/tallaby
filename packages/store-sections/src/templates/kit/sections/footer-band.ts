/**
 * The band footer (F-179): the page ends on the brand. A colour, a drawn edge
 * on top and the store's name as large as the page, then its categories,
 * pages and contact details. The same settings as the kit footer where they
 * mean the same thing. Logical CSS, no script, no motion.
 */
import type { KitSection } from "../compose";
import { brandMarkup, field, LINK_BLOCK, linkLoop, paymentsMarkup, socialAndPayCss, socialMarkup, toggle } from "../snippets/chrome";
import { edgeCss, edgeOptions } from "../snippets/edges";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { BASE_CSS } from "../styles/base";

const element = (type: string) => `{% store_element '${type}', class: 'fb__el' %}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign about = s.about | default: shop.description -%}
{%- assign has_contact = false -%}{%- if shop.phone or shop.email or shop.whatsapp_url or shop.address -%}{%- assign has_contact = true -%}{%- endif -%}
<footer class="fb fb--{{ s.tone }}" dir="{{ shop.dir }}">
<div class="fb__edge fb__edge--{{ s.edge }}" aria-hidden="true"></div>
<div class="fb__in">
<div class="fb__grid">
<div class="fb__intro">${brandMarkup("fb", 220)}
{%- if about != blank -%}<p class="fb__about" data-setting="about">{{ about }}</p>{%- endif -%}
${socialMarkup("fb")}</div>
{%- if s.categories.size > 0 -%}<nav class="fb__col" aria-label="${tr("الأقسام", "Categories")}"><p class="fb__h">${tr("تسوّق", "Shop")}</p>{%- for c in s.categories -%}<a class="fb__link" href="{{ c.url }}">{{ c.title }}</a>{%- endfor -%}</nav>{%- endif -%}
{%- if s.show_pages -%}<nav class="fb__col" aria-label="${tr("الصفحات", "Pages")}"><p class="fb__h">${tr("الصفحات", "Pages")}</p>${linkLoop("fb__link")}</nav>{%- endif -%}
{%- if s.show_contact and has_contact -%}<div class="fb__col"><p class="fb__h">${tr("تواصل معنا", "Contact")}</p>
{%- if shop.phone -%}<a class="fb__link" href="{{ shop.phone_url }}" dir="ltr">{{ shop.phone }}</a>{%- endif -%}
{%- if shop.whatsapp_url -%}<a class="fb__link" href="{{ shop.whatsapp_url }}">WhatsApp</a>{%- endif -%}
{%- if shop.email -%}<a class="fb__link" href="{{ shop.email_url }}">{{ shop.email }}</a>{%- endif -%}
{%- if shop.address -%}<span class="fb__link">{{ shop.address }}</span>{%- endif -%}</div>{%- endif -%}
</div>
{%- if s.big_name -%}<p class="fb__big" aria-hidden="true">{{ s.logo_text | default: shop.name }}</p>{%- endif -%}
<div class="fb__base">
<p class="fb__copy" data-setting="copyright">{%- if s.copyright != blank -%}{{ s.copyright }}{%- else -%}© {{ shop.name }}{%- endif -%}</p>
${paymentsMarkup("fb")}
<div class="fb__tools">
{%- if s.show_language -%}${element("language_switch")}{%- endif -%}
{%- if s.show_theme -%}${element("theme_switch")}{%- endif -%}
{%- if s.show_account -%}${element("account_button")}{%- endif -%}
{%- if s.show_app -%}${element("app_button")}{%- endif -%}
</div></div>
</div></footer>`;

const PAD = "clamp(20px, 4vw, 64px)";

const CSS = `${BASE_CSS}
.fb { --fb-bg: var(--sf-ink); --fb-ink: var(--sf-paper, #fff); position: relative; box-sizing: border-box; background: var(--fb-bg); color: var(--fb-ink); }
.fb *, .fb *::before, .fb *::after { box-sizing: border-box; }
.fb--brand { --fb-bg: var(--sf-brand); --fb-ink: var(--sf-brand-ink); }
.fb--shelf { --fb-bg: var(--sf-shelf); --fb-ink: var(--sf-ink); }
.fb--paper { --fb-bg: var(--sf-paper, #fff); --fb-ink: var(--sf-ink); }
.fb__edge { position: absolute; inset-inline: 0; inset-block-end: 100%; }
${edgeCss(".fb__edge", "var(--fb-bg)")}
.fb__edge--checker, .fb__edge--scallop { transform: scaleY(-1); }
.fb__edge--zigzag { transform: none; }
.fb__edge--dashes { inset-block: 14px auto; background: repeating-linear-gradient(90deg, var(--fb-ink) 0 24px, transparent 0 42px); opacity: 0.5; }
.fb__in { overflow: hidden; max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(44px, 5vw, 84px) ${PAD} 22px; }
.fb__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 32px 20px; }
.fb__intro { display: grid; grid-column: 1 / -1; gap: 14px; align-content: start; justify-items: start; }
.fb__brand { display: inline-flex; align-items: center; min-block-size: 48px; min-inline-size: 48px; color: inherit; text-decoration: none; }
.fb__name { font-family: var(--sf-font-heading); font-size: clamp(28px, 2.6vw, 40px); font-weight: 800; line-height: 1.3; }
.fb__logo { block-size: 56px; inline-size: auto; max-inline-size: 100%; object-fit: contain; }
.fb__about { max-inline-size: 38ch; font-size: 17px; }
.fb__col { display: flex; flex-direction: column; align-items: flex-start; min-inline-size: 0; }
.fb__h { margin-block-end: 6px; font-family: var(--sf-font-heading); font-size: 20px; font-weight: 700; }
.fb__link { display: inline-flex; align-items: center; min-block-size: 44px; min-inline-size: 44px; color: inherit; font-size: 16px; text-decoration: none; overflow-wrap: anywhere; }
.fb__link:hover { text-decoration: underline; }
.fb a:focus-visible { outline-color: currentColor; }
.fb__big { margin-block: clamp(20px, 3vw, 44px) 0; font-family: var(--sf-font-heading); font-size: clamp(84px, 21vw, 340px); font-weight: 800; line-height: 1.25; text-align: center; white-space: nowrap; color: color-mix(in srgb, var(--fb-ink) 13%, var(--fb-bg)); }
.fb__base { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px; margin-block-start: 26px; padding-block-start: 18px; border-block-start: 1px solid color-mix(in srgb, var(--fb-ink) 24%, transparent); }
.fb__big + .fb__base { margin-block-start: 0; }
.fb__copy { font-size: 14px; }
.fb__tools { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.fb__el { min-block-size: 44px; }
${socialAndPayCss("fb")}
.fb__social a:hover { background: var(--fb-ink); color: var(--fb-bg); border-color: var(--fb-ink); }
@media (min-width: 900px) { .fb__grid { grid-template-columns: minmax(0, 2fr) repeat(3, minmax(0, 1fr)); gap: 40px; } .fb__intro { grid-column: auto; } }`;

export function footerBand(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    style: false,
    motion: false,
    schema: {
      name: bi("الفوتر (شريط ملوّن)", "Footer (colour band)"),
      settings: [
        field("about", "نبذة قصيرة (وإلا وصف المتجر)", "Short about text (else the store description)", ["", ""], "textarea"),
        field("copyright", "نص الحقوق", "Copyright text"),
        field("logo_text", "نص الشعار (إن لم يوجد شعار)", "Logo text (when there is no logo)"),
        choice("tone", ["اللون", "Colour"], [["ink", "داكن", "Dark"], ["brand", "اللون الأساسي", "Brand"], ["shelf", "لون هادئ", "Soft"], ["paper", "لون الصفحة", "Page"]]),
        { id: "edge", type: "select", label: bi("الحافة العلوية", "Top edge"), default: "none", options: edgeOptions },
        toggle("big_name", "اسم المتجر بخط كبير", "Store name in large type", true),
        { id: "categories", type: "collection_list", label: bi("الأقسام", "Categories"), limit: 8, default: { source: "all", limit: 5 } },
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
    },
  };
}
