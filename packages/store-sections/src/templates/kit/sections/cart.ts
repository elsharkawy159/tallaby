/**
 * Cart (library section, ROADMAP F-146f; mapping in
 * `docs/plans/liquid-library/cart.md`): sections that sit beside the cart on
 * a website page. The storefront's cart and checkout pages are the host's, not
 * website pages, and code never runs on checkout (`CLAUDE.md` rule 9), so this
 * reads no cart: it draws the store's own products and categories only.
 *
 * - `layout`: `extras` (a heading over small product cards: photo, name, price
 *   and the add-to-cart action, `data-tl-action="add-to-cart"`; no products
 *   draws nothing) or `empty` (a bag mark, a heading, a line, a shop button and
 *   the store's categories as chips; with none of them it draws nothing).
 * - `tone`: the page colour or a `shelf` band.
 * - `add`, `choose`, `actions`: the card's action, as on every product card
 *   (`productAction`); nothing is typed about a product.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";
import { productAction } from "../snippets/product-card";

const BAG = `<svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1.2 12H6.2L5 8Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>`;

const HEAD = `{%- if has_head -%}<header class="ct__head"><div class="ct__titles">
{%- if s.eyebrow != blank -%}<p class="ct__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="ct__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="ct__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- if has_btn and s.layout == "extras" -%}<a class="link ct__all" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}</header>{%- endif -%}`;

const EXTRAS = `<ul class="ct__list" role="list">
{%- for product in s.items -%}
<li class="ct__item"${MO.item}><article class="ct__card{% unless product.available %} ct__card--sold{% endunless %}">
<a class="ct__link" href="{{ product.url }}"><span class="ct__photo">{%- if product.featured_image -%}<img src="{{ product.featured_image | image_url }}" alt="{{ product.featured_image.alt }}" loading="lazy" decoding="async" sizes="96px">{%- endif -%}</span>
<span class="ct__info"><span class="ct__name">{{ product.title }}</span><span class="ct__price">{{ product.price | money }}</span></span></a>
${productAction("button ct__add")}
</article></li>
{%- endfor -%}
</ul>`;

const EMPTY = `<div class="ct__empty"><span class="ct__bag" aria-hidden="true">${BAG}</span>${HEAD}
{%- if has_btn -%}<a class="button ct__shop" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}
{%- if s.categories.size > 0 -%}<nav class="ct__chips" aria-label="${tr("أقسام المتجر", "Store categories")}">{%- for c in s.categories -%}<a class="ct__chip" href="{{ c.url }}">{{ c.title }}</a>{%- endfor -%}</nav>{%- endif -%}</div>`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign has_head = false -%}{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}{%- assign has_head = true -%}{%- endif -%}
{%- if s.layout == "extras" and has_btn -%}{%- assign has_head = true -%}{%- endif -%}
{%- assign show = false -%}
{%- if s.layout == "empty" -%}{%- if has_head or has_btn or s.categories.size > 0 -%}{%- assign show = true -%}{%- endif -%}
{%- elsif s.items.size > 0 -%}{%- assign show = true -%}{%- endif -%}
{%- if show -%}
<section class="ct ct--{{ s.layout }} ct--tone-{{ s.tone }}" dir="{{ shop.dir }}">
<div class="wrap ct__wrap">
{%- if s.layout == "empty" -%}${EMPTY}{%- else -%}${HEAD}${EXTRAS}{%- endif -%}
</div>
</section>
{%- endif -%}`;

const LINE = "color-mix(in srgb, var(--sf-ink) 14%, transparent)";
const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";

const CSS = `${BASE_CSS}
.ct { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.ct *, .ct *::before, .ct *::after { box-sizing: border-box; }
.ct--tone-shelf { background: ${SHELF}; }
.ct__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 8px 24px; min-inline-size: 0; }
.ct__titles { display: flex; flex-direction: column; gap: 6px; min-inline-size: 0; }
.ct__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.ct__heading { font-size: clamp(22px, 2.4vw, 32px); line-height: 1.25; }
.ct__line { color: var(--sf-muted); line-height: 1.6; max-inline-size: 36em; }
.ct__all { font-weight: 600; }
/* Extras */
.ct--extras .ct__wrap { display: flex; flex-direction: column; gap: clamp(16px, 2vw, 24px); }
.ct__list { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; margin: 0; padding: 0; list-style: none; }
.ct__card { display: flex; align-items: center; gap: 12px; block-size: 100%; padding: 10px; border: 1px solid ${LINE}; border-radius: calc(var(--sf-radius, 8px) + 6px); background: var(--sf-paper, #fff); }
.ct__link { display: flex; align-items: center; gap: 12px; flex: 1; min-inline-size: 0; color: inherit; text-decoration: none; }
.ct__link:hover .ct__name { text-decoration: underline; text-underline-offset: 0.2em; }
.ct__link:focus-visible, .ct__chip:focus-visible { outline: 2px solid var(--sf-brand); outline-offset: 3px; }
.ct__photo { flex: none; display: block; overflow: hidden; inline-size: 72px; block-size: 72px; border-radius: var(--sf-radius, 8px); background: #fff; }
.ct__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.ct__info { display: flex; flex-direction: column; gap: 4px; min-inline-size: 0; }
.ct__name { font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.ct__price { font-weight: 700; font-size: 15px; }
.ct__card--sold { opacity: 0.6; }
.ct__add { flex: none; min-block-size: 44px; padding-inline: 16px; font-size: 14px; }
/* Empty */
.ct__empty { display: flex; flex-direction: column; align-items: center; gap: 16px; inline-size: 100%; max-inline-size: 640px; margin-inline: auto; text-align: center; }
.ct__empty .ct__head { justify-content: center; }
.ct__empty .ct__titles { align-items: center; }
.ct__empty .ct__heading { font-size: clamp(26px, 3.2vw, 40px); }
.ct__bag { display: grid; place-items: center; inline-size: clamp(104px, 14vw, 128px); block-size: clamp(104px, 14vw, 128px); border-radius: 50%; background: ${SHELF}; color: var(--sf-ink); }
.ct--tone-shelf .ct__bag { background: var(--sf-paper, #fff); }
.ct__shop { min-block-size: 52px; padding-inline: 32px; }
.ct__chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-block-start: 8px; }
.ct__chip { display: inline-flex; align-items: center; min-block-size: 44px; padding-inline: 18px; border: 1px solid ${LINE}; border-radius: 999px; color: inherit; font-size: 14px; font-weight: 600; text-decoration: none; background: var(--sf-paper, #fff); }
.ct__chip:hover { border-color: var(--sf-ink); }
@media (min-width: 640px) { .ct__list { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (min-width: 1100px) { .ct__list { grid-template-columns: repeat(4, minmax(0, 1fr)); } .ct__card { flex-direction: column; align-items: stretch; } .ct__photo { inline-size: 100%; block-size: auto; aspect-ratio: 1; } }
@media (prefers-reduced-motion: reduce) { .ct * { transition: none; } }`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function cart(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("السلة", "Cart"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [["extras", "إضافات للطلب", "Order extras"], ["empty", "السلة فاضية", "Empty cart"]]),
        choice("tone", ["اللون", "Colour"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        TEXT("line", "الوصف", "Description"),
        TEXT("button", "نص الزر", "Button text"),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link"), default: "/products" },
        { id: "items", type: "product_list", label: bi("المنتجات (إضافات للطلب)", "Products (order extras)"), limit: 8, default: { source: "best-sellers", limit: 4 } },
        { id: "categories", type: "collection_list", label: bi("الأقسام (السلة فاضية)", "Categories (empty cart)"), limit: 8 },
        { id: "add", type: "text", label: bi("نص الإضافة للسلة", "Add-to-cart text"), default: bi("أضف", "Add") },
        { id: "choose", type: "text", label: bi("نص زر الخيارات", "Options button text"), default: bi("اختر", "Choose") },
        {
          id: "actions", type: "select", label: bi("زر بجانب المنتج", "Button beside each product"), default: "show",
          options: [{ value: "show", label: bi("إظهار", "Show") }, { value: "hide", label: bi("إخفاء", "Hide") }],
        },
      ],
    },
  };
}
