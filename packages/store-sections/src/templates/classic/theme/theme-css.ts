/**
 * Classic's stylesheet (`assets/theme.css`, ROADMAP F-148): the snippets'
 * styles, the same on every page. The product card, the section heading and
 * the price are Classic's own from before the theme files, value for value
 * (CLAUDE.md rule 12). It is Liquid with `settings` only: the last part writes
 * what the seller changed in Theme settings, and nothing while they are unset.
 */
const EASE = "transition: color .2s, background-color .2s, border-color .2s, box-shadow .2s, opacity .2s, transform .6s cubic-bezier(.16, 1, .3, 1);";

const CARD = `/* Product card */
.product-card { display: flex; min-width: 0; flex-direction: column; gap: 14px; }
.product-card__media { position: relative; min-width: 0; }
.product-card__link { display: block; min-width: 0; color: var(--sf-ink); }
.product-card__photo { position: relative; display: block; overflow: hidden; border: 1px solid var(--sf-line); border-radius: 12px; background: var(--sf-shelf); }
.product-card__image { display: block; box-sizing: border-box; width: 100%; padding: var(--sf-stage-pad, 0); aspect-ratio: var(--sf-stage-ratio, 1 / 1); object-fit: var(--sf-stage-fit, cover); border-radius: 12px; background-color: var(--sf-stage-bg, transparent); }
.product-card__photos { position: relative; isolation: isolate; display: block; width: 100%; }
.product-card__image--front { position: relative; z-index: 1; transition: opacity .5s ease-in-out; }
.product-card__image--back { position: absolute; inset: 0; height: 100%; object-fit: cover; }
@media (hover: hover) { .product-card__photos:hover .product-card__image--front { opacity: 0; } }
.product-card__sale { position: absolute; inset-block-start: 10px; inset-inline-start: 10px; display: inline-flex; align-items: center; width: fit-content; padding: 3px 9px; border-radius: 999px; background: var(--sf-brand); color: var(--sf-brand-ink, #fff); font-size: 0.75rem; font-weight: 600; line-height: calc(1 / 0.75); }
.product-card__flags { position: absolute; bottom: 0.625rem; inset-inline-start: 0.625rem; z-index: 1; display: flex; flex-wrap: wrap; gap: 0.375rem; pointer-events: none; }
.product-card__flag { display: inline-flex; align-items: center; gap: 0.25rem; height: 1.5rem; padding-inline: 0.625rem; border-radius: 999px; background: var(--sf-ink); color: var(--sf-paper); box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1); font-size: 11px; font-weight: 700; line-height: 1; }
.product-card__flag--seasonal { background: var(--sf-paper); color: var(--sf-ink); box-shadow: 0 0 0 1px var(--sf-line), 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1); }
.product-card__flag-icon { width: 0.75rem; height: 0.75rem; flex-shrink: 0; }
.product-card__flag--seasonal .product-card__flag-icon { color: var(--sf-brand); }
.product-card__heart { position: absolute; inset-block-start: 8px; inset-inline-end: 8px; display: inline-flex; align-items: center; justify-content: center; width: 2.25rem; height: 2.25rem; border: 1px solid var(--sf-line); border-radius: 999px; background: var(--sf-paper); color: var(--sf-ink); cursor: pointer; }
.product-card__heart:hover { background: var(--sf-shelf); }
.product-card__heart-icon { width: 1rem; height: 1rem; }
.product-card__heart[aria-pressed="true"] .product-card__heart-icon { color: oklch(63.7% 0.237 25.331); fill: currentColor; }
.product-card__details { display: flex; min-width: 0; flex-direction: column; gap: 4px; }
.product-card__title { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-size: 0.875rem; font-weight: 400; line-height: 1.35; }

/* Framed product card: white, with a border */
.product-card--framed { gap: 0; overflow: hidden; border: 1px solid var(--sf-line); border-radius: 16px; background: var(--sf-surface, #ffffff); ${EASE} }
.product-card--framed:hover { box-shadow: 0 4px 12px rgb(0 0 0 / 0.08); }
.product-card--framed .product-card__media { padding: 6px 6px 0; }
.product-card--framed .product-card__photo { border: 0; border-radius: 11px; ${EASE} }
.product-card--framed .product-card__photo:hover { opacity: 0.92; }
.product-card--framed .product-card__image { border-radius: 11px; }
.product-card--framed .product-card__sale { inset-block-start: 8px; inset-inline-start: 8px; padding: 4px 12px; background: #c63b3b; color: #ffffff; font-weight: 700; }
.product-card--framed .product-card__heart { inset-block-start: 6px; inset-inline-end: 6px; }
.product-card--framed .product-card__details { gap: 6px; padding: 8px 14px 14px; }
.product-card--framed .product-card__title { display: block; font-weight: 600; ${EASE} }
.product-card--framed .product-card__title:hover { color: var(--sf-brand); }

`;
const PHOTO_BORDER = `{% unless settings.card_photo_border %}.product-card__photo { border: 0; }{% endunless %}
`;
const HEADER = `{% if settings.header_shadow %}.site-header { box-shadow: 0 2px 12px rgb(0 0 0 / 0.08); }{% endif %}
{% if settings.header_menu_size != "auto" %}.site-header__menu a, .site-header__menu summary { font-size: {{ settings.header_menu_size }}px !important; }{% endif %}
`;

/** The stylesheet with a theme's own product card (`card`), the rule of its Line setting (`border`) and its last rules. */
export const themeCss = ({ card, border, last = "" }: { card: string; border: string; last?: string }): string => `/* Widths */
.container { width: 100%; max-width: var(--sf-max-width, 1280px); margin-inline: auto; padding-inline: clamp(16px, 4vw, 48px); }
.page-width { width: 100%; max-width: 1200px; margin-inline: auto; padding-inline: 16px; }
@media (min-width: 768px) { .page-width { padding-inline: 32px; } }

/* Space above and below a shop page */
.page-space { padding-block: 40px; }
.page-space--small { padding-block: 20px; }
.page-space--large { padding-block: 64px; }
@media (min-width: 768px) {
  .page-space { padding-block: 56px; }
  .page-space--small { padding-block: 28px; }
  .page-space--large { padding-block: 96px; }
}

/* Section heading */
.section-heading { display: flex; min-width: 0; flex-direction: column; gap: 6px; }
.section-heading__eyebrow { display: flex; align-items: center; gap: 8px; font-size: 0.875rem; font-weight: 600; line-height: calc(1.25 / 0.875); color: var(--sf-brand); }
.section-heading__dot { width: 8px; height: 8px; border-radius: 999px; background: var(--sf-sun); }
.section-heading__title { font-size: clamp(1.75rem, 4vw, 3.5rem); font-weight: 800; line-height: 1.15; letter-spacing: -0.015em; text-wrap: balance; }
.section-heading__title:lang(ar) { letter-spacing: 0; }

/* View all */
.view-all { display: block; min-width: 0; color: var(--sf-ink); }
.view-all__inner { display: flex; align-items: center; gap: 6px; }
.view-all__label { font-size: 0.875rem; font-weight: 600; line-height: calc(1.25 / 0.875); }
.view-all__icon { flex-shrink: 0; width: 1rem; height: 1rem; color: var(--sf-brand); }
.view-all__icon:dir(ltr) { scale: -1 1; }
.view-all--bold { color: var(--sf-brand); ${EASE} }
.view-all--bold .view-all__label { font-weight: 700; }
.view-all--bold:hover { opacity: 0.75; }

${card}/* Price */
.price { display: flex; min-width: 0; flex-wrap: wrap; align-items: center; gap: 8px; }
.price__now { font-size: 0.875rem; font-weight: 700; line-height: calc(1.25 / 0.875); color: var(--sf-ink); }
.price__was { font-size: 0.75rem; line-height: calc(1.25 / 0.875); color: var(--sf-muted); text-decoration-line: line-through; }
.product-card--framed .price__now { font-size: 1.125rem; font-weight: 800; }

/* Add to Cart on a card */
.card-cart { display: flex; }
.card-cart__button { display: inline-flex; flex-shrink: 0; align-items: center; justify-content: center; gap: 0.375rem; height: 2rem; padding-inline: 0.75rem; border-radius: 999px; background: var(--sf-brand); color: var(--sf-brand-ink); font-size: 0.875rem; font-weight: 600; line-height: calc(1.25 / 0.875); white-space: nowrap; cursor: pointer; }
.card-cart__button:hover { background: color-mix(in srgb, var(--sf-brand) 86%, #000); }
.card-cart__button:dir(rtl) { flex-direction: row-reverse; }
.card-cart__button[aria-disabled="true"], .card-cart__button[aria-busy="true"] { opacity: 0.5; pointer-events: none; }
.card-cart__icon { width: 1rem; height: 1rem; flex-shrink: 0; }

/* Post card */
.post-card { display: flex; height: 100%; flex-direction: column; overflow: hidden; border: 1px solid var(--sf-line); border-radius: var(--sf-radius, 12px); background: var(--sf-paper); }
.post-card__photo { display: block; overflow: hidden; aspect-ratio: 16 / 9; background: var(--sf-shelf); }
.post-card__photo img { width: 100%; height: 100%; object-fit: cover; transition: transform .15s; }
.post-card:hover .post-card__photo img { transform: scale(1.03); }
.post-card__text { display: flex; flex: 1; flex-direction: column; gap: 8px; padding: 16px; }
.post-card__meta { font-size: 0.75rem; line-height: calc(1 / 0.75); color: var(--sf-muted); }
.post-card__title { font-size: 1.125rem; font-weight: 700; line-height: 1.375; text-wrap: balance; }
.post-card__title a:hover { color: var(--sf-brand); }
.post-card__excerpt { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 3; font-size: 0.875rem; line-height: 1.625; color: var(--sf-muted); }

@media (max-width: 767px) {
  .product-card { gap: 10px; }
  .product-card--framed { gap: 0; }
  .product-card__sale { inset-block-start: 8px; inset-inline-start: 8px; }
  .card-cart__icon { width: 0.875rem; height: 0.875rem; }
}
@media (prefers-reduced-motion: reduce) {
  .product-card--framed, .product-card--framed .product-card__photo, .product-card__title, .product-card__image--front, .view-all--bold, .post-card__photo img { transition: none; }
}

/* Colors 1-3: a section with one of them (its Colors setting) and everything in it */
:root {
  --colors-1-paper: {{ settings.scheme_1_background | default: "var(--sf-shelf)" }};
  --colors-1-ink: {{ settings.scheme_1_text | default: "var(--sf-ink)" }};
  --colors-1-button: {{ settings.scheme_1_button | default: "var(--sf-brand)" }};
  --colors-1-button-ink: {{ settings.scheme_1_button_text | default: "var(--sf-brand-ink)" }};
  --colors-2-paper: {{ settings.scheme_2_background | default: "var(--sf-brand)" }};
  --colors-2-ink: {{ settings.scheme_2_text | default: "var(--sf-brand-ink)" }};
  --colors-2-button: {{ settings.scheme_2_button | default: "var(--sf-brand-ink)" }};
  --colors-2-button-ink: {{ settings.scheme_2_button_text | default: "var(--sf-brand)" }};
  --colors-3-paper: {{ settings.scheme_3_background | default: "var(--sf-ink)" }};
  --colors-3-ink: {{ settings.scheme_3_text | default: "var(--sf-paper)" }};
  --colors-3-button: {{ settings.scheme_3_button | default: "var(--sf-paper)" }};
  --colors-3-button-ink: {{ settings.scheme_3_button_text | default: "var(--sf-ink)" }};
}
.colors-1 { --sf-paper: var(--colors-1-paper); --sf-ink: var(--colors-1-ink); --sf-brand: var(--colors-1-button); --sf-brand-ink: var(--colors-1-button-ink); }
.colors-2 { --sf-paper: var(--colors-2-paper); --sf-ink: var(--colors-2-ink); --sf-brand: var(--colors-2-button); --sf-brand-ink: var(--colors-2-button-ink); }
.colors-3 { --sf-paper: var(--colors-3-paper); --sf-ink: var(--colors-3-ink); --sf-brand: var(--colors-3-button); --sf-brand-ink: var(--colors-3-button-ink); }
.colors-1, .colors-2, .colors-3 {
  --sf-surface: var(--sf-paper);
  --sf-shelf: color-mix(in srgb, var(--sf-ink) 8%, var(--sf-paper));
  --sf-line: color-mix(in srgb, var(--sf-ink) 18%, var(--sf-paper));
  --sf-muted: color-mix(in srgb, var(--sf-ink) 72%, var(--sf-paper));
  background: var(--sf-paper);
  color: var(--sf-ink);
}

/* Theme settings: nothing is written for one left as designed */
{% assign corners = "square:0,rounded:10px,pill:999px" | split: "," %}
{% for corner in corners %}{% assign pair = corner | split: ":" %}
{% if settings.button_shape == pair[0] %}.button, .card-cart__button, .main-404__button, .store-button { border-radius: {{ pair[1] }} !important; }{% endif %}
{% if settings.field_shape == pair[0] %}.store-field, form input:not([type="checkbox"]):not([type="radio"]), form textarea, form select { border-radius: {{ pair[1] }} !important; }{% endif %}
{% if settings.cart_photo_shape == pair[0] %}.store-cart__photo { border-radius: {{ pair[1] }} !important; }{% endif %}
{% endfor %}
{% if settings.button_background != blank %}.button:not(.cn__btn--call):not(.fa__btn--call):not(.fa__btn--link), .card-cart__button, .main-404__button, .store-button:not(.store-button--outline):not(.store-button--second) { background: {{ settings.button_background }} !important; }{% endif %}
{% if settings.button_text != blank %}.button:not(.cn__btn--call):not(.fa__btn--call):not(.fa__btn--link), .card-cart__button, .main-404__button, .store-button:not(.store-button--outline):not(.store-button--second) { color: {{ settings.button_text }} !important; }{% endif %}
{% if settings.field_background != blank %}.store-field, form input:not([type="checkbox"]):not([type="radio"]), form textarea, form select { background-color: {{ settings.field_background }} !important; }{% endif %}
{% if settings.field_border != blank %}.store-field, form input:not([type="checkbox"]):not([type="radio"]), form textarea, form select { border-color: {{ settings.field_border }} !important; }{% endif %}
{% if settings.card_sale_color != blank %}.product-card__sale, .product-card--framed .product-card__sale { background: {{ settings.card_sale_color }}; }{% endif %}
${border}{% if settings.card_corners != "auto" %}.product-card__photo, .product-card__image, .product-card--framed .product-card__photo, .product-card--framed .product-card__image { border-radius: {{ settings.card_corners }}px; }{% endif %}
{% if settings.card_align == "center" %}.product-card__details { text-align: center; } .product-card__details .price, .card-cart { justify-content: center; }{% endif %}
{% if settings.card_title_lines != 2 %}.product-card__title, .product-card--framed .product-card__title { display: -webkit-box; -webkit-line-clamp: {{ settings.card_title_lines }}; }{% endif %}
{% if settings.cart_summary_background != blank %}.store-cart__summary { padding: 20px !important; border: 0 !important; border-radius: 16px; background: {{ settings.cart_summary_background }}; }{% endif %}
${last}`;

export const CLASSIC_THEME_CSS = themeCss({ card: CARD, border: PHOTO_BORDER, last: HEADER });
