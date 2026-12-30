/**
 * Classic's own section files (`sections/<name>.liquid`, ROADMAP F-148): the
 * shop pages, the product page and the three product rows of the home and
 * product pages. The sections it takes from the kit are in `./index.ts`.
 * `main-<page>` holds the page's own part, which stays ours: the store element
 * draws it, the theme places it and decides what is around it.
 */
import type { ThemeSection } from "../../../config/theme-files";
import { L } from "../../../designs/_kit";

type Schema = { name: ReturnType<typeof L>; settings: readonly Record<string, unknown>[]; blocks?: readonly Record<string, unknown>[]; max_blocks?: number };
/** A section file. One with settings also gets Colors, on its outside box or on one put around it. */
export const file = (schema: Schema, source: string, css = ""): ThemeSection => {
  const own = schema.settings.length > 0;
  const text = source.trim();
  return {
    source: own && !text.includes(COLORS_CLASS) ? `<div class="${COLORS_CLASS}">\n${text}\n</div>` : text,
    ...(css && { css: css.trim() }),
    schema: { ...schema, settings: [...schema.settings, ...(own ? [COLORS] : [])] },
  };
};

export const text = (id: string, label: ReturnType<typeof L>, value?: ReturnType<typeof L>, info?: ReturnType<typeof L>) => ({ type: "text", id, label, ...(value && { default: value }), ...(info && { info }) });
export const check = (id: string, label: ReturnType<typeof L>, value = true) => ({ type: "checkbox", id, label, default: value });
export const url = (id: string, label: ReturnType<typeof L>, value: string) => ({ type: "url", id, label, default: value });
export const choice = (id: string, label: ReturnType<typeof L>, options: readonly [string, ReturnType<typeof L>][], value = options[0]![0]) => ({ type: "select", id, label, options: options.map(([v, l]) => ({ value: v, label: l })), default: value });

const SPACE = choice("space", L("المسافة فوق وتحت", "Space above and below"), [["normal", L("عادية", "Normal")], ["small", L("صغيرة", "Small")], ["large", L("كبيرة", "Large")]]);
const NOTE = text("note", L("سطر فوق المحتوى", "Line above the content"), undefined, L("اتركه فارغًا لإخفائه.", "Leave it empty to hide it."));
const TITLE_INFO = L("اتركه فارغًا لعرض العنوان المعتاد.", "Leave it empty to show the usual title.");
export const ADD = text("add_to_cart", L("نص زر السلة", "Cart button text"), L("أضف إلى السلة", "Add to Cart"));

export const COLORS_CLASS = "colors-{{ section.settings.colors }}";
/** Theme settings › Colors 1-3 (`assets/theme.css`): none, the page's own. */
const COLORS = choice("colors", L("الألوان", "Colors"), [["none", L("ألوان الصفحة", "The page's")], ["1", L("ألوان ١: هادئة", "Colors 1: soft")], ["2", L("ألوان ٢: لون المتجر", "Colors 2: brand")], ["3", L("ألوان ٣: داكنة", "Colors 3: dark")]]);
/** Classic's section space: the design's own, times `n`. */
export const y = (n: number) => `calc(var(--sf-section-y, clamp(56px, 4.5vw, 64px)) * ${n})`;

const NOTE_LINE = `{% if section.settings.note != blank %}<p class="page-note" data-setting="note">{{ section.settings.note }}</p>{% endif %}`;
const NOTE_CSS = `.page-note { margin-block-end: 24px; color: var(--sf-muted); text-wrap: pretty; }`;
const SPACE_CLASS = `page-space page-space--{{ section.settings.space }}`;

export const CLASSIC_SECTIONS = {
  // ── Home ──
  "best-sellers": file(
    {
      name: L("شبكة منتجات", "Products grid"),
      settings: [
        text("title", L("العنوان", "Title"), L("الأكثر مبيعًا", "Best sellers")),
        text("line", L("السطر تحت العنوان", "Line under the title"), L("المنتجات التي يطلبها عملاؤنا أكثر.", "The products our customers order most.")),
        text("link_label", L("نص الرابط", "Link text"), L("عرض الكل", "View all")),
        url("link", L("الرابط", "Link"), "/products?sort=popularity"),
        { type: "product_list", id: "products", label: L("المنتجات", "Products"), limit: 24, default: { source: "best-sellers", limit: 8 } },
        check("wishlist", L("زر المفضلة على الصورة", "Wishlist button on the photo"), false),
        ADD,
      ],
    },
    `
{% assign s = section.settings %}
{% if s.products.size > 0 %}
<div class="grid-section ${COLORS_CLASS}">
  <div class="container">
    <div class="grid-section__head">
      <div class="grid-section__intro">
        {% if s.title != blank %}<h2 class="grid-section__title" data-reveal="fade-up" data-setting="title">{{ s.title }}</h2>{% endif %}
        {% if s.line != blank %}<p class="grid-section__line" data-reveal="fade-up" data-setting="line">{{ s.line }}</p>{% endif %}
      </div>
      {% render 'view-all', label: s.link_label, url: s.link %}
    </div>
    <div class="grid-section__items">
      {% for product in s.products %}
        {% render 'product-card', product: product, step: forloop.index0, add_label: s.add_to_cart, wishlist: s.wishlist %}
      {% endfor %}
    </div>
  </div>
</div>
{% endif %}`,
    `
.grid-section { position: relative; isolation: isolate; overflow-x: clip; padding-block: ${y(1.125)}; }
.grid-section__head { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-block-end: 40px; }
.grid-section__intro { display: flex; min-width: 0; flex-direction: column; gap: 8px; }
.grid-section__title { font-size: 2.25rem; font-weight: 700; line-height: 1.15; letter-spacing: -0.015em; text-wrap: balance; }
.grid-section__title:lang(ar) { letter-spacing: 0; }
.grid-section__line { max-width: 520px; font-size: 0.875rem; line-height: 1.625; color: var(--sf-muted); text-wrap: pretty; }
.grid-section__items { display: grid; min-width: 0; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 28px; }
@media (max-width: 1023px) { .grid-section__items { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; } }
@media (max-width: 767px) {
  .grid-section { padding-block: ${y(0.75)}; }
  .grid-section__head { flex-direction: column; align-items: flex-start; gap: 12px; margin-block-end: 24px; }
  .grid-section__title { font-size: 1.5rem; }
  .grid-section__items { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
}`,
  ),

  "category-products": file(
    {
      name: L("منتجات قسم", "Category products"),
      settings: [
        { type: "collection_list", id: "categories", label: L("القسم", "Category"), limit: 1, default: { source: "all", limit: 1 } },
        { type: "product_list", id: "products", label: L("المنتجات", "Products"), limit: 12, default: { source: "category", limit: 4, category_index: 1 } },
        text("link_label", L("نص الرابط", "Link text"), L("عرض الكل", "View all")),
        check("wishlist", L("زر المفضلة على الصورة", "Wishlist button on the photo")),
        ADD,
      ],
    },
    `
{% assign s = section.settings %}
{% if s.categories.size > 0 and s.products.size > 0 %}
<div class="category-row ${COLORS_CLASS}">
  <div class="container">
    {% for collection in s.categories %}
      <div class="category-row__head">
        <h2 class="category-row__title" data-reveal="fade-up">{{ collection.title }}</h2>
        {% render 'view-all', label: s.link_label, url: collection.url %}
      </div>
    {% endfor %}
    <div class="category-row__rail{% if s.products.size <= 3 %} category-row__rail--three{% elsif s.products.size == 4 %} category-row__rail--four{% endif %}" data-rail-wrap>
      <div class="category-row__items" data-rail data-sf-rail>
        {% for product in s.products %}
          {% render 'product-card', product: product, step: forloop.index0, add_label: s.add_to_cart, wishlist: s.wishlist %}
        {% endfor %}
      </div>
      <button class="category-row__arrow category-row__arrow--previous" data-rail-step="-1" aria-label="{{ 'previous' | t }}">{% render 'icon-arrow', class: 'category-row__arrow-icon' %}</button>
      <button class="category-row__arrow category-row__arrow--next" data-rail-step="1" aria-label="{{ 'next' | t }}">{% render 'icon-arrow', class: 'category-row__arrow-icon' %}</button>
    </div>
  </div>
</div>
{% endif %}`,
    `
.category-row { position: relative; isolation: isolate; overflow-x: clip; padding-block: ${y(1.125)}; }
.category-row__head { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-block-end: 40px; }
.category-row__title { font-size: 2.25rem; font-weight: 700; line-height: 1.15; letter-spacing: -0.015em; text-wrap: balance; }
.category-row__title:lang(ar) { letter-spacing: 0; }
.category-row__rail { position: relative; min-width: 0; }
.category-row__items { display: flex; min-width: 0; gap: 24px; overflow-x: auto; overflow-y: hidden; padding-bottom: 0.25rem; scroll-snap-type: x mandatory; scrollbar-width: none; }
.category-row__items::-webkit-scrollbar { display: none; }
.category-row__items > * { flex-shrink: 0; flex-basis: calc((100% - 72px) / 4); scroll-snap-align: start; }
.category-row__arrow { position: absolute; top: 34%; z-index: 10; display: grid; place-items: center; width: 2.75rem; height: 2.75rem; translate: 0 -50%; border: 1px solid var(--sf-line); border-radius: 999px; background: var(--sf-paper); color: var(--sf-ink); box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1); transition: background-color .15s; }
/* No arrows where every card is already in view. */
.category-row__rail--three .category-row__arrow { display: none; }
@media (min-width: 1024px) { .category-row__rail--four .category-row__arrow { display: none; } }
.category-row__arrow:hover { background: var(--sf-shelf); }
.category-row__arrow--previous { inset-inline-start: -1.25rem; }
.category-row__arrow--next { inset-inline-end: -1.25rem; }
.category-row__arrow-icon { width: 1rem; height: 1rem; }
.category-row__arrow--previous:dir(rtl) .category-row__arrow-icon, .category-row__arrow--next:dir(ltr) .category-row__arrow-icon { scale: -1 1; }
@media (max-width: 1023px) {
  .category-row__items { gap: 16px; }
  .category-row__items > * { flex-basis: calc((100% - 32px) / 3); }
}
@media (max-width: 767px) {
  .category-row { padding-block: ${y(0.75)}; }
  .category-row__head { flex-direction: column; align-items: flex-start; gap: 12px; margin-block-end: 24px; }
  .category-row__title { font-size: 1.5rem; }
  .category-row__items { gap: 12px; margin-inline: -1rem; padding-inline: 1rem; scroll-padding-inline: 1rem; }
  .category-row__items > * { flex-basis: min(72%, 280px); }
  .category-row__arrow { display: none; }
}`,
  ),

  "related-products": file(
    {
      name: L("منتجات مشابهة", "Related products"),
      settings: [
        text("eyebrow", L("السطر الصغير", "Small line"), L("من نفس القسم", "From the same aisle")),
        text("title", L("العنوان", "Title"), L("قد يعجبك أيضًا", "You may also like")),
        text("link_label", L("نص الرابط", "Link text"), L("عرض الكل", "View all")),
        url("link", L("الرابط", "Link"), "/products"),
        { type: "product_list", id: "products", label: L("المنتجات", "Products"), limit: 12, default: { source: "related", limit: 4 } },
        check("wishlist", L("زر المفضلة على الصورة", "Wishlist button on the photo")),
        ADD,
      ],
    },
    `
{% assign s = section.settings %}
{% if s.products.size > 0 %}
<div class="related ${COLORS_CLASS}">
  <div class="container">
    <div class="related__head">
      {% render 'section-heading', eyebrow: s.eyebrow, title: s.title %}
      {% render 'view-all', label: s.link_label, url: s.link, bold: true %}
    </div>
    <div class="related__items">
      {% for product in s.products %}
        {% render 'product-card', product: product, step: forloop.index0, add_label: s.add_to_cart, framed: true, wishlist: s.wishlist %}
      {% endfor %}
    </div>
  </div>
</div>
{% endif %}`,
    `
.related { position: relative; isolation: isolate; overflow-x: clip; padding-block: ${y(1.125)}; }
.related__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; margin-block-end: 24px; }
.related__items { display: grid; min-width: 0; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 20px; }
@media (max-width: 1023px) { .related__items { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .related { padding-block: ${y(0.75)}; } .related__items { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; } }`,
  ),

  // ── Product page ──
  "main-product": file(
    {
      name: L("المنتج", "Product"),
      settings: [
        { type: "header", id: "gallery_head", content: L("الصور", "Photos") },
        choice("thumbnails", L("الصور الصغيرة", "Small photos"), [["bottom", L("تحت الصورة", "Under the photo")], ["side", L("بجانب الصورة", "Beside the photo")], ["none", L("إخفاء", "Hide")]]),
        check("zoom", L("تكبير الصورة", "Zoom the photo")),
        choice("gallery_side", L("مكان الصور على الكمبيوتر", "Photos on a computer"), [["start", L("في البداية", "At the start")], ["end", L("في النهاية", "At the end")]]),
        check("sticky_gallery", L("الصور ثابتة أثناء التمرير", "Photos stay while scrolling")),
        { type: "header", id: "info_head", content: L("بيانات المنتج", "Product details") },
        check("breadcrumbs", L("مسار الصفحة", "Page path")),
        check("rating", L("التقييم والقسم", "Rating and category")),
        check("stock", L("المخزون", "Stock")),
        check("details", L("الوصف والمميزات", "Description and features")),
        { type: "header", id: "buy_head", content: L("الشراء", "Buying") },
        text("add_label", L("نص زر السلة", "Cart button text"), undefined, L("اتركه فارغًا لعرض النص المعتاد.", "Leave it empty to show the usual text.")),
        check("buy_now", L("زر اشترِ الآن", "Buy now button")),
        check("sticky_buy", L("شريط الشراء الثابت على الهاتف", "Fixed buy bar on phones")),
        text("note", L("سطر تحت الأزرار", "Line under the buttons"), undefined, L("اتركه فارغًا لإخفائه.", "Leave it empty to hide it.")),
      ],
    },
    `
{% assign s = section.settings %}
<div class="main-product ${COLORS_CLASS}">
  <div class="container">
    {% if s.breadcrumbs %}{% store_element 'product_breadcrumbs', class: 'main-product__path' %}{% endif %}
    <div class="main-product__grid main-product__grid--{{ s.gallery_side }}">
      <div class="main-product__gallery{% if s.sticky_gallery %} main-product__gallery--sticky{% endif %}">
        {% store_element 'product_gallery', thumbnails: s.thumbnails, zoom: s.zoom %}
      </div>
      <div class="main-product__info">
        {% if s.rating %}{% store_element 'product_rating' %}{% endif %}
        <h1 class="main-product__title">{{ product.title }}</h1>
        {% store_element 'product_price', class: 'main-product__price' %}
        {% if s.stock %}{% store_element 'product_stock' %}{% endif %}
        {% store_element 'product_options', class: 'main-product__options' %}
        {% store_element 'product_buy_box', add_label: s.add_label, buy_now: s.buy_now, sticky_mobile: s.sticky_buy, class: 'main-product__buy' %}
        {% if s.note != blank %}<p class="main-product__note" data-setting="note">{{ s.note }}</p>{% endif %}
        {% if s.details %}{% store_element 'product_details', class: 'main-product__details' %}{% endif %}
      </div>
    </div>
  </div>
</div>`,
    `
.main-product { position: relative; padding-block: ${y(0.3125)} 0; }
.main-product__path { margin-block-end: 20px; }
.main-product__grid { display: grid; min-width: 0; grid-template-columns: repeat(12, minmax(0, 1fr)); align-items: flex-start; gap: 40px; }
.main-product__gallery { grid-column: span 7; min-width: 0; }
.main-product__gallery--sticky { position: sticky; inset-block-start: 96px; }
.main-product__info { display: flex; min-width: 0; flex-direction: column; grid-column: span 5; gap: 20px; padding: 28px; border: 1px solid var(--sf-line); border-radius: 16px; background: var(--sf-surface, #ffffff); }
.main-product__grid--end .main-product__gallery { order: 2; }
.main-product__title { font-size: 1.875rem; font-weight: 800; line-height: 1.35; letter-spacing: -0.015em; text-wrap: balance; }
.main-product__title:lang(ar) { letter-spacing: 0; }
.main-product__price { font-weight: 800; }
.main-product__options, .main-product__buy { margin-block-start: 4px; }
.main-product__details { margin-block-start: 8px; }
.main-product__note { font-size: 0.875rem; color: var(--sf-muted); }
@media (max-width: 1023px) {
  .main-product__grid { grid-template-columns: minmax(0, 1fr); gap: 28px; }
  .main-product__gallery, .main-product__info { grid-column: auto; }
  .main-product__gallery--sticky { position: relative; inset-block-start: 0; }
  .main-product__grid--end .main-product__gallery { order: 0; }
}
@media (max-width: 767px) {
  .main-product { padding-block: ${y(0.1875)} ${y(0.625)}; }
  .main-product__path { margin-block-end: 12px; }
  .main-product__grid { gap: 20px; }
  .main-product__info { gap: 16px; padding: 18px; }
  .main-product__title { font-size: 1.5rem; }
}`,
  ),

  "product-content": file(
    { name: L("محتوى المنتج", "Product content"), settings: [choice("width", L("العرض", "Width"), [["text", L("عمود للقراءة", "Reading column")], ["wide", L("عريض", "Wide")]])] },
    `
<div class="product-content product-content--{{ section.settings.width }} ${COLORS_CLASS}">
  {% store_element 'product_content', class: 'container product-content__body' %}
</div>`,
    `
.product-content__body { padding-block-start: ${y(1)}; }
.product-content--text .product-content__body { max-width: 768px; }
@media (max-width: 767px) { .product-content__body { padding-block-start: ${y(0.625)}; } }`,
  ),

  "product-reviews": file(
    {
      name: L("التقييمات والأسئلة", "Reviews and questions"),
      settings: [
        text("eyebrow", L("السطر الصغير", "Small line"), L("آراء العملاء", "Reviews")),
        text("title", L("العنوان", "Title"), L("آراء المشترين", "What buyers say")),
      ],
    },
    `
{% comment %} Nothing for a product without a review or a question; the editor always shows it. {% endcomment %}
{% if product.review_count > 0 or product.question_count > 0 or request.design_mode %}
<div class="product-reviews ${COLORS_CLASS}">
  <div class="container product-reviews__width">
    {% render 'section-heading', eyebrow: section.settings.eyebrow, title: section.settings.title %}
    {% store_element 'product_reviews', class: 'product-reviews__list' %}
  </div>
</div>
{% endif %}`,
    `
.product-reviews { margin-block-start: 72px; padding-block: ${y(1)}; background: var(--sf-surface, #ffffff); }
.product-reviews__width { max-width: 960px; }
.product-reviews__list { margin-block-start: 32px; }
@media (max-width: 767px) { .product-reviews { margin-block-start: 48px; padding-block: ${y(0.6875)}; } }`,
  ),

  // ── Shop pages ──
  "main-collection": file(
    { name: L("المنتجات والتصفية", "Products and filters"), settings: [NOTE, SPACE] },
    `
<div class="page-width ${SPACE_CLASS}">
  ${NOTE_LINE}
  {% store_element 'catalog' %}
</div>`,
    NOTE_CSS,
  ),

  "main-list-collections": file(
    {
      name: L("كل الأقسام", "All categories"),
      settings: [
        text("title", L("العنوان", "Title"), undefined, TITLE_INFO),
        NOTE,
        choice("level", L("الأقسام", "Categories"), [["main", L("الرئيسية فقط", "Main ones only")], ["all", L("كل الأقسام", "All, with sub-categories")]]),
        choice("shape", L("شكل الصورة", "Photo shape"), [["square", L("مربع", "Square")], ["portrait", L("طولي", "Portrait")], ["round", L("دائري", "Round")]]),
        choice("columns", L("الأعمدة على الكمبيوتر", "Columns on computers"), [["4", L("٤", "4")], ["3", L("٣", "3")], ["5", L("٥", "5")]]),
        check("show_count", L("عدد المنتجات", "Number of products"), false),
        SPACE,
      ],
    },
    `
{% assign s = section.settings %}
{% assign categories = page.collections %}
{% if s.level == "all" %}{% assign categories = page.all_collections %}{% endif %}
<div class="page-width ${SPACE_CLASS}">
  <h1 class="main-categories__title">{% if s.title != blank %}{{ s.title }}{% else %}{{ page.title }}{% endif %}</h1>
  ${NOTE_LINE}
  {% if categories.size > 0 %}
    <ul class="main-categories main-categories--{{ s.columns }} main-categories--{{ s.shape }}">
      {% for collection in categories %}
        <li>
          <a class="main-categories__link" href="{{ collection.url }}">
            <span class="main-categories__photo sf-zoom">
              {% if collection.image %}<img src="{{ collection.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 1024px) 25vw, 50vw">{% else %}{% render 'icon-grid', class: 'main-categories__icon' %}{% endif %}
            </span>
            <span class="main-categories__name">{{ collection.title }}</span>
            {% if s.show_count %}<span class="main-categories__count">{{ 'categories.count' | t | replace: '[count]', collection.products_count }}</span>{% endif %}
          </a>
        </li>
      {% endfor %}
    </ul>
  {% else %}
    <p class="main-categories__empty">{{ 'categories.empty' | t }}</p>
    {% assign all_products = 'categories.all_products' | t %}
    {% render 'view-all', label: all_products, url: routes.collections_url %}
  {% endif %}
</div>`,
    `
${NOTE_CSS}
.main-categories__title { margin-block-end: 24px; font-size: 1.875rem; font-weight: 700; line-height: 1.2; text-wrap: balance; }
.main-categories { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; }
.main-categories__link { display: flex; min-width: 0; flex-direction: column; gap: 10px; color: var(--sf-ink); }
.main-categories__photo { display: grid; place-items: center; overflow: hidden; aspect-ratio: 1; border-radius: var(--sf-radius, 12px); background: var(--sf-shelf); }
.main-categories--portrait .main-categories__photo { aspect-ratio: 3 / 4; }
.main-categories--round .main-categories__photo { border-radius: 999px; }
.main-categories--round .main-categories__link { text-align: center; }
.main-categories__photo img { width: 100%; height: 100%; object-fit: cover; }
.main-categories__icon { width: 2rem; height: 2rem; color: var(--sf-muted); }
.main-categories__name { font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
.main-categories__link:hover .main-categories__name { color: var(--sf-brand); }
.main-categories__count { margin-block-start: -6px; font-size: 0.8125rem; color: var(--sf-muted); }
.main-categories__empty { margin-block-end: 16px; color: var(--sf-muted); }
@media (min-width: 768px) { .main-categories { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; } .main-categories__title { font-size: 2.25rem; } }
@media (min-width: 1024px) {
  .main-categories--4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .main-categories--5 { grid-template-columns: repeat(5, minmax(0, 1fr)); }
}`,
  ),

  "main-cart": file(
    {
      name: L("السلة", "Cart"),
      settings: [text("title", L("العنوان", "Title"), undefined, TITLE_INFO), NOTE, choice("width", L("العرض", "Width"), [["text", L("عمود في المنتصف", "Centred column")], ["wide", L("عريض", "Wide")]]), SPACE],
    },
    `
{% assign s = section.settings %}
<div class="page-width">
  <div class="main-cart main-cart--{{ s.width }} ${SPACE_CLASS}">
    <h1 class="main-cart__title">{% if s.title != blank %}{{ s.title }}{% else %}{{ page.title }}{% endif %}</h1>
    ${NOTE_LINE}
    {% store_element 'cart' %}
  </div>
</div>`,
    `
${NOTE_CSS}
.main-cart--text { max-width: 42rem; margin-inline: auto; }
.main-cart__title { margin-block-end: 16px; font-size: clamp(22px, 3vw, 30px); font-weight: 700; line-height: 1.3; text-wrap: balance; }`,
  ),

  "main-blog": file(
    {
      name: L("المدونة", "Blog"),
      settings: [text("title", L("العنوان", "Title"), undefined, L("اتركه فارغًا لعرض اسم القسم أو الوسم المفتوح.", "Leave it empty to show the open category or tag.")), text("line", L("السطر تحت العنوان", "Line under the title"), undefined, L("اتركه فارغًا لعرض السطر المعتاد.", "Leave it empty to show the usual line.")), check("show_line", L("إظهار السطر", "Show the line")), SPACE],
    },
    `
{% assign s = section.settings %}
<div class="page-width ${SPACE_CLASS}">
  <header class="main-blog__head">
    <h1 class="main-blog__title">{% if s.title != blank %}{{ s.title }}{% else %}{{ page.title }}{% endif %}</h1>
    {% if s.show_line %}<p class="main-blog__line">{% if s.line != blank %}{{ s.line }}{% else %}{{ page.description }}{% endif %}</p>{% endif %}
  </header>
  {% store_element 'blog_posts' %}
</div>`,
    `
.main-blog__head { margin-block-end: 32px; }
.main-blog__title { font-size: 1.875rem; font-weight: 700; line-height: 1.2; text-wrap: balance; }
.main-blog__line { margin-block-start: 8px; color: var(--sf-muted); text-wrap: pretty; }
@media (min-width: 768px) { .main-blog__title { font-size: 2.25rem; line-height: calc(2.5 / 2.25); } }`,
  ),

  "main-article": file(
    {
      name: L("المقال", "Post"),
      settings: [check("show_back", L("رابط العودة إلى المدونة", "Back to the blog link")), check("show_date", L("التاريخ ومدة القراءة", "Date and reading time")), check("show_author", L("اسم الكاتب", "Author")), check("show_photo", L("صورة المقال", "Post photo")), check("show_tags", L("الوسوم", "Tags"))],
    },
    `
{% assign s = section.settings %}
<div class="page-width main-article">
  <div class="main-article__column">
    {% if s.show_back %}<a class="main-article__link" href="{{ routes.blog_url }}">{{ 'blog.back' | t }}</a>{% endif %}
    <header class="main-article__head">
      {% if page.category %}<a class="main-article__link" href="{{ page.category.url }}">{{ page.category.title }}</a>{% endif %}
      {% if s.show_date and page.date %}<p class="main-article__meta">{{ page.date }}{% if page.reading_minutes %} · {{ 'blog.minutes' | t | replace: '[minutes]', page.reading_minutes }}{% endif %}</p>{% endif %}
      <h1 class="main-article__title">{{ page.title }}</h1>
      {% if page.description %}<p class="main-article__excerpt">{{ page.description }}</p>{% endif %}
      {% if s.show_author and page.author %}<p class="main-article__author">{{ 'blog.by' | t | replace: '[author]', page.author }}</p>{% endif %}
    </header>
    {% if s.show_photo and page.image %}
      <div class="main-article__photo"><img src="{{ page.image | image_url }}" alt="{{ page.title }}" loading="eager" decoding="async" sizes="(min-width: 768px) 768px, 100vw"></div>
    {% endif %}
    {% store_element 'article', class: 'main-article__body' %}
    {% if s.show_tags and page.tags.size > 0 %}
      <nav class="main-article__tags" aria-label="{{ 'blog.tags' | t }}">
        {% for tag in page.tags %}<a class="main-article__tag" href="{{ routes.blog_url }}?tag={{ tag | url_encode }}">{{ tag }}</a>{% endfor %}
      </nav>
    {% endif %}
  </div>
</div>`,
    `
.main-article { padding-block: 40px; }
.main-article__column { max-width: 48rem; margin-inline: auto; }
.main-article__link { display: inline-block; font-size: 0.875rem; font-weight: 600; line-height: calc(1.25 / 0.875); color: var(--sf-brand); }
.main-article__head { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; margin-block-start: 16px; }
.main-article__meta { font-size: 0.75rem; line-height: calc(1 / 0.75); color: var(--sf-muted); }
.main-article__title { font-size: 1.875rem; font-weight: 700; line-height: 1.25; text-wrap: balance; }
.main-article__excerpt { font-size: 1.125rem; line-height: 1.625; color: var(--sf-muted); text-wrap: pretty; }
.main-article__author { font-size: 0.875rem; line-height: calc(1.25 / 0.875); color: var(--sf-muted); }
.main-article__photo { margin-block-start: 32px; overflow: hidden; aspect-ratio: 16 / 9; border-radius: var(--sf-radius, 12px); background: var(--sf-shelf); }
.main-article__photo img { width: 100%; height: 100%; object-fit: cover; }
.main-article__body { margin-block-start: 32px; }
.main-article__tags { display: flex; flex-wrap: wrap; gap: 8px; margin-block-start: 40px; padding-block-start: 24px; border-block-start: 1px solid var(--sf-line); }
.main-article__tag { padding: 4px 12px; border: 1px solid var(--sf-line); border-radius: 999px; font-size: 0.875rem; line-height: calc(1.25 / 0.875); }
@media (min-width: 768px) { .main-article { padding-block: 56px; } .main-article__title { font-size: 2.25rem; } }`,
  ),

  "more-posts": file(
    {
      name: L("مقالات أخرى", "More posts"),
      settings: [text("title", L("العنوان", "Title"), L("مقالات أخرى", "More posts")), { type: "article_list", id: "posts", label: L("المقالات", "Posts"), limit: 12, default: { source: "newest", limit: 4 } }, { type: "range", id: "count", label: L("عدد المقالات", "How many posts"), min: 1, max: 6, step: 1, default: 3 }],
    },
    `
{% assign s = section.settings %}
{% assign others = 0 %}
{% for article in s.posts %}{% if article.url != page.url %}{% assign others = others | plus: 1 %}{% endif %}{% endfor %}
{% if others > 0 %}
<div class="page-width">
  <div class="more-posts">
    {% if s.title != blank %}<h2 class="more-posts__title" data-setting="title">{{ s.title }}</h2>{% endif %}
    <div class="more-posts__items">
      {% assign shown = 0 %}
      {% for article in s.posts %}{% if article.url != page.url and shown < s.count %}{% assign shown = shown | plus: 1 %}{% render 'post-card', article: article %}{% endif %}{% endfor %}
    </div>
  </div>
</div>
{% endif %}`,
    `
.more-posts { padding-block: 40px; border-block-start: 1px solid var(--sf-line); }
.more-posts__title { margin-block-end: 24px; font-size: 1.5rem; font-weight: 700; line-height: calc(2 / 1.5); }
.more-posts__items { display: grid; gap: 20px; }
@media (min-width: 640px) { .more-posts__items { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (min-width: 1024px) { .more-posts__items { grid-template-columns: repeat(3, minmax(0, 1fr)); } }`,
  ),

  // Tallaby draws both, outside the theme's code: these say where on the page they go. What else is on the page is other sections.
  "main-login": file({ name: L("نموذج تسجيل الدخول", "Sign-in form"), settings: [] }, `{% store_element 'login_form' %}`),
  "main-account": file({ name: L("حساب العميل", "Customer account"), settings: [] }, `{% store_element 'account' %}`),

  "main-404": file(
    {
      name: L("الصفحة غير موجودة", "Page not found"),
      settings: [
        text("title", L("العنوان", "Title"), undefined, TITLE_INFO),
        text("line", L("السطر تحت العنوان", "Line under the title"), undefined, L("اتركه فارغًا لعرض السطر المعتاد.", "Leave it empty to show the usual line.")),
        text("button", L("نص الزر", "Button text"), L("العودة إلى المتجر", "Back to the store")),
        url("link", L("رابط الزر", "Button link"), "/"),
        check("show_search", L("مربع البحث", "Search box"), false),
        text("search_label", L("نص مربع البحث", "Search box text"), L("ابحث عن منتج", "Search for a product")),
      ],
    },
    `
{% assign s = section.settings %}
<div class="main-404 ${COLORS_CLASS}">
  <h1 class="main-404__title">{% if s.title != blank %}{{ s.title }}{% else %}{{ page.title }}{% endif %}</h1>
  <p class="main-404__line">{% if s.line != blank %}{{ s.line }}{% else %}{{ page.description }}{% endif %}</p>
  {% if s.show_search %}<div class="main-404__search">{% store_element 'search', placeholder: s.search_label %}</div>{% endif %}
  {% if s.button != blank and s.link != blank %}<a class="main-404__button" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{% endif %}
</div>`,
    `
.main-404 { display: flex; min-height: 50vh; flex-direction: column; align-items: center; justify-content: center; padding: 64px 16px; text-align: center; }
.main-404__title { font-size: 1.5rem; font-weight: 700; line-height: calc(2 / 1.5); text-wrap: balance; }
.main-404__line { margin-block-start: 8px; opacity: 0.8; text-wrap: pretty; }
.main-404__search { width: min(100%, 420px); margin-block-start: 24px; }
.main-404__button { display: inline-flex; align-items: center; height: 44px; margin-block-start: 32px; padding-inline: 24px; border-radius: 999px; background: var(--sf-brand); color: var(--sf-brand-ink); font-weight: 600; }
@media (min-width: 768px) { .main-404__title { font-size: 1.875rem; line-height: 1.2; } }`,
  ),
} as const satisfies Record<string, ThemeSection>;
