/**
 * What the product sections share (`products-grid`, `products-feature`,
 * `products-showcase`): the heading settings, the soft shelf colour and the
 * CSS of the section frame and its heading row. The card itself is
 * `product-card.ts`. No products draws nothing (a store that has none yet
 * shows no empty heading); an empty heading, line or view-all hides its part.
 */
import { bi } from "./i18n";

/** The site's shelf colour, or a light tint of the ink when the theme has none. */
export const SHELF_BG = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";

/** The small line over a heading. */
export const eyebrowSetting = (label: [string, string] = ["سطر صغير فوق العنوان", "Small line over the heading"]) =>
  ({ id: "eyebrow", type: "text", label: bi(...label), default: bi("", "") }) as const;

/** Heading, line, view-all and the product list (`limit` shown by default, `max` at most). */
export const productSettings = (limit: number, max = 12) => [
  { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("وصل حديثًا", "New in") },
  { id: "line", type: "text", label: bi("الوصف", "Description"), default: bi("", "") },
  { id: "button", type: "text", label: bi("نص رابط عرض الكل", "View-all text"), default: bi("عرض الكل", "View all") },
  { id: "link", type: "url", label: bi("رابط عرض الكل", "View-all link") },
  { id: "items", type: "product_list", label: bi("المنتجات", "Products"), limit: max, default: { source: "newest", limit } },
];

/** The section frame, its heading row and its list reset; `pre` is the BEM block. */
export const productsCss = (pre: string): string => `
.${pre} { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.${pre} *, .${pre} *::before, .${pre} *::after { box-sizing: border-box; }
.${pre}__wrap { padding-block-end: 0; }
.${pre}__head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px 24px; }
.${pre}__title { min-inline-size: 0; }
.${pre}__all { font-weight: 600; }
.${pre}__eyebrow { margin-block-end: 6px; font-size: 14px; font-weight: 600; color: var(--sf-muted); }
.${pre}__line { max-inline-size: 36em; margin-block-start: 8px; }
.${pre}__list { margin: 0; list-style: none; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: clamp(20px, 4vw, 64px); padding-block: clamp(20px, 3vw, 36px) clamp(36px, 4.5vw, 72px); }
.${pre}__item { min-inline-size: 0; }`.trim();
