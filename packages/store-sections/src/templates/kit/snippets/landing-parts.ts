/**
 * What the landing sections share (`sections/landing-*.ts`; rules in
 * `.claude/skills/store-templates/references/landing-pages.md`): the buttons
 * that buy the featured product, their labels and the section's tones.
 * Build-time strings, as every kit snippet.
 */
import { choice } from "./hero-parts";
import { bi } from "./i18n";

/** The one product a landing page sells. */
export const FEATURED = { id: "items", type: "product_list", label: bi("المنتج المميز", "Featured product"), limit: 1, default: { source: "featured", limit: 1 } };

const label = (id: string, ar: string, en: string, value: [string, string]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });

export const BUY_LABELS = [
  label("buy", "زر الشراء", "Buy button", ["اشترِ الآن", "Buy now"]),
  label("choose", "زر الخيارات", "Options button", ["اختر الخيارات", "Choose options"]),
  label("sold", "نص عدم التوفر", "Sold out text", ["غير متاح حاليًا", "Not available now"]),
];
export const ADD_LABEL = label("add", "زر الإضافة إلى السلة", "Add to cart button", ["أضف إلى السلة", "Add to cart"]);

/** The buttons for `item`: buy now (and add to cart), its page when it has options, a line when it can't be bought. */
export const buyButtons = (o: { add?: boolean } = {}): string => `{%- if item.available == false -%}<p class="lp__sold" data-setting="sold">{{ s.sold }}</p>
{%- elsif item.has_options -%}<a class="button lp__buy" href="{{ item.url }}" data-setting="choose">{{ s.choose }}</a>
{%- else -%}<a class="button lp__buy" href="{{ item.url }}" data-tl-action="buy-now" data-tl-product="{{ item.id }}" data-setting="buy">{{ s.buy }}</a>${
  o.add ? `<a class="lp__add" href="{{ item.url }}" data-tl-action="add-to-cart" data-tl-product="{{ item.id }}" data-setting="add">{{ s.add }}</a>` : ""
}{%- endif -%}`;

/** The product's price, and its own previous price while it is on sale. */
export const PRICE = `<p class="lp__price"><bdi>{{ item.price | money }}</bdi>{%- if item.on_sale -%} <s><bdi>{{ item.compare_at_price | money }}</bdi></s>{%- endif -%}</p>`;

export const toneSetting = (fallback = "page") =>
  choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand colour"], ["dark", "غامق", "Dark"]], fallback);

/** Each tone as `--lp-bg` and `--lp-fg`, on a class `lp--<tone>`; the buy button turns light on the brand colour. */
export const LANDING_CSS = `
.lp { --lp-bg: var(--sf-paper, #fff); --lp-fg: var(--sf-ink); --lp-soft: var(--sf-muted); --lp-line: color-mix(in srgb, var(--lp-fg) 18%, transparent); box-sizing: border-box; overflow: hidden; background: var(--lp-bg); color: var(--lp-fg); }
.lp--shelf { --lp-bg: var(--sf-shelf); }
.lp--brand { --lp-bg: var(--sf-brand); --lp-fg: var(--sf-brand-ink); --lp-soft: color-mix(in srgb, var(--sf-brand-ink) 88%, var(--sf-brand)); }
.lp--dark { --lp-bg: var(--sf-ink); --lp-fg: var(--sf-paper, #fff); --lp-soft: color-mix(in srgb, var(--sf-paper, #fff) 84%, var(--sf-ink)); }
.lp *, .lp *::before, .lp *::after { box-sizing: border-box; }
.lp h1, .lp h2, .lp h3 { color: inherit; }
.lp ul, .lp ol { margin: 0; padding: 0; list-style: none; }
.lp__buy { min-block-size: 54px; padding-inline: 32px; font-size: 17px; }
.lp__buy:hover { filter: brightness(1.1); }
.lp--brand .lp__buy, .lp--dark .lp__buy { background: var(--sf-paper, #fff); color: var(--sf-ink); }
.lp a:focus-visible { outline-color: var(--lp-fg); }
.lp__add { display: inline-flex; align-items: center; justify-content: center; min-block-size: 54px; padding-inline: 26px; border: 1.5px solid currentColor; border-radius: var(--sf-radius); font-weight: 700; text-decoration: none; }
.lp__add:hover { background: color-mix(in srgb, currentColor 9%, transparent); }
.lp__sold { font-weight: 700; }
.lp__price { font-size: clamp(22px, 2vw, 30px); font-weight: 700; line-height: 1.3; }
.lp__price s { font-size: 0.68em; font-weight: 400; color: var(--lp-soft); }`.trim();

/** A tick before a short point. */
export const TICK = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
