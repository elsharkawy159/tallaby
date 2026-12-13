---
title: CSS وشكل المتجر
description: كيف يبقى تنسيق القسم داخله، ومتغيرات ألوان المتجر وخطوطه وزواياه، وقواعد العربية والإنجليزية والهاتف.
order: 17
group: المرجع
updated: 2026-12-13
sources:
  - packages/store-sections/src/code/scope-css.ts
  - packages/store-sections/src/core/theme.ts
  - packages/store-sections/src/agent/prompt.lib.ts
---

في قسم الكود في طلبي تكتب CSS عاديًا في جزء `{% stylesheet %}`. لا يصل إلا إلى هذا القسم، فأسماء الكلاسات القصيرة آمنة.

```liquid
<div class="note" style="--note-accent: {{ section.settings.accent_color }}">
  <h2 class="note__title">{{ section.settings.heading }}</h2>
  <p class="note__text">{{ section.settings.details }}</p>
</div>

{% stylesheet %}
.note {
  max-width: var(--sf-max-width, 1200px);
  margin-inline: auto;
  padding: 32px 20px;
  border-inline-start: 4px solid var(--note-accent);
  border-radius: var(--sf-radius, 12px);
  background: var(--sf-shelf);
  color: var(--sf-ink);
  text-align: start;
}
.note__title { margin: 0 0 8px; font-family: var(--sf-font-heading); font-size: 22px; }
.note__text { margin: 0; color: var(--sf-muted); line-height: 1.9; }

@media (min-width: 768px) {
  .note { padding: 48px; }
  .note__title { font-size: 30px; }
}
@media (prefers-reduced-motion: no-preference) {
  .note { animation: note-in 0.5s ease both; }
}
@keyframes note-in {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: none; }
}
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "ملاحظة", "en": "Note" },
  "settings": [
    { "type": "text", "id": "heading", "label": { "ar": "العنوان", "en": "Heading" }, "default": { "ar": "معلومة تهمك", "en": "Good to know" } },
    { "type": "textarea", "id": "details", "label": { "ar": "النص", "en": "Text" }, "default": { "ar": "اكتب الملاحظة هنا.", "en": "Write the note here." } },
    { "type": "color", "id": "accent_color", "label": { "ar": "لون الخط الجانبي", "en": "Side line colour" }, "default": "#fdad28" }
  ]
}
{% endschema %}
```

## يبقى CSS داخل قسمه

- تصبح `.note` هي `.note` داخل هذا القسم فقط. ولا يتأثر الكلاس نفسه في قسم آخر.
- `:root` و`html` و`body` و`:host` تعني القسم نفسه.
- أسماء `@keyframes` خاصة بالقسم أيضًا، فيمكن أن يكون في قسمين `fade`.
- تبدأ الأقسام دون مسافات داخلية. أعطِ قسمك مسافته.

## متغيرات المتجر

استخدمها بدل الألوان الثابتة، ليتبع القسم [الهوية والألوان](/design/design-system).

| المتغير | ما هو |
| --- | --- |
| `--sf-brand` | لون العلامة التجارية للأزرار والروابط |
| `--sf-brand-ink` | النص فوق لون العلامة التجارية |
| `--sf-ink` | النص الأساسي |
| `--sf-muted` | النص الثانوي |
| `--sf-paper` | خلفية الصفحة |
| `--sf-shelf` | خلفية هادئة للوحات |
| `--sf-surface` | خلفية البطاقات. أعطها قيمة بديلة: `var(--sf-surface, #fff)` |
| `--sf-line` | الحدود |
| `--sf-sun` | لون التمييز |
| `--sf-font-heading` | خط العناوين |
| `--sf-font-body` | خط النصوص. والنصوص تستخدمه من الأصل |
| `--sf-radius` | استدارة الزوايا |
| `--sf-max-width` | عرض المحتوى |
| `--sf-section-y` | المسافة فوق الأقسام وتحتها |

قد لا يحدد الثيم الاستدارة والعرض والمسافات، فأعطها قيمة بديلة مثل `var(--sf-radius, 12px)`. وإذا كان في المتجر زر الوضع الفاتح والداكن تتغير المتغيرات وحدها. أما الألوان الثابتة فلا.

## استخدم إعدادًا في CSS

لا يعمل Liquid داخل جزء التنسيق. ضع القيمة في متغير على الوسم الخارجي، ثم اقرأها في CSS، كما في `--note-accent` أعلاه.

## العربية والإنجليزية

يعرض المتجر القسم نفسه من اليمين إلى اليسار ومن اليسار إلى اليمين. سمِّ الجهات بالبداية والنهاية:

| بدلًا من | اكتب |
| --- | --- |
| `margin-left`، `margin-right` | `margin-inline-start`، `margin-inline-end` |
| `padding-left`، `padding-right` | `padding-inline-start`، `padding-inline-end` |
| `left`، `right` | `inset-inline-start`، `inset-inline-end` |
| `border-left` | `border-inline-start` |
| `text-align: left` | `text-align: start` |

تُقرأ أرقام الهواتف والأكواد من اليسار إلى اليمين في اللغتين، فضعها داخل `<bdi dir="ltr">`.

## الهاتف أولًا

- اكتب القواعد الأساسية للهاتف، ثم أضف `@media (min-width: 768px)` وما هو أوسع.
- لا يجوز أن يكون شيء أعرض من 360 بكسل. استخدم `minmax(0, 1fr)` في الشبكات، و`flex-wrap`، و`overflow-x: auto` مع الجداول العريضة.
- تحتاج الأزرار إلى ارتفاع 44 بكسل تقريبًا ليسهل الضغط عليها.

## ما لا نحتفظ به

| في CSS | ماذا يحدث |
| --- | --- |
| `@import`، `@font-face`، `@layer`، `@container`، `@property`، `@page`، `@namespace`، `@charset` | مشكلة عند الحفظ. أما `@media` و`@supports` و`@keyframes` فمسموحة |
| `&` والقواعد داخل القواعد | تُحذف |
| `:has()`، `:host()`، `::part`، `::slotted` | يُحذف هذا المحدِّد |
| `body + div` وغيرها من المحدِّدات التي تصل إلى الخارج | تُحذف |
| `url()` ليس `https` ولا مسارًا | يُحذف هذا السطر |
| شرطة مائلة عكسية في قيمة أو شرط | يُحذف هذا السطر، فاكتب الرموز مثل «→» كما هي |

الخطوط هي خطوط المتجر. اخترها من الهوية والألوان، وليس من الكود.
