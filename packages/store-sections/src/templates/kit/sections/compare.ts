/**
 * Compare products: two to four of the store's own products (`items`) side by
 * side, with rows of facts (F-146f). A `row` block reads the products' own
 * data (`price`, `rating`, `brand`, `category`, `stock`), or holds what the
 * seller types for each product in order (`custom`: `v1`…`v4`). A row with
 * nothing to show for any product is left out, so a store with no ratings
 * shows no empty rating row. No fact is typed by the section.
 *
 * - `layout`: `table` (a framed table: the products across the top, the rows
 *   under them; it scrolls sideways inside itself on a phone), `versus` (the
 *   first two products face each other across a round `vs_label`, with the
 *   rows as a centred ladder under them) or `pick` (the first product large
 *   on a brand tile with `pick_label` and its rows ticked, the others small
 *   beside it).
 * - Each product links to its page and has its own add-to-cart button
 *   (`data-tl-action="add-to-cart"`). Fewer than two products (one in
 *   `pick`) draws nothing.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const STAR = `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9L12 3.5Z"/></svg>`;
const TICK = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;

/**
 * `has`: row `b` (`r` its settings) has something to say about `product`,
 * the `i`-th (1-based); for a typed row, `v` is the value and `vid` its id.
 * (Printed by `VALUE`; a captured string would be escaped when printed.)
 */
const HAS = `{%- assign has = false -%}{%- case r.kind -%}
{%- when "price" -%}{%- assign has = true -%}
{%- when "rating" -%}{%- if product.rating -%}{%- assign has = true -%}{%- endif -%}
{%- when "brand" -%}{%- if product.vendor != blank -%}{%- assign has = true -%}{%- endif -%}
{%- when "category" -%}{%- if product.type != blank -%}{%- assign has = true -%}{%- endif -%}
{%- when "stock" -%}{%- if product.available -%}{%- if s.in_stock != blank -%}{%- assign has = true -%}{%- endif -%}{%- elsif s.sold != blank -%}{%- assign has = true -%}{%- endif -%}
{%- else -%}{%- case i -%}{%- when 1 -%}{%- assign v = r.v1 -%}{%- assign vid = "v1" -%}{%- when 2 -%}{%- assign v = r.v2 -%}{%- assign vid = "v2" -%}{%- when 3 -%}{%- assign v = r.v3 -%}{%- assign vid = "v3" -%}{%- else -%}{%- assign v = r.v4 -%}{%- assign vid = "v4" -%}{%- endcase -%}{%- if v != blank -%}{%- assign has = true -%}{%- endif -%}
{%- endcase -%}`;

/** What row `r` says about `product`, once `HAS` found something. */
const VALUE = `{%- case r.kind -%}
{%- when "price" -%}{{ product.price | money }}{%- if product.on_sale %} <s>{{ product.compare_at_price | money }}</s>{%- endif -%}
{%- when "rating" -%}<span class="cp__rating">${STAR}{{ product.rating | format_number: 1 }}{%- if product.review_count > 0 -%} <span class="cp__muted">({{ product.review_count | format_number }})</span>{%- endif -%}</span>
{%- when "brand" -%}{{ product.vendor }}
{%- when "category" -%}{{ product.type }}
{%- when "stock" -%}{%- if product.available -%}<span data-setting="in_stock">{{ s.in_stock }}</span>{%- else -%}<span data-setting="sold">{{ s.sold }}</span>{%- endif -%}
{%- else -%}<span data-setting="{{ b.id }}.{{ vid }}">{{ v }}</span>
{%- endcase -%}`;

/** `shown`: row `b` has something for at least one of the first `max` products. */
const SHOWN = `{%- assign shown = false -%}{%- if b.type == "row" -%}{%- assign r = b.settings -%}{%- for product in s.items limit: max -%}{%- assign i = forloop.index -%}${HAS}{%- if has -%}{%- assign shown = true -%}{%- endif -%}{%- endfor -%}{%- endif -%}`;

const LABEL = (tag: string, cls: string) => `{%- if r.label != blank -%}<${tag} class="${cls}" data-setting="{{ b.id }}.label">{{ r.label }}</${tag}>{%- else -%}<${tag} class="${cls}"></${tag}>{%- endif -%}`;

const BUY = (cls: string) => `{%- if product.available -%}
{%- if product.has_options and s.choose != blank -%}<a class="${cls}" href="{{ product.url }}" data-tl-action="add-to-cart" data-tl-product="{{ product.id }}" data-setting="choose">{{ s.choose }}</a>
{%- elsif product.has_options == false and s.add != blank -%}<a class="${cls}" href="{{ product.url }}" data-tl-action="add-to-cart" data-tl-product="{{ product.id }}" data-setting="add">{{ s.add }}</a>{%- endif -%}
{%- endif -%}`;

const PHOTO = (sizes: string) =>
  `<span class="cp__frame"${MO.media}>{%- if product.featured_image -%}<img src="{{ product.featured_image | image_url }}" alt="{{ product.featured_image.alt }}" loading="lazy" decoding="async" sizes="${sizes}">{%- endif -%}</span>`;
const CARD = (sizes: string) => `<a class="cp__product" href="{{ product.url }}">${PHOTO(sizes)}<span class="cp__name">{{ product.title }}</span></a>`;

const TABLE = `{%- assign max = 4 -%}<div class="cp__scroll"><table class="cp__table">
<thead><tr><td class="cp__corner"></td>{%- for product in s.items limit: 4 -%}<th scope="col">${CARD("(min-width: 900px) 18vw, 40vw")}${BUY("cp__add")}</th>{%- endfor -%}</tr></thead>
<tbody>{%- for b in section.blocks -%}${SHOWN}{%- if shown -%}<tr>${LABEL("th", "cp__label")}{%- for product in s.items limit: 4 -%}{%- assign i = forloop.index -%}${HAS}<td>{%- if has -%}${VALUE}{%- else -%}<span class="cp__none" aria-label="${tr("لا يوجد", "None")}">—</span>{%- endif -%}</td>{%- endfor -%}</tr>{%- endif -%}{%- endfor -%}</tbody>
</table></div>`;

const VERSUS = `{%- assign max = 2 -%}<div class="cp__duel">{%- for product in s.items limit: 2 -%}<div class="cp__side">${CARD("(min-width: 900px) 30vw, 45vw")}${BUY("button cp__buy")}</div>{%- if forloop.first and s.vs_label != blank -%}<span class="cp__vs" aria-hidden="true"><span data-setting="vs_label">{{ s.vs_label }}</span></span>{%- endif -%}{%- endfor -%}</div>
<dl class="cp__ladder">{%- for b in section.blocks -%}${SHOWN}{%- if shown -%}<div class="cp__rung">{%- for product in s.items limit: 2 -%}{%- assign i = forloop.index -%}${HAS}{%- if forloop.last -%}${LABEL("dt", "cp__label")}{%- endif -%}<dd class="cp__value cp__value--{{ i }}">{%- if has -%}${VALUE}{%- else -%}—{%- endif -%}</dd>{%- endfor -%}</div>{%- endif -%}{%- endfor -%}</dl>`;

const PICK = `{%- assign max = 1 -%}<div class="cp__podium">{%- for product in s.items limit: 1 -%}<article class="cp__lead">
{%- if s.pick_label != blank -%}<p class="cp__badge" data-setting="pick_label">{{ s.pick_label }}</p>{%- endif -%}
${CARD("(min-width: 900px) 30vw, 90vw")}
<ul class="cp__reasons" role="list">{%- assign i = 1 -%}{%- for b in section.blocks -%}{%- if b.type == "row" -%}{%- assign r = b.settings -%}${HAS}{%- if has -%}<li>${TICK}{%- if r.label != blank -%}<span class="cp__reason-label" data-setting="{{ b.id }}.label">{{ r.label }}</span>{%- endif -%}<span class="cp__reason-value">${VALUE}</span></li>{%- endif -%}{%- endif -%}{%- endfor -%}</ul>
${BUY("button cp__buy")}
</article>{%- endfor -%}
{%- if s.items.size > 1 -%}<ul class="cp__others" role="list">{%- for product in s.items offset: 1 limit: 3 -%}<li>${CARD("(min-width: 900px) 16vw, 45vw")}<span class="cp__price">{{ product.price | money }}{%- if product.on_sale %} <s>{{ product.compare_at_price | money }}</s>{%- endif -%}</span>${BUY("cp__add")}</li>{%- endfor -%}</ul>{%- endif -%}</div>`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign need = 2 -%}{%- if s.layout == "pick" -%}{%- assign need = 1 -%}{%- endif -%}
{%- if s.items.size >= need -%}
{%- assign has_all = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_all = true -%}{%- endif -%}
<section class="cp cp--{{ s.layout }} cp--tone-{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("مقارنة المنتجات", "Product comparison")}">
<div class="wrap cp__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank or has_all -%}<header class="cp__head"><div class="cp__head-text">
{%- if s.eyebrow != blank -%}<p class="cp__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="cp__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="cp__intro" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- if has_all -%}<a class="link cp__all" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}</header>{%- endif -%}
{%- case s.layout -%}
{%- when "versus" -%}${VERSUS}
{%- when "pick" -%}${PICK}
{%- else -%}${TABLE}
{%- endcase -%}
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const RULE = "color-mix(in srgb, var(--sf-ink) 12%, transparent)";
const RADIUS = "max(14px, calc(var(--sf-radius, 8px) * 1.5))";

const CSS = `${BASE_CSS}
.cp { --cp-bg: ${PAPER}; --cp-soft: ${SHELF}; box-sizing: border-box; background: var(--cp-bg); color: var(--sf-ink); }
.cp *, .cp *::before, .cp *::after { box-sizing: border-box; }
.cp--tone-shelf { --cp-bg: ${SHELF}; --cp-soft: ${PAPER}; }
.cp ul, .cp dl, .cp dd { margin: 0; padding: 0; list-style: none; }
.cp__wrap { display: grid; gap: clamp(22px, 3vw, 40px); }
.cp__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 24px; }
.cp__head-text { display: grid; gap: 8px; max-inline-size: 44rem; }
.cp__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.cp__intro, .cp__muted { color: var(--sf-muted); }
.cp__all { font-weight: 600; }
.cp__product { display: flex; flex-direction: column; gap: 8px; color: inherit; text-decoration: none; min-inline-size: 0; }
.cp__frame { display: block; overflow: hidden; aspect-ratio: var(--sf-stage-ratio, 1 / 1); border-radius: ${RADIUS}; background: var(--sf-stage-bg, var(--cp-soft)); }
.cp__frame img { inline-size: 100%; block-size: 100%; object-fit: var(--sf-stage-fit, contain); padding: var(--sf-stage-pad, 6%); transition: transform 0.4s ease; }
.cp__product:hover img { transform: scale(1.03); }
.cp__name { font-weight: 600; line-height: 1.45; overflow-wrap: anywhere; }
.cp__product:hover .cp__name { text-decoration: underline; }
.cp__add { display: inline-flex; align-items: center; min-block-size: 44px; font-weight: 600; text-decoration: underline; text-underline-offset: 0.22em; }
.cp__rating { display: inline-flex; align-items: center; gap: 4px; }
.cp__rating svg { color: var(--sf-brand); }
.cp s { color: var(--sf-muted); font-weight: 400; }
/* Table */
.cp__scroll { overflow-x: auto; border: 1px solid ${RULE}; border-radius: ${RADIUS}; background: var(--cp-bg); }
.cp__table { inline-size: 100%; min-inline-size: 520px; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.cp__table th, .cp__table td { padding: 14px 16px; text-align: start; vertical-align: top; border-block-end: 1px solid ${RULE}; }
.cp__table tbody tr:last-child th, .cp__table tbody tr:last-child td { border-block-end: 0; }
.cp__table thead th { vertical-align: bottom; font-weight: 400; inline-size: 22%; }
.cp__corner { inline-size: 18%; }
.cp__label { font-weight: 600; font-size: 14px; color: var(--sf-muted); background: var(--cp-soft); }
.cp__none { color: var(--sf-muted); }
/* Versus */
.cp__duel { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: start; gap: 12px; }
.cp__side { display: flex; flex-direction: column; gap: 12px; align-items: stretch; text-align: center; }
.cp__vs { align-self: center; display: grid; place-items: center; inline-size: 48px; block-size: 48px; border-radius: 50%; background: var(--sf-ink); color: var(--sf-paper, #fff); font-weight: 700; }
.cp__ladder { display: grid; max-inline-size: 760px; inline-size: 100%; margin-inline: auto; border-block-start: 2px solid var(--sf-ink); }
.cp__rung { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr); align-items: center; gap: 8px; padding-block: 14px; border-block-end: 1px solid ${RULE}; text-align: center; font-variant-numeric: tabular-nums; }
.cp__rung .cp__label { grid-column: 2; grid-row: 1; background: transparent; }
.cp__value--1 { grid-column: 1; grid-row: 1; font-weight: 600; }
.cp__value--2 { grid-column: 3; grid-row: 1; font-weight: 600; }
/* Pick */
.cp__podium { display: grid; gap: 16px; align-items: start; }
.cp__lead { display: flex; flex-direction: column; gap: 14px; padding: clamp(18px, 2.6vw, 32px); border-radius: calc(${RADIUS} + 6px); background: var(--sf-brand); color: var(--sf-brand-ink); }
.cp__lead .cp__product { color: inherit; }
.cp__lead .cp__name { font-family: var(--sf-font-heading); font-size: clamp(20px, 2vw, 28px); }
.cp__badge { align-self: flex-start; padding: 5px 14px; border-radius: 999px; background: var(--sf-brand-ink); color: var(--sf-brand); font-size: 14px; font-weight: 700; }
.cp__reasons { display: grid; gap: 8px; }
.cp__reasons li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; }
.cp__reason-label { opacity: 0.85; }
.cp__reason-value { font-weight: 600; }
.cp__lead s { color: inherit; opacity: 0.75; }
.cp__lead .cp__buy { background: var(--sf-brand-ink); color: var(--sf-brand); }
.cp__others { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 12px; }
.cp__others li { display: flex; flex-direction: column; gap: 6px; min-inline-size: 0; }
.cp__price { color: var(--sf-muted); font-variant-numeric: tabular-nums; }
@media (min-width: 700px) {
  .cp__vs { inline-size: 64px; block-size: 64px; }
  .cp__duel { gap: 28px; }
}
@media (min-width: 900px) {
  .cp__podium { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); }
  .cp__others { grid-template-columns: minmax(0, 1fr); }
  .cp__others li { flex-direction: row; flex-wrap: wrap; align-items: center; column-gap: 16px; }
  .cp__others .cp__product { flex-direction: row; align-items: center; gap: 14px; flex: 1 1 60%; }
  .cp__others .cp__frame { flex: none; inline-size: 120px; }
}
@media (prefers-reduced-motion: reduce) { .cp__frame img { transition: none; } .cp__product:hover img { transform: none; } }`;

const TEXT = (id: string, ar: string, en: string, def: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...def) });

export function compare(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("مقارنة المنتجات", "Product comparison"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [["table", "جدول", "Table"], ["versus", "منتج أمام منتج", "Head to head"], ["pick", "اختيارنا", "Our pick"]]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        TEXT("button", "نص رابط عرض الكل", "View-all text"),
        { id: "link", type: "url", label: bi("رابط عرض الكل", "View-all link"), default: "/products" },
        { id: "items", type: "product_list", label: bi("المنتجات (٢ إلى ٤)", "Products (2 to 4)"), limit: 4, default: { source: "best-sellers", limit: 3 } },
        TEXT("vs_label", "الكلمة بين المنتجين", "The word between the two products", ["أم", "vs"]),
        TEXT("pick_label", "شارة المنتج الأول (اختيارنا)", "First product's badge (our pick)", ["اختيارنا", "Our pick"]),
        TEXT("in_stock", "نص المتوفر", "In-stock text", ["متوفر", "In stock"]),
        TEXT("sold", "نص نفاد الكمية", "Out-of-stock text", ["نفدت الكمية", "Sold out"]),
        TEXT("add", "زر الإضافة للسلة", "Add-to-cart button", ["أضف إلى السلة", "Add to cart"]),
        TEXT("choose", "زر منتج له خيارات", "Button of a product with options", ["اختر الخيارات", "Choose options"]),
      ],
      blocks: [
        {
          type: "row", name: bi("سطر مقارنة", "Comparison row"),
          settings: [
            choice("kind", ["يعرض", "Shows"], [
              ["price", "السعر", "Price"], ["rating", "التقييم", "Rating"], ["brand", "الماركة", "Brand"], ["category", "التصنيف", "Category"],
              ["stock", "التوفر", "Availability"], ["custom", "ما تكتبه أنت", "What you write"],
            ]),
            TEXT("label", "اسم السطر", "Row name"),
            TEXT("v1", "المنتج الأول (لما تكتبه أنت)", "First product (what you write)"),
            TEXT("v2", "المنتج الثاني", "Second product"),
            TEXT("v3", "المنتج الثالث", "Third product"),
            TEXT("v4", "المنتج الرابع", "Fourth product"),
          ],
        },
      ],
      max_blocks: 12,
    },
  };
}
