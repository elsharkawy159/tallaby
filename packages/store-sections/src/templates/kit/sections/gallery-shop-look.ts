/**
 * Shop the photo: one large photo with markers on it, beside the copy and the
 * store's products as slim rows with the cart action (F-146f). No photo draws
 * nothing. Prices are only ever the product's own; nothing is typed.
 *
 * - `pins`: `products` (each `spot` block is the renderer's product hotspot,
 *   `data-sf-hotspot="product"`: hover, focus or a tap opens a small card with
 *   the product's photo, name, price and the cart action; the photo-tools
 *   runtime opens one at a time, and until it runs hover and focus do), a
 *   spot's `product`, or else the n-th product of `items`; `numbers`
 *   (numbered markers, and the rows carry the same numbers); `none`.
 * - A spot's `x` and `y` are percent from the photo's left and top: a photo
 *   doesn't mirror in Arabic, so neither do the markers (the photo box is
 *   `dir="ltr"`, the cards inside take the page's direction).
 * - `list`: `rows` (ruled), `boxed` (bordered rows) or `none`;
 *   `photo_side`, `ratio`, `tone`; the cart action's texts as the product cards.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";
import { productAction } from "../snippets/product-card";
import { SHELF_BG } from "../snippets/product-parts";

const LINE = "color-mix(in srgb, var(--sf-ink) 12%, transparent)";
const RADIUS = "max(14px, calc(var(--sf-radius, 8px) * 1.5))";
const PLUS = `<svg class="gl__plus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>`;

const PRICE = `<span class="gl__price">{{ product.price | money }}{%- if product.on_sale -%} <s>{{ product.compare_at_price | money }}</s>{%- endif -%}</span>`;

const HOTSPOT = `<div class="gl__spot" data-sf-hotspot="product" data-hs-static style="--x: {{ t.x }}%; --y: {{ t.y }}%">
<button type="button" class="gl__dot" data-sf-hotspot-dot aria-label="{{ 'show_product' | t }}: {{ product.title }}" aria-expanded="false" aria-controls="gl-pop-{{ i }}">${PLUS}</button>
<div class="gl__pop{% if t.y > 50 %} gl__pop--above{% endif %}" id="gl-pop-{{ i }}" data-sf-hotspot-pop role="group" aria-label="{{ product.title }}"><div class="gl__card" dir="{{ shop.dir }}">
<a class="gl__plink" href="{{ product.url }}">{%- if product.featured_image -%}<span class="gl__pimg"><img src="{{ product.featured_image | image_url }}" alt="" loading="lazy" decoding="async" sizes="56px"></span>{%- endif -%}<span class="gl__pinfo"><span class="gl__pname">{{ product.title }}</span>${PRICE}</span></a>
${productAction("button gl__padd")}
</div></div></div>`;

const SPOTS = `{%- if s.pins != "none" -%}{%- assign i = 0 -%}
{%- for b in section.blocks -%}{%- if b.type == "spot" -%}{%- assign i = i | plus: 1 -%}{%- assign t = b.settings -%}
{%- if s.pins == "numbers" -%}<span class="gl__pin" style="--x: {{ t.x }}%; --y: {{ t.y }}%" aria-hidden="true">{{ i | format_number }}</span>
{%- else -%}{%- assign product = t.product -%}{%- if product == blank -%}{%- assign k = i | minus: 1 -%}{%- assign product = s.items[k] -%}{%- endif -%}
{%- if product -%}${HOTSPOT}{%- endif -%}{%- endif -%}
{%- endif -%}{%- endfor -%}{%- endif -%}`;

const ROWS = `{%- if s.list != "none" and s.items.size > 0 -%}<ol class="gl__rows">{%- for product in s.items -%}<li class="gl__row"${MO.item}>
{%- if s.pins == "numbers" -%}<span class="gl__no" aria-hidden="true">{{ forloop.index | format_number }}</span>{%- endif -%}
<a class="gl__thumb" href="{{ product.url }}">{%- if product.featured_image -%}<img src="{{ product.featured_image | image_url }}" alt="{{ product.featured_image.alt }}" loading="lazy" decoding="async" sizes="64px">{%- endif -%}</a>
<div class="gl__info"><a class="gl__name" href="{{ product.url }}">{{ product.title }}</a>${PRICE}
{%- if product.available == false and s.sold != blank -%}<span class="gl__sold">{{ s.sold }}</span>{%- endif -%}</div>
${productAction("gl__add")}
</li>{%- endfor -%}</ol>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- if s.image != blank -%}
<section class="gl gl--side-{{ s.photo_side }} gl--pins-{{ s.pins }} gl--list-{{ s.list }} gl--r-{{ s.ratio }} gl--tone-{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("تسوّق من الصورة", "Shop the photo")}">
<div class="wrap gl__grid">
<div class="gl__photo" dir="ltr"${MO.media}>
<img class="gl__img" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 50vw, 100vw" data-setting="image">
${SPOTS}
</div>
<div class="gl__copy">
{%- if s.eyebrow != blank -%}<p class="gl__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="gl__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="gl__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
${ROWS}
{%- if s.button != blank and s.link != blank -%}<a class="button gl__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}
</div>
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.gl { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.gl *, .gl *::before, .gl *::after { box-sizing: border-box; }
.gl--tone-shelf { background: ${SHELF_BG}; }
.gl__grid { display: grid; gap: clamp(24px, 4vw, 64px); align-items: center; }
@media (min-width: 900px) { .gl__grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } .gl--side-end .gl__photo { order: 2; } }
.gl__photo { position: relative; aspect-ratio: 4 / 5; border-radius: ${RADIUS}; background: ${SHELF_BG}; }
.gl--r-square .gl__photo { aspect-ratio: 1 / 1; }
.gl__img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; border-radius: inherit; }
.gl__spot { display: contents; }
.gl__dot, .gl__pin { position: absolute; z-index: 2; inset-inline-start: var(--x); inset-block-start: var(--y); translate: -50% -50%; display: grid; place-items: center; inline-size: 32px; block-size: 32px; padding: 0; border: 0; border-radius: 999px; background: var(--sf-paper, #fff); color: var(--sf-ink); box-shadow: 0 0 0 4px rgb(255 255 255 / 0.4), 0 6px 16px rgb(0 0 0 / 0.22); }
.gl__dot { cursor: pointer; animation: gl-ring 2.4s ease-out infinite; }
.gl__dot::before { content: ""; position: absolute; inset: -8px; border-radius: inherit; }
.gl__dot:focus-visible { outline: 3px solid var(--sf-brand); outline-offset: 3px; }
.gl__plus { transition: rotate 0.15s ease; }
[data-hs-open] .gl__plus { rotate: 45deg; }
.gl__pin { font-size: 14px; font-weight: 700; line-height: 1; box-shadow: 0 0 0 3px var(--sf-accent, var(--sf-brand)), 0 6px 16px rgb(0 0 0 / 0.2); }
@keyframes gl-ring { 0% { box-shadow: 0 0 0 0 rgb(255 255 255 / 0.7), 0 6px 16px rgb(0 0 0 / 0.22); } 70%, 100% { box-shadow: 0 0 0 12px rgb(255 255 255 / 0), 0 6px 16px rgb(0 0 0 / 0.22); } }
.gl__pop { --w: min(15rem, calc(100% - 16px)); position: absolute; z-index: 3; inline-size: var(--w); inset-inline-start: clamp(8px, calc(var(--x) - var(--w) / 2), calc(100% - var(--w) - 8px)); inset-block-start: calc(var(--y) + 22px); max-block-size: calc(100% - var(--y) - 30px); display: flex; flex-direction: column; visibility: hidden; opacity: 0; transition: opacity 0.15s ease, visibility 0.15s ease; }
.gl__pop--above { inset-block-start: auto; inset-block-end: calc(100% - var(--y) + 22px); max-block-size: calc(var(--y) - 30px); }
[data-hs-open] > .gl__pop, [data-hs-static]:hover > .gl__pop, [data-hs-static]:focus-within > .gl__pop { visibility: visible; opacity: 1; }
.gl__card { display: grid; gap: 10px; min-block-size: 0; overflow-y: auto; padding: 12px; border-radius: calc(var(--sf-radius, 8px) + 4px); background: var(--sf-paper, #fff); color: var(--sf-ink); box-shadow: 0 14px 30px rgb(0 0 0 / 0.16); text-align: start; }
.gl__plink { display: flex; align-items: center; gap: 12px; min-inline-size: 0; text-decoration: none; }
.gl__pimg { flex: 0 0 56px; aspect-ratio: 1 / 1; overflow: hidden; border-radius: 8px; background: var(--sf-stage-bg, ${SHELF_BG}); }
.gl__pimg img, .gl__thumb img { inline-size: 100%; block-size: 100%; object-fit: var(--sf-stage-fit, cover); }
.gl__pinfo, .gl__info { display: flex; flex: 1; flex-direction: column; gap: 2px; min-inline-size: 0; }
.gl__pname, .gl__name { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; font-size: 14px; font-weight: 600; line-height: 1.45; text-decoration: none; }
.gl__name:hover { text-decoration: underline; }
.gl__price { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; font-size: 14px; font-weight: 700; color: var(--sf-brand); }
.gl__price s, .gl__sold { font-weight: 400; color: var(--sf-muted); }
.gl__sold { font-size: 13px; }
.gl__padd { min-block-size: 40px; inline-size: 100%; font-size: 14px; }
.gl__copy { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; min-inline-size: 0; }
.gl__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.gl__line { max-inline-size: 30rem; color: var(--sf-muted); }
.gl__rows { display: grid; inline-size: 100%; max-inline-size: 30rem; margin: 8px 0 0; padding: 0; list-style: none; }
.gl__row { display: flex; align-items: center; gap: 14px; padding-block: 12px; border-block-end: 1px solid ${LINE}; }
.gl--list-boxed .gl__rows { gap: 10px; }
.gl--list-boxed .gl__row { padding-block: 10px; padding-inline: 10px 14px; border: 1px solid ${LINE}; border-radius: ${RADIUS}; background: var(--sf-paper, #fff); }
.gl__no { flex: 0 0 auto; display: grid; place-items: center; inline-size: 26px; block-size: 26px; border-radius: 999px; background: ${SHELF_BG}; font-size: 13px; font-weight: 700; }
.gl__thumb { flex: 0 0 64px; display: block; overflow: hidden; aspect-ratio: 1 / 1; border-radius: calc(var(--sf-radius, 8px) * 0.75); background: var(--sf-stage-bg, ${SHELF_BG}); }
.gl__add { flex: 0 0 auto; display: inline-flex; align-items: center; min-block-size: 44px; padding-inline: 14px; border: 1px solid var(--sf-ink); border-radius: 999px; color: var(--sf-ink); font-size: 14px; font-weight: 600; text-decoration: none; transition: background-color 0.2s ease, color 0.2s ease; }
.gl__add:hover { background: var(--sf-ink); color: var(--sf-paper, #fff); }
.gl__btn { margin-block-start: 8px; }
@media (prefers-reduced-motion: reduce) { .gl__dot { animation: none; } .gl__plus, .gl__pop, .gl__add { transition: none; } }`;

export function galleryShopLook(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("تسوّق من الصورة", "Shop the photo"),
      settings: [
        choice("pins", ["العلامات على الصورة", "Markers on the photo"], [["products", "نقاط تفتح المنتج", "Dots that open the product"], ["numbers", "أرقام بجانب المنتجات", "Numbers matching the list"], ["none", "بدون", "None"]]),
        choice("list", ["المنتجات بجانب الصورة", "Products beside the photo"], [["rows", "صفوف بخطوط", "Ruled rows"], ["boxed", "صفوف بإطار", "Boxed rows"], ["none", "بدون", "None"]]),
        choice("photo_side", ["مكان الصورة", "Photo side"], [["start", "في البداية", "At the start"], ["end", "في النهاية", "At the end"]]),
        choice("ratio", ["شكل الصورة", "Photo shape"], [["portrait", "طولية", "Portrait"], ["square", "مربعة", "Square"]]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
        { id: "image_alt", type: "text", label: bi("وصف الصورة", "Image description"), default: bi("", "") },
        { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line above the heading"), default: bi("", "") },
        { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("كل ما في الصورة", "Everything in the photo") },
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        { id: "button", type: "text", label: bi("نص الزر", "Button text"), default: bi("", "") },
        { id: "link", type: "url", label: bi("رابط الزر", "Button link") },
        { id: "items", type: "product_list", label: bi("المنتجات (والنقاط بالترتيب)", "Products (and the dots, in order)"), limit: 6, default: { source: "newest", limit: 3 } },
        { id: "add", type: "text", label: bi("نص الإضافة للسلة", "Add-to-cart text"), default: bi("أضف", "Add") },
        { id: "choose", type: "text", label: bi("نص زر الخيارات", "Options button text"), default: bi("اختر", "Choose") },
        { id: "sold", type: "text", label: bi("نص نفاد الكمية", "Out-of-stock text"), default: bi("نفدت الكمية", "Sold out") },
        {
          id: "actions", type: "select", label: bi("زر السلة", "Cart button"), default: "show",
          options: [{ value: "show", label: bi("إظهار", "Show") }, { value: "hide", label: bi("إخفاء", "Hide") }],
        },
      ],
      blocks: [
        {
          type: "spot", name: bi("نقطة على الصورة", "Dot on the photo"),
          settings: [
            { id: "x", type: "range", label: bi("المكان من اليسار", "From the left"), min: 0, max: 100, step: 1, unit: "%", default: 50 },
            { id: "y", type: "range", label: bi("المكان من الأعلى", "From the top"), min: 0, max: 100, step: 1, unit: "%", default: 50 },
            { id: "product", type: "product", label: bi("المنتج (فارغ = المنتج بنفس الترتيب في القائمة)", "Product (empty = the one in the same place in the list)") },
          ],
        },
      ],
      max_blocks: 6,
    },
  };
}
