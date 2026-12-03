---
title: Ready examples
description: Six complete sections to copy. Announcement bar, hero, product grid, questions, testimonials and an offer with a countdown.
order: 6
group: Guides
updated: 2026-12-03
sources:
  - packages/store-sections/src/code/section-schema.ts
  - packages/store-sections/src/code/liquid-objects.ts
  - packages/store-editor/src/ide/starters.lib.ts
---

Each example here is a whole section file for a Tallaby store. Add a section in the **Code Editor**, replace all of its text with the example, and save. They use your store's colours and fonts, work in Arabic and English, and fit phones.

Photos, products and blocks are filled in from **Drag & Drop** or **UI Blocks**, like any other section.

## Announcement bar

One line with a link. The seller picks its two colours.

```liquid
<div class="notice" style="--notice-bg: {{ section.settings.background }}; --notice-ink: {{ section.settings.ink }}">
  <p class="notice__text">{{ section.settings.message }}</p>
  {% if section.settings.link != blank and section.settings.link_label != blank %}
    <a class="notice__link" href="{{ section.settings.link }}">{{ section.settings.link_label }}</a>
  {% endif %}
</div>

{% stylesheet %}
.notice { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 4px 16px; padding: 10px 20px; background: var(--notice-bg); color: var(--notice-ink); font-size: 14px; line-height: 1.7; text-align: center; }
.notice__text { margin: 0; }
.notice__link { color: inherit; font-weight: 700; text-underline-offset: 4px; }
.notice__link:hover { text-decoration-thickness: 2px; }
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "شريط إعلان", "en": "Announcement bar" },
  "settings": [
    { "type": "text", "id": "message", "label": { "ar": "الرسالة", "en": "Message" }, "default": { "ar": "وصلت تشكيلة الموسم الجديد", "en": "The new season is here" } },
    { "type": "text", "id": "link_label", "label": { "ar": "نص الرابط", "en": "Link text" }, "default": { "ar": "تصفحها الآن", "en": "Browse it now" } },
    { "type": "url", "id": "link", "label": { "ar": "الرابط", "en": "Link" }, "default": "/products" },
    { "type": "color", "id": "background", "label": { "ar": "لون الخلفية", "en": "Background colour" }, "default": "#145163" },
    { "type": "color", "id": "ink", "label": { "ar": "لون النص", "en": "Text colour" }, "default": "#ffffff" }
  ]
}
{% endschema %}
```

## Hero with a photo and a button

The photo sits under the text on phones and beside it on wider screens. A gray picture shows until the seller picks a photo.

```liquid
<div class="hero{% if section.settings.photo_first %} hero--photo-first{% endif %}">
  <div class="hero__copy">
    {% if section.settings.eyebrow != blank %}<p class="hero__eyebrow">{{ section.settings.eyebrow }}</p>{% endif %}
    <h2 class="hero__title">{{ section.settings.heading }}</h2>
    {% if section.settings.intro != blank %}<p class="hero__intro">{{ section.settings.intro }}</p>{% endif %}
    {% if section.settings.button_label != blank and section.settings.button_link != blank %}
      <a class="hero__button" href="{{ section.settings.button_link }}">{{ section.settings.button_label }}</a>
    {% endif %}
  </div>

  <div class="hero__media">
    {% if section.settings.photo %}
      <img class="hero__photo" src="{{ section.settings.photo | image_url }}" alt="{{ section.settings.photo_alt }}" sizes="(min-width: 900px) 50vw, 100vw" loading="eager">
    {% else %}
      {{ 'image' | placeholder_svg_tag: 'hero__photo' }}
    {% endif %}
  </div>
</div>

{% stylesheet %}
.hero { display: grid; gap: 28px; max-width: var(--sf-max-width, 1200px); margin-inline: auto; padding: 32px 20px 48px; color: var(--sf-ink); }
.hero__eyebrow { margin: 0 0 10px; color: var(--sf-brand); font-size: 14px; font-weight: 700; }
.hero__title { margin: 0; font-family: var(--sf-font-heading); font-size: clamp(30px, 8vw, 56px); line-height: 1.25; text-wrap: balance; }
.hero__intro { max-width: 48ch; margin: 16px 0 0; color: var(--sf-muted); font-size: 17px; line-height: 1.9; }
.hero__button { display: inline-block; margin-top: 24px; padding: 15px 32px; border-radius: var(--sf-radius, 12px); background: var(--sf-brand); color: var(--sf-brand-ink); font-weight: 700; text-decoration: none; }
.hero__button:hover { opacity: 0.9; }
.hero__media { overflow: hidden; border-radius: var(--sf-radius, 12px); background: var(--sf-shelf); }
.hero__photo { display: block; width: 100%; height: 100%; aspect-ratio: 4 / 5; object-fit: cover; }
.hero--photo-first .hero__media { order: -1; }

@media (min-width: 900px) {
  .hero { grid-template-columns: 1fr 1fr; align-items: center; gap: 56px; padding: var(--sf-section-y, 72px) 32px; }
}
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "واجهة بصورة وزر", "en": "Hero with photo and button" },
  "settings": [
    { "type": "text", "id": "eyebrow", "label": { "ar": "سطر صغير فوق العنوان", "en": "Small line above the heading" }, "default": { "ar": "تشكيلة جديدة", "en": "New collection" } },
    { "type": "text", "id": "heading", "label": { "ar": "العنوان", "en": "Heading" }, "default": { "ar": "قطع مريحة لكل يوم", "en": "Comfortable pieces for every day" } },
    { "type": "textarea", "id": "intro", "label": { "ar": "الوصف", "en": "Intro" }, "default": { "ar": "خامات ناعمة وألوان هادئة تناسب البيت والعمل.", "en": "Soft fabrics and calm colours for home and work." } },
    { "type": "text", "id": "button_label", "label": { "ar": "نص الزر", "en": "Button text" }, "default": { "ar": "تسوق الآن", "en": "Shop now" } },
    { "type": "url", "id": "button_link", "label": { "ar": "رابط الزر", "en": "Button link" }, "default": "/products" },
    { "type": "header", "content": { "ar": "الصورة", "en": "Photo" } },
    { "type": "image_picker", "id": "photo", "label": { "ar": "الصورة", "en": "Photo" } },
    { "type": "text", "id": "photo_alt", "label": { "ar": "وصف الصورة لقارئ الشاشة", "en": "Photo description for screen readers" }, "default": { "ar": "صورة من التشكيلة الجديدة", "en": "A photo of the new collection" } },
    { "type": "checkbox", "id": "photo_first", "label": { "ar": "الصورة قبل النص", "en": "Photo before the text" }, "default": false }
  ]
}
{% endschema %}
```

## Product grid with add to cart

Shows the newest products at once, with no setup. The seller can switch to best sellers, a category or picked products. A product with options opens its own page, because the shopper has to choose first.

```liquid
<div class="shop">
  <div class="shop__head">
    <h2 class="shop__title">{{ section.settings.heading }}</h2>
    <a class="shop__all" href="{{ routes.collections_url }}">{{ 'view_all' | t }}</a>
  </div>

  {% if section.settings.items.size > 0 %}
    <ul class="shop__grid">
      {% for product in section.settings.items %}
        <li class="shop__card">
          <a class="shop__photo" href="{{ product.url }}">
            {% if product.featured_image %}
              <img src="{{ product.featured_image | image_url }}" alt="{{ product.featured_image.alt }}" sizes="(min-width: 900px) 25vw, 50vw" loading="lazy">
            {% else %}
              {{ 'product' | placeholder_svg_tag }}
            {% endif %}
            {% if product.on_sale and product.discount_percent %}
              <span class="shop__badge">-{{ product.discount_percent }}%</span>
            {% endif %}
          </a>
          <a class="shop__name" href="{{ product.url }}">{{ product.title }}</a>
          <p class="shop__price">
            <strong>{{ product.price | money_with_symbol }}</strong>
            {% if product.on_sale %}<s>{{ product.compare_at_price | money_without_currency }}</s>{% endif %}
          </p>
          {% if product.has_options %}
            <a class="shop__button" href="{{ product.url }}">{{ section.settings.choose_label }}</a>
          {% elsif product.available %}
            <button class="shop__button" data-tl-action="add-to-cart" data-tl-product="{{ product.id }}">{{ 'add_to_cart' | t }}</button>
          {% else %}
            <span class="shop__button shop__button--off">{{ 'sold_out' | t }}</span>
          {% endif %}
        </li>
      {% endfor %}
    </ul>
  {% elsif request.design_mode %}
    <p class="shop__empty">{{ section.settings.empty_text }}</p>
  {% endif %}
</div>

{% stylesheet %}
.shop { max-width: var(--sf-max-width, 1200px); margin-inline: auto; padding: 48px 16px; color: var(--sf-ink); }
.shop__head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px 20px; margin-bottom: 20px; }
.shop__title { margin: 0; font-family: var(--sf-font-heading); font-size: 26px; line-height: 1.4; }
.shop__all { color: var(--sf-brand); font-weight: 600; text-underline-offset: 4px; }
.shop__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 12px; margin: 0; padding: 0; list-style: none; }
.shop__card { display: flex; flex-direction: column; gap: 8px; }
.shop__photo { position: relative; display: block; overflow: hidden; border-radius: var(--sf-radius, 12px); background: var(--sf-shelf); aspect-ratio: 1; }
.shop__photo img, .shop__photo svg { display: block; width: 100%; height: 100%; object-fit: cover; }
.shop__badge { position: absolute; inset-block-start: 10px; inset-inline-start: 10px; padding: 3px 10px; border-radius: 999px; background: var(--sf-brand); color: var(--sf-brand-ink); font-size: 12px; font-weight: 700; direction: ltr; }
.shop__name { color: inherit; font-weight: 600; line-height: 1.6; text-decoration: none; }
.shop__price { display: flex; flex-wrap: wrap; gap: 4px 10px; margin: 0; }
.shop__price s { color: var(--sf-muted); }
.shop__button { margin-top: auto; padding: 12px 14px; border: 1px solid var(--sf-brand); border-radius: var(--sf-radius, 12px); background: transparent; color: var(--sf-brand); font: inherit; font-weight: 700; text-align: center; text-decoration: none; cursor: pointer; }
.shop__button:hover { background: var(--sf-brand); color: var(--sf-brand-ink); }
.shop__button[aria-busy="true"] { opacity: 0.6; }
.shop__button--off, .shop__button--off:hover { border-color: var(--sf-line); background: transparent; color: var(--sf-muted); cursor: default; }
.shop__empty { padding: 32px; border: 1px dashed var(--sf-line); text-align: center; }

@media (min-width: 900px) {
  .shop { padding: var(--sf-section-y, 72px) 32px; }
  .shop__title { font-size: 34px; }
  .shop__grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 36px 24px; }
}
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "شبكة منتجات", "en": "Product grid" },
  "settings": [
    { "type": "text", "id": "heading", "label": { "ar": "العنوان", "en": "Heading" }, "default": { "ar": "وصل حديثًا", "en": "New in" } },
    { "type": "product_list", "id": "items", "label": { "ar": "المنتجات", "en": "Products" }, "limit": 12, "default": { "source": "newest", "limit": 8 } },
    { "type": "text", "id": "choose_label", "label": { "ar": "زر المنتج الذي له خيارات", "en": "Button of a product with options" }, "default": { "ar": "اختر المواصفات", "en": "Choose options" } },
    { "type": "text", "id": "empty_text", "label": { "ar": "نص يظهر لك وأنت تصمم، قبل إضافة منتجات", "en": "Text you see while designing, before you add products" }, "default": { "ar": "أضف منتجًا إلى متجرك ليظهر هنا.", "en": "Add a product to your store and it shows here." } }
  ]
}
{% endschema %}
```

## Questions and answers

Opens and closes with no JavaScript, using the browser's own `details` tag.

```liquid
<div class="faq">
  <h2 class="faq__title">{{ section.settings.heading }}</h2>
  <div class="faq__list">
    {% for block in section.blocks %}
      <details class="faq__item" {{ block.attributes }}{% if forloop.first and section.settings.open_first %} open{% endif %}>
        <summary class="faq__question">{{ block.settings.question }}</summary>
        <div class="faq__answer">{{ block.settings.answer }}</div>
      </details>
    {% endfor %}
  </div>
</div>

{% stylesheet %}
.faq { max-width: 820px; margin-inline: auto; padding: 48px 20px; color: var(--sf-ink); }
.faq__title { margin: 0 0 20px; font-family: var(--sf-font-heading); font-size: 28px; line-height: 1.4; text-align: center; }
.faq__item { border-block-end: 1px solid var(--sf-line); }
.faq__question { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 18px 0; font-weight: 700; line-height: 1.7; cursor: pointer; list-style: none; }
.faq__question::-webkit-details-marker { display: none; }
.faq__question::after { content: "+"; flex: none; color: var(--sf-brand); font-size: 24px; line-height: 1; }
.faq__item[open] .faq__question::after { content: "–"; }
.faq__answer { padding: 0 0 20px; color: var(--sf-muted); line-height: 1.9; }
.faq__answer p { margin: 0; }

@media (min-width: 768px) {
  .faq { padding-block: var(--sf-section-y, 72px); }
  .faq__title { font-size: 36px; }
}
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "الأسئلة الشائعة", "en": "Common questions" },
  "settings": [
    { "type": "text", "id": "heading", "label": { "ar": "العنوان", "en": "Heading" }, "default": { "ar": "الأسئلة الشائعة", "en": "Common questions" } },
    { "type": "checkbox", "id": "open_first", "label": { "ar": "السؤال الأول مفتوح", "en": "First question open" }, "default": true }
  ],
  "blocks": [
    {
      "type": "item",
      "name": { "ar": "سؤال", "en": "Question" },
      "settings": [
        { "type": "text", "id": "question", "label": { "ar": "السؤال", "en": "Question" }, "default": { "ar": "اكتب السؤال هنا", "en": "Write the question here" } },
        { "type": "richtext", "id": "answer", "label": { "ar": "الإجابة", "en": "Answer" }, "default": { "ar": "<p>اكتب الإجابة هنا.</p>", "en": "<p>Write the answer here.</p>" } }
      ]
    }
  ],
  "max_blocks": 20
}
{% endschema %}
```

## Testimonials

A row to swipe on phones and three columns on wider screens.

> [!WARNING]
> Use words that real customers wrote, and ask them first. Invented reviews mislead shoppers.

```liquid
<div class="voices">
  <h2 class="voices__title">{{ section.settings.heading }}</h2>
  <div class="voices__row">
    {% for block in section.blocks %}
      <figure class="voices__card" {{ block.attributes }}>
        <div class="voices__stars" role="img" aria-label="{{ block.settings.stars }} / 5">
          {% for star in (1..5) %}<span class="voices__star{% if star > block.settings.stars %} voices__star--off{% endif %}">★</span>{% endfor %}
        </div>
        <blockquote class="voices__quote">{{ block.settings.quote }}</blockquote>
        <figcaption class="voices__person">
          {% if block.settings.photo %}
            <img class="voices__photo" src="{{ block.settings.photo | image_url }}" alt="" width="44" height="44" sizes="44px" loading="lazy">
          {% endif %}
          <span>{{ block.settings.person }}</span>
        </figcaption>
      </figure>
    {% endfor %}
  </div>
</div>

{% stylesheet %}
.voices { padding: 48px 0; background: var(--sf-shelf); color: var(--sf-ink); }
.voices__title { margin: 0 20px 20px; font-family: var(--sf-font-heading); font-size: 28px; line-height: 1.4; text-align: center; }
.voices__row { display: flex; gap: 14px; overflow-x: auto; padding: 4px 20px 12px; scroll-snap-type: x mandatory; }
.voices__card { display: flex; flex: 0 0 82%; flex-direction: column; gap: 12px; margin: 0; padding: 22px; border: 1px solid var(--sf-line); border-radius: var(--sf-radius, 12px); background: var(--sf-paper); scroll-snap-align: center; }
.voices__star { color: var(--sf-sun); font-size: 18px; }
.voices__star--off { color: var(--sf-line); }
.voices__quote { margin: 0; line-height: 1.9; }
.voices__person { display: flex; align-items: center; gap: 10px; margin-top: auto; font-weight: 700; }
.voices__photo { width: 44px; height: 44px; border-radius: 50%; object-fit: cover; }

@media (min-width: 900px) {
  .voices { padding-block: var(--sf-section-y, 72px); }
  .voices__title { font-size: 36px; }
  .voices__row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; max-width: var(--sf-max-width, 1200px); margin-inline: auto; padding-inline: 32px; overflow: visible; }
}
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "آراء العملاء", "en": "Testimonials" },
  "settings": [
    { "type": "text", "id": "heading", "label": { "ar": "العنوان", "en": "Heading" }, "default": { "ar": "ماذا يقول عملاؤنا", "en": "What our customers say" } }
  ],
  "blocks": [
    {
      "type": "item",
      "name": { "ar": "رأي عميل", "en": "Testimonial" },
      "settings": [
        { "type": "textarea", "id": "quote", "label": { "ar": "الرأي", "en": "Quote" }, "default": { "ar": "ضع هنا رأيًا كتبه عميل حقيقي.", "en": "Put a quote from a real customer here." } },
        { "type": "text", "id": "person", "label": { "ar": "اسم العميل", "en": "Customer name" }, "default": { "ar": "اسم العميل", "en": "Customer name" } },
        { "type": "range", "id": "stars", "label": { "ar": "عدد النجوم", "en": "Stars" }, "min": 1, "max": 5, "step": 1, "default": 5 },
        { "type": "image_picker", "id": "photo", "label": { "ar": "صورة العميل", "en": "Customer photo" } }
      ]
    }
  ],
  "max_blocks": 12
}
{% endschema %}
```

## Offer with a countdown

The countdown is a [store element](/code/store-elements), so it counts by itself and disappears when the time passes. The WhatsApp button shows only when the store has a number.

```liquid
<div class="offer">
  <div class="offer__box">
    <h2 class="offer__title">{{ section.settings.heading }}</h2>
    {% if section.settings.intro != blank %}<p class="offer__intro">{{ section.settings.intro }}</p>{% endif %}
    {% if section.settings.ends_at %}
      <div class="offer__time">
        {% store_element 'countdown', ends_at: section.settings.ends_at, caption: section.settings.caption %}
      </div>
    {% endif %}
    <div class="offer__actions">
      <a class="offer__button" href="{{ section.settings.button_link }}">{{ section.settings.button_label }}</a>
      {% if shop.whatsapp_url %}
        <a class="offer__button offer__button--line" href="{{ shop.whatsapp_url }}" target="_blank">{{ section.settings.chat_label }}</a>
      {% endif %}
    </div>
  </div>
</div>

{% stylesheet %}
.offer { padding: 24px 16px; }
.offer__box { display: grid; justify-items: center; gap: 16px; max-width: var(--sf-max-width, 1200px); margin-inline: auto; padding: 40px 20px; border-radius: var(--sf-radius, 12px); background: var(--sf-brand); color: var(--sf-brand-ink); text-align: center; }
.offer__title { margin: 0; font-family: var(--sf-font-heading); font-size: clamp(26px, 6vw, 42px); line-height: 1.35; }
.offer__intro { max-width: 46ch; margin: 0; line-height: 1.9; }
.offer__actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; }
.offer__button { padding: 14px 28px; border: 1px solid var(--sf-brand-ink); border-radius: var(--sf-radius, 12px); background: var(--sf-brand-ink); color: var(--sf-brand); font-weight: 700; text-decoration: none; }
.offer__button--line { background: transparent; color: inherit; }
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "عرض بعد تنازلي", "en": "Offer with countdown" },
  "settings": [
    { "type": "text", "id": "heading", "label": { "ar": "العنوان", "en": "Heading" }, "default": { "ar": "عرض لفترة محدودة", "en": "A limited-time offer" } },
    { "type": "textarea", "id": "intro", "label": { "ar": "تفاصيل العرض", "en": "Offer details" }, "default": { "ar": "اكتب هنا ما يشمله العرض.", "en": "Write what the offer includes here." } },
    { "type": "datetime", "id": "ends_at", "label": { "ar": "ينتهي العرض في", "en": "Offer ends at" }, "default": "2030-01-01T20:00:00+02:00" },
    { "type": "text", "id": "caption", "label": { "ar": "نص العداد", "en": "Countdown text" }, "default": { "ar": "ينتهي العرض بعد", "en": "The offer ends in" } },
    { "type": "text", "id": "button_label", "label": { "ar": "نص الزر", "en": "Button text" }, "default": { "ar": "تسوق العرض", "en": "Shop the offer" } },
    { "type": "url", "id": "button_link", "label": { "ar": "رابط الزر", "en": "Button link" }, "default": "/products" },
    { "type": "text", "id": "chat_label", "label": { "ar": "نص زر WhatsApp", "en": "WhatsApp button text" }, "default": { "ar": "اسألنا على WhatsApp", "en": "Ask us on WhatsApp" } }
  ]
}
{% endschema %}
```
