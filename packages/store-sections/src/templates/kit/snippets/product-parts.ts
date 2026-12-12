/**
 * What the product grid and rail share: the settings and the section markup
 * around the list. No products draws nothing (a store that has none yet shows
 * no empty heading); an empty heading, line or view-all hides its part.
 */
import { bi } from "./i18n";
import { productCard, productCardCss, productCardSettings, type CardStyle } from "./product-card";

export const productSettings = (limit: number) => [
  { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("وصل حديثًا", "New in") },
  { id: "line", type: "text", label: bi("الوصف", "Description"), default: bi("", "") },
  { id: "button", type: "text", label: bi("نص رابط عرض الكل", "View-all text"), default: bi("عرض الكل", "View all") },
  { id: "link", type: "url", label: bi("رابط عرض الكل", "View-all link") },
  { id: "items", type: "product_list", label: bi("المنتجات", "Products"), limit: 12, default: { source: "newest", limit } },
  ...productCardSettings(),
];

/** `pre` is the BEM block (`pg` or `pr`). */
export const productsMarkup = (pre: string, variant: string, card: { sizes: string; style: CardStyle }): string => `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
{%- assign has_all = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_all = true -%}{%- endif -%}
<section class="${pre} ${pre}--${variant}" dir="{{ shop.dir }}">
<div class="wrap ${pre}__wrap">
{%- if s.heading != blank or has_all -%}<div class="${pre}__head">{%- if s.heading != blank -%}<h2 class="${pre}__title">{{ s.heading }}</h2>{%- endif -%}{%- if has_all -%}<a class="link ${pre}__all" href="{{ s.link }}">{{ s.button }}</a>{%- endif -%}</div>{%- endif -%}
{%- if s.line != blank -%}<p class="${pre}__line muted">{{ s.line }}</p>{%- endif -%}
</div>
<ul class="${pre}__list">
{%- for product in s.items -%}
<li class="${pre}__item">${productCard(card)}</li>
{%- endfor -%}
</ul>
</section>
{%- endif -%}`;

/** The heading row and list reset, plus the card's CSS. */
export const productsCss = (pre: string, style: CardStyle): string => `
.${pre} { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.${pre} *, .${pre} *::before, .${pre} *::after { box-sizing: border-box; }
.${pre}__wrap { padding-block-end: 0; }
.${pre}__head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px 24px; }
.${pre}__title { min-inline-size: 0; }
.${pre}__all { font-weight: 600; }
.${pre}__line { max-inline-size: 36em; margin-block-start: 8px; }
.${pre}__list { margin: 0; list-style: none; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: clamp(20px, 4vw, 64px); padding-block: clamp(20px, 3vw, 36px) clamp(36px, 4.5vw, 72px); }
.${pre}__item { min-inline-size: 0; }
${productCardCss(style)}`.trim();
