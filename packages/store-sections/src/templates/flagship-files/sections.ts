/**
 * The section files the flagships and the library themes share (ROADMAP F-148): the contact
 * form, the product page and the library themes' two product rows, drawn as the library designs they take the place
 * of (`designs/contact/contact-form.ts`, `designs/product-page/`). What differs
 * between two themes is a setting, read from the theme's own page (`./index.ts`).
 * Corners never pass the store's own corner size.
 */
import type { ThemeSection } from "../../config/theme-files";
import { L } from "../../designs/_kit";
import { ADD, check, choice, CLASSIC_SECTIONS, COLORS_CLASS, file, text, url, y } from "../classic/theme/sections";

const corner = (px: number) => `min(${px}px, var(--sf-radius, ${px}px))`;

export const FLAGSHIP_SECTIONS = {
  "contact-form": file(
    {
      name: L("نموذج التواصل", "Contact form"),
      settings: [
        text("eyebrow", L("السطر الصغير", "Small line"), L("راسلنا", "Write to us")),
        text("title", L("العنوان", "Title"), L("أرسل رسالتك", "Send us a message")),
        text("line", L("السطر تحت العنوان", "Line under the title"), L("اكتب رسالتك هنا", "Write your message here")),
        { type: "form", id: "form", label: L("النموذج", "Form") },
      ],
      blocks: [
        {
          type: "point",
          name: L("نقطة", "Point"),
          settings: [
            text("text", L("النص", "Text"), L("سؤال عن طلب", "A question about an order")),
            choice("icon", L("الأيقونة", "Icon"), [["none", L("نقطة صغيرة", "Small dot")], ["chat", L("محادثة", "Chat")], ["clock", L("ساعة", "Clock")], ["shield", L("درع", "Shield")]]),
          ],
        },
      ],
      max_blocks: 6,
    },
    `
{% assign s = section.settings %}
{% if s.form or request.design_mode %}
<div class="contact-form ${COLORS_CLASS}">
  <div class="container contact-form__layout">
    <div class="contact-form__copy" data-reveal="fade-up">
      {% if s.eyebrow != blank %}<p class="contact-form__eyebrow" data-setting="eyebrow">{{ s.eyebrow }}</p>{% endif %}
      {% if s.title != blank %}<h2 class="contact-form__title" data-setting="title">{{ s.title }}</h2>{% endif %}
      {% if s.line != blank %}<p class="contact-form__line" data-setting="line">{{ s.line }}</p>{% endif %}
      {% if section.blocks.size > 0 %}
        <ul class="contact-form__points">
          {% for block in section.blocks %}
            {% if block.settings.icon == 'none' %}
              <li>{{ block.settings.text }}</li>
            {% else %}
              <li class="contact-form__point"><span class="contact-form__tile">{% if block.settings.icon == 'chat' %}{% render 'icon-chat', class: 'contact-form__icon' %}{% elsif block.settings.icon == 'clock' %}{% render 'icon-clock', class: 'contact-form__icon' %}{% else %}{% render 'icon-shield', class: 'contact-form__icon' %}{% endif %}</span><span>{{ block.settings.text }}</span></li>
            {% endif %}
          {% endfor %}
        </ul>
      {% endif %}
    </div>
    <div class="contact-form__card">{% store_element 'form', form: s.form %}</div>
  </div>
</div>
{% endif %}`,
    `
.contact-form { position: relative; padding-block: ${y(1)}; }
.contact-form__layout { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: flex-start; gap: 40px; }
.contact-form__copy { display: flex; min-width: 0; flex-direction: column; align-items: flex-start; gap: 14px; }
.contact-form__eyebrow { width: fit-content; padding: 4px 12px; border-radius: 999px; background: var(--sf-shelf); color: var(--sf-brand); font-size: 0.75rem; font-weight: 600; line-height: calc(1 / 0.75); }
.contact-form__title { font-size: clamp(1.75rem, 4vw, 3.5rem); font-weight: 700; line-height: 1.25; letter-spacing: -0.015em; text-wrap: balance; }
.contact-form__title:lang(ar) { letter-spacing: 0; }
.contact-form__line { color: var(--sf-muted); line-height: 1.625; text-wrap: pretty; white-space: pre-line; }
.contact-form__points { display: grid; gap: 12px; margin: 0; padding-block-start: 8px; padding-inline-start: 1.25em; list-style: disc; font-size: 0.875rem; font-weight: 500; }
.contact-form__point { display: flex; align-items: center; gap: 12px; margin-inline-start: -1.25em; line-height: calc(1.25 / 0.875); }
.contact-form__tile { flex-shrink: 0; width: 48px; padding: 12px; border-radius: ${corner(12)}; background: var(--sf-shelf); color: var(--sf-brand); }
.contact-form__icon { display: block; width: 1.25rem; height: 1.25rem; margin-inline: auto; }
.contact-form__card { min-width: 0; padding: 28px; border: 1px solid var(--sf-line); border-radius: ${corner(24)}; background: var(--sf-paper); }
@media (max-width: 767px) {
  .contact-form { padding-block: ${y(0.625)}; }
  .contact-form__layout { grid-template-columns: minmax(0, 1fr); gap: 24px; }
  .contact-form__card { padding: 20px 18px; }
}`,
  ),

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
        choice("surface", L("خلفية البيانات", "Details background"), [["shelf", L("ملوّنة", "Tinted")], ["card", L("بطاقة بإطار", "Card with a line")], ["flat", L("بدون", "None")]]),
        check("breadcrumbs", L("مسار الصفحة", "Page path")),
        check("rating", L("التقييم والقسم", "Rating and category")),
        check("stock", L("المخزون", "Stock")),
        check("details", L("الوصف والمميزات", "Description and features")),
        { type: "header", id: "buy_head", content: L("الشراء", "Buying") },
        text("add_label", L("نص زر السلة", "Cart button text"), undefined, L("اتركه فارغًا لعرض النص المعتاد.", "Leave it empty to show the usual text.")),
        choice("button", L("شكل زر السلة", "Cart button look"), [["solid", L("ملوّن", "Filled")], ["outline", L("بإطار", "Outline")]]),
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
      <div class="main-product__info main-product__info--{{ s.surface }}">
        {% if s.rating %}{% store_element 'product_rating' %}{% endif %}
        <h1 class="main-product__title">{{ product.title }}</h1>
        {% store_element 'product_price' %}
        {% if s.stock %}{% store_element 'product_stock' %}{% endif %}
        {% store_element 'product_options', class: 'main-product__options' %}
        {% store_element 'product_buy_box', add_label: s.add_label, style: s.button, buy_now: s.buy_now, sticky_mobile: s.sticky_buy, perks: false, class: 'main-product__buy' %}
        {% if s.note != blank %}<p class="main-product__note" data-setting="note">{{ s.note }}</p>{% endif %}
        {% if s.details %}{% store_element 'product_details', delivery: false, class: 'main-product__details' %}{% endif %}
      </div>
    </div>
  </div>
</div>`,
    `
.main-product { position: relative; padding-block: ${y(0.3125)} ${y(0.875)}; }
.main-product__path { margin-block-end: 20px; }
.main-product__grid { display: grid; min-width: 0; grid-template-columns: repeat(12, minmax(0, 1fr)); align-items: flex-start; gap: 56px; }
.main-product__gallery { grid-column: span 7; min-width: 0; }
.main-product__gallery--sticky { position: sticky; inset-block-start: 96px; }
.main-product__grid--end .main-product__gallery { order: 2; }
.main-product__info { display: flex; min-width: 0; flex-direction: column; grid-column: span 5; gap: 20px; }
.main-product__info--shelf, .main-product__info--card { padding: 28px; border-radius: ${corner(24)}; }
.main-product__info--shelf { background: var(--sf-shelf); }
.main-product__info--card { border: 1px solid var(--sf-line); background: var(--sf-paper); }
.main-product__title { font-size: 1.875rem; font-weight: 800; line-height: 1.35; letter-spacing: -0.015em; text-wrap: balance; }
.main-product__title:lang(ar) { letter-spacing: 0; }
.main-product__options, .main-product__buy { margin-block-start: 4px; }
.main-product__details { margin-block-start: 8px; }
.main-product__note { font-size: 0.875rem; color: var(--sf-muted); }
@media (max-width: 1023px) {
  .main-product__grid { grid-template-columns: minmax(0, 1fr); gap: 32px; }
  .main-product__gallery, .main-product__info { grid-column: auto; }
  .main-product__gallery--sticky { position: relative; inset-block-start: 0; }
  .main-product__grid--end .main-product__gallery { order: 0; }
}
@media (max-width: 767px) {
  .main-product { padding-block: ${y(0.1875)} ${y(0.625)}; }
  .main-product__path { margin-block-end: 12px; }
  .main-product__grid { gap: 20px; }
  .main-product__info { gap: 16px; }
  .main-product__info--shelf, .main-product__info--card { padding: 18px; }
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
.product-content__body { padding-block: ${y(0.625)}; }
.product-content--text .product-content__body { max-width: 768px; }
@media (max-width: 767px) { .product-content__body { padding-block: ${y(0.4375)}; } }`,
  ),

  "product-reviews": file(
    {
      name: L("التقييمات والأسئلة", "Reviews and questions"),
      settings: [
        text("title", L("العنوان", "Title"), L("آراء المشترين", "What buyers say")),
        text("line", L("السطر تحت العنوان", "Line under the title"), L("تقييمات العملاء وأسئلتهم عن هذا المنتج.", "Customer reviews and questions about this product.")),
        choice("band", L("الخلفية", "Background"), [["shelf", L("ملوّنة", "Tinted")], ["paper", L("لون الصفحة", "The page's")], ["brand", L("لون المتجر، والتقييمات في بطاقة", "Brand color, with the reviews on a card")]]),
      ],
    },
    `
{% comment %} Nothing for a product without a review or a question; the editor always shows it. {% endcomment %}
{% assign s = section.settings %}
{% if product.review_count > 0 or product.question_count > 0 or request.design_mode %}
<div class="product-reviews product-reviews--{{ s.band }} ${COLORS_CLASS}">
  <div class="container product-reviews__width">
    <div class="product-reviews__column">
      <div class="product-reviews__head" data-reveal="fade-up">
        {% if s.title != blank %}<h2 class="product-reviews__title" data-setting="title">{{ s.title }}</h2>{% endif %}
        {% if s.line != blank %}<p class="product-reviews__line" data-setting="line">{{ s.line }}</p>{% endif %}
      </div>
      {% store_element 'product_reviews' %}
    </div>
  </div>
</div>
{% endif %}`,
    `
.product-reviews { position: relative; padding-block: ${y(0.75)}; }
.product-reviews--shelf { background: var(--sf-shelf); }
.product-reviews--paper { background: var(--sf-paper); }
.product-reviews--brand { background: var(--sf-brand); }
.product-reviews__width { max-width: 960px; }
.product-reviews--brand .product-reviews__width { max-width: 100%; }
.product-reviews__column { display: flex; min-width: 0; flex-direction: column; gap: 24px; }
.product-reviews--brand .product-reviews__column { padding: 28px; border-radius: ${corner(24)}; background: var(--sf-paper); }
.product-reviews__head { display: flex; min-width: 0; flex-direction: column; gap: 10px; }
.product-reviews__title { font-size: 1.875rem; font-weight: 700; line-height: 1.25; letter-spacing: -0.015em; text-wrap: balance; }
.product-reviews__title:lang(ar) { letter-spacing: 0; }
.product-reviews__line { color: var(--sf-muted); line-height: 1.625; text-wrap: pretty; }
@media (max-width: 767px) {
  .product-reviews { padding-block: ${y(0.5)}; }
  .product-reviews__column { gap: 20px; }
  .product-reviews--brand .product-reviews__column { padding: 18px; }
}`,
  ),

  "related-products": file(
    {
      name: L("منتجات مشابهة", "Related products"),
      settings: [
        text("title", L("العنوان", "Title"), L("قد يعجبك أيضًا", "You may also like")),
        text("link_label", L("نص الرابط", "Link text"), L("عرض الكل", "View all")),
        url("link", L("الرابط", "Link"), "/products"),
        { type: "product_list", id: "products", label: L("المنتجات", "Products"), limit: 12, default: { source: "related", limit: 4 } },
        check("wishlist", L("زر المفضلة على الصورة", "Wishlist button on the photo"), false),
        ADD,
      ],
    },
    `
{% assign s = section.settings %}
{% if s.products.size > 0 %}
<div class="related ${COLORS_CLASS}">
  <div class="container">
    <div class="related__head">
      <h2 class="related__title" data-setting="title" data-reveal="fade-up">{{ s.title }}</h2>
      {% render 'view-all', label: s.link_label, url: s.link, bold: true %}
    </div>
    <div class="related__items">
      {% for product in s.products %}
        {% render 'product-card', product: product, step: forloop.index0, add_label: s.add_to_cart, wishlist: s.wishlist %}
      {% endfor %}
    </div>
  </div>
</div>
{% endif %}`,
    `
.related { position: relative; isolation: isolate; overflow-x: clip; padding-block: ${y(0.75)} ${y(1)}; }
.related__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; margin-block-end: 32px; }
.related__title { font-size: 1.875rem; font-weight: 700; line-height: 1.25; letter-spacing: -0.015em; text-wrap: balance; }
.related__title:lang(ar) { letter-spacing: 0; }
.related__items { display: grid; min-width: 0; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 24px; }
@media (max-width: 1023px) { .related__items { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) {
  .related { padding-block: ${y(0.5)} ${y(0.75)}; }
  .related__head { margin-block-end: 24px; }
  .related__items { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
}`,
  ),
} as const satisfies Record<string, ThemeSection>;

/** A section of Classic with other settings and small changes; each `swap` must be in it. */
function adapt(from: ThemeSection, more: readonly Record<string, unknown>[], swaps: readonly (readonly [string, string])[], css: string): ThemeSection {
  let { source } = from;
  for (const [was, now] of swaps) {
    if (!source.includes(was)) throw new Error(`Not in the section: ${was}`);
    source = source.replace(was, now);
  }
  const schema = from.schema as { settings: readonly Record<string, unknown>[] };
  return { source, css: `${from.css}\n${css}`, schema: { ...schema, settings: [...schema.settings.slice(0, -1), ...more, schema.settings.at(-1)!] } };
}

/** The home rows of the library themes: Classic's own two, with the columns a theme picks. In a theme only when a page has them. */
export const ROW_SECTIONS: Readonly<Record<"products-grid" | "category-products", ThemeSection>> = {
  "products-grid": adapt(
    CLASSIC_SECTIONS["best-sellers"],
    [choice("tablet_columns", L("الأعمدة على التابلت", "Columns on a tablet"), [["3", L("٣", "3")], ["2", L("٢", "2")], ["4", L("٤", "4")]])],
    [[`<div class="grid-section `, `<div class="grid-section cards-row grid-section--tablet-{{ s.tablet_columns }} `]],
    `@media (min-width: 768px) and (max-width: 1023px) {
  .grid-section--tablet-2 .grid-section__items { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .grid-section--tablet-4 .grid-section__items { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}`,
  ),
  "category-products": adapt(
    CLASSIC_SECTIONS["category-products"],
    [choice("columns", L("عدد المنتجات في الصف", "Products in a row"), [["4", L("٤", "4")], ["3", L("٣", "3")], ["2", L("٢", "2")]])],
    [
      [`<div class="category-row `, `<div class="category-row cards-row category-row--{{ s.columns | times: 1 | at_most: s.products.size }} `],
      [
        `{% if s.products.size <= 3 %} category-row__rail--three{% elsif s.products.size == 4 %} category-row__rail--four{% endif %}`,
        `{% if s.products.size <= 2 %} category-row__rail--three{% elsif s.products.size == 3 and s.columns != '2' %} category-row__rail--three{% elsif s.products.size == 4 and s.columns == '4' %} category-row__rail--four{% endif %}`,
      ],
    ],
    `/* A short row's cards grow, up to a card's largest size. */
@media (min-width: 1024px) {
  .category-row__items > * { max-width: max(20rem, calc((100% - 72px) / 4)); }
  .category-row--3 .category-row__items > * { flex-basis: calc((100% - 48px) / 3); }
  .category-row--2 .category-row__items > * { flex-basis: calc((100% - 24px) / 2); }
  .category-row--1 .category-row__items > * { flex-basis: 100%; }
}
@media (min-width: 768px) and (max-width: 1023px) {
  .category-row--2 .category-row__items > * { flex-basis: calc((100% - 16px) / 2); }
  .category-row--1 .category-row__items > * { flex-basis: 100%; }
}`,
  ),
};
