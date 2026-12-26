/**
 * The band header (F-179): a header with a colour of its own. Beside the kit
 * header it adds what a shopper on a phone needs most, the store's categories
 * as a row that is always in view (`cats`), a colour (`tone`), a floating
 * rounded shape, a drawn edge and an announcement that can move.
 *
 * Every link is the store's own: its categories, its pages (`menu.links`) or
 * the seller's `link` blocks. No script: the menu is a `<details>`.
 */
import type { KitSection } from "../compose";
import { brandMarkup, field, LINK_BLOCK, linkLoop, toggle } from "../snippets/chrome";
import { edgeCss, edgeOptions } from "../snippets/edges";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { ICON_BAG, ICON_CLOSE, ICON_HEART, ICON_MENU } from "../snippets/icons";
import { BASE_CSS } from "../styles/base";

const element = (type: string) => `{% store_element '${type}', class: 'hb__el' %}`;
const NOTE = `{%- if s.announcement_link != blank -%}<a href="{{ s.announcement_link }}">{{ s.announcement }}</a>{%- else -%}<span>{{ s.announcement }}</span>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign home = routes.root_url | append: "/" | replace: "//", "/" -%}
<header class="hb hb--{{ s.tone }} hb--{{ s.shape }} hb--logo-{{ s.logo_place }}" dir="{{ shop.dir }}">
{%- if s.announcement != blank -%}<div class="hb__note hb__note--{{ s.announce }}" data-setting="announcement">
{%- if s.announce == "moving" -%}<div class="hb__run">{%- for i in (1..2) -%}<div class="hb__set"{% if i == 2 %} aria-hidden="true"{% endif %}>{%- for j in (1..6) -%}{%- if i == 1 and j == 1 -%}${NOTE}{%- else -%}<span aria-hidden="true">{{ s.announcement }}</span>{%- endif -%}{%- endfor -%}</div>{%- endfor -%}</div>{%- else -%}${NOTE}{%- endif -%}
</div>{%- endif -%}
<div class="hb__shell"><div class="hb__bar">
<details class="hb__burger"><summary aria-label="${tr("القائمة", "Menu")}"><span class="hb__open">${ICON_MENU}</span><span class="hb__close">${ICON_CLOSE}</span></summary>
<nav class="hb__panel" aria-label="${tr("القائمة", "Menu")}">
{%- for c in s.categories -%}<a class="hb__mcat" href="{{ c.url }}">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" sizes="56px">{%- endif -%}<span>{{ c.title }}</span></a>{%- endfor -%}
${linkLoop("hb__mlink")}
</nav></details>
${brandMarkup("hb", 180)}
<nav class="hb__nav" aria-label="${tr("القائمة الرئيسية", "Main menu")}">
{%- if s.nav == "categories" and s.categories.size > 0 -%}{%- for c in s.categories -%}<a class="hb__link" href="{{ c.url }}">{{ c.title }}</a>{%- endfor -%}{%- else -%}${linkLoop("hb__link")}{%- endif -%}
</nav>
<div class="hb__tools">
{%- if s.show_language -%}<span class="hb__wide">${element("language_switch")}</span>{%- endif -%}
{%- if s.show_account -%}<span class="hb__wide">${element("account_button")}</span>{%- endif -%}
{%- if s.show_wishlist -%}<a class="hb__icon hb__wide" href="{{ home }}profile/wishlist" aria-label="${tr("المفضلة", "Wishlist")}">${ICON_HEART}</a>{%- endif -%}
{%- if s.show_search -%}${element("search")}{%- endif -%}
<a class="hb__icon hb__cart" href="{{ routes.cart_url }}" aria-label="${tr("السلة", "Cart")}">${ICON_BAG}<span class="hb__count" data-tl-cart-count></span></a>
</div>
</div></div>
{%- if s.cats != "none" and s.categories.size > 0 -%}<nav class="hb__cats hb__cats--{{ s.cats }}" aria-label="${tr("الأقسام", "Categories")}"><div class="hb__row">
{%- for c in s.categories -%}<a class="hb__cat" href="{{ c.url }}">{{ c.title }}</a>{%- endfor -%}
</div></nav>{%- endif -%}
<div class="hb__edge hb__edge--{{ s.edge }}" aria-hidden="true"></div>
</header>`;

const PAD = "clamp(14px, 4vw, 64px)";

const CSS = `${BASE_CSS}
.hb { --hb-bg: var(--sf-paper, #fff); --hb-ink: var(--sf-ink); position: relative; z-index: 20; box-sizing: border-box; color: var(--hb-ink); }
.hb *, .hb *::before, .hb *::after { box-sizing: border-box; }
.hb--brand { --hb-bg: var(--sf-brand); --hb-ink: var(--sf-brand-ink); }
.hb--ink { --hb-bg: var(--sf-ink); --hb-ink: var(--sf-paper, #fff); }
.hb--shelf { --hb-bg: var(--sf-shelf); }
.hb__shell { position: relative; background: var(--hb-bg); }
.hb__bar { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 4px 10px; min-block-size: 64px; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: ${PAD}; }
.hb__note { overflow: hidden; padding-block: 9px; background: var(--sf-ink); color: var(--sf-paper, #fff); font-size: 14px; font-weight: 600; line-height: 1.5; text-align: center; }
.hb--ink .hb__note { background: var(--sf-brand); color: var(--sf-brand-ink); }
.hb__note--still { padding-inline: 16px; }
.hb__note a { text-decoration: none; }
.hb__run, .hb__set { display: flex; }
.hb__run { inline-size: max-content; animation: hb-run 40s linear infinite; }
[dir="rtl"] .hb__run { animation-name: hb-run-rtl; }
.hb__note:hover .hb__run { animation-play-state: paused; }
.hb__set > * { display: inline-flex; align-items: center; white-space: nowrap; }
.hb__set > *::after { content: ""; inline-size: 7px; block-size: 7px; margin-inline: 28px; border-radius: 2px; background: var(--sf-sun, currentColor); transform: rotate(45deg); }
@keyframes hb-run { to { transform: translateX(-50%); } }
@keyframes hb-run-rtl { to { transform: translateX(50%); } }
.hb__brand { display: flex; align-items: center; min-inline-size: 0; min-block-size: 56px; color: inherit; text-decoration: none; }
.hb__name { max-inline-size: 100%; font-family: var(--sf-font-heading); font-size: clamp(24px, 2.6vw, 38px); font-weight: 800; line-height: 1.3; overflow-wrap: anywhere; }
.hb__logo { block-size: 44px; inline-size: auto; max-inline-size: 100%; object-fit: contain; }
.hb__nav { display: none; }
.hb__link { position: relative; display: inline-flex; align-items: center; min-block-size: 44px; padding-inline: 14px; border-radius: 999px; font-size: 16px; font-weight: 700; text-decoration: none; white-space: nowrap; }
.hb__link:hover { background: color-mix(in srgb, var(--hb-ink) 12%, transparent); }
.hb__tools { display: flex; align-items: center; gap: 4px; }
.hb__wide { display: none; }
.hb__el { min-block-size: 44px; }
.hb__icon { position: relative; display: inline-grid; place-items: center; min-block-size: 46px; min-inline-size: 46px; border-radius: 999px; color: inherit; text-decoration: none; }
.hb__icon:hover, .hb__burger summary:hover { background: color-mix(in srgb, var(--hb-ink) 12%, transparent); }
.hb__cart { background: var(--hb-ink); color: var(--hb-bg); }
.hb__cart:hover { background: color-mix(in srgb, var(--hb-ink) 86%, var(--hb-bg)); }
.hb__count { position: absolute; inset-block-start: -3px; inset-inline-end: -3px; display: inline-grid; place-items: center; min-inline-size: 21px; block-size: 21px; padding-inline: 5px; border: 2px solid var(--hb-bg); border-radius: 999px; background: var(--sf-sun, var(--sf-brand)); color: var(--sf-ink); font-size: 11px; font-weight: 800; line-height: 1; }
.hb__count:empty { display: none; }
.hb summary { display: inline-grid; place-items: center; min-block-size: 46px; min-inline-size: 46px; margin-inline-start: -10px; border-radius: 999px; list-style: none; cursor: pointer; }
.hb summary::-webkit-details-marker { display: none; }
.hb__close, .hb__burger[open] .hb__open { display: none; }
.hb__burger[open] .hb__close { display: inline-grid; }
.hb__panel { position: absolute; inset-inline: 0; inset-block-start: 100%; z-index: 6; display: grid; gap: 4px; max-block-size: 76vh; overflow-y: auto; padding: 14px ${PAD} 26px; background: var(--sf-paper, #fff); color: var(--sf-ink); box-shadow: 0 24px 40px -24px color-mix(in srgb, var(--sf-ink) 45%, transparent); }
.hb__mcat { display: flex; align-items: center; gap: 14px; min-block-size: 60px; font-family: var(--sf-font-heading); font-size: 20px; font-weight: 700; text-decoration: none; }
.hb__mcat img { inline-size: 52px; block-size: 52px; border-radius: var(--sf-radius); object-fit: cover; }
.hb__mlink { display: flex; align-items: center; min-block-size: 46px; border-block-start: 1px solid color-mix(in srgb, var(--sf-ink) 12%, transparent); font-size: 16px; text-decoration: none; }
.hb__cats { background: var(--hb-bg); }
.hb__row { display: flex; gap: 6px; overflow-x: auto; max-inline-size: var(--sf-max-width); margin-inline: auto; padding: 4px ${PAD} 12px; scrollbar-width: none; }
.hb__row::-webkit-scrollbar { display: none; }
.hb__cat { display: inline-flex; flex: none; align-items: center; min-block-size: 44px; padding-inline: 16px; border-radius: 999px; background: color-mix(in srgb, var(--hb-ink) 11%, transparent); font-size: 15px; font-weight: 700; text-decoration: none; }
.hb__cat:hover { background: var(--hb-ink); color: var(--hb-bg); }
${edgeCss(".hb__edge", "var(--hb-bg)")}
.hb__edge { position: absolute; inset-inline: 0; inset-block-start: 100%; }
.hb--float .hb__shell { margin: 10px clamp(8px, 2vw, 28px); border-radius: 999px; box-shadow: 0 10px 30px -14px color-mix(in srgb, var(--sf-ink) 40%, transparent); }
.hb--float .hb__bar { padding-inline: 22px 10px; }
.hb--float .hb__panel { inset-block-start: calc(100% + 8px); border-radius: 28px; padding-inline: 24px; }
.hb--float .hb__cats { --hb-ink: var(--sf-ink); --hb-bg: var(--sf-paper, #fff); background: transparent; color: var(--sf-ink); }
@media (max-width: 959px) { .hb--logo-center .hb__brand { justify-content: center; } }
@media (min-width: 960px) {
  .hb__bar { column-gap: 28px; min-block-size: 80px; }
  .hb__bar { grid-template-columns: auto minmax(0, 1fr) auto; }
  .hb__burger { display: none; }
  .hb__nav { display: flex; flex-wrap: wrap; align-items: center; }
  .hb__wide { display: inline-flex; }
  .hb__cats--phone { display: none; }
  .hb--logo-center .hb__bar { grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); }
  .hb--logo-center .hb__nav { order: -1; }
  .hb--logo-center .hb__tools { justify-self: end; }
}
@media (prefers-reduced-motion: reduce) { .hb__run { animation: none; } }`;

export function headerBand(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    style: false,
    motion: false,
    schema: {
      name: bi("الهيدر (شريط ملوّن)", "Header (colour band)"),
      settings: [
        field("announcement", "نص الشريط العلوي", "Announcement text"),
        { id: "announcement_link", type: "url", label: bi("رابط الشريط العلوي", "Announcement link") },
        choice("announce", ["حركة الشريط العلوي", "Announcement"], [["still", "ثابت", "Still"], ["moving", "متحرك", "Moving"]]),
        field("logo_text", "نص الشعار (إن لم يوجد شعار)", "Logo text (when there is no logo)"),
        choice("tone", ["اللون", "Colour"], [["paper", "لون الصفحة", "Page"], ["brand", "اللون الأساسي", "Brand"], ["ink", "داكن", "Dark"], ["shelf", "لون هادئ", "Soft"]]),
        choice("shape", ["الشكل", "Shape"], [["flush", "بعرض الصفحة", "Full width"], ["float", "شريط مستدير", "Rounded bar"]]),
        choice("logo_place", ["مكان الشعار", "Logo position"], [["start", "في البداية", "At the start"], ["center", "في المنتصف", "Centred"]]),
        { id: "edge", type: "select", label: bi("الحافة السفلية", "Bottom edge"), default: "none", options: edgeOptions },
        choice("nav", ["روابط القائمة", "Menu links"], [["categories", "أقسام المتجر", "Store categories"], ["pages", "صفحات المتجر", "Store pages"]]),
        choice("cats", ["صف الأقسام", "Categories row"], [["phone", "على الهاتف فقط", "Phones only"], ["always", "دائمًا", "Always"], ["none", "بدون", "None"]]),
        { id: "categories", type: "collection_list", label: bi("الأقسام", "Categories"), limit: 10, default: { source: "all", limit: 6 } },
        toggle("show_search", "إظهار البحث", "Show search", true),
        toggle("show_account", "إظهار الحساب", "Show account", true),
        toggle("show_language", "إظهار تبديل اللغة", "Show language switch", true),
        toggle("show_wishlist", "إظهار المفضلة", "Show wishlist", true),
      ],
      blocks: [LINK_BLOCK],
    },
  };
}
