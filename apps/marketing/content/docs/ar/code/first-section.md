---
title: ابنِ أول قسم لك
description: درس قصير تبني فيه قسم «كيف تطلب؟» بإعدادات وخطوات متكررة وزر وتصميم يناسب الهاتف.
order: 4
group: أدلة
updated: 2026-12-30
sources:
  - packages/store-editor/src/code/code-file.lib.ts
  - packages/store-sections/src/code/section-file.ts
  - packages/store-sections/src/code/section-schema.ts
---

في هذه الصفحة تبني بالكود قسمًا حقيقيًا في طلبي اسمه «كيف تطلب؟» في أربع خطوات. وفي النهاية يستطيع التاجر تغيير كل كلمة فيه دون فتح الكود.

## قبل أن تبدأ

1. افتح **المتجر الإلكتروني › نظرة عامة**، واضغط السهم بجانب **تعديل الموقع**، ثم **تعديل الكود**.
2. اضغط **قسم كود جديد** أعلى الملفات واختر **قسم جديد في الصفحة الرئيسية**.
3. احذف كل ما في الملف الجديد.

## الخطوة 1: ملف يعرض شيئًا

الصق هذا واضغط **حفظ**.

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

في الملف ثلاثة أجزاء. كود HTML هو ما يراه الزائر. وجزء `{% stylesheet %}` هو CSS هذا القسم وحده. وجزء `{% schema %}` كود JSON فيه اسم القسم وإعداداته.

## الخطوة 2: اترك التاجر يغيّر النص

النص المكتوب داخل HTML لا يتغير إلا من الكود. انقله إلى الإعدادات.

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

- لكل إعداد نوع `type` ورقم `id` واسم `label`. يرى التاجر الاسم، ويستخدم الكود الرقم.
- لإعدادات النص قيمة عربية وقيمة إنجليزية، ويعطيك Liquid قيمة لغة الزائر.
- `!= blank` يخفي السطر إذا أفرغه التاجر.

## الخطوة 3: أضف خطوات متكررة

الخطوات والأسئلة والمميزات أشياء متكررة، واسمها في القسم **عناصر** (blocks). يضيفها التاجر ويحذفها ويرتبها.

أضف هذا إلى الـ schema بعد `settings`:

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

ثم كرّر العناصر داخل HTML تحت السطر التعريفي:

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

`{{ block.attributes }}` يتيح للمحرر تحديد العنصر عندما يضغط التاجر عليه. ضعه على الوسم الخارجي لكل عنصر.

> [!NOTE]
> يبدأ القسم الجديد بثلاثة عناصر من النوع `item`. اسم النوع في ملفك هو نفسه، فتبقى الثلاثة وتأخذ نصوصك الافتراضية.

## الخطوة 4: زر وشكل المتجر نفسه

هذا هو الملف النهائي. يضيف زرًا، ويستخدم ألوان المتجر وخطوطه، ويغيّر الترتيب على الشاشات الأوسع.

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

الجديد هنا:

- `var(--sf-brand)` وبقية المتغيرات تتبع [الهوية والألوان](/design/design-system). إذا غيّر التاجر لون العلامة التجارية تغيّر القسم معه.
- `text-align: start` يعمل في العربية والإنجليزية. أما `left` فيكون خطأ في إحداهما.

## املأه وانشره

1. في **Drag & Drop** حدّد القسم واكتب الخطوات الثلاث: اختر المنتج، اكتب عنوانك، استلم طلبك.
2. راجعه على مقاس الهاتف وباللغتين.
3. اضغط **نشر**.

## ماذا تقرأ بعد ذلك

- [الإعدادات](/code/settings): كل خانة يمكنك أن تعطيها للتاجر.
