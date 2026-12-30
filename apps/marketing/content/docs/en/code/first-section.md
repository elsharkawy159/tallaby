---
title: Build your first section
description: A short tutorial. Build a "How to order" section with settings, repeated steps, a button and a design that fits phones.
order: 4
group: Guides
updated: 2026-12-30
sources:
  - packages/store-editor/src/code/code-file.lib.ts
  - packages/store-sections/src/code/section-file.ts
  - packages/store-sections/src/code/section-schema.ts
---

On this page you build a real Tallaby section with code, "How to order", in four steps. At the end the seller can change every word of it without opening the code.

## Before you start

1. Open **Online store › Overview**, press the arrow beside **Edit website**, then **Edit code**.
2. Press **Blank code section** above the files and choose **New section in Home page**.
3. Delete everything in the new file.

## Step 1: a file that shows something

Paste this and press **Save**.

```liquid
<div class="steps">
  <h2 class="steps__title">كيف تطلب؟</h2>
</div>

{% stylesheet %}
.steps { max-width: 1200px; margin-inline: auto; padding: 48px 20px; }
.steps__title { margin: 0; font-size: 28px; text-align: center; }
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "خطوات الطلب", "en": "How to order" },
  "settings": []
}
{% endschema %}
```

The file has three parts. The HTML is what visitors see. The `{% stylesheet %}` block is the CSS of this section only. The `{% schema %}` block is JSON with the section's name and its settings.

## Step 2: let the seller change the text

Text written in the HTML can only be changed in the code. Move it to settings instead.

```liquid
<div class="steps">
  <h2 class="steps__title">{{ section.settings.heading }}</h2>
  {% if section.settings.intro != blank %}
    <p class="steps__intro">{{ section.settings.intro }}</p>
  {% endif %}
</div>

{% stylesheet %}
.steps { max-width: 1200px; margin-inline: auto; padding: 48px 20px; text-align: center; }
.steps__title { margin: 0; font-size: 28px; }
.steps__intro { margin: 12px 0 0; }
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "خطوات الطلب", "en": "How to order" },
  "settings": [
    { "type": "text", "id": "heading", "label": { "ar": "العنوان", "en": "Heading" }, "default": { "ar": "كيف تطلب؟", "en": "How to order" } },
    { "type": "textarea", "id": "intro", "label": { "ar": "السطر التعريفي", "en": "Intro" }, "default": { "ar": "ثلاث خطوات فقط.", "en": "Only three steps." } }
  ]
}
{% endschema %}
```

- Each setting has a `type`, an `id` and a `label`. The seller sees the label, and your code uses the id.
- Text settings have an Arabic and an English value. Liquid gives you the one for the visitor's language.
- `!= blank` hides the line when the seller empties it.

## Step 3: add repeated steps

Steps, questions and features are repeated items. In a section they are **blocks**. The seller adds, removes and reorders them.

Add this to the schema, after `settings`:

```json
"blocks": [
  {
    "type": "item",
    "name": { "ar": "خطوة", "en": "Step" },
    "settings": [
      { "type": "text", "id": "name", "label": { "ar": "اسم الخطوة", "en": "Step name" }, "default": { "ar": "اختر المنتج", "en": "Pick a product" } },
      { "type": "textarea", "id": "details", "label": { "ar": "الشرح", "en": "Details" }, "default": { "ar": "أضفه إلى السلة.", "en": "Add it to the cart." } }
    ]
  }
],
"max_blocks": 4
```

Then loop over the blocks in the HTML, under the intro line:

```liquid
{% if section.blocks.size > 0 %}
  <ol class="steps__list">
    {% for block in section.blocks %}
      <li class="steps__item" {{ block.attributes }}>
        <span class="steps__number">{{ forloop.index }}</span>
        <h3 class="steps__name">{{ block.settings.name }}</h3>
        <p class="steps__text">{{ block.settings.details }}</p>
      </li>
    {% endfor %}
  </ol>
{% endif %}
```

`{{ block.attributes }}` lets the editor select that block when the seller presses it. Put it on each block's outer tag.

> [!NOTE]
> A new section starts with three blocks of the type `item`. Your type has the same name, so those three stay and take your default texts.

## Step 4: a button and the store's own look

This is the finished file. It adds a button, uses the store's colours and fonts, and changes the layout on wider screens.

```liquid
<div class="steps">
  <h2 class="steps__title">{{ section.settings.heading }}</h2>
  {% if section.settings.intro != blank %}
    <p class="steps__intro">{{ section.settings.intro }}</p>
  {% endif %}

  {% if section.blocks.size > 0 %}
    <ol class="steps__list">
      {% for block in section.blocks %}
        <li class="steps__item" {{ block.attributes }}>
          <span class="steps__number">{{ forloop.index }}</span>
          <h3 class="steps__name">{{ block.settings.name }}</h3>
          <p class="steps__text">{{ block.settings.details }}</p>
        </li>
      {% endfor %}
    </ol>
  {% endif %}

  {% if section.settings.button_label != blank and section.settings.button_link != blank %}
    <a class="steps__button" href="{{ section.settings.button_link }}">{{ section.settings.button_label }}</a>
  {% endif %}
</div>

{% stylesheet %}
/* Phones first */
.steps { max-width: var(--sf-max-width, 1200px); margin-inline: auto; padding: 48px 20px; color: var(--sf-ink); text-align: center; }
.steps__title { margin: 0; font-family: var(--sf-font-heading); font-size: 28px; line-height: 1.4; }
.steps__intro { max-width: 52ch; margin: 12px auto 0; color: var(--sf-muted); line-height: 1.8; }
.steps__list { display: grid; gap: 16px; margin: 28px 0 0; padding: 0; list-style: none; }
.steps__item { padding: 24px 20px; border: 1px solid var(--sf-line); border-radius: var(--sf-radius, 12px); background: var(--sf-shelf); text-align: start; }
.steps__number { display: inline-grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: var(--sf-brand); color: var(--sf-brand-ink); font-weight: 700; }
.steps__name { margin: 14px 0 6px; font-size: 18px; }
.steps__text { margin: 0; color: var(--sf-muted); line-height: 1.8; }
.steps__button { display: inline-block; margin-top: 28px; padding: 14px 28px; border-radius: var(--sf-radius, 12px); background: var(--sf-brand); color: var(--sf-brand-ink); font-weight: 700; text-decoration: none; }
.steps__button:hover { opacity: 0.9; }

/* Tablets and computers */
@media (min-width: 768px) {
  .steps { padding: var(--sf-section-y, 72px) 32px; }
  .steps__title { font-size: 36px; }
  .steps__list { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
}
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "خطوات الطلب", "en": "How to order" },
  "settings": [
    { "type": "text", "id": "heading", "label": { "ar": "العنوان", "en": "Heading" }, "default": { "ar": "كيف تطلب؟", "en": "How to order" } },
    { "type": "textarea", "id": "intro", "label": { "ar": "السطر التعريفي", "en": "Intro" }, "default": { "ar": "ثلاث خطوات فقط.", "en": "Only three steps." } },
    { "type": "header", "content": { "ar": "الزر", "en": "Button" } },
    { "type": "text", "id": "button_label", "label": { "ar": "نص الزر", "en": "Button text" }, "default": { "ar": "تصفح المنتجات", "en": "Browse products" } },
    { "type": "url", "id": "button_link", "label": { "ar": "رابط الزر", "en": "Button link" }, "default": "/products" }
  ],
  "blocks": [
    {
      "type": "item",
      "name": { "ar": "خطوة", "en": "Step" },
      "settings": [
        { "type": "text", "id": "name", "label": { "ar": "اسم الخطوة", "en": "Step name" }, "default": { "ar": "اختر المنتج", "en": "Pick a product" } },
        { "type": "textarea", "id": "details", "label": { "ar": "الشرح", "en": "Details" }, "default": { "ar": "أضفه إلى السلة.", "en": "Add it to the cart." } }
      ]
    }
  ],
  "max_blocks": 4
}
{% endschema %}
```

What is new here:

- `var(--sf-brand)` and the other variables follow the store's [Brand & style](/design/design-system). When the seller changes the brand colour, the section follows.
- `text-align: start` works in Arabic and English. `left` would be wrong in one of them.

## Fill it and publish

1. In **Drag & Drop**, select the section and write the three steps: pick a product, write your address, receive your order.
2. Check it on a phone and in both languages.
3. Press **Publish**.

## What to read next

- [Settings](/code/settings): every field you can give the seller.
