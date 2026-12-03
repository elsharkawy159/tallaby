---
title: عناصر المتجر
description: نماذج وفيديوهات وعد تنازلي وبحث وأجزاء جاهزة أخرى تضيفها بوسم Liquid واحد، وكل القيم التي تأخذها.
order: 15
group: المرجع
updated: 2026-12-03
sources:
  - packages/store-sections/src/code/store-elements.ts
  - packages/store-sections/src/code/draw-store-elements.tsx
  - packages/store-sections/src/code/code-output.ts
---

عناصر المتجر أجزاء جاهزة من طلبي تحتاج إلى أكثر من HTML: نموذج يُرسل، أو مشغل فيديو، أو عد تنازلي. أضفها بوسم `store_element`، فيرسم المتجر الجزء في هذا المكان.

```liquid
{% comment %} Each one between tags, never inside p, a, button or a heading {% endcomment %}
<div>{% store_element 'form', form: section.settings.contact_form, layout: 'stacked' %}</div>
<div>{% store_element 'video', url: section.settings.clip, title: section.settings.heading, poster: section.settings.cover, thumbnail: 'custom', controls: true, muted: true %}</div>
<div>{% store_element 'video_playlist', videos: section.blocks, list: 'end' %}</div>
<div>{% store_element 'countdown', ends_at: section.settings.ends_at, caption: section.settings.caption %}</div>
<div>{% store_element 'search', placeholder: section.settings.search_text, icon: 'start' %}</div>
<div>{% store_element 'account_button' %}</div>
<div>{% store_element 'language_switch' %}</div>
<div>{% store_element 'theme_switch' %}</div>
<div>{% store_element 'app_button', class: 'get-app' %}</div>
```

القيمة الأولى اسم العنصر بين علامتي تنصيص، وبعدها القيم الأخرى ولكل منها اسم.

## قيم يأخذها كل عنصر

| الاسم | القيمة | ماذا تفعل |
| --- | --- | --- |
| `class` | أسماء كلاسات، حتى 200 حرف | تُضاف إلى الوسم الخارجي للعنصر، ليصل إليه تنسيقك |
| `reveal` | `fade` أو `fade-up` أو `slide-start` أو `slide-end` أو `zoom-in` | طريقة ظهوره مع التمرير |

## form

نموذج من هذا المتجر، تنشئه من **النماذج**. يُرسل إلى المتجر مثل أي نموذج آخر.

| الاسم | القيمة |
| --- | --- |
| `form` | إعداد من النوع `form` |
| `layout` | `stacked` (تحت بعضها) أو `inline` (في سطر) |

```liquid
<div class="join">
  <h2 class="join__title">{{ section.settings.heading }}</h2>
  <div class="join__box">
    {% store_element 'form', form: section.settings.signup_form, layout: 'inline', class: 'join__form', reveal: 'fade-up' %}
  </div>
</div>

{% stylesheet %}
.join { padding: 48px 20px; background: var(--sf-shelf); text-align: center; }
.join__title { margin: 0 0 20px; font-family: var(--sf-font-heading); }
.join__box { max-width: 560px; margin-inline: auto; }
.join__form { width: 100%; }
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "النشرة البريدية", "en": "Newsletter" },
  "settings": [
    { "type": "text", "id": "heading", "label": { "ar": "العنوان", "en": "Heading" }, "default": { "ar": "اعرف الجديد أولًا", "en": "Be the first to know" } },
    { "type": "form", "id": "signup_form", "label": { "ar": "النموذج", "en": "Form" } }
  ]
}
{% endschema %}
```

## video

| الاسم | القيمة |
| --- | --- |
| `url` | رابط الفيديو من إعداد `video_url`: YouTube أو Vimeo أو TikTok أو Instagram أو Facebook أو ملف فيديو |
| `title` | اسم الفيديو لقارئ الشاشة، حتى 120 حرفًا |
| `poster` | صورة الغلاف من إعداد `image_picker` |
| `thumbnail` | `auto` (من الفيديو) أو `custom` (صورة `poster`) أو `none` |
| `background` | `true` يملأ المساحة دون صوت ويتكرر |
| `autoplay`، `muted`، `loop`، `controls` | `true` أو `false` |
| `start`، `end` | ثوانٍ، من 0 إلى 86,400 |

## video_playlist

عدة فيديوهات بمشغل واحد.

| الاسم | القيمة |
| --- | --- |
| `videos` | `section.blocks`. ولكل عنصر الإعدادات `url` و`title` و`duration` و`poster` |
| `list` | مكان القائمة: `end` أو `start` أو `below` |
| `controls` | `true` أو `false` |

يقرأ حتى 24 عنصرًا. ولا تظهر روابط ملفات الفيديو في القائمة، فاستخدم المواقع السابقة.

## countdown

| الاسم | القيمة |
| --- | --- |
| `ends_at` | إعداد من النوع `datetime` |
| `caption` | سطر معه، حتى 80 حرفًا |

بعد انتهاء الوقت لا يعرض شيئًا.

## search

بحث المنتجات في المتجر. مع `placeholder` يكون خانة كتابة، وبدونه أيقونة تفتح البحث.

| الاسم | القيمة |
| --- | --- |
| `placeholder` | النص داخل الخانة، حتى 120 حرفًا |
| `icon` | جهة الأيقونة: `start` أو `end` |

## عناصر ليس لها قيم خاصة

| العنصر | ما يعرضه |
| --- | --- |
| `account_button` | تسجيل الدخول، أو حساب المتسوق |
| `language_switch` | اللغة الأخرى. ولا يعرض شيئًا في متجر بلغة واحدة |
| `theme_switch` | التبديل بين الوضع الفاتح والداكن |
| `app_button` | زر تثبيت تطبيق المتجر |

وتأخذ `class` و`reveal` مثل غيرها.

## قواعد المكان

- ضع كل عنصر بين الوسوم، والأفضل في `div` خاص به.
- لا تضعه أبدًا داخل `p` أو `a` أو `button` أو `summary` أو عنوان أو جدول أو `svg`.
- اطبعه مرة واحدة. لا تضعه في خاصية، ولا تحفظه بـ `capture` لتطبعه لاحقًا.
- يقبل القسم حتى 20 عنصرًا. وترسم الصفحة كلها حتى 60، وتُحسب قائمة الفيديوهات بـ 10.
- ترسم بطاقة المنتج حتى عنصرين، وليس فيها قائمة فيديوهات.

القيمة الفارغة تُتجاهل. واسم العنصر الخطأ أو القيمة الثابتة الخطأ مشكلة عند الحفظ. أما القيمة الخطأ القادمة من إعداد فتُعد فارغة.

في المحررات يظهر النموذج أو الفيديو لكنه لا يعمل. جرّبه في معاينة المتجر.
