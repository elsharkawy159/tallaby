/**
 * What the two collection sections share: the settings, the heading row and
 * the tile list. A section with no categories draws nothing (a store that has
 * none yet shows no empty heading); an empty heading or link hides its part.
 */
import { bi } from "./i18n";

export const collectionSettings = (limit: number) => [
  { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("تسوّق حسب القسم", "Shop by category") },
  { id: "line", type: "text", label: bi("الوصف", "Description"), default: bi("", "") },
  { id: "button", type: "text", label: bi("نص رابط عرض الكل", "View-all text"), default: bi("عرض الكل", "View all") },
  { id: "link", type: "url", label: bi("رابط عرض الكل", "View-all link")},
  { id: "categories", type: "collection_list", label: bi("الأقسام", "Categories"), default: { source: "all", limit } },
];

/** `pre` is the BEM block (`cg` or `cr`); `sizes` goes on each tile image. */
export const collectionMarkup = (pre: string, variant: string, sizes: string): string => `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
{%- assign has_all = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_all = true -%}{%- endif -%}
<section class="${pre} ${pre}--${variant}" dir="{{ shop.dir }}">
<div class="wrap ${pre}__top">
{%- if s.heading != blank or has_all -%}<div class="${pre}__head">{%- if s.heading != blank -%}<h2 class="${pre}__title" data-setting="heading">{{ s.heading }}</h2>{%- endif -%}{%- if has_all -%}<a class="link ${pre}__all" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}</div>{%- endif -%}
{%- if s.line != blank -%}<p class="${pre}__line muted" data-setting="line">{{ s.line }}</p>{%- endif -%}
</div>
<ul class="${pre}__list">
{%- for c in s.categories -%}
<li class="${pre}__item"><a class="${pre}__tile" href="{{ c.url }}"><span class="${pre}__frame">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="${sizes}">{%- endif -%}</span><span class="${pre}__name">{{ c.title }}</span></a></li>
{%- endfor -%}
</ul>
</section>
{%- endif -%}`;

/** CSS of the heading row, the frame and the name, shared by both. */
export const collectionCss = (pre: string): string => `
.${pre} { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.${pre} *, .${pre} *::before, .${pre} *::after { box-sizing: border-box; }
.${pre}__top { padding-block-end: 0; }
.${pre}__head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px 24px; }
.${pre}__title { min-inline-size: 0; }
.${pre}__all { font-weight: 600; }
.${pre}__line { max-inline-size: 36em; margin-block-start: 8px; }
.${pre}__list { margin: 0; padding: 0; list-style: none; }
.${pre}__tile { display: block; color: inherit; text-decoration: none; }
.${pre}__frame { display: block; overflow: hidden; background: color-mix(in srgb, var(--sf-ink) 7%, transparent); }
.${pre}__frame img { inline-size: 100%; block-size: 100%; object-fit: cover; transition: transform 0.5s ease; }
.${pre}__tile:hover img { transform: scale(1.04); }
.${pre}__name { display: block; margin-block-start: 10px; font-family: var(--sf-font-heading); font-size: clamp(15px, 1.5vw, 20px); font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
.${pre}__tile:hover .${pre}__name { text-decoration: underline; text-underline-offset: 0.22em; }
@keyframes ${pre}-rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: no-preference) {
  .${pre}__item { animation: ${pre}-rise 0.6s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
  .${pre}__item:nth-child(2) { animation-delay: 0.05s; }
  .${pre}__item:nth-child(3) { animation-delay: 0.1s; }
  .${pre}__item:nth-child(4) { animation-delay: 0.15s; }
}
@media (prefers-reduced-motion: reduce) { .${pre}__frame img { transition: none; } .${pre}__tile:hover img { transform: none; } }`.trim();
