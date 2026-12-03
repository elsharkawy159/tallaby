---
title: ملف القسم
description: صيغة ملف القسم. كود Liquid وHTML، وجزء واحد للتنسيق، وschema واحد، وما يفعله كل مفتاح فيه.
order: 10
group: المرجع
updated: 2026-12-03
sources:
  - packages/store-sections/src/code/section-file.ts
  - packages/store-sections/src/code/section-schema.ts
  - packages/store-sections/src/agent/section-ops.ts
---

قسم الكود في طلبي ملف نصي واحد: القالب، ثم التنسيق، ثم الـ schema. القالب وحده مطلوب.

```liquid
<div class="promo">
  <h2 class="promo__title">{{ section.settings.heading }}</h2>
  <ul class="promo__list">
    {% for block in section.blocks %}
      <li {{ block.attributes }}>{{ block.settings.line }}</li>
    {% endfor %}
  </ul>
</div>

{% stylesheet %}
.promo { padding: 40px 20px; background: var(--sf-shelf); color: var(--sf-ink); }
.promo__title { margin: 0 0 12px; font-family: var(--sf-font-heading); }
.promo__list { margin: 0; padding-inline-start: 20px; line-height: 2; }
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "لماذا متجرنا", "en": "Why our store" },
  "settings": [
    { "type": "text", "id": "heading", "label": { "ar": "العنوان", "en": "Heading" }, "default": { "ar": "لماذا متجرنا؟", "en": "Why our store?" } }
  ],
  "blocks": [
    {
      "type": "item",
      "name": { "ar": "سطر", "en": "Line" },
      "settings": [
        { "type": "text", "id": "line", "label": { "ar": "النص", "en": "Text" }, "default": { "ar": "اكتب ميزة هنا", "en": "Write a benefit here" } }
      ]
    }
  ],
  "max_blocks": 8,
  "presets": [
    {
      "name": { "ar": "ثلاثة أسطر", "en": "Three lines" },
      "blocks": [{ "type": "item" }, { "type": "item" }, { "type": "item" }]
    }
  ]
}
{% endschema %}
```

## الأجزاء الثلاثة

| الجزء | كم مرة | ما يوضع فيه | الحجم |
| --- | --- | --- | --- |
| القالب | 1 | HTML وLiquid | 64 كيلوبايت |
| `{% stylesheet %}` … `{% endstylesheet %}` | 0 أو 1 | CSS | 32 كيلوبايت |
| `{% schema %}` … `{% endschema %}` | 0 أو 1 | JSON | ليس له حد خاص |
| الملف كله | 1 | الأجزاء الثلاثة | 100 كيلوبايت، وإلا فلن يستطيع المحرر فحصه ومعاينته |

- ضع الجزأين في المستوى الأعلى من الملف، وليس داخل `if` أو `for`.
- وجود جزء تنسيق ثانٍ أو schema ثانٍ مشكلة، ويُحتفظ بالأول فقط.
- لا يعمل Liquid داخل التنسيق أو الـ schema. لتستخدم إعدادًا في CSS مرّره كمتغير. راجع [CSS وشكل المتجر](/code/css-and-design-tokens).
- `{% javascript %}` غير مسموح.

## مفاتيح الـ schema

| المفتاح | النوع | ماذا يفعل |
| --- | --- | --- |
| `name` | نص أو `{ "ar", "en" }` | اسم القسم في المحررات، حتى 200 حرف |
| `settings` | قائمة | خانات القسم، حتى 40. راجع [الإعدادات](/code/settings) |
| `blocks` | قائمة | أنواع العناصر المتكررة، حتى 10 |
| `max_blocks` | رقم | أقصى عدد من العناصر يضيفه التاجر، من 1 إلى 50. وبدونه 50 |
| `presets` | قائمة | مجموعات بداية لها أسماء من `settings` و`blocks`، حتى 5 |
| `default` | كائن | مجموعة بداية واحدة من `settings` و`blocks` |
| `tag` | `section` أو `div` أو `article` أو `aside` أو `header` أو `footer` | يُقبل ويُحفظ، ولا أثر له اليوم |
| `class` | أسماء كلاسات | يُقبل ويُحفظ، ولا أثر له اليوم |

أي مفتاح آخر مشكلة، فلا يمر خطأ كتابة دون أن تعرفه.

> [!NOTE]
> يُحفظ `presets` و`default` في الملف، لكن لصق الملف في محرر لا يضيف عناصرهما. يضيف التاجر العناصر من خانات القسم. لتبدأ بثلاثة عناصر استخدم الحيلة المذكورة في [محرر الكود](/code/code-editor): سمِّ نوع العنصر `item`.

## العناصر

لنوع العنصر `type` و`name` و`settings` خاصة به، حتى 20 إعدادًا.

- يتبع `type` قاعدة رقم الإعداد نفسها: حرف إنجليزي صغير أولًا، ثم حروف صغيرة وأرقام و`_`، حتى 40 حرفًا.
- العناصر مستوى واحد. لا يمكن أن يحتوي عنصر على عناصر أخرى.
- يضيفها التاجر ويحذفها ويرتبها، ويعطيها `section.blocks` بهذا الترتيب.

## الأسماء بلغتين

يمكن أن يكون `name` و`label` و`info` و`placeholder` وأسماء الاختيارات و`content` في `header` و`paragraph` نصًا واحدًا أو `{ "ar": "…", "en": "…" }`. ومع اللغتين يرى التاجر لغة لوحة التحكم. اكتب المفتاحين معًا إذا استخدمت صيغة الكائن.

## ماذا يحدث للقيم المحفوظة

تُحفظ قيم التاجر بعيدًا عن الملف. وعندما تحفظ ملفًا معدّلًا:

- تبقى القيمة إذا ظل إعدادها موجودًا بالرقم نفسه ويقبلها.
- القيمة التي لم تعد مناسبة ترجع إلى القيمة الافتراضية.
- تُحذف قيم الإعدادات المحذوفة وعناصر الأنواع المحذوفة.

إذا غيّرت رقم إعداد ضاعت قيمته القديمة، فاحتفظ بالأرقام التي ملأها التاجر.
