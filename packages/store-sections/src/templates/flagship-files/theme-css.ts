/**
 * The flagships' stylesheet (`assets/theme.css`, ROADMAP F-148): Classic's
 * shared parts with the flagships' own product card, a paper card with a line
 * around it and a full-width button, or with `card_look` set to `outline` no card and an outline button. A flagship's header is styled by its own file.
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
const BORDER = `{% unless settings.card_photo_border %}.product-card { border-color: transparent; }{% endunless %}
{% if settings.card_look == "outline" %}.product-card { padding: 0; border: 0; border-radius: 0; background: transparent; }
.product-card__photo, .product-card__image { border-radius: ${corner(16)}; }
.product-card__title { font-weight: 600; }
.product-card .card-cart__button { border: 1.5px solid var(--sf-brand); background: transparent; color: var(--sf-brand); }
.product-card .card-cart__button:hover { background: color-mix(in srgb, var(--sf-brand) 8%, transparent); }{% endif %}
`;

export const FLAGSHIP_THEME_CSS = themeCss({ card: CARD, border: BORDER });
