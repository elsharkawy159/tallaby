/**
 * The stylesheet of the flagships and the library themes (`assets/theme.css`, ROADMAP F-148): Classic's
 * shared parts with their own product card: a paper card with a line around it
 * and a full-width button, or another look the theme setting `card_look` names
 * (the looks of `designs/products/card-styles.ts`). `cards-row` is the smaller
 * card of the home page's rows. The header is styled by its own file.
 */
import { themeCss } from "../classic/theme/theme-css";

const corner = (px: number) => `min(${px}px, var(--sf-radius, ${px}px))`;

const CARD = `/* Product card */
.product-card { display: flex; min-width: 0; flex-direction: column; gap: 12px; padding: 10px 10px 14px; border: 1px solid var(--sf-line); border-radius: ${corner(16)}; background: var(--sf-surface, #ffffff); }
.product-card__media { position: relative; min-width: 0; }
.product-card__link { display: block; min-width: 0; color: var(--sf-ink); }
.product-card__photo { position: relative; display: block; overflow: hidden; border-radius: ${corner(10)}; background: #ffffff; }
.product-card__image { display: block; box-sizing: border-box; width: 100%; padding: var(--sf-stage-pad, 0); aspect-ratio: var(--sf-stage-ratio, 1 / 1); object-fit: var(--sf-stage-fit, contain); border-radius: ${corner(12)}; background-color: var(--sf-stage-bg, transparent); }
.product-card__photos { position: relative; isolation: isolate; display: block; width: 100%; }
.product-card__image--front { position: relative; z-index: 1; transition: opacity .5s ease-in-out; }
.product-card__image--back { position: absolute; inset: 0; height: 100%; object-fit: cover; }
@media (hover: hover) { .product-card__photos:hover .product-card__image--front { opacity: 0; } }
.product-card__sale { position: absolute; inset-block-start: 10px; inset-inline-start: 10px; display: inline-flex; align-items: center; width: fit-content; padding: 4px 12px; border-radius: 999px; background: var(--sf-sun); color: var(--sf-ink); font-size: 0.75rem; font-weight: 700; line-height: calc(1 / 0.75); }
.product-card__sold { position: absolute; inset-block-end: 10px; inset-inline-start: 10px; z-index: 1; padding: 4px 12px; border-radius: 999px; background: var(--sf-ink); color: var(--sf-paper); font-size: 0.75rem; font-weight: 700; line-height: calc(1 / 0.75); }
.product-card__flags { position: absolute; bottom: 0.625rem; inset-inline-start: 0.625rem; z-index: 1; display: flex; flex-wrap: wrap; gap: 0.375rem; pointer-events: none; }
.product-card__flag { display: inline-flex; align-items: center; gap: 0.25rem; height: 1.5rem; padding-inline: 0.625rem; border-radius: 999px; background: var(--sf-ink); color: var(--sf-paper); box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1); font-size: 11px; font-weight: 700; line-height: 1; }
.product-card__flag--seasonal { background: var(--sf-paper); color: var(--sf-ink); box-shadow: 0 0 0 1px var(--sf-line), 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1); }
.product-card__flag-icon { width: 0.75rem; height: 0.75rem; flex-shrink: 0; }
.product-card__flag--seasonal .product-card__flag-icon { color: var(--sf-brand); }
.product-card__heart { position: absolute; inset-block-start: 8px; inset-inline-end: 8px; display: inline-flex; align-items: center; justify-content: center; width: 2.25rem; height: 2.25rem; border: 1px solid var(--sf-line); border-radius: 999px; background: var(--sf-paper); color: var(--sf-ink); cursor: pointer; }
.product-card__heart:hover { background: var(--sf-shelf); }
.product-card__heart-icon { width: 1rem; height: 1rem; }
.product-card__heart[aria-pressed="true"] .product-card__heart-icon { color: oklch(63.7% 0.237 25.331); fill: currentColor; }
.product-card__details { display: flex; min-width: 0; flex-direction: column; gap: 6px; }
.product-card__title { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-size: 0.875rem; font-weight: 500; line-height: 1.35; }
.product-card .price__now { font-size: 1rem; color: var(--sf-brand); }
.product-card .price__was { font-size: 0.875rem; font-style: italic; }
.product-card .card-cart__button { flex: 1; }
@media (max-width: 767px) { .product-card { gap: 10px; padding: 8px 8px 10px; } }
.view-all--bold .view-all__label { font-weight: 600; }

`;
const PHONE = "@media (max-width: 767px)";
/** The round cart button: at the card's bottom end, with room for it beside the name and the price. */
const ROUND_CART = `.product-card { position: relative; }
.product-card .card-cart { position: absolute; inset-block-end: 0; inset-inline-end: 0; }
.product-card .card-cart__button { flex: none; width: 2.25rem; height: 2.25rem; padding: 0; }
.product-card__details { padding-inline-end: 48px; }
${PHONE} { .product-card .card-cart__button { width: 2rem; height: 2rem; } .product-card__details { padding-inline-end: 44px; } }`;
/** What each look changes on the paper card, on every page. */
const LOOKS: readonly (readonly [look: string, css: string])[] = [
  ["classic", `.product-card { gap: 10px; }
.product-card__title { font-weight: 600; }
.product-card .card-cart__button { flex: none; }
:where(.cards-row) .product-card { gap: 14px; }
:where(.cards-row) .product-card__title { font-weight: 400; }
${PHONE} { :where(.cards-row) .product-card { gap: 10px; } }`],
  ["quiet", `.product-card { gap: 18px; }
.product-card__details { gap: 6px; }
.product-card__title { font-size: 1rem; font-weight: 400; text-align: center; }
.product-card .price { justify-content: center; }
${PHONE} { .product-card { gap: 12px; } .product-card__title { font-size: 0.875rem; } }`],
  ["icon", `.product-card { gap: 10px; }
:where(.cards-row) .product-card { gap: 14px; }
${ROUND_CART}
${PHONE} { :where(.cards-row) .product-card { gap: 10px; } }`],
  ["outline", `.product-card__title { font-weight: 600; }
.product-card .card-cart__button { border: 1.5px solid var(--sf-brand); background: transparent; color: var(--sf-brand); }
.product-card .card-cart__button:hover { background: color-mix(in srgb, var(--sf-brand) 8%, transparent); }`],
  ["editorial", `.product-card { gap: 16px; }
.product-card__details { gap: 6px; }
.product-card__photo { border: 1px solid var(--sf-line); }
.product-card__title { font-family: var(--sf-font-heading); font-size: 1rem; font-weight: 400; }
.product-card .price__now { font-size: 1rem; font-weight: 500; color: var(--sf-ink); }
.product-card .price__was { font-size: 0.875rem; }
${PHONE} { .product-card { gap: 12px; } .product-card__title, .product-card .price__now { font-size: 0.875rem; } .product-card .price__was { font-size: 0.75rem; } }`],
  // The cart is over the photo, or at the bottom end where the heart is there.
  ["compact", `.product-card { gap: 8px; }
.product-card__title { font-weight: 600; }
:where(.cards-row) .product-card__title { font-weight: 400; }
.product-card .price__now { font-size: 1rem; color: var(--sf-brand); }
${ROUND_CART}
.product-card__details { gap: 2px; }
.product-card:not(.product-card--heart) .card-cart { inset-block: 8px auto; inset-inline-end: 8px; z-index: 2; }
.product-card:not(.product-card--heart) .product-card__details { padding-inline-end: 0; }
${PHONE} { .product-card { gap: 6px; } .product-card__title { font-size: 0.75rem; } .product-card .price__now { font-size: 0.875rem; } }`],
];
const BORDER = `${PHONE} { .product-card__sale { inset-block-start: 10px; inset-inline-start: 10px; } :where(.cards-row) .product-card__sale { inset-block-start: 8px; inset-inline-start: 8px; } }
:where(.cards-row) .product-card__details { gap: 4px; }
:where(.cards-row) .product-card__sale { padding: 3px 9px; background: var(--sf-brand); color: var(--sf-brand-ink, #fff); font-weight: 600; }
:where(.cards-row) .product-card .price__now { font-size: 0.875rem; color: var(--sf-ink); }
:where(.cards-row) .product-card .price__was { font-size: 0.75rem; font-style: normal; }
{% if settings.card_look != "framed" %}.product-card { padding: 0; border: 0; border-radius: 0; background: transparent; }
.product-card__photo, .product-card__image { border-radius: ${corner(16)}; }
:where(.cards-row) .product-card__photo, :where(.cards-row) .product-card__image { border-radius: ${corner(12)}; }{% endif %}
${LOOKS.map(([look, css]) => `{% if settings.card_look == "${look}" %}${css}{% endif %}`).join("\n")}
{% unless settings.card_photo_border %}.product-card, .product-card__photo { border-color: transparent; }{% endunless %}
{% if settings.heading_case == "upper" %}.main-product__title, .product-reviews__head, .related__title { text-transform: uppercase; }{% endif %}
`;

export const FLAGSHIP_THEME_CSS = themeCss({ card: CARD, border: BORDER });
