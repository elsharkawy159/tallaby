---
title: Section settings
description: Every setting type of a section, its options, the value Liquid receives, and how blocks and list sources work.
order: 11
group: Reference
updated: 2026-12-05
sources:
  - packages/store-sections/src/code/section-schema.ts
  - packages/store-sections/src/code/list-source.ts
  - packages/store-sections/src/code/render-code.server.tsx
  - packages/store-sections/src/elements/data.ts
---

Settings are the fields of a Tallaby code section that the seller fills in. Each one is an object in the schema's `settings` list, and Liquid reads it as `section.settings.ID`, or `block.settings.ID` inside a block.

## Keys every setting takes

| Key | Required | Rule |
| --- | --- | --- |
| `type` | Yes | One of the types below |
| `id` | Yes | A lowercase letter first, then lowercase letters, digits and `_`, up to 40 characters. Not used twice in the same list |
| `label` | Yes | Text, or `{ "ar", "en" }`, up to 200 characters |
| `info` | No | A help line under the field, up to 200 characters |
| `default` | No | The first value, where the type allows one. It must be valid for the type |

`header` and `paragraph` are different: they take `content` and need no id.

## Text

| Type | Field | Other keys | What Liquid receives |
| --- | --- | --- | --- |
| `text` | One line, up to 1,000 characters | `placeholder` | Text, escaped when printed |
| `textarea` | Several lines, up to 5,000 characters | `placeholder` | Text, escaped when printed. To keep its line breaks, use `white-space: pre-line` in the CSS |
| `inline_richtext` | Text with bold and links, up to 2,000 characters | `placeholder` | Cleaned HTML, printed as HTML |
| `richtext` | Paragraphs, lists and links, up to 20,000 characters | `placeholder` | Cleaned HTML, printed as HTML. Print it inside a `div`, not a `p` |

The four text types hold an Arabic and an English value. `default` is one text for both, or `{ "ar", "en" }`. Liquid receives the value in the visitor's language, or the other one when it is empty.

## Numbers and choices

| Type | Field | Other keys | What Liquid receives |
| --- | --- | --- | --- |
| `number` | A number | `min`, `max`, `step`, `placeholder` | Number |
| `range` | A slider | `min` and `max` (required), `step`, `unit` (up to 10 characters) | Number, kept inside the range and on a step |
| `checkbox` | On or off | | `true` or `false` |
| `select` | A list to choose from | `options` (required): 1 to 100 of `{ "value", "label" }` | The `value` of the choice |
| `radio` | The same as buttons | `options` (required) | The `value` of the choice |
| `text_alignment` | Left, centre or right | | `left`, `center` or `right` |

## Colours

| Type | Field | What it accepts | What Liquid receives |
| --- | --- | --- | --- |
| `color` | A colour | `#rgb`, `#rrggbb`, with or without transparency, `rgb()` and `hsl()` | The colour as text |
| `color_background` | A background | The same, or a `linear-gradient` or `radial-gradient` | Text for the CSS `background` |

## Media and links

| Type | Field | Other keys | What Liquid receives |
| --- | --- | --- | --- |
| `image_picker` | A photo from the media library | No `default` | An [image](/code/objects), or nothing |
| `url` | A link | `placeholder` | A page path or an `http(s)` address. A path follows the page's language |
| `video_url` | A video's link | `accept`, `placeholder` | The link as text. Give it to the `video` [store element](/code/store-elements) |

`accept` is a list of `youtube`, `vimeo`, `tiktok`, `instagram`, `facebook` and `file`. Without it, the field takes YouTube and Vimeo.

A `url` setting doesn't take `mailto:`, `tel:` or `#part`. Write those in the HTML, for example with `shop.phone_url`.

## Store data

| Type | Field | Other keys | What Liquid receives |
| --- | --- | --- | --- |
| `product` | One product | No `default` | A [product](/code/objects), or nothing |
| `product_list` | Picked products, or a source | `limit` (1 to 24), `default` | A list of products |
| `collection` | One category | No `default` | A [collection](/code/objects) with up to 24 of its products, or nothing |
| `collection_list` | Picked categories, or a source | `limit` (1 to 24), `default` | A list of collections |
| `article_list` | Blog posts from a source | `limit` (1 to 24), `default` | A list of articles |
| `form` | A form from **Forms** | No `default` | The form's id for the `form` store element, or nothing when the store doesn't show it |
| `datetime` | A date and time | | Text such as `2030-01-01T20:00:00+02:00`, for the `countdown` store element |

## Headings and help

| Type | Keys | What the seller sees |
| --- | --- | --- |
| `header` | `content`, `info` | A heading between the fields |
| `paragraph` | `content` | A help text |

## List sources

A list setting holds either picked items or a **source**. Give it a source as its default and the section shows real data the moment it is added.

```json
{
  "type": "product_list",
  "id": "items",
  "label": { "ar": "المنتجات", "en": "Products" },
  "limit": 12,
  "default": { "source": "best-sellers", "limit": 8 }
}
```

| Setting | `source` | Other keys |
| --- | --- | --- |
| `product_list` | `all`, `newest`, `featured`, `best-sellers`, `trending`, `discounted`, `category`, `related` | `sort`, and for `category`: `category` (an id) or `category_index` (1 to 8, its place in the store) |
| `collection_list` | `all`, `top` (main categories), `children` (the ones directly inside a category) | `parent` (an id) for `children` |
| `article_list` | `newest` | |

- `limit` is how many to show. Without it: 8 products, 8 categories or 3 posts. The setting's own `limit` is the most the seller can ask for.
- `offset` skips the first ones, up to 10.
- `sort` is `newest`, `price-asc`, `price-desc` or `rating`.
- `related` shows products like the one on the page, so use it on the product page.
- Categories that come from a source have no `products` in them. Use a `collection` setting when you need a category with its products.

## Blocks

Blocks are repeated items with their own settings. All the types above work in them too.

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

With several block types, use `block.type` to draw each one:

```liquid
{% for block in section.blocks %}
  {% case block.type %}
    {% when 'item' %}<p {{ block.attributes }}>{{ block.settings.name }}</p>
    {% when 'photo' %}<div {{ block.attributes }}>{{ block.settings.photo | image_tag }}</div>
  {% endcase %}
{% endfor %}
```

## Every type in one file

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

## How much one section can load

- 48 picked products and 6 categories with their products.
- 8 different product sources. Two settings with the same source count once.
