---
title: إعدادات القسم
description: كل أنواع إعدادات القسم وخياراتها والقيمة التي يستلمها Liquid، وكيف تعمل العناصر ومصادر القوائم.
order: 11
group: المرجع
updated: 2026-12-05
sources:
  - packages/store-sections/src/code/section-schema.ts
  - packages/store-sections/src/code/list-source.ts
  - packages/store-sections/src/code/render-code.server.tsx
  - packages/store-sections/src/elements/data.ts
---

الإعدادات هي خانات قسم الكود في طلبي التي يملؤها التاجر. كل إعداد كائن في قائمة `settings` داخل الـ schema، ويقرؤه Liquid من `section.settings.ID`، أو من `block.settings.ID` داخل العنصر.

## مفاتيح يقبلها كل إعداد

| المفتاح | مطلوب | القاعدة |
| --- | --- | --- |
| `type` | نعم | أحد الأنواع التالية |
| `id` | نعم | حرف إنجليزي صغير أولًا، ثم حروف صغيرة وأرقام و`_`، حتى 40 حرفًا. ولا يتكرر في القائمة نفسها |
| `label` | نعم | نص أو `{ "ar", "en" }`، حتى 200 حرف |
| `info` | لا | سطر مساعدة تحت الخانة، حتى 200 حرف |
| `default` | لا | القيمة الأولى في الأنواع التي تقبلها. ويجب أن تكون صحيحة للنوع |

`header` و`paragraph` مختلفان: يأخذان `content` ولا يحتاجان إلى `id`.

## النصوص

| النوع | الخانة | مفاتيح أخرى | ما يستلمه Liquid |
| --- | --- | --- | --- |
| `text` | سطر واحد، حتى 1,000 حرف | `placeholder` | نص محمي عند الطباعة |
| `textarea` | عدة أسطر، حتى 5,000 حرف | `placeholder` | نص محمي عند الطباعة. ليحتفظ بأسطره استخدم `white-space: pre-line` في CSS |
| `inline_richtext` | نص فيه خط عريض وروابط، حتى 2,000 حرف | `placeholder` | HTML منظّف يُطبع كـ HTML |
| `richtext` | فقرات وقوائم وروابط، حتى 20,000 حرف | `placeholder` | HTML منظّف يُطبع كـ HTML. اطبعه داخل `div` وليس `p` |

لأنواع النص الأربعة قيمة عربية وقيمة إنجليزية. `default` نص واحد للاثنتين أو `{ "ar", "en" }`. ويستلم Liquid قيمة لغة الزائر، أو القيمة الأخرى إذا كانت فارغة.

## الأرقام والاختيارات

| النوع | الخانة | مفاتيح أخرى | ما يستلمه Liquid |
| --- | --- | --- | --- |
| `number` | رقم | `min`، `max`، `step`، `placeholder` | رقم |
| `range` | شريط تمرير | `min` و`max` (مطلوبان)، `step`، `unit` (حتى 10 أحرف) | رقم داخل الحدود وعلى إحدى الدرجات |
| `checkbox` | تشغيل أو إيقاف | | `true` أو `false` |
| `select` | قائمة للاختيار | `options` (مطلوب): من 1 إلى 100 من `{ "value", "label" }` | `value` الاختيار |
| `radio` | الشيء نفسه على شكل أزرار | `options` (مطلوب) | `value` الاختيار |
| `text_alignment` | يسار أو وسط أو يمين | | `left` أو `center` أو `right` |

## الألوان

| النوع | الخانة | ما يقبله | ما يستلمه Liquid |
| --- | --- | --- | --- |
| `color` | لون | `#rgb` و`#rrggbb`، بشفافية أو بدونها، و`rgb()` و`hsl()` | اللون كنص |
| `color_background` | خلفية | الشيء نفسه، أو `linear-gradient` أو `radial-gradient` | نص لخاصية `background` في CSS |

## الصور والروابط

| النوع | الخانة | مفاتيح أخرى | ما يستلمه Liquid |
| --- | --- | --- | --- |
| `image_picker` | صورة من مكتبة الوسائط | لا يقبل `default` | [صورة](/code/objects)، أو لا شيء |
| `url` | رابط | `placeholder` | مسار صفحة أو عنوان `http(s)`. ويتبع المسار لغة الصفحة |
| `video_url` | رابط فيديو | `accept`، `placeholder` | الرابط كنص. أعطه لـ[عنصر المتجر](/code/store-elements) `video` |

`accept` قائمة من `youtube` و`vimeo` و`tiktok` و`instagram` و`facebook` و`file`. وبدونها تقبل الخانة YouTube وVimeo.

لا يقبل إعداد `url` روابط `mailto:` أو `tel:` أو `#part`. اكتبها في HTML، مثلًا بـ `shop.phone_url`.

## بيانات المتجر

| النوع | الخانة | مفاتيح أخرى | ما يستلمه Liquid |
| --- | --- | --- | --- |
| `product` | منتج واحد | لا يقبل `default` | [منتج](/code/objects)، أو لا شيء |
| `product_list` | منتجات تختارها أو مصدر | `limit` (من 1 إلى 24)، `default` | قائمة منتجات |
| `collection` | فئة واحدة | لا يقبل `default` | [فئة](/code/objects) مع 24 منتجًا منها على الأكثر، أو لا شيء |
| `collection_list` | فئات تختارها أو مصدر | `limit` (من 1 إلى 24)، `default` | قائمة فئات |
| `article_list` | مقالات من مصدر | `limit` (من 1 إلى 24)، `default` | قائمة مقالات |
| `form` | نموذج من **النماذج** | لا يقبل `default` | رقم النموذج لعنصر المتجر `form`، أو لا شيء إذا كان المتجر لا يعرضه |
| `datetime` | تاريخ ووقت | | نص مثل `2030-01-01T20:00:00+02:00` لعنصر المتجر `countdown` |

## العناوين والمساعدة

| النوع | المفاتيح | ما يراه التاجر |
| --- | --- | --- |
| `header` | `content`، `info` | عنوان بين الخانات |
| `paragraph` | `content` | نص مساعدة |

## مصادر القوائم

يحمل إعداد القائمة أشياء تختارها بنفسك أو **مصدرًا** (source). اجعل القيمة الافتراضية مصدرًا ليعرض القسم بيانات حقيقية لحظة إضافته.

```json
{
  "type": "product_list",
  "id": "items",
  "label": { "ar": "المنتجات", "en": "Products" },
  "limit": 12,
  "default": { "source": "best-sellers", "limit": 8 }
}
```

| الإعداد | `source` | مفاتيح أخرى |
| --- | --- | --- |
| `product_list` | `all`، `newest`، `featured`، `best-sellers`، `trending`، `discounted`، `category`، `related` | `sort`. ومع `category`: إما `category` (رقم الفئة) أو `category_index` (من 1 إلى 8، ترتيبها في المتجر) |
| `collection_list` | `all`، `top` (الفئات الرئيسية)، `children` (الفئات الموجودة مباشرة داخل فئة) | `parent` (رقم الفئة) مع `children` |
| `article_list` | `newest` | |

- `limit` هو العدد المعروض. وبدونه: 8 منتجات أو 8 فئات أو 3 مقالات. و`limit` الإعداد نفسه هو أقصى ما يطلبه التاجر.
- `offset` يتخطى الأوائل، حتى 10.
- `sort` يكون `newest` أو `price-asc` أو `price-desc` أو `rating`.
- `related` يعرض منتجات تشبه منتج الصفحة، فاستخدمه في صفحة المنتج.
- الفئات القادمة من مصدر ليس في داخلها `products`. استخدم إعداد `collection` إذا احتجت فئة مع منتجاتها.

## العناصر

العناصر أشياء متكررة لها إعداداتها، وتعمل فيها كل الأنواع السابقة.

```json
"blocks": [
  {
    "type": "item",
    "name": { "ar": "ميزة", "en": "Feature" },
    "settings": [
      { "type": "text", "id": "name", "label": "Name", "default": { "ar": "ميزة", "en": "Feature" } }
    ]
  }
],
"max_blocks": 6
```

إذا كانت لديك أنواع كثيرة فاستخدم `block.type` لترسم كل نوع:

```liquid
{% for block in section.blocks %}
  {% case block.type %}
    {% when 'item' %}<p {{ block.attributes }}>{{ block.settings.name }}</p>
    {% when 'photo' %}<div {{ block.attributes }}>{{ block.settings.photo | image_tag }}</div>
  {% endcase %}
{% endfor %}
```

## كل الأنواع في ملف واحد

```liquid
<div class="all" style="--accent: {{ section.settings.accent }}; background: {{ section.settings.backdrop }}; text-align: {{ section.settings.align }}">
  <h2>{{ section.settings.heading }}</h2>
  <p>{{ section.settings.intro }}</p>
  <p>{{ section.settings.note }}</p>
  <div>{{ section.settings.body }}</div>

  {% if section.settings.show_photo and section.settings.photo %}
    <img src="{{ section.settings.photo | image_url }}" alt="{{ section.settings.heading }}" width="{{ section.settings.photo_width }}" loading="lazy">
  {% endif %}

  <a class="all__link all__link--{{ section.settings.size }} all__link--{{ section.settings.shape }}" href="{{ section.settings.link }}">{{ section.settings.year }}</a>

  {% if section.settings.item %}<a href="{{ section.settings.item.url }}">{{ section.settings.item.title }}</a>{% endif %}
  {% for product in section.settings.items %}<a href="{{ product.url }}">{{ product.title }}</a>{% endfor %}
  {% if section.settings.group %}<a href="{{ section.settings.group.url }}">{{ section.settings.group.title }}</a>{% endif %}
  {% for collection in section.settings.groups %}<a href="{{ collection.url }}">{{ collection.title }}</a>{% endfor %}
  {% for article in section.settings.posts %}<a href="{{ article.url }}">{{ article.title }}</a>{% endfor %}

  {% store_element 'video', url: section.settings.clip, title: section.settings.heading %}
  {% store_element 'countdown', ends_at: section.settings.ends_at %}
  {% store_element 'form', form: section.settings.contact_form %}
</div>

{% stylesheet %}
.all { padding: 40px 20px; border-block-start: 4px solid var(--accent); }
.all__link { display: inline-block; padding: 10px 18px; background: var(--accent); color: #ffffff; }
.all__link--large { padding: 16px 28px; }
.all__link--round { border-radius: 999px; }
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "كل أنواع الإعدادات", "en": "Every setting type" },
  "settings": [
    { "type": "header", "content": { "ar": "النصوص", "en": "Texts" } },
    { "type": "paragraph", "content": { "ar": "اكتب النص بالعربية والإنجليزية.", "en": "Write the text in Arabic and English." } },
    { "type": "text", "id": "heading", "label": "Heading", "default": { "ar": "عنوان", "en": "Heading" } },
    { "type": "textarea", "id": "intro", "label": "Intro", "default": { "ar": "سطر تعريفي", "en": "An intro line" } },
    { "type": "inline_richtext", "id": "note", "label": "Note", "default": { "ar": "نص <strong>مهم</strong>", "en": "An <strong>important</strong> text" } },
    { "type": "richtext", "id": "body", "label": "Body", "default": { "ar": "<p>فقرة</p>", "en": "<p>A paragraph</p>" } },

    { "type": "header", "content": { "ar": "الشكل", "en": "Look" } },
    { "type": "number", "id": "year", "label": "Year", "default": 2026, "min": 2000, "max": 2100 },
    { "type": "range", "id": "photo_width", "label": "Photo width", "min": 200, "max": 800, "step": 50, "unit": "px", "default": 400 },
    { "type": "checkbox", "id": "show_photo", "label": "Show the photo", "default": true },
    { "type": "select", "id": "size", "label": "Button size", "options": [{ "value": "small", "label": "Small" }, { "value": "large", "label": "Large" }], "default": "small" },
    { "type": "radio", "id": "shape", "label": "Button shape", "options": [{ "value": "square", "label": "Square" }, { "value": "round", "label": "Round" }], "default": "round" },
    { "type": "text_alignment", "id": "align", "label": "Text alignment", "default": "center" },
    { "type": "color", "id": "accent", "label": "Accent colour", "default": "#145163" },
    { "type": "color_background", "id": "backdrop", "label": "Background", "default": "linear-gradient(180deg, #ffffff 0%, #f2f5f4 100%)" },

    { "type": "header", "content": { "ar": "الصور والروابط", "en": "Media and links" } },
    { "type": "image_picker", "id": "photo", "label": "Photo" },
    { "type": "url", "id": "link", "label": "Link", "default": "/products" },
    { "type": "video_url", "id": "clip", "label": "Video", "accept": ["youtube", "vimeo"] },

    { "type": "header", "content": { "ar": "بيانات المتجر", "en": "Store data" } },
    { "type": "product", "id": "item", "label": "Product" },
    { "type": "product_list", "id": "items", "label": "Products", "limit": 8, "default": { "source": "best-sellers", "limit": 4 } },
    { "type": "collection", "id": "group", "label": "Category" },
    { "type": "collection_list", "id": "groups", "label": "Categories", "default": { "source": "top", "limit": 6 } },
    { "type": "article_list", "id": "posts", "label": "Blog posts", "default": { "source": "newest", "limit": 3 } },
    { "type": "form", "id": "contact_form", "label": "Form" },
    { "type": "datetime", "id": "ends_at", "label": "Offer ends at", "default": "2030-01-01T20:00:00+02:00" }
  ]
}
{% endschema %}
```

## كم يحمّل القسم الواحد

- 48 منتجًا تختارها، و6 فئات مع منتجاتها.
- 8 مصادر منتجات مختلفة. إعدادان بالمصدر نفسه يُحسبان مرة واحدة.
