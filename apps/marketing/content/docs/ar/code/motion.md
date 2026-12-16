---
title: الحركة
description: اجعل أجزاء قسم الكود تظهر عند التمرير أو تتحرك مع الصفحة أو تمتلئ، بخصائص وCSS فقط ودون JavaScript.
order: 16.5
group: المرجع
updated: 2026-12-16
sources:
  - packages/store-sections/src/code/code-actions.ts
  - packages/store-sections/src/code/sanitize-code.ts
  - packages/store-sections/src/elements/motion.ts
  - packages/motion/src/tokens.ts
  - packages/store-sections/src/render/motion-runtime.client.tsx
  - packages/store-sections/src/render/scroll-engine.client.ts
---

أضف خاصية، والمتجر يحرّك الجزء عنك. لا يحتاج قسم الكود إلى JavaScript ولا إلى مكتبة حركة.

```liquid
<section class="story" data-tl-motion="2" data-sf-track>
  <h2 data-reveal="blur-in">{{ section.settings.heading }}</h2>
  <div class="story__photo" data-sf-frame>
    <img src="{{ section.settings.image | image_url: width: 1200 }}" alt="{{ section.settings.heading }}" data-sf-scroll="parallax">
  </div>
  <p data-reveal="fade-up">{{ section.settings.text }}</p>
</section>
```

## حركة أنعم

اكتب `data-tl-motion="2"` على الوسم الخارجي للقسم. عندها يظهر كل جزء فيه بتوقيت أنعم، ويبدأ قبل ذلك بقليل، وتظهر الأجزاء التي تدخل معًا واحدًا بعد الآخر. القيمة الوحيدة التي تبقى هي `2`.

## الظهور عند التمرير

تجعل `data-reveal` الجزء يظهر أول مرة يصل فيها إلى الشاشة. تعمل مرة واحدة فقط.

| القيمة | ماذا تفعل |
| --- | --- |
| `fade-up` | يظهر ويرتفع قليلًا |
| `fade` | يظهر تدريجيًا |
| `zoom-in` | تستقر الصورة بعد تكبير خفيف |
| `slide-start` و`slide-end` | يدخل من جهة البداية أو النهاية، وتنعكس الجهة في الصفحات العربية |
| `wipe-start` و`wipe-end` و`wipe-up` | تنكشف الصورة من أحد أطرافها |
| `blur-in` | يظهر من ضبابية قصيرة |
| `scale-in` | تكبر البطاقة حتى مكانها |
| `mask-circle` | تنكشف الصورة من وسطها |
| `curtain` | تنكشف الصورة من أعلى إلى أسفل |
| `words` | ترتفع الكلمات واحدة بعد الأخرى (انظر أدناه) |

لا تضع أي ظهور في أول شاشة من الصفحة، مثل عنوان البانر وصورته وزره. هذه تظهر فورًا دائمًا.

### كلمة كلمة

تحرّك `words` الكلمات التي تضعها داخل `<span data-w>`. أعطِ كل كلمة دورها في `--i`، من 0 إلى 11:

```liquid
<h2 data-reveal="words">
  {%- assign words = section.settings.heading | split: ' ' -%}
  {%- for word in words -%}
    <span data-w style="--i: {{ forloop.index0 | at_most: 11 }}">{{ word }}</span>{% unless forloop.last %} {% endunless %}
  {%- endfor -%}
</h2>
```

لا تُقسم الكلمة إلى حروف أبدًا، فتبقى الحروف العربية متصلة. استخدمها في العناوين القصيرة.

## الحركة مع الصفحة

تربط `data-sf-scroll` الجزء بالتمرير.

| القيمة | ضعها على | ماذا تفعل |
| --- | --- | --- |
| `parallax` | `<img>` داخل صندوق عليه `data-sf-frame` | تتحرك الصورة أبطأ من الصفحة |
| `zoom` | `<img>` داخل صندوق عليه `data-sf-frame` | تكبر الصورة ببطء وهي تمر |
| `fade-exit` | نص في قسم عليه `data-sf-track` | يختفي ويرتفع والقسم يخرج من أعلى الشاشة |
| `progress` | شريط رفيع في قسم عليه `data-sf-track` | يمتلئ من الصفر حتى آخره والقسم يمر. أضف `data-sf-axis="y"` لشريط طولي |
| `track` | أي صندوق | يعطي CSS الخاص بك `--sf-progress` (أدناه) |
| `highlight` | `<span>` فيه نص | يمتلئ النص بلونه مع التمرير |

- `data-sf-frame` هو الصندوق الذي يقص الصورة. أعطه حجمًا أو `aspect-ratio`.
- `data-sf-track` يحدد القسم الذي يحرّك مروره `fade-exit` و`progress`. ضعه على الوسم الخارجي.
- `data-sf-depth` يحدد سرعة طبقة `parallax`: `1` أو `2` (أسرع)، و`-1` أو `-2` (في الاتجاه الآخر). استخدمه ليكون لصورتين عمقان مختلفان.

## صورة ثانية عند المرور بالماوس

ضع `data-sf-swap` على رابط أو صندوق فيه `<img>` اثنتان. عند المرور بالماوس تظهر الصورة الثانية فوق الأولى. يحتاج إلى `data-tl-motion="2"` على القسم.

```liquid
<a href="{{ product.url }}" class="card__photo" data-sf-swap>
  <img src="{{ product.images[0] | image_url: width: 600 }}" alt="{{ product.title }}">
  <img src="{{ product.images[1] | image_url: width: 600 }}" alt="">
</a>
```

## حركتك الخاصة مع ‎--sf-progress

تعطي `data-sf-scroll="track"` العنصر وكل ما بداخله `--sf-progress`: رقمًا من 0 إلى 1 وهو يمر في الشاشة. استخدمه في CSS:

```liquid
<div class="band" data-sf-scroll="track">
  <h2 class="band__title">{{ section.settings.heading }}</h2>
</div>

{% stylesheet %}
.band__title {
  opacity: calc(0.3 + 0.7 * var(--sf-progress));
  transform: translateY(calc((1 - var(--sf-progress)) * 40px));
}
{% endstylesheet %}
```

اكتبه بحيث يكون `1` هو الشكل النهائي. حين تكون الحركة متوقفة يبقى `--sf-progress` على 1، فيرى العميل هذا الشكل. حرّك `opacity` و`transform` و`clip-path` فقط، ولا تحرّك المقاسات أو المسافات.

## متى لا يتحرك شيء

- **تقليل الحركة:** إذا طلب هاتف العميل أو حاسوبه حركة أقل، لا يتحرك شيء ويظهر كل شيء فورًا.
- **إيقاف الحركة:** إذا أوقف التاجر ظهور الأقسام عند التمرير (في المحرر من **الهوية**)، لا يتحرك شيء في أي صفحة.
- **المحرر:** لا يُخفى شيء في مساحة التعديل. اضغط **معاينة على المتجر** لترى الحركة.
- دون سكربتات، يبقى كل جزء ظاهرًا.

لا تعمل الحركة أبدًا على الهيدر والفوتر وصندوق الشراء والسلة وإتمام الطلب والنماذج والنوافذ المنبثقة. اتركها دون هذه الخصائص.

## ما لا يُحفظ

تُحذف عند الحفظ أي خاصية أو قيمة أخرى تبدأ بـ `data-sf-`، وأي `data-tl-motion` غير `2`. راجع [الأمان والحدود](/code/security-and-limits).
