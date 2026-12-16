/**
 * One bundle: the pieces the seller picks (`items`, up to four of the store's
 * own products, photo, name and price each) shown together, and a card that
 * sells them. Every figure is the store's own (F-146f, ROADMAP F-07f):
 *
 * - with a `bundle` product (the seller's bundle, listed as its own product),
 *   the card shows that product's name, its price, its old price when it is on
 *   sale, the saving computed from those two (never typed), and one
 *   add-to-cart button for it (`data-tl-action="add-to-cart"`);
 * - without one, the card shows the pieces' total (the sum of their own
 *   prices, never a "bundle price") and each piece gets its own add-to-cart
 *   button, so nothing pretends to add a set at once.
 *
 * - `layout`: `plus` (piece tiles joined by plus signs, the card at the end),
 *   `together` (the photos joined by plus signs beside a ruled list with each
 *   piece's own button), `box` (the photos in a soft "box" beside a ruled
 *   legend of names and prices), `poster` (a brand tile with the pieces'
 *   names ticked and the card, beside a photo tile: the first piece large) or
 *   `band` (a dark band: the price in very large type, the names as chips).
 * - `tone`: `page` or `shelf`. With no piece the section draws nothing.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const PLUS = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`;
const TICK = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;

const PHOTO = (sizes: string) =>
  `<a class="bd__photo" href="{{ product.url }}" tabindex="-1" aria-hidden="true">{%- if product.featured_image -%}<img src="{{ product.featured_image | image_url }}" alt="" loading="lazy" decoding="async" sizes="${sizes}">{%- endif -%}</a>`;
const NAME = `<a class="bd__name" href="{{ product.url }}">{{ product.title }}</a>`;
const PRICE = `<span class="bd__price">{{ product.price | money }}{%- if product.on_sale %} <s>{{ product.compare_at_price | money }}</s>{%- endif -%}</span>`;

/** A piece's own add-to-cart (or choose-options) button, only while the bundle has no product of its own (or in `together`). */
const PIECE_BUY = `{%- if piece_buy and product.available -%}
{%- if product.has_options and s.choose != blank -%}<a class="bd__add" href="{{ product.url }}" data-tl-action="add-to-cart" data-tl-product="{{ product.id }}" data-setting="choose">{{ s.choose }}</a>
{%- elsif product.has_options == false and s.add != blank -%}<a class="bd__add" href="{{ product.url }}" data-tl-action="add-to-cart" data-tl-product="{{ product.id }}" data-setting="add">{{ s.add }}</a>{%- endif -%}
{%- elsif product.available == false and s.sold != blank -%}<span class="bd__sold" data-setting="sold">{{ s.sold }}</span>{%- endif -%}`;

const TILE = `<li class="bd__piece"${MO.item}>${PHOTO("(min-width: 900px) 20vw, 50vw")}<span class="bd__text">${NAME}${PRICE}</span>${PIECE_BUY}</li>`;
const LINE = `<li class="bd__line"${MO.item}><span class="bd__text">${NAME}${PRICE}</span>${PIECE_BUY}</li>`;

/** The card that sells the bundle: the bundle product, else the pieces' total. */
const DEAL = `{%- if bundle -%}<div class="bd__deal">
{%- if s.bundle_label != blank -%}<p class="bd__deal-label" data-setting="bundle_label">{{ s.bundle_label }}</p>{%- endif -%}
<p class="bd__deal-name"><a href="{{ bundle.url }}">{{ bundle.title }}</a></p>
<p class="bd__deal-price">{{ bundle.price | money }}{%- if bundle.on_sale %} <s>{{ bundle.compare_at_price | money }}</s>{%- endif -%}</p>
{%- if bundle.on_sale and s.save_label != blank -%}{%- assign saved = bundle.compare_at_price | minus: bundle.price -%}<p class="bd__save"><span data-setting="save_label">{{ s.save_label }}</span> <span>{{ saved | money }}</span></p>{%- endif -%}
{%- if bundle.available and s.button != blank -%}<a class="button bd__buy" href="{{ bundle.url }}" data-tl-action="add-to-cart" data-tl-product="{{ bundle.id }}" data-setting="button">{{ s.button }}</a>
{%- elsif bundle.available == false and s.sold != blank -%}<p class="bd__deal-sold" data-setting="sold">{{ s.sold }}</p>{%- endif -%}
</div>
{%- elsif n > 1 and s.total_label != blank -%}<div class="bd__deal bd__deal--sum">
<p class="bd__deal-label" data-setting="total_label">{{ s.total_label }}</p>
<p class="bd__deal-price">{{ total | money }}</p>
{%- if s.total_note != blank -%}<p class="bd__note" data-setting="total_note">{{ s.total_note }}</p>{%- endif -%}
</div>{%- endif -%}`;

const HEAD = `{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<header class="bd__head">
{%- if s.eyebrow != blank -%}<p class="bd__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="bd__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="bd__intro" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</header>{%- endif -%}`;

const PLUS_ROW = `<div class="bd__grid"><ul class="bd__pieces" role="list">{%- for product in s.items limit: 4 -%}${TILE}{%- unless forloop.last -%}<li class="bd__plus" aria-hidden="true">${PLUS}</li>{%- endunless -%}{%- endfor -%}</ul>${DEAL}</div>`;

const TOGETHER = `<div class="bd__grid">
<ul class="bd__photos" role="list" aria-hidden="true">{%- for product in s.items limit: 4 -%}<li class="bd__shot"${MO.item}>${PHOTO("(min-width: 900px) 15vw, 30vw")}</li>{%- unless forloop.last -%}<li class="bd__plus">${PLUS}</li>{%- endunless -%}{%- endfor -%}</ul>
<div class="bd__side"><ul class="bd__lines" role="list">{%- for product in s.items limit: 4 -%}${LINE}{%- endfor -%}</ul>${DEAL}</div>
</div>`;

const BOX = `<div class="bd__grid">
<ul class="bd__box" role="list" aria-hidden="true">{%- for product in s.items limit: 4 -%}<li class="bd__shot"${MO.item}>${PHOTO("(min-width: 900px) 22vw, 45vw")}</li>{%- endfor -%}</ul>
<div class="bd__side"><ul class="bd__lines" role="list">{%- for product in s.items limit: 4 -%}<li class="bd__line"${MO.item}><span class="bd__tick">${TICK}</span><span class="bd__text">${NAME}${PRICE}</span>${PIECE_BUY}</li>{%- endfor -%}</ul>${DEAL}</div>
</div>`;

const POSTER = `<div class="bd__grid">
<div class="bd__tile">
{%- if s.eyebrow != blank -%}<p class="bd__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="bd__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="bd__intro" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
<ul class="bd__ticks" role="list">{%- for product in s.items limit: 4 -%}<li>${TICK}${NAME}${PIECE_BUY}</li>{%- endfor -%}</ul>
${DEAL}
</div>
<ul class="bd__collage" role="list" aria-hidden="true">{%- for product in s.items limit: 4 -%}<li class="bd__shot{% if forloop.first %} bd__shot--lead{% endif %}">${PHOTO("(min-width: 900px) 25vw, 50vw")}</li>{%- endfor -%}</ul>
</div>`;

const BAND = `<div class="bd__band">
{%- if bundle -%}<p class="bd__figure">{%- if bundle.on_sale -%}<s>{{ bundle.compare_at_price | money }}</s><span class="bd__to" aria-hidden="true"></span>{%- endif -%}<span>{{ bundle.price | money }}</span></p>
{%- elsif n > 1 and s.total_label != blank -%}<p class="bd__figure-label" data-setting="total_label">{{ s.total_label }}</p><p class="bd__figure"><span>{{ total | money }}</span></p>{%- endif -%}
<ul class="bd__chips" role="list">{%- for product in s.items limit: 4 -%}<li>${NAME}</li>{%- endfor -%}</ul>
{%- if bundle and bundle.available and s.button != blank -%}<a class="button bd__buy" href="{{ bundle.url }}" data-tl-action="add-to-cart" data-tl-product="{{ bundle.id }}" data-setting="button">{{ s.button }}</a>
{%- elsif bundle == blank and s.link_text != blank and s.link != blank -%}<a class="button bd__buy" href="{{ s.link }}" data-setting="link_text">{{ s.link_text }}</a>{%- endif -%}
</div>`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign total = 0 -%}{%- assign n = 0 -%}
{%- for product in s.items limit: 4 -%}{%- assign total = total | plus: product.price -%}{%- assign n = n | plus: 1 -%}{%- endfor -%}
{%- if n > 0 -%}
{%- assign bundle = s.bundle -%}
{%- assign piece_buy = true -%}{%- if bundle and s.layout != "together" -%}{%- assign piece_buy = false -%}{%- endif -%}
<section class="bd bd--{{ s.layout }} bd--tone-{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("باقة", "Bundle")}">
<div class="wrap bd__wrap">
{%- case s.layout -%}
{%- when "together" -%}${HEAD}${TOGETHER}
{%- when "box" -%}${HEAD}${BOX}
{%- when "poster" -%}${POSTER}
{%- when "band" -%}${HEAD}${BAND}
{%- else -%}${HEAD}${PLUS_ROW}
{%- endcase -%}
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const RULE = "color-mix(in srgb, var(--sf-ink) 12%, transparent)";
const RADIUS = "max(14px, calc(var(--sf-radius, 8px) * 1.5))";

const CSS = `${BASE_CSS}
.bd { --bd-bg: ${PAPER}; --bd-soft: ${SHELF}; box-sizing: border-box; background: var(--bd-bg); color: var(--sf-ink); }
.bd *, .bd *::before, .bd *::after { box-sizing: border-box; }
.bd--tone-shelf { --bd-bg: ${SHELF}; --bd-soft: ${PAPER}; }
.bd__wrap { display: grid; gap: clamp(20px, 3vw, 40px); }
.bd__head { display: grid; gap: 8px; max-inline-size: 44rem; }
.bd__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.bd__intro { color: var(--sf-muted); }
.bd ul { margin: 0; padding: 0; list-style: none; }
.bd__grid { display: grid; gap: clamp(16px, 2.4vw, 32px); align-items: start; }
.bd__photo { display: block; overflow: hidden; aspect-ratio: var(--sf-stage-ratio, 1 / 1); border-radius: ${RADIUS}; background: var(--sf-stage-bg, ${PAPER}); }
.bd__photo img { inline-size: 100%; block-size: 100%; object-fit: var(--sf-stage-fit, contain); padding: var(--sf-stage-pad, 6%); transition: transform 0.4s ease; }
.bd__photo:hover img { transform: scale(1.03); }
.bd__text { display: flex; flex-direction: column; gap: 2px; min-inline-size: 0; }
.bd__name { font-weight: 600; line-height: 1.45; text-decoration: none; overflow-wrap: anywhere; }
.bd__name:hover { text-decoration: underline; }
.bd__price { display: flex; flex-wrap: wrap; gap: 2px 8px; color: var(--sf-muted); font-variant-numeric: tabular-nums; }
.bd__price s, .bd__deal-price s, .bd__figure s { font-weight: 400; opacity: 0.7; }
.bd__add { align-self: flex-start; min-block-size: 44px; display: inline-flex; align-items: center; font-weight: 600; text-decoration: underline; text-underline-offset: 0.22em; }
.bd__sold, .bd__deal-sold { font-size: 14px; color: var(--sf-muted); }
.bd__plus { display: grid; place-items: center; align-self: center; inline-size: 40px; block-size: 40px; border-radius: 50%; background: var(--sf-ink); color: var(--sf-paper, #fff); }
/* The card that sells the bundle */
.bd__deal { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding: clamp(20px, 2.6vw, 32px); border-radius: ${RADIUS}; background: var(--sf-brand); color: var(--sf-brand-ink); }
.bd__deal a { color: inherit; }
.bd__deal-label { font-size: 14px; font-weight: 600; opacity: 0.85; }
.bd__deal-name { font-weight: 600; }
.bd__deal-name a { text-decoration: none; }
.bd__deal-name a:hover { text-decoration: underline; }
.bd__deal-price { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; font-family: var(--sf-font-heading); font-size: clamp(26px, 2.8vw, 40px); font-weight: 700; line-height: 1.15; font-variant-numeric: tabular-nums; }
.bd__deal-price s { font-size: 0.55em; }
.bd__save { padding: 4px 12px; border-radius: 999px; background: var(--sf-brand-ink); color: var(--sf-brand); font-size: 14px; font-weight: 700; }
.bd__note { font-size: 14px; opacity: 0.85; }
.bd__deal .bd__buy { align-self: stretch; margin-block-start: 6px; background: var(--sf-brand-ink); color: var(--sf-brand); }
/* Plus: tiles joined by plus signs */
.bd__pieces { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 12px; }
.bd__piece { display: flex; flex-direction: column; gap: 10px; min-inline-size: 0; }
.bd--plus .bd__plus { display: none; }
/* Together: photos in a row, a ruled list */
.bd__photos { display: none; }
.bd__side { display: grid; gap: 16px; }
.bd__lines { border-block-start: 1px solid ${RULE}; }
.bd__line { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 16px; padding-block: 14px; border-block-end: 1px solid ${RULE}; }
.bd__line .bd__text { flex: 1; }
/* Box: the photos in a soft box beside the legend */
.bd__box { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; padding: clamp(12px, 2vw, 24px); border-radius: calc(${RADIUS} + 6px); background: var(--bd-soft); }
.bd--box .bd__line { justify-content: flex-start; }
.bd__tick { display: grid; place-items: center; flex: none; inline-size: 28px; block-size: 28px; border-radius: 50%; background: var(--bd-soft); color: var(--sf-brand); }
/* Poster: a brand tile and a photo tile */
.bd__tile { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; padding: clamp(22px, 3vw, 44px); border-radius: calc(${RADIUS} + 6px); background: var(--sf-ink); color: var(--sf-paper, #fff); }
.bd__tile .bd__heading { color: inherit; }
.bd__tile .bd__eyebrow, .bd__tile .bd__intro { color: inherit; opacity: 0.8; }
.bd__ticks { display: grid; gap: 10px; }
.bd__ticks li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; }
.bd__ticks svg { flex: none; color: var(--sf-brand); }
.bd__tile .bd__deal { align-self: stretch; }
.bd__collage { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; padding: clamp(12px, 2vw, 24px); border-radius: calc(${RADIUS} + 6px); background: var(--bd-soft); }
.bd__shot--lead { grid-column: 1 / -1; }
.bd__shot { min-inline-size: 0; }
/* Band: the price very large on dark */
.bd--band { background: var(--sf-ink); color: var(--sf-paper, #fff); }
.bd--band .bd__heading { color: inherit; }
.bd--band .bd__eyebrow { color: inherit; opacity: 0.8; }
.bd--band .bd__intro { color: inherit; opacity: 0.8; }
.bd__band { display: grid; gap: 18px; justify-items: start; }
.bd__figure-label { font-weight: 600; opacity: 0.8; }
.bd__figure { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 20px; font-family: var(--sf-font-heading); font-size: clamp(40px, 7vw, 104px); font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }
.bd__figure s { font-size: 0.5em; }
.bd__figure span:last-child { color: var(--sf-brand); }
.bd__to { inline-size: 0.5em; block-size: 2px; background: currentColor; opacity: 0.6; }
.bd__chips { display: flex; flex-wrap: wrap; gap: 8px; }
.bd__chips li { padding: 6px 14px; border: 1px solid color-mix(in srgb, currentColor 30%, transparent); border-radius: 999px; font-size: 14px; }
.bd__chips .bd__name { font-weight: 500; }
.bd--band .bd__buy { background: var(--sf-brand); color: var(--sf-brand-ink); }
@media (min-width: 700px) {
  .bd__pieces { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
}
@media (min-width: 900px) {
  .bd--plus .bd__grid { grid-template-columns: minmax(0, 3fr) minmax(0, 1fr); align-items: center; }
  .bd--plus .bd__pieces { display: flex; align-items: flex-start; gap: 12px; }
  .bd--plus .bd__piece { flex: 1; }
  .bd--plus .bd__plus { display: grid; flex: none; margin-block-start: 22%; }
  .bd--together .bd__grid, .bd--box .bd__grid, .bd--poster .bd__grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .bd__photos { display: flex; align-items: center; gap: 10px; }
  .bd__photos .bd__shot { flex: 1; }
  .bd--poster .bd__grid { align-items: stretch; }
  .bd__band { grid-template-columns: minmax(0, 1fr) auto; align-items: end; }
  .bd__band .bd__chips, .bd__band .bd__figure-label { grid-column: 1; }
  .bd__band .bd__buy { grid-column: 2; grid-row: 1 / span 3; align-self: end; }
}
@media (prefers-reduced-motion: reduce) { .bd__photo img { transition: none; } .bd__photo:hover img { transform: none; } }`;

const TEXT = (id: string, ar: string, en: string, def: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...def) });

export function bundle(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("باقة منتجات", "Product bundle"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [
          ["plus", "زائد ويساوي", "Plus row"], ["together", "تُشترى معًا", "Bought together"], ["box", "محتويات العلبة", "In the box"],
          ["poster", "بوستر", "Poster"], ["band", "شريط داكن", "Dark band"],
        ]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        { id: "items", type: "product_list", label: bi("قطع الباقة (حتى ٤)", "Bundle pieces (up to 4)"), limit: 4, default: { source: "newest", limit: 3 } },
        {
          id: "bundle", type: "product",
          label: bi("منتج الباقة (اختياري: باقة أضفتها كمنتج، يظهر سعرها وزرها)", "Bundle product (optional: a bundle you added as a product; its price and button show)"),
        },
        TEXT("bundle_label", "نص فوق منتج الباقة", "Line over the bundle product", ["الباقة كاملة", "The full bundle"]),
        TEXT("save_label", "نص التوفير (يُحسب من السعر القديم لمنتج الباقة)", "Saving text (worked out from the bundle product's old price)", ["توفّر", "You save"]),
        TEXT("button", "زر إضافة الباقة", "Add-the-bundle button", ["أضف الباقة إلى السلة", "Add the bundle to cart"]),
        TEXT("total_label", "نص مجموع أسعار القطع (بدون منتج باقة)", "Pieces total text (with no bundle product)", ["مجموع أسعار القطع", "The pieces add up to"]),
        TEXT("total_note", "ملاحظة تحت المجموع", "Note under the total"),
        TEXT("add", "زر إضافة قطعة", "Add-a-piece button", ["أضف إلى السلة", "Add to cart"]),
        TEXT("choose", "زر قطعة لها خيارات", "Button of a piece with options", ["اختر الخيارات", "Choose options"]),
        TEXT("sold", "نص نفاد الكمية", "Out-of-stock text", ["نفدت الكمية", "Sold out"]),
        TEXT("link_text", "زر الشريط بدون منتج باقة", "Band button with no bundle product"),
        { id: "link", type: "url", label: bi("رابط زر الشريط", "Band button link"), default: "/products" },
      ],
    },
  };
}
