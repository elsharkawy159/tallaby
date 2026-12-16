/**
 * Several bundles (or groups of pieces), one `set` block each: a name, a line,
 * its pieces (`items`, up to four of the store's own products) and, optionally,
 * the seller's bundle `product` (F-146f, ROADMAP F-07f). Every figure is the
 * store's own: a set's price is its bundle product's price (with its old price
 * when on sale), else the sum of its pieces' prices under `total_label`; its
 * count is how many pieces it shows. Nothing is typed as a price or a saving.
 *
 * - `layout`: `rows` (a ruled list: overlapping round photos, name and count,
 *   price and an arrow to the bundle product), `cards` (cards with a 2×2
 *   photo collage), `tabs` (the set names as chips that jump to each set,
 *   then each set as a row of pieces and a total cell with the bundle's
 *   add-to-cart button) or `groups` (numbered groups to pick a piece from,
 *   each piece with its own add-to-cart button, beside a card the seller
 *   writes: `card_heading`, `card_line`).
 * - A set with no piece is skipped; with none left the section draws nothing.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const ARROW = `<svg class="bs__arrow" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>`;

/** Per set `b`: `f` its settings, `pieces` its products, `n` how many, `total` their prices, `bundle`, `href`. */
const SET_VARS = `{%- assign f = b.settings -%}{%- assign n = 0 -%}{%- assign total = 0 -%}
{%- for product in f.items limit: 4 -%}{%- assign n = n | plus: 1 -%}{%- assign total = total | plus: product.price -%}{%- endfor -%}
{%- assign bundle = f.bundle -%}{%- assign href = "" -%}{%- if bundle -%}{%- assign href = bundle.url -%}{%- elsif f.link != blank -%}{%- assign href = f.link -%}{%- endif -%}`;

const SET_NAME = (tag: string, cls: string) =>
  `{%- if f.title != blank -%}<${tag} class="${cls}" data-setting="{{ b.id }}.title">{%- if href != blank -%}<a class="bs__link" href="{{ href }}">{{ f.title }}</a>{%- else -%}{{ f.title }}{%- endif -%}</${tag}>{%- endif -%}`;
const SET_LINE = `{%- if f.line != blank -%}<p class="bs__line" data-setting="{{ b.id }}.line">{{ f.line }}</p>{%- endif -%}`;
const COUNT = `{%- if s.pieces != blank -%}<p class="bs__count"><span data-setting="pieces">{{ s.pieces }}</span> {{ n | format_number }}</p>{%- endif -%}`;
const SET_PRICE = `{%- if bundle -%}<p class="bs__price">{{ bundle.price | money }}{%- if bundle.on_sale %} <s>{{ bundle.compare_at_price | money }}</s>{%- endif -%}</p>
{%- elsif n > 1 and s.total_label != blank -%}<p class="bs__price bs__price--sum"><span class="bs__sum-label" data-setting="total_label">{{ s.total_label }}</span> {{ total | money }}</p>{%- endif -%}`;

const PHOTO = (cls: string, sizes: string) =>
  `<span class="${cls}">{%- if product.featured_image -%}<img src="{{ product.featured_image | image_url }}" alt="" loading="lazy" decoding="async" sizes="${sizes}">{%- endif -%}</span>`;

const ROW = `<li class="bs__item bs__row">
<span class="bs__faces" aria-hidden="true">{%- for product in f.items limit: 4 -%}${PHOTO("bs__face", "64px")}{%- endfor -%}</span>
<div class="bs__text">${SET_NAME("h3", "bs__name")}${SET_LINE}${COUNT}</div>
<div class="bs__end">${SET_PRICE}{%- if href != blank -%}${ARROW}{%- endif -%}</div>
</li>`;

const CARD = `<li class="bs__item bs__card">
<span class="bs__collage" aria-hidden="true">{%- for product in f.items limit: 4 -%}${PHOTO("bs__cell", "(min-width: 900px) 12vw, 25vw")}{%- endfor -%}</span>
<div class="bs__text">${SET_NAME("h3", "bs__name")}${SET_LINE}${COUNT}${SET_PRICE}</div>
</li>`;

const PIECE = `<li class="bs__piece"${MO.item}><a class="bs__photo" href="{{ product.url }}">${PHOTO("bs__frame", "(min-width: 900px) 18vw, 45vw")}<span class="bs__piece-name">{{ product.title }}</span></a>
<span class="bs__piece-price">{{ product.price | money }}{%- if product.on_sale %} <s>{{ product.compare_at_price | money }}</s>{%- endif -%}</span>`;

const PIECE_BUY = `{%- if product.available -%}
{%- if product.has_options and s.choose != blank -%}<a class="bs__add" href="{{ product.url }}" data-tl-action="add-to-cart" data-tl-product="{{ product.id }}" data-setting="choose">{{ s.choose }}</a>
{%- elsif product.has_options == false and s.add != blank -%}<a class="bs__add" href="{{ product.url }}" data-tl-action="add-to-cart" data-tl-product="{{ product.id }}" data-setting="add">{{ s.add }}</a>{%- endif -%}
{%- elsif s.sold != blank -%}<span class="bs__sold" data-setting="sold">{{ s.sold }}</span>{%- endif -%}`;

const PANE = `<div class="bs__pane" id="bs-{{ b.id }}">
<div class="bs__pane-head">${SET_NAME("h3", "bs__name")}${SET_LINE}</div>
<div class="bs__pane-body"><ul class="bs__pieces" role="list">{%- for product in f.items limit: 4 -%}${PIECE}{%- unless bundle -%}${PIECE_BUY}{%- endunless -%}</li>{%- endfor -%}</ul>
<div class="bs__total">${SET_PRICE}
{%- if bundle and bundle.available and s.button != blank -%}<a class="button bs__buy" href="{{ bundle.url }}" data-tl-action="add-to-cart" data-tl-product="{{ bundle.id }}" data-setting="button">{{ s.button }}</a>{%- endif -%}
</div></div>
</div>`;

const GROUP = `<li class="bs__group">
<div class="bs__group-head"><span class="bs__num" aria-hidden="true"></span>${SET_NAME("h3", "bs__name")}</div>${SET_LINE}
<ul class="bs__choices" role="list">{%- for product in f.items limit: 4 -%}<li class="bs__choice"${MO.item}><a class="bs__photo" href="{{ product.url }}">${PHOTO("bs__frame", "96px")}<span class="bs__choice-text"><span class="bs__piece-name">{{ product.title }}</span><span class="bs__piece-price">{{ product.price | money }}{%- if product.on_sale %} <s>{{ product.compare_at_price | money }}</s>{%- endif -%}</span></span></a>${PIECE_BUY}</li>{%- endfor -%}</ul>
</li>`;

const EACH = (body: string) => `{%- for b in section.blocks -%}{%- if b.type == "set" -%}${SET_VARS}{%- if n > 0 -%}${body}{%- endif -%}{%- endif -%}{%- endfor -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign sets = 0 -%}{%- for b in section.blocks -%}{%- if b.type == "set" and b.settings.items.size > 0 -%}{%- assign sets = sets | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if sets > 0 -%}
{%- assign has_all = false -%}{%- if s.button_all != blank and s.link != blank -%}{%- assign has_all = true -%}{%- endif -%}
<section class="bs bs--{{ s.layout }} bs--tone-{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("الباقات", "Bundles")}">
<div class="wrap bs__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank or has_all -%}<header class="bs__head"><div class="bs__head-text">
{%- if s.eyebrow != blank -%}<p class="bs__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="bs__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="bs__intro" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- if has_all -%}<a class="link bs__all" href="{{ s.link }}" data-setting="button_all">{{ s.button_all }}</a>{%- endif -%}</header>{%- endif -%}
{%- case s.layout -%}
{%- when "cards" -%}<ul class="bs__list" role="list">${EACH(CARD)}</ul>
{%- when "tabs" -%}<nav class="bs__tabs" aria-label="${tr("الباقات", "Bundles")}">${EACH(`{%- if f.title != blank -%}<a class="bs__tab" href="#bs-{{ b.id }}">{{ f.title }}</a>{%- endif -%}`)}</nav><div class="bs__panes">${EACH(PANE)}</div>
{%- when "groups" -%}<div class="bs__builder"><ol class="bs__groups" role="list">${EACH(GROUP)}</ol>
{%- if s.card_heading != blank or s.card_line != blank -%}<aside class="bs__card-note">{%- if s.card_heading != blank -%}<h3 data-setting="card_heading">{{ s.card_heading }}</h3>{%- endif -%}{%- if s.card_line != blank -%}<p data-setting="card_line">{{ s.card_line }}</p>{%- endif -%}</aside>{%- endif -%}</div>
{%- else -%}<ul class="bs__list" role="list">${EACH(ROW)}</ul>
{%- endcase -%}
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const RULE = "color-mix(in srgb, var(--sf-ink) 12%, transparent)";
const RADIUS = "max(14px, calc(var(--sf-radius, 8px) * 1.5))";

const CSS = `${BASE_CSS}
.bs { --bs-bg: ${PAPER}; --bs-soft: ${SHELF}; box-sizing: border-box; background: var(--bs-bg); color: var(--sf-ink); }
.bs *, .bs *::before, .bs *::after { box-sizing: border-box; }
.bs--tone-shelf { --bs-bg: ${SHELF}; --bs-soft: ${PAPER}; }
.bs ul, .bs ol { margin: 0; padding: 0; list-style: none; }
.bs__wrap { display: grid; gap: clamp(20px, 3vw, 40px); counter-reset: bs; }
.bs__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 24px; }
.bs__head-text { display: grid; gap: 8px; max-inline-size: 44rem; }
.bs__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.bs__intro, .bs__line { color: var(--sf-muted); }
.bs__all { font-weight: 600; }
.bs__item { position: relative; min-inline-size: 0; }
.bs__text { display: flex; flex-direction: column; gap: 4px; min-inline-size: 0; }
.bs__name { font-size: clamp(17px, 1.5vw, 21px); }
.bs__link { text-decoration: none; }
.bs__item .bs__link::after { content: ""; position: absolute; inset: 0; }
.bs__item:focus-within { outline: 3px solid var(--sf-ink); outline-offset: 2px; }
.bs__link:focus-visible { outline: none; }
.bs__count { font-size: 14px; color: var(--sf-muted); }
.bs__price { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; font-weight: 700; font-size: clamp(16px, 1.4vw, 19px); font-variant-numeric: tabular-nums; }
.bs__price s, .bs__piece-price s { font-weight: 400; color: var(--sf-muted); }
.bs__sum-label { font-size: 14px; font-weight: 500; color: var(--sf-muted); }
.bs__arrow { flex: none; color: var(--sf-brand); transition: transform 0.2s ease; }
.bs[dir="rtl"] .bs__arrow { transform: scaleX(-1); }
.bs__item:hover .bs__arrow { transform: translateX(4px); }
.bs[dir="rtl"] .bs__item:hover .bs__arrow { transform: scaleX(-1) translateX(4px); }
.bs img { inline-size: 100%; block-size: 100%; object-fit: var(--sf-stage-fit, contain); }
/* Rows */
.bs--rows .bs__list { border-block-start: 2px solid var(--sf-ink); }
.bs__row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 12px 20px; padding-block: 18px; border-block-end: 1px solid ${RULE}; }
.bs__faces { grid-column: 1 / -1; display: flex; }
.bs__face { display: block; inline-size: 56px; block-size: 56px; overflow: hidden; border-radius: 50%; border: 3px solid var(--bs-bg); background: var(--sf-stage-bg, ${PAPER}); box-shadow: 0 0 0 1px ${RULE}; }
.bs__face + .bs__face { margin-inline-start: -14px; }
.bs__end { display: flex; align-items: center; gap: 14px; }
/* Cards */
.bs--cards .bs__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 14px; }
.bs__card { display: flex; flex-direction: column; gap: 12px; }
.bs__collage { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; padding: 8px; aspect-ratio: 1; border-radius: ${RADIUS}; background: var(--bs-soft); transition: transform 0.3s ease; }
.bs__card:hover .bs__collage { transform: translateY(-3px); }
.bs__cell { display: block; overflow: hidden; border-radius: calc(${RADIUS} - 6px); background: var(--sf-stage-bg, ${PAPER}); }
/* Tabs: chips that jump to each set */
.bs__tabs { display: flex; flex-wrap: wrap; gap: 8px; }
.bs__tab { display: inline-flex; align-items: center; min-block-size: 44px; padding-inline: 18px; border: 1px solid ${RULE}; border-radius: 999px; font-weight: 600; text-decoration: none; }
.bs__tab:first-child { background: var(--sf-ink); border-color: var(--sf-ink); color: var(--sf-paper, #fff); }
.bs__tab:hover { border-color: var(--sf-ink); }
.bs__panes { display: grid; gap: clamp(28px, 4vw, 48px); }
.bs__pane { display: grid; gap: 14px; scroll-margin-block-start: 96px; }
.bs__pane-head { display: grid; gap: 4px; }
.bs__pane-body { display: grid; gap: 1px; overflow: hidden; border: 1px solid ${RULE}; border-radius: ${RADIUS}; background: ${RULE}; }
.bs__pieces { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; }
.bs__piece { display: flex; flex-direction: column; gap: 6px; padding: 14px; background: var(--bs-bg); min-inline-size: 0; }
.bs__photo { display: flex; flex-direction: column; gap: 8px; color: inherit; text-decoration: none; }
.bs__frame { display: block; overflow: hidden; aspect-ratio: var(--sf-stage-ratio, 1 / 1); border-radius: calc(${RADIUS} - 4px); background: var(--sf-stage-bg, var(--bs-soft)); }
.bs__frame img { padding: var(--sf-stage-pad, 6%); }
.bs__piece-name { font-weight: 600; line-height: 1.45; overflow-wrap: anywhere; }
.bs__photo:hover .bs__piece-name { text-decoration: underline; }
.bs__piece-price { color: var(--sf-muted); font-variant-numeric: tabular-nums; }
.bs__add { align-self: flex-start; display: inline-flex; align-items: center; min-block-size: 44px; font-weight: 600; text-decoration: underline; text-underline-offset: 0.22em; }
.bs__sold { font-size: 14px; color: var(--sf-muted); }
.bs__total { display: flex; flex-direction: column; justify-content: center; gap: 10px; padding: 20px; background: var(--bs-soft); }
.bs__buy { align-self: stretch; }
/* Groups: numbered groups to pick from */
.bs__builder { display: grid; gap: 24px; align-items: start; }
.bs__groups { display: grid; gap: 28px; }
.bs__group { display: grid; gap: 12px; counter-increment: bs; }
.bs__group-head { display: flex; align-items: center; gap: 12px; }
.bs__num { flex: none; display: grid; place-items: center; inline-size: 36px; block-size: 36px; border-radius: 50%; background: var(--sf-brand); color: var(--sf-brand-ink); font-weight: 700; }
.bs__num::before { content: counter(bs); }
.bs[dir="rtl"] .bs__num::before { content: counter(bs, arabic-indic); }
.bs__choices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.bs__choice { display: flex; flex-direction: column; gap: 4px; padding: 10px; border: 1px solid ${RULE}; border-radius: ${RADIUS}; background: var(--bs-bg); min-inline-size: 0; }
.bs__choice .bs__photo { flex-direction: row; align-items: center; gap: 10px; }
.bs__choice .bs__frame { flex: none; inline-size: 64px; block-size: 64px; aspect-ratio: auto; }
.bs__choice-text { display: flex; flex-direction: column; gap: 2px; min-inline-size: 0; font-size: 15px; }
.bs__card-note { display: grid; gap: 10px; padding: clamp(20px, 2.6vw, 32px); border-radius: ${RADIUS}; background: var(--bs-soft); }
.bs__card-note p { color: var(--sf-muted); }
@media (min-width: 700px) {
  .bs__row { grid-template-columns: auto minmax(0, 1fr) auto; }
  .bs__faces { grid-column: auto; }
  .bs--cards .bs__list { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
  .bs__pieces { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
}
@media (min-width: 900px) {
  .bs__pane-body { grid-template-columns: minmax(0, 3fr) minmax(0, 1fr); }
  .bs__builder { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
  .bs__card-note { position: sticky; inset-block-start: 96px; }
  .bs__choices { grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); }
}
@media (prefers-reduced-motion: reduce) {
  .bs__arrow, .bs__collage { transition: none; }
  .bs__card:hover .bs__collage { transform: none; }
}`;

const TEXT = (id: string, ar: string, en: string, def: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...def) });

export function bundleSets(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("الباقات", "Bundles"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [
          ["rows", "قائمة بخطوط", "Ruled list"], ["cards", "كروت بصور القطع", "Cards with the pieces"],
          ["tabs", "أسماء الباقات وتحتها القطع", "Bundle names, pieces below"], ["groups", "اختر من كل مجموعة", "Pick from each group"],
        ]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        TEXT("button_all", "نص رابط عرض الكل", "View-all text"),
        { id: "link", type: "url", label: bi("رابط عرض الكل", "View-all link"), default: "/products" },
        TEXT("pieces", "نص عدد القطع", "Pieces count text", ["عدد القطع:", "Pieces:"]),
        TEXT("total_label", "نص مجموع أسعار القطع (بدون منتج باقة)", "Pieces total text (with no bundle product)", ["مجموع القطع", "Pieces total"]),
        TEXT("button", "زر إضافة الباقة", "Add-the-bundle button", ["أضف الباقة إلى السلة", "Add the bundle to cart"]),
        TEXT("add", "زر إضافة قطعة", "Add-a-piece button", ["أضف إلى السلة", "Add to cart"]),
        TEXT("choose", "زر قطعة لها خيارات", "Button of a piece with options", ["اختر الخيارات", "Choose options"]),
        TEXT("sold", "نص نفاد الكمية", "Out-of-stock text", ["نفدت الكمية", "Sold out"]),
        TEXT("card_heading", "عنوان الكارت الجانبي (المجموعات)", "Side card heading (groups)"),
        { id: "card_line", type: "textarea", label: bi("نص الكارت الجانبي (اكتب ما هو صحيح فقط)", "Side card text (only what is true)"), default: bi("", "") },
      ],
      blocks: [
        {
          type: "set", name: bi("باقة أو مجموعة", "Bundle or group"),
          settings: [
            TEXT("title", "الاسم", "Name"),
            { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
            { id: "items", type: "product_list", label: bi("القطع (حتى ٤)", "Pieces (up to 4)"), limit: 4, default: { source: "newest", limit: 3 } },
            { id: "bundle", type: "product", label: bi("منتج الباقة (اختياري: يظهر سعره ويفتح صفحته)", "Bundle product (optional: shows its price, opens its page)") },
            { id: "link", type: "url", label: bi("رابط بدون منتج باقة", "Link with no bundle product") },
          ],
        },
      ],
      max_blocks: 8,
    },
  };
}
