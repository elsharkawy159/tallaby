/**
 * The product card of the kit's product sections, as a build-time partial: it
 * returns Liquid markup and CSS that `products-grid`, `products-feature` and
 * `products-showcase` splice in (the renderer blocks `render`, so a card is
 * shared by string composition, never by a tag). One loop variable,
 * `product`, is expected, and `s` (the section's settings).
 *
 * The card shows the photo (sized, lazy), the title, the price, the previous
 * price in `<s>` when the product is on sale, an "out of stock" mark, and an
 * action under it: "Add to cart", or "Choose options" when `product.has_options`.
 * Each part is optional and hides cleanly: no `<img>` without a photo, no old
 * price without a sale, no action when the seller turns it off or the product
 * is out of stock.
 *
 * Runtime settings (F-146f; the look was a build-time option):
 * - `card_style`: `plain`, `framed`, `overlay`, `shelf` or `centered`; the CSS
 *   ships every style.
 * - `photo_ratio`: `stage` (each style's own frame, the site's product stage
 *   where the style uses it), `square` or `portrait`.
 * - `show_sale`: a `-x%` chip on the photo of a product on sale (its own
 *   compare-at price, never typed); `show_rating`: a star with the product's
 *   own rating and review count, only when it has one; `wishlist`: the heart
 *   button (`data-tl-action="wishlist"`). All three are off by default, so a
 *   theme that placed a card before them draws exactly as before.
 */
import { SCRIM_BOTTOM_ALPHA, SCRIM_MIN_ALPHA } from "../sections/hero-full";
import { bi } from "./i18n";
import { MO } from "./motion-parts";

export const CARD_STYLES = ["plain", "framed", "overlay", "shelf", "centered"] as const;
export type CardStyle = (typeof CARD_STYLES)[number];

const STYLE_LABELS: Record<CardStyle, [string, string]> = {
  plain: ["بسيطة", "Plain"],
  framed: ["بإطار", "Framed"],
  overlay: ["الكلام فوق الصورة", "Text on the photo"],
  shelf: ["على رف", "On a shelf"],
  centered: ["في المنتصف", "Centred"],
};

/** A `card_style` value from a theme's build-time option (anything else is `plain`). */
export const cardStyleOf = (value: unknown): CardStyle => ((CARD_STYLES as readonly unknown[]).includes(value) ? (value as CardStyle) : "plain");

/** Settings the card reads, shared by every product section; `style` is the default look. */
export const productCardSettings = (style: CardStyle = "plain") => [
  { id: "add", type: "text", label: bi("نص الإضافة للسلة", "Add-to-cart text"), default: bi("أضف إلى السلة", "Add to cart") },
  { id: "choose", type: "text", label: bi("نص زر الخيارات", "Options button text"), default: bi("اختر الخيارات", "Choose options") },
  { id: "sold", type: "text", label: bi("نص نفاد الكمية", "Out-of-stock text"), default: bi("نفدت الكمية", "Sold out") },
  {
    id: "actions", type: "select", label: bi("زر تحت المنتج", "Button under each product"), default: "show",
    options: [{ value: "show", label: bi("إظهار", "Show") }, { value: "hide", label: bi("إخفاء", "Hide") }],
  },
  {
    id: "card_style", type: "select", label: bi("شكل البطاقة", "Card look"), default: style,
    options: CARD_STYLES.map((value) => ({ value, label: bi(...STYLE_LABELS[value]) })),
  },
  {
    id: "photo_ratio", type: "select", label: bi("شكل صورة المنتج", "Product photo shape"), default: "stage",
    options: [
      { value: "stage", label: bi("حسب شكل البطاقة", "As the card's look") },
      { value: "square", label: bi("مربعة", "Square") },
      { value: "portrait", label: bi("طولية", "Tall") },
    ],
  },
  { id: "show_sale", type: "checkbox", label: bi("نسبة الخصم على صورة المنتج المخفّض", "Discount on the photo of a product on sale"), default: false },
  { id: "show_rating", type: "checkbox", label: bi("تقييم المنتج إن وُجد", "Product rating, when it has one"), default: false },
  { id: "wishlist", type: "checkbox", label: bi("زر المفضلة على الصورة", "Wishlist button on the photo"), default: false },
];

const STAR = `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9L12 3.5Z"/></svg>`;
const HEART = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/></svg>`;

/** The product's own rating and review count, only when it has a rating and `s.show_rating` is on. */
export const PRODUCT_RATING = `{%- if s.show_rating and product.rating -%}<span class="pc__rating">${STAR}<span>{{ product.rating | format_number: 1 }}</span>{%- if product.review_count > 0 -%}<span class="pc__count">({{ product.review_count | format_number }})</span>{%- endif -%}</span>{%- endif -%}`;

/** The add-to-cart (or choose-options) action of one product; `cls` is its class list. */
export const productAction = (cls: string): string => `{%- if product.available and s.actions != "hide" -%}
{%- if product.has_options and s.choose != blank -%}<a class="${cls}" href="{{ product.url }}" data-tl-action="add-to-cart" data-tl-product="{{ product.id }}" data-setting="choose">{{ s.choose }}</a>
{%- elsif product.has_options == false and s.add != blank -%}<a class="${cls}" href="{{ product.url }}" data-tl-action="add-to-cart" data-tl-product="{{ product.id }}" data-setting="add">{{ s.add }}</a>{%- endif -%}
{%- endif -%}`;

/** The wishlist heart of one product, while `s.wishlist` is on. */
export const PRODUCT_WISH = `{%- if s.wishlist -%}<button type="button" class="pc__wish" data-tl-action="wishlist" data-tl-product="{{ product.id }}" aria-label="{{ 'add_to_wishlist' | t }}">${HEART}</button>{%- endif -%}`;

/** One product, in an `<article>`; `sizes` goes on the photo. */
export const productCard = (opts: { sizes: string }): string => `<article class="pc pc--{{ s.card_style }} pc--r-{{ s.photo_ratio }}{% unless product.available %} pc--sold{% endunless %}"${MO.item}>
<a class="pc__link" href="{{ product.url }}">
<span class="pc__frame">{%- if product.featured_image -%}<img src="{{ product.featured_image | image_url }}" alt="{{ product.featured_image.alt }}" loading="lazy" decoding="async" sizes="${opts.sizes}">{%- endif -%}{%- if product.available == false and s.sold != blank -%}<span class="pc__badge" data-setting="sold">{{ s.sold }}</span>{%- elsif s.show_sale and product.discount_percent -%}<span class="pc__sale" dir="ltr">-{{ product.discount_percent | format_number }}%</span>{%- endif -%}</span>
<span class="pc__body">${PRODUCT_RATING}<span class="pc__title">{{ product.title }}</span>
<span class="pc__price">{{ product.price | money }}{%- if product.on_sale -%} <s>{{ product.compare_at_price | money }}</s>{%- endif -%}</span></span>
</a>
${PRODUCT_WISH}
${productAction("button pc__action")}
</article>`;

const BASE = `
.pc { box-sizing: border-box; position: relative; display: flex; flex-direction: column; min-inline-size: 0; block-size: 100%; }
.pc *, .pc *::before, .pc *::after { box-sizing: border-box; }
.pc__link { display: flex; flex-direction: column; flex: 1; min-inline-size: 0; color: inherit; text-decoration: none; }
.pc__frame { position: relative; display: block; overflow: hidden; aspect-ratio: 4 / 5; border-radius: var(--sf-radius); background: color-mix(in srgb, var(--sf-ink) 7%, transparent); }
.pc__frame img { inline-size: 100%; block-size: 100%; object-fit: cover; transition: transform 0.5s ease; }
.pc__link:hover .pc__frame img { transform: scale(1.03); }
.pc--sold .pc__frame img { opacity: 0.5; filter: grayscale(0.6); }
.pc__badge { position: absolute; inset-block-start: 10px; inset-inline-start: 10px; max-inline-size: calc(100% - 20px); padding: 4px 10px; border-radius: var(--sf-radius); background: var(--sf-ink); color: var(--sf-paper, #fff); font-size: 13px; font-weight: 600; line-height: 1.4; }
.pc__body { display: flex; flex-direction: column; gap: 4px; min-inline-size: 0; padding-block-start: 12px; }
.pc__title { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; font-family: var(--sf-font-heading); font-size: clamp(15px, 1.3vw, 18px); font-weight: 600; line-height: 1.5; }
.pc__link:hover .pc__title { text-decoration: underline; text-underline-offset: 0.22em; }
.pc__price { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; font-weight: 600; font-size: clamp(15px, 1.2vw, 17px); }
.pc__price s { font-weight: 400; color: var(--sf-muted); }
.pc__action { margin-block-start: 10px; min-block-size: 44px; padding-inline: 16px; font-size: 15px; background: transparent; color: var(--sf-ink); border: 1px solid var(--sf-ink); text-align: center; }
.pc__action:hover { background: var(--sf-ink); color: var(--sf-paper, #fff); }
@media (prefers-reduced-motion: reduce) { .pc__frame img { transition: none; } .pc__link:hover .pc__frame img { transform: none; } }`.trim();

/** Plain: the photo, then the words, and the action as a quiet underlined line. */
const PLAIN = `
.pc--plain .pc__action { justify-content: flex-start; align-self: flex-start; padding-inline: 0; border: 0; border-radius: 0; text-decoration: underline; text-underline-offset: 0.22em; min-inline-size: 0; }
.pc--plain .pc__action:hover { background: transparent; color: var(--sf-ink); text-decoration-thickness: 2px; }`;

/**
 * Framed: a bordered card with room around everything. The photo sits on the
 * site's product stage (`--sf-stage-*`: ratio, fit, colour and padding, so
 * white packshots show whole) and falls back to the card's own 4:5 cover frame.
 */
const FRAMED = `
.pc--framed { padding: 10px; border: 1px solid color-mix(in srgb, var(--sf-ink) 18%, transparent); border-radius: var(--sf-radius); background: var(--sf-paper, #fff); }
.pc--framed .pc__frame { aspect-ratio: var(--sf-stage-ratio, 4 / 5); border-radius: calc(var(--sf-radius) * 0.75); background: var(--sf-stage-bg, color-mix(in srgb, var(--sf-ink) 7%, transparent)); }
.pc--framed .pc__frame img { object-fit: var(--sf-stage-fit, cover); padding: var(--sf-stage-pad, 0px); }
.pc--framed .pc__body { padding: 12px 6px 4px; }
.pc--framed .pc__action { margin: 10px 6px 4px; justify-content: center; }`;

/**
 * Overlay: the words sit on the bottom of the photo over a scrim that never
 * drops below `SCRIM_MIN_ALPHA` (the hero-full floor), so white text keeps 4.5:1
 * on any photo; the action is a bar under it.
 */
const OVERLAY = `
.pc--overlay { overflow: hidden; border-radius: var(--sf-radius); background: #14110d; color: #fff; }
.pc--overlay .pc__link { position: relative; }
.pc--overlay .pc__frame { aspect-ratio: 3 / 4; border-radius: 0; background: #2a2620; }
.pc--overlay .pc__body { position: absolute; inset-inline: 0; inset-block-end: 0; padding: 36px 14px 14px; background: linear-gradient(to top, rgb(10 8 6 / ${SCRIM_BOTTOM_ALPHA}) 0%, rgb(10 8 6 / ${SCRIM_MIN_ALPHA}) 100%); }
.pc--overlay .pc__title { color: #fff; }
.pc--overlay .pc__price { color: rgb(255 255 255 / 0.95); }
.pc--overlay .pc__price s { color: rgb(255 255 255 / 0.85); }
.pc--overlay .pc__action { margin: 0; justify-content: center; border: 0; border-radius: 0; background: #fff; color: #14110d; }
.pc--overlay .pc__action:hover { background: #ece7de; color: #14110d; }
.pc--overlay .pc__link:focus-visible, .pc--overlay .pc__action:focus-visible { outline-color: #fff; }`;

/**
 * Shelf: a soft panel in the site's shelf colour (`--sf-shelf`), the photo on
 * its own stage inside it (the site's product stage: ratio, fit, colour and
 * padding, so white packshots show whole), centred words and a filled pill button.
 */
const SHELF = `
.pc--shelf { padding: clamp(8px, 0.9vw, 12px); border-radius: var(--sf-radius); background: var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff))); }
.pc--shelf .pc__frame { aspect-ratio: var(--sf-stage-ratio, 1 / 1); border-radius: calc(var(--sf-radius) * 0.7); background: var(--sf-stage-bg, var(--sf-paper, #fff)); }
.pc--shelf .pc__frame img { object-fit: var(--sf-stage-fit, cover); padding: var(--sf-stage-pad, 0px); }
.pc--shelf .pc__body { align-items: center; padding: 14px 6px 4px; text-align: center; }
.pc--shelf .pc__price { justify-content: center; }
.pc--shelf .pc__action { margin: 12px 4px 4px; border: 0; border-radius: 999px; background: var(--sf-brand); color: var(--sf-brand-ink); justify-content: center; }
.pc--shelf .pc__action:hover { background: var(--sf-brand); color: var(--sf-brand-ink); filter: brightness(1.1); }`;

/**
 * Centred: flat, no border; the photo whole on a soft square (the site's
 * product stage when it has one), the name and price centred under it and the
 * action as a small outlined pill under them.
 */
const CENTERED = `
.pc--centered .pc__frame { aspect-ratio: var(--sf-stage-ratio, 1 / 1); background: var(--sf-stage-bg, var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))); }
.pc--centered .pc__frame img { object-fit: var(--sf-stage-fit, contain); padding: var(--sf-stage-pad, 8%); }
.pc--centered .pc__body { align-items: center; text-align: center; }
.pc--centered .pc__price, .pc--centered .pc__rating { justify-content: center; }
.pc--centered .pc__action { align-self: center; border-radius: 999px; padding-inline: 20px; }`;

/** Photo shape, the sale chip, the rating and the wishlist heart: the same for every style. */
const PARTS = `
.pc--r-square .pc__frame { aspect-ratio: 1 / 1; }
.pc--r-portrait .pc__frame { aspect-ratio: 3 / 4; }
.pc__sale { position: absolute; inset-block-start: 10px; inset-inline-start: 10px; padding: 3px 9px; border-radius: 999px; background: var(--sf-ink); color: var(--sf-paper, #fff); font-size: 13px; font-weight: 700; line-height: 1.4; }
.pc__rating { display: flex; align-items: center; gap: 4px; font-size: 13px; font-weight: 600; color: var(--sf-muted); }
.pc__rating svg { color: var(--sf-ink); }
.pc--overlay .pc__rating, .pc--overlay .pc__rating svg { color: rgb(255 255 255 / 0.95); }
.pc__wish { position: absolute; z-index: 1; inset-block-start: calc(var(--pc-pad, 0px) + 8px); inset-inline-end: calc(var(--pc-pad, 0px) + 8px); display: grid; place-items: center; inline-size: 44px; block-size: 44px; padding: 0; border: 0; border-radius: 50%; background: var(--sf-paper, #fff); color: var(--sf-ink); cursor: pointer; box-shadow: 0 2px 10px rgb(0 0 0 / 0.08); }
.pc__wish[aria-pressed="true"] svg { fill: currentColor; }
.pc--framed { --pc-pad: 10px; }
.pc--shelf { --pc-pad: clamp(8px, 0.9vw, 12px); }`;

const STYLES: Record<CardStyle, string> = { plain: PLAIN, framed: FRAMED, overlay: OVERLAY, shelf: SHELF, centered: CENTERED };

/**
 * The card's CSS. With no `style` (what the sections ship): every style, since
 * the look is a setting. With one: the base and that style only (tests compare
 * the looks with it).
 */
export const productCardCss = (style?: CardStyle): string =>
  style ? `${BASE}${STYLES[style]}` : `${BASE}${CARD_STYLES.map((s) => STYLES[s]).join("")}${PARTS}`;
