/**
 * A panel of words (or a photo) beside a few products, as cards or as slim
 * rows: a brand panel with picked products, a collection photo with its
 * pieces, a campaign photo with ruled rows, a catalogue column with two
 * columns of rows, or rows alone (F-146f). On a phone the panel comes first,
 * then the list. A store with no products draws nothing.
 *
 * Runtime settings:
 * - `panel`: `plain` (a title column on the page colour), `shelf`, `brand`
 *   (`--sf-brand` / `--sf-brand-ink`), `photo` (the `image` under a dark
 *   scrim that never drops below the hero's `SCRIM_MIN_ALPHA`, white words;
 *   with no photo it draws as `shelf`) or `none` (the heading sits over the
 *   list). A panel with nothing in it is left out.
 * - `panel_side` (`start` | `end`) and `panel_width` (`quarter`, `third`,
 *   `half`, `wide` = 3/5) from 900px.
 * - `list_style`: `cards` (the kit card) or `rows` (a 72px photo, name, price
 *   and the cart action, a hairline between rows); `columns` (1–4): cards
 *   across, or columns of rows, from 900px; `rail_phone`: cards swipe on phones.
 * - `row_title`: a small line over the list; the card's settings.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";
import { productAction, productCard, productCardCss, productCardSettings } from "../snippets/product-card";
import { eyebrowSetting, productsCss, SHELF_BG } from "../snippets/product-parts";
import { SCRIM_BOTTOM_ALPHA, SCRIM_MIN_ALPHA } from "./hero-full";

const PAD = "clamp(20px, 4vw, 64px)";
const GAP = "clamp(12px, 1.8vw, 24px)";
const WIDTHS: [string, string][] = [["quarter", "1fr 3fr"], ["third", "1fr 2fr"], ["half", "1fr 1fr"], ["wide", "3fr 2fr"]];

const CSS = `${BASE_CSS}
${productsCss("ps")}
.ps__inner { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(20px, 3vw, 40px); max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: ${PAD}; padding-block: clamp(36px, 4.5vw, 72px); }
.ps__panel { position: relative; display: flex; flex-direction: column; justify-content: flex-end; overflow: hidden; min-inline-size: 0; }
.ps__copy { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 10px; }
.ps__copy .ps__line { margin: 0; }
.ps__copy .ps__eyebrow { margin: 0; }
.ps--panel-shelf .ps__panel, .ps--panel-brand .ps__panel, .ps--panel-photo .ps__panel { padding: clamp(22px, 3vw, 40px); border-radius: max(14px, calc(var(--sf-radius) * 1.5)); background: ${SHELF_BG}; }
.ps--panel-brand .ps__panel { background: var(--sf-brand); color: var(--sf-brand-ink); }
.ps--panel-brand .ps__title, .ps--panel-brand .ps__eyebrow, .ps--panel-brand .ps__line { color: var(--sf-brand-ink); }
.ps--panel-brand .ps__btn { background: var(--sf-brand-ink); color: var(--sf-brand); }
.ps--panel-brand a:focus-visible { outline-color: var(--sf-brand-ink); }
.ps--panel-plain .ps__panel { justify-content: flex-start; }
.ps--panel-shelf .ps__panel, .ps--panel-brand .ps__panel { justify-content: center; }
.ps__panel--img { min-block-size: clamp(320px, 60vw, 420px); background: #14110d; color: #fff; }
.ps__img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; }
.ps__panel--img::after { content: ""; position: absolute; inset: 0; background: linear-gradient(to top, rgb(10 8 6 / ${SCRIM_BOTTOM_ALPHA}) 0%, rgb(10 8 6 / ${SCRIM_MIN_ALPHA}) 100%); }
.ps__panel--img .ps__title, .ps__panel--img .ps__eyebrow, .ps__panel--img .ps__line { color: #fff; }
.ps__panel--img .ps__btn { background: #fff; color: #14110d; }
.ps__panel--img a:focus-visible { outline-color: #fff; }
.ps__main { display: flex; flex-direction: column; min-inline-size: 0; }
.ps__main .ps__head { margin-block-end: 8px; }
.ps__row-title { margin-block-end: 14px; font-weight: 600; color: var(--sf-muted); }
.ps__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(22px, 3vw, 40px) clamp(10px, 1.6vw, 24px); margin: 0; padding: 0; list-style: none; }
.ps--rows .ps__list { grid-template-columns: minmax(0, 1fr); column-gap: clamp(20px, 3vw, 48px); row-gap: 0; }
.ps__item { min-inline-size: 0; }
.ps--rows .ps__item { border-block-end: 1px solid color-mix(in srgb, var(--sf-ink) 12%, transparent); }
.ps__row { display: flex; align-items: center; gap: 14px; padding-block: 12px; }
.ps__thumb { flex: 0 0 72px; display: block; overflow: hidden; aspect-ratio: 1 / 1; border-radius: calc(var(--sf-radius) * 0.75); background: var(--sf-stage-bg, ${SHELF_BG}); }
.ps__thumb img { inline-size: 100%; block-size: 100%; object-fit: var(--sf-stage-fit, cover); }
.ps__info { display: flex; flex: 1; flex-direction: column; gap: 2px; min-inline-size: 0; }
.ps__name { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; font-weight: 600; line-height: 1.5; text-decoration: none; }
.ps__name:hover { text-decoration: underline; }
.ps__price { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; font-weight: 600; }
.ps__price s, .ps__sold { font-weight: 400; color: var(--sf-muted); }
.ps__add { flex: 0 0 auto; min-block-size: 44px; padding-inline: 14px; border: 1px solid var(--sf-ink); border-radius: 999px; background: transparent; color: var(--sf-ink); font-size: 14px; font-weight: 600; }
.ps__add:hover { background: var(--sf-ink); color: var(--sf-paper, #fff); }
@media (max-width: 767px) {
  .ps--rail.ps--cards .ps__list { display: flex; gap: ${GAP}; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain; }
  .ps--rail.ps--cards .ps__item { flex: 0 0 auto; inline-size: clamp(150px, 56vw, 248px); scroll-snap-align: start; }
}
.ps__list::-webkit-scrollbar { display: none; }
@media (min-width: 900px) {
  ${WIDTHS.map(([w, cols]) => `.ps--w-${w} .ps__inner { grid-template-columns: ${cols.split(" ").map((fr) => `minmax(0, ${fr})`).join(" ")}; }`).join("\n  ")}
  .ps--solo .ps__inner { grid-template-columns: minmax(0, 1fr); }
  .ps--side-end .ps__panel { order: 2; }
  ${[1, 2, 3, 4].map((n) => `.ps--cols-${n} .ps__list { grid-template-columns: repeat(${n}, minmax(0, 1fr)); }`).join(" ")}
}
${productCardCss()}`;

const COPY = `{%- if s.eyebrow != blank -%}<p class="ps__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="ps__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="ps__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if has_all -%}<a class="button ps__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}`;

const ROW = `<div class="ps__row"${MO.item}>
<a class="ps__thumb" href="{{ product.url }}">{%- if product.featured_image -%}<img src="{{ product.featured_image | image_url }}" alt="{{ product.featured_image.alt }}" loading="lazy" decoding="async" sizes="72px">{%- endif -%}</a>
<div class="ps__info"><a class="ps__name" href="{{ product.url }}">{{ product.title }}</a>
<span class="ps__price">{{ product.price | money }}{%- if product.on_sale -%} <s>{{ product.compare_at_price | money }}</s>{%- endif -%}</span>
{%- if product.available == false and s.sold != blank -%}<span class="ps__sold" data-setting="sold">{{ s.sold }}</span>{%- endif -%}</div>
${productAction("ps__add")}
</div>`;

const MARKUP = `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
{%- assign has_all = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_all = true -%}{%- endif -%}
{%- assign has_img = false -%}{%- if s.panel == "photo" and s.image != blank -%}{%- assign has_img = true -%}{%- endif -%}
{%- assign has_panel = false -%}{%- if s.panel != "none" -%}{%- if s.heading != blank or s.eyebrow != blank or s.line != blank or has_all or has_img -%}{%- assign has_panel = true -%}{%- endif -%}{%- endif -%}
<section class="ps ps--panel-{{ s.panel }} ps--side-{{ s.panel_side }} ps--w-{{ s.panel_width }} ps--{{ s.list_style }} ps--cols-{{ s.columns }}{% if s.rail_phone %} ps--rail{% endif %}{% unless has_panel %} ps--solo{% endunless %}" dir="{{ shop.dir }}">
<div class="ps__inner">
{%- if has_panel -%}<div class="ps__panel{% if has_img %} ps__panel--img{% endif %}">
{%- if has_img -%}<img class="ps__img" data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 50vw, 100vw">{%- endif -%}
<div class="ps__copy">${COPY}</div>
</div>{%- endif -%}
<div class="ps__main">
{%- if s.panel == "none" -%}
{%- if s.heading != blank or has_all -%}<div class="ps__head">{%- if s.heading != blank -%}<h2 class="ps__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}{%- if has_all -%}<a class="link ps__all" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}</div>{%- endif -%}
{%- if s.line != blank -%}<p class="ps__line muted" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- endif -%}
{%- if s.row_title != blank -%}<p class="ps__row-title" data-setting="row_title">{{ s.row_title }}</p>{%- endif -%}
<ul class="ps__list">
{%- for product in s.items -%}
<li class="ps__item">{%- if s.list_style == "rows" -%}${ROW}{%- else -%}${productCard({ sizes: "(min-width: 900px) 22vw, 56vw" })}{%- endif -%}</li>
{%- endfor -%}
</ul>
</div>
</div>
</section>
{%- endif -%}`;

export function productsShowcase(): KitSection {
  return {
    style: { space: ".ps__inner", width: ".ps__inner" },
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("لوحة ومنتجات", "Panel with products"),
      settings: [
        eyebrowSetting(),
        { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("مختارات المتجر", "Store picks") },
        { id: "line", type: "text", label: bi("الوصف", "Description"), default: bi("", "") },
        { id: "button", type: "text", label: bi("نص الزر", "Button text"), default: bi("عرض الكل", "View all") },
        { id: "link", type: "url", label: bi("رابط الزر", "Button link") },
        choice("panel", ["اللوحة", "Panel"], [["plain", "عمود عنوان", "Title column"], ["shelf", "لون هادئ", "Soft colour"], ["brand", "لون المتجر", "Brand colour"], ["photo", "صورة", "Photo"], ["none", "بدون لوحة", "No panel"]]),
        { id: "image", type: "image_picker", label: bi("صورة اللوحة", "Panel photo") },
        { id: "image_alt", type: "text", label: bi("وصف الصورة", "Photo description"), default: bi("", "") },
        choice("panel_side", ["مكان اللوحة", "Panel side"], [["start", "في البداية", "At the start"], ["end", "في النهاية", "At the end"]]),
        choice("panel_width", ["عرض اللوحة", "Panel width"], [["quarter", "ربع", "A quarter"], ["third", "ثلث", "A third"], ["half", "نصف", "Half"], ["wide", "أكبر من النصف", "More than half"]], "third"),
        choice("list_style", ["شكل المنتجات", "Products as"], [["cards", "بطاقات", "Cards"], ["rows", "صفوف صغيرة", "Slim rows"]]),
        { id: "columns", type: "range", label: bi("الأعمدة (على الكمبيوتر)", "Columns (computer)"), min: 1, max: 4, step: 1, default: 3 },
        { id: "rail_phone", type: "checkbox", label: bi("البطاقات تتحرك للجنب على الهاتف", "Cards swipe sideways on phones"), default: false },
        { id: "row_title", type: "text", label: bi("سطر فوق المنتجات", "Line over the products"), default: bi("", "") },
        { id: "items", type: "product_list", label: bi("المنتجات", "Products"), limit: 12, default: { source: "newest", limit: 3 } },
        ...productCardSettings(),
      ],
    },
  };
}
