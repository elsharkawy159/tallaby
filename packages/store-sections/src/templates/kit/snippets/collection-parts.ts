/**
 * What the category sections (`collection-grid`, `collection-list`) share:
 * the settings, the heading block and its CSS. A section with no categories
 * draws nothing (a store that has none yet shows no empty heading); an empty
 * heading, line, eyebrow or link hides its part.
 */
import { bi, tr } from "./i18n";
import { MO, moCss, moWords } from "./motion-parts";

/** Most categories one section lists. */
export const MAX_COLLECTIONS = 12;

export const collectionSettings = (limit: number) => [
  { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("تسوّق حسب القسم", "Shop by category") },
  { id: "line", type: "text", label: bi("الوصف", "Description"), default: bi("", "") },
  { id: "button", type: "text", label: bi("نص رابط عرض الكل", "View-all text"), default: bi("عرض الكل", "View all") },
  { id: "link", type: "url", label: bi("رابط عرض الكل", "View-all link")},
  { id: "categories", type: "collection_list", label: bi("الأقسام", "Categories"), default: { source: "all", limit }, limit: MAX_COLLECTIONS },
];

/** The small line over the heading. */
export const collectionEyebrowSetting = () => ({ id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line over the heading"), default: bi("", "") });

/**
 * The heading block: eyebrow, heading with "view all" at its end, then the
 * line. Reads `s` (the settings); `pre` is the BEM block.
 */
export const collectionHead = (pre: string): string => `{%- assign has_all = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_all = true -%}{%- endif -%}
{%- if s.eyebrow != blank -%}<p class="${pre}__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank or has_all -%}<div class="${pre}__head">{%- if s.heading != blank -%}<h2 class="${pre}__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}{%- if has_all -%}<a class="link ${pre}__all" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}</div>{%- endif -%}
{%- if s.line != blank -%}<p class="${pre}__line muted" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}`;

/** "12 products": the category's own count, never a typed one. */
export const collectionCount = (pre: string): string =>
  `<span class="${pre}__count">{{ c.products_count }} ${tr("منتج", "products")}</span>`;

/** An arrow that points forward in both directions (flipped in RTL by the section's CSS). */
export const COLLECTION_ARROW = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;

/** CSS of the section, the heading block and the photo frame, shared by both. */
export const collectionCss = (pre: string): string => `
.${pre} { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.${pre} *, .${pre} *::before, .${pre} *::after { box-sizing: border-box; }
.${pre}__top { padding-block-end: 0; }
.${pre}__eyebrow { margin-block-end: 10px; color: var(--sf-brand); font-size: 14px; font-weight: 700; }
.${pre}__head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px 24px; }
.${pre}__title { min-inline-size: 0; }
.${pre}__all { font-weight: 600; }
.${pre}__line { max-inline-size: 36em; margin-block-start: 8px; }
.${pre}__list { margin: 0; padding: 0; list-style: none; }
.${pre}__count { display: block; color: var(--sf-muted); font-size: 14px; font-weight: 500; }
.${pre}__arrow svg { display: block; }
[dir="rtl"] .${pre}__arrow svg { transform: scaleX(-1); }
@keyframes ${pre}-rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: no-preference) {
  .${pre}__item { animation: ${pre}-rise 0.6s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
  .${pre}__item:nth-child(2) { animation-delay: 0.05s; }
  .${pre}__item:nth-child(3) { animation-delay: 0.1s; }
  .${pre}__item:nth-child(4) { animation-delay: 0.15s; }
}${moCss(`
.mo .${pre}__item { animation: none; }`)}`.trim();
