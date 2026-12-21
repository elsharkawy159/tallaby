import type { KitSection } from "../compose";
import { field } from "../snippets/chrome";
import { ICON_BAG, ICON_HEART } from "../snippets/icons";
import { bi, tr } from "../snippets/i18n";

export const NAV_LAYOUTS = [
  { value: "tabs", label: bi("تبويبات بأيقونات", "Labeled tabs") },
  { value: "dock", label: bi("أيقونات عائمة", "Floating icon dock") },
  { value: "lift", label: bi("سلة بارزة في المنتصف", "Raised center cart") },
  { value: "split", label: bi("سلة منفصلة", "Separate cart button") },
  { value: "rail", label: bi("شريط أيقونات مع زر المتجر", "Icon rail with shop button") },
];

const icon = (path: string) =>
  `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;

const links = {
  home: { title: bi("الرئيسية", "Home"), href: "{{ routes.root_url }}", icon: icon("M3 10 12 3l9 7v11h-6v-7H9v7H3Z") },
  shop: { title: bi("المتجر", "Shop"), href: "{{ routes.collections_url }}", icon: icon("M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z") },
  saved: { title: bi("المفضلة", "Saved"), href: "{{ home }}profile/wishlist", icon: ICON_HEART },
  account: { title: bi("حسابي", "Account"), href: "{{ home }}profile", icon: icon("M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0") },
  cart: { title: bi("السلة", "Cart"), href: "{{ routes.cart_url }}", icon: ICON_BAG },
};

const railIcons = {
  home: icon("M3 11q0-1.6 1.3-2.6l5.8-4.7a3 3 0 0 1 3.8 0l5.8 4.7Q21 9.4 21 11l-.6 7.1Q20.2 21 17 21H7q-3.2 0-3.4-2.9Z M10 17h4"),
  shop: icon("M5 3h3q2 0 2 2v3q0 2-2 2H5q-2 0-2-2V5q0-2 2-2Z M17.5 2.5l4 4-4 4-4-4Z M5 14h3q2 0 2 2v3q0 2-2 2H5q-2 0-2-2v-3q0-2 2-2Z M16 14h3q2 0 2 2v3q0 2-2 2h-3q-2 0-2-2v-3q0-2 2-2Z"),
  saved: icon("M12 21C10 20 2 15 2 9a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 6-8 11-10 12Z"),
  account: icon("M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z M4 19c0-7 16-7 16 0q0 2-3 2H7q-3 0-3-2Z"),
  cart: icon("M7 7h10q2.5 0 2.8 3l.9 8q.2 3-3 3H6.3q-3.2 0-3-3l.9-8Q4.5 7 7 7Z M8.5 10V6a3.5 3.5 0 0 1 7 0v4"),
};

function link(key: keyof typeof links) {
  const item = links[key];
  const label = `{{ s.${key}_label | default: fallback }}`;
  const current = key === "shop" ? '{% if request.page_type == "catalog" and s.shop_url == blank %} aria-current="page"{% endif %}' : "";
  return `{%- capture fallback -%}${tr(item.title.ar, item.title.en)}{%- endcapture -%}
<a class="bn-link bn-${key}" href="{% if s.${key}_url != blank %}{{ s.${key}_url }}{% else %}${item.href}{% endif %}" aria-label="${label}"${current}>
  <span class="bn-icon">{% if s.layout == "rail" %}${railIcons[key]}{% else %}${item.icon}{% endif %}${key === "cart" ? '<span class="bn-count" data-tl-cart-count></span>' : ""}</span>
  <span class="bn-label" data-setting="${key}_label">${label}</span>
</a>`;
}

export function bottomNav(): KitSection {
  return {
    style: false,
    motion: false,
    schema: {
      name: bi("شريط التنقل السفلي (الموبايل)", "Bottom navigation bar (mobile)"),
      settings: [
        { id: "layout", type: "select", label: bi("التصميم", "Layout"), options: NAV_LAYOUTS, default: "tabs" },
        ...Object.entries(links).flatMap(([key, { title }]) => [
          field(`${key}_label`, title.ar, title.en, [title.ar, title.en]),
          { id: `${key}_url`, type: "url", label: bi(`رابط ${title.ar}`, `${title.en} link`) },
        ]),
      ],
    },
    markup: `{%- assign s = section.settings -%}
{%- assign home = routes.root_url | append: "/" | replace: "//", "/" -%}
<div class="sf-liquid-bottom-nav bn bn--{{ s.layout }}{% if request.design_mode %} bn-preview{% endif %}" dir="{{ shop.dir }}">
<nav aria-label="${tr("روابط المتجر", "Store shortcuts")}">
${link("home")}
${link("shop")}
{% if s.layout == "lift" %}${link("cart")}{% endif %}
${link("saved")}
${link("account")}
{% unless s.layout == "lift" %}${link("cart")}{% endunless %}
</nav>
</div>`,
    css: CSS,
  };
}

// The storefront reserves space after the footer. In the editor keep the bar
// in its section so it can be selected and moved without covering controls.
const CSS = `
.bn { display:none; --paper:var(--sf-paper,#fff); --ink:var(--sf-ink,#202638); --accent:var(--sf-brand,#2755cc); --on:var(--sf-brand-ink,#fff); --line:color-mix(in srgb,var(--ink) 15%,transparent); }
@media (max-width:767px) {
  .bn { display:block; }
}
.bn nav { box-sizing:border-box; position:fixed; inset-inline:0; inset-block-end:0; z-index:30; display:flex; align-items:center; background:var(--paper); color:var(--ink); padding:4px 4px calc(4px + env(safe-area-inset-bottom,0px)); border-block-start:1px solid var(--line); }
.bn-preview nav { position:relative; }
.bn .bn-link { display:flex; flex:1 1 0; min-inline-size:0; min-block-size:56px; align-items:center; justify-content:center; flex-direction:column; gap:3px; text-decoration:none; color:inherit; font-family:inherit; font-size:12px; font-weight:600; line-height:1.4; }
.bn .bn-link:focus-visible { outline:2px solid currentColor; outline-offset:-3px; }
.bn-label { max-inline-size:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.bn-icon { position:relative; display:grid; place-items:center; }
.bn-count { position:absolute; inset-block-start:-4px; inset-inline-end:-9px; padding-inline:4px; border-radius:20px; background:var(--accent); color:var(--on); font-size:10px; line-height:16px; }
.bn-count:empty { display:none; }
.bn--tabs .bn-link[aria-current] { color:var(--accent); box-shadow:inset 0 3px currentColor; }
.bn--dock nav, .bn--split nav { margin-inline:auto; inline-size:calc(100% - 24px); max-inline-size:420px; inset-block-end:calc(12px + env(safe-area-inset-bottom,0px)); padding:4px; border:0; }
.bn--dock nav { max-inline-size:320px; border-radius:40px; background:var(--ink); color:var(--paper); box-shadow:0 5px 18px #0003; }
.bn--dock .bn-link { min-block-size:48px; border-radius:40px; }
.bn--dock .bn-link[aria-current] { background:var(--paper); color:var(--ink); }
.bn--dock .bn-label, .bn--split .bn-link:not(.bn-cart) .bn-label { display:none; }
.bn--lift nav { border-radius:22px 22px 0 0; box-shadow:0 -5px 18px #0001; }
.bn--lift .bn-cart .bn-icon { margin-block-start:-22px; inline-size:50px; block-size:50px; border-radius:50%; background:var(--accent); color:var(--on); box-shadow:0 0 0 5px var(--paper); }
.bn--lift .bn-count { inset-block-start:0; inset-inline-end:0; background:var(--ink); color:var(--paper); }
.bn--split nav { padding:0; background:transparent; filter:drop-shadow(0 3px 8px #0002); }
.bn--split .bn-link { background:var(--paper); min-block-size:52px; }
.bn--split .bn-home { border-start-start-radius:16px; border-end-start-radius:16px; }
.bn--split .bn-account { border-start-end-radius:16px; border-end-end-radius:16px; }
.bn--split .bn-cart { margin-inline-start:10px; flex:2; flex-direction:row; gap:8px; border-radius:16px; background:var(--accent); color:var(--on); }
.bn--split .bn-count { inset-inline-end:auto; inset-inline-start:-9px; inset-block-start:-7px; background:var(--paper); color:var(--ink); }
.bn--split .bn-label { max-inline-size:58%; }
.bn--rail nav { padding:12px 10px calc(12px + env(safe-area-inset-bottom,0px)); border:0; border-radius:26px 26px 0 0; box-shadow:0 -4px 24px #14224312; }
.bn--rail .bn-link { min-block-size:46px; border-radius:30px; color:color-mix(in srgb,var(--ink) 82%,var(--paper)); }
.bn--rail .bn-icon svg { inline-size:24px; block-size:24px; }
.bn--rail .bn-link:not(.bn-shop) .bn-label { display:none; }
.bn--rail .bn-shop { flex:1.75; flex-direction:row; gap:8px; background:var(--accent); color:var(--on); font-size:14px; font-weight:700; box-shadow:0 4px 12px color-mix(in srgb,var(--accent) 22%,transparent); }
.bn--rail .bn-shop svg { inline-size:20px; block-size:20px; fill:currentColor; stroke-width:1; }
.bn--rail .bn-label { max-inline-size:55%; }
.bn--rail .bn-count { inset-block-start:-6px; inset-inline-end:-8px; box-shadow:0 0 0 2px var(--paper); }
.bn--rail .bn-link:active { opacity:.75; }
.bn-preview { display:grid; align-items:end; min-block-size:84px; max-inline-size:430px; margin-inline:auto; }
`;
