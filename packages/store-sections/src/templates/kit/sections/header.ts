/**
 * The kit header, in three looks, as a Liquid code section. A header written
 * as code is drawn alone (`isCodePart`): the storefront adds no logo, burger or
 * tools around it, so it brings all of them (see "Header and footer" in the
 * README). `placeChrome` marks it as such.
 */
import { CODE_PART_PROP } from "../../../config/header";
import type { SectionInstance, SiteConfig } from "../../../config/schema";
import { BASE_CSS } from "../styles/base";
import type { KitSection } from "../compose";
import { brandMarkup, field, LINK_BLOCK, linkLoop, toggle } from "../snippets/chrome";
import { ICON_BAG, ICON_CHEVRON, ICON_CLOSE, ICON_HEART, ICON_MENU } from "../snippets/icons";
import { bi, tr } from "../snippets/i18n";

export const HEADER_VARIANTS = ["bar", "centered", "minimal"] as const;
export type HeaderVariant = (typeof HEADER_VARIANTS)[number];

const element = (type: string) => `{% store_element '${type}', class: 'hd__el' %}`;

const MARKUP = (variant: HeaderVariant): string => {
  const inlineNav = variant !== "minimal";
  return `{%- assign s = section.settings -%}
{%- assign home = routes.root_url | append: "/" | replace: "//", "/" -%}
<header class="hd hd--${variant}" dir="{{ shop.dir }}">
{%- if s.announcement != blank -%}<div class="hd__note">{%- if s.announcement_link != blank -%}<a href="{{ s.announcement_link }}" data-setting="announcement">{{ s.announcement }}</a>{%- else -%}<span data-setting="announcement">{{ s.announcement }}</span>{%- endif -%}</div>{%- endif -%}
<div class="hd__bar">
${brandMarkup("hd")}
${
  inlineNav
    ? `<nav class="hd__nav" aria-label="${tr("القائمة الرئيسية", "Main menu")}">
{%- if s.show_categories and s.categories.size > 0 -%}<details class="hd__dd"><summary class="hd__link" data-setting="categories_label">{{ s.categories_label }}${ICON_CHEVRON}</summary><div class="hd__dd-panel">{%- for c in s.categories -%}<a class="hd__sub" href="{{ c.url }}">{{ c.title }}</a>{%- endfor -%}</div></details>{%- endif -%}
${linkLoop("hd__link")}
</nav>`
    : ""
}
<div class="hd__util">
{%- if s.show_wishlist -%}<a class="hd__icon" href="{{ home }}profile/wishlist" aria-label="${tr("المفضلة", "Wishlist")}">${ICON_HEART}</a>{%- endif -%}
{%- if s.show_account -%}${element("account_button")}{%- endif -%}
{%- if s.show_language -%}${element("language_switch")}{%- endif -%}
{%- if s.show_theme -%}${element("theme_switch")}{%- endif -%}
{%- if s.show_app -%}${element("app_button")}{%- endif -%}
</div>
<div class="hd__tools">
{%- if s.show_wishlist -%}<a class="hd__icon hd__wish" href="{{ home }}profile/wishlist" aria-label="${tr("المفضلة", "Wishlist")}">${ICON_HEART}</a>{%- endif -%}
{%- if s.show_search -%}${element("search")}{%- endif -%}
<a class="hd__icon hd__cart" href="{{ routes.cart_url }}" aria-label="${tr("السلة", "Cart")}">${ICON_BAG}<span class="hd__count" data-tl-cart-count></span></a>
<details class="hd__burger"><summary aria-label="${tr("القائمة", "Menu")}"><span class="hd__open">${ICON_MENU}</span><span class="hd__close">${ICON_CLOSE}</span><span class="hd__burger-label">${tr("القائمة", "Menu")}</span></summary>
<nav class="hd__panel" aria-label="${tr("القائمة", "Menu")}">
{%- if s.show_categories and s.categories.size > 0 -%}<span class="hd__mlabel" data-setting="categories_label">{{ s.categories_label }}</span>{%- for c in s.categories -%}<a class="hd__mlink hd__mlink--sub" href="{{ c.url }}">{{ c.title }}</a>{%- endfor -%}{%- endif -%}
${linkLoop("hd__mlink")}
</nav></details>
</div>
</div>
</header>`;
};

const LINE = "var(--sf-line, color-mix(in srgb, var(--sf-ink) 14%, transparent))";

const CSS = (variant: HeaderVariant): string => `${BASE_CSS}
.hd { position: relative; z-index: 20; box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); border-block-end: 1px solid ${LINE}; }
.hd *, .hd *::before, .hd *::after { box-sizing: border-box; }
.hd__note { padding-block: 9px; padding-inline: 16px; background: var(--sf-ink); color: var(--sf-paper, #fff); font-size: 13px; line-height: 1.5; text-align: center; overflow-wrap: anywhere; }
.hd__note a { text-decoration: none; }
.hd__note a:hover { text-decoration: underline; }
.hd__bar { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "brand tools" "util util"; align-items: center; column-gap: 12px; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: clamp(16px, 4vw, 48px); }
.hd__brand { grid-area: brand; display: flex; align-items: center; min-inline-size: 0; min-block-size: 60px; padding-block: 6px; text-decoration: none; }
.hd__name { max-inline-size: 100%; font-family: var(--sf-font-heading); font-size: clamp(20px, 2.2vw, 28px); font-weight: 700; line-height: 1.25; overflow-wrap: anywhere; }
.hd__logo { block-size: 38px; inline-size: auto; max-inline-size: 100%; object-fit: contain; }
.hd__nav { grid-area: nav; display: none; }
.hd__util { grid-area: util; display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
/* On a phone the heart sits with the other icons: alone on a second row it would cost the page 50 px. */
@media (max-width: 599px) { .hd__util > .hd__icon { display: none; } }
@media (min-width: 600px) { .hd__tools > .hd__wish { display: none; } }
.hd__util:empty { display: none; }
.hd__tools { grid-area: tools; display: flex; align-items: center; gap: 2px; }
.hd__el { min-block-size: 44px; }
.hd__icon { position: relative; display: inline-grid; place-items: center; min-block-size: 44px; min-inline-size: 44px; color: inherit; border-radius: 999px; text-decoration: none; }
.hd__icon:hover, .hd__burger summary:hover { background: color-mix(in srgb, var(--sf-ink) 8%, transparent); }
.hd__count { position: absolute; inset-block-start: 3px; inset-inline-end: 1px; display: inline-grid; place-items: center; min-inline-size: 18px; block-size: 18px; padding-inline: 4px; border-radius: 999px; background: var(--sf-brand); color: var(--sf-brand-ink); font-size: 11px; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }
.hd__count:empty { display: none; }
.hd summary { list-style: none; cursor: pointer; }
.hd summary::-webkit-details-marker { display: none; }
.hd__burger summary { display: inline-flex; align-items: center; gap: 8px; min-block-size: 44px; min-inline-size: 44px; justify-content: center; border-radius: 999px; }
.hd__burger-label { display: none; font-weight: 600; padding-inline-end: 8px; }
.hd__close, .hd__burger[open] .hd__open { display: none; }
.hd__burger[open] .hd__close { display: inline-grid; }
.hd__panel { position: absolute; inset-inline: 0; inset-block-start: 100%; display: flex; flex-direction: column; max-block-size: 75vh; overflow-y: auto; padding-block: 8px 20px; padding-inline: clamp(16px, 4vw, 48px); background: var(--sf-paper, #fff); border-block-end: 1px solid ${LINE}; box-shadow: 0 18px 30px -18px color-mix(in srgb, var(--sf-ink) 35%, transparent); }
.hd__mlink { display: flex; align-items: center; min-block-size: 48px; padding-block: 4px; font-size: 18px; text-decoration: none; border-block-end: 1px solid ${LINE}; overflow-wrap: anywhere; }
.hd__mlink--sub { padding-inline-start: 16px; font-size: 16px; }
.hd__mlabel { padding-block: 14px 4px; font-size: 14px; color: var(--sf-muted); }
.hd__link { position: relative; display: inline-flex; align-items: center; gap: 6px; min-block-size: 44px; padding-inline: 12px; font-weight: 500; text-decoration: none; }
.hd__link::after { content: ""; position: absolute; inset-inline-start: 12px; inset-block-end: 8px; inline-size: 0; block-size: 2px; background: currentColor; transition: inline-size 0.25s ease; }
.hd__link:hover::after, .hd__dd[open] > .hd__link::after { inline-size: calc(100% - 24px); }
.hd__dd { position: relative; }
.hd__dd[open] svg { transform: rotate(180deg); }
.hd__dd-panel { position: absolute; inset-inline-start: 0; inset-block-start: 100%; z-index: 5; display: flex; flex-direction: column; min-inline-size: 220px; padding: 8px; background: var(--sf-paper, #fff); border: 1px solid ${LINE}; border-radius: var(--sf-radius); box-shadow: 0 16px 28px -16px color-mix(in srgb, var(--sf-ink) 35%, transparent); }
.hd__sub { display: flex; align-items: center; min-block-size: 44px; padding-inline: 12px; border-radius: calc(var(--sf-radius) / 2); text-decoration: none; overflow-wrap: anywhere; }
.hd__sub:hover { background: color-mix(in srgb, var(--sf-ink) 8%, transparent); }
@media (prefers-reduced-motion: reduce) { .hd__link::after { transition: none; } }
@media (min-width: 600px) {
  .hd__bar { grid-template-columns: minmax(0, 1fr) auto auto; grid-template-areas: "brand util tools"; }
  .hd__util { padding-block-end: 0; flex-wrap: nowrap; }
}
${VARIANT_CSS[variant]}`;

const VARIANT_CSS: Record<HeaderVariant, string> = {
  bar: `@media (min-width: 960px) {
  .hd__bar { grid-template-columns: auto minmax(0, 1fr) auto auto; grid-template-areas: "brand nav util tools"; column-gap: 20px; }
  .hd__nav { display: flex; flex-wrap: wrap; align-items: center; }
  .hd__util { padding-block-end: 0; }
  .hd__burger { display: none; }
}`,
  centered: `.hd__name { font-size: clamp(22px, 3vw, 40px); }
@media (min-width: 960px) {
  .hd__bar { grid-template-columns: 1fr auto 1fr; grid-template-areas: "util brand tools" "nav nav nav"; }
  .hd__brand { justify-self: center; min-block-size: 84px; }
  .hd__util { padding-block-end: 0; justify-self: start; }
  .hd__tools { justify-self: end; }
  .hd__nav { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; border-block: 1px solid ${LINE}; }
  .hd__burger { display: none; }
}`,
  minimal: `.hd__burger-label { display: inline; }
.hd__panel { display: grid; grid-template-columns: minmax(0, 1fr); }
.hd__mlink { font-family: var(--sf-font-heading); font-size: clamp(22px, 4vw, 34px); min-block-size: 64px; }
.hd__mlink--sub { font-size: 18px; min-block-size: 48px; }
.hd__mlabel { grid-column: 1 / -1; }
@media (min-width: 700px) { .hd__panel { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 48px; } }
@media (min-width: 960px) {
  .hd__bar { grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: "brand util tools"; column-gap: 20px; }
  .hd__util { padding-block-end: 0; justify-self: end; }
}`,
};

const SCHEMA = (variant: HeaderVariant) => ({
  name: bi(`الهيدر (${{ bar: "شريط", centered: "متوسّط", minimal: "بسيط" }[variant]})`, `Header (${variant})`),
  settings: [
    field("announcement", "نص الشريط العلوي", "Announcement text"),
    { id: "announcement_link", type: "url", label: bi("رابط الشريط العلوي", "Announcement link") },
    field("logo_text", "نص الشعار (إن لم يوجد شعار)", "Logo text (when there is no logo)"),
    toggle("show_search", "إظهار البحث", "Show search", true),
    toggle("show_account", "إظهار الحساب", "Show account", true),
    toggle("show_language", "إظهار تبديل اللغة", "Show language switch", true),
    toggle("show_theme", "إظهار تبديل الوضع الداكن", "Show dark mode switch", false),
    toggle("show_wishlist", "إظهار المفضلة", "Show wishlist", false),
    toggle("show_app", "إظهار زر التطبيق", "Show app button", false),
    toggle("show_categories", "قائمة الأقسام", "Categories menu", true),
    field("categories_label", "اسم قائمة الأقسام", "Categories menu name", ["تسوّق", "Shop"]),
    { id: "categories", type: "collection_list", label: bi("الأقسام", "Categories"), default: { source: "all", limit: 6 } },
  ],
  blocks: [LINK_BLOCK],
});

export function headerSection(variant: HeaderVariant): KitSection {
  return { markup: MARKUP(variant), css: CSS(variant), schema: SCHEMA(variant), style: false, motion: false };
}

/**
 * Sets the config's header and footer. Both are marked as the store's own code
 * (`CODE_PART_PROP`), the only way `drawChrome` leaves them alone; without the
 * mark the storefront would draw a second logo and menu around them.
 */
export function placeChrome(config: SiteConfig, chrome: { header: SectionInstance; footer: SectionInstance }): SiteConfig {
  const own = (instance: SectionInstance): SectionInstance => ({ ...structuredClone(instance), props: { ...instance.props, [CODE_PART_PROP]: true } });
  config.header = own(chrome.header);
  config.footer = own(chrome.footer);
  return config;
}
