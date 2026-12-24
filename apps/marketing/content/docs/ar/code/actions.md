---
title: الأزرار والإجراءات
description: الإضافة إلى السلة والشراء والمفضلة والإظهار والإخفاء وعدد السلة وروابط الصفحة، بخصائص فقط ودون JavaScript.
order: 16
group: المرجع
updated: 2026-12-25
sources:
  - packages/store-sections/src/code/code-actions.ts
  - packages/store-sections/src/render/code-actions.client.ts
  - apps/ecommerce/app/[locale]/(shop)/storefront/[subdomain]/_components/code-actions.client.tsx
  - apps/ecommerce/lib/store-site/code-product.lib.ts
  - apps/ecommerce/lib/store-site/code-search-link.lib.ts
---

لا يشغّل قسم الكود في طلبي JavaScript، لكن أزراره تعمل. أضف خاصية إلى الزر، والمتجر يفعل الباقي.

## الخصائص

| الخاصية | القيمة | ماذا تفعل |
| --- | --- | --- |
| `data-tl-action` | `add-to-cart` أو `buy-now` أو `wishlist` أو `toggle` | ما يفعله الضغط |
| `data-tl-product` | رقم المنتج، وغالبًا `{{ product.id }}` | منتج الإجراءات الثلاثة الأولى |
| `data-tl-target` | رقم `id` لعنصر في القسم نفسه | ما يظهره `toggle` ويخفيه |
| `data-tl-cart-count` | لا شيء | يصبح نصه عدد المنتجات في السلة |

تُحذف أي خاصية أخرى تبدأ بـ `data-tl-`.

## add-to-cart وbuy-now

```liquid
{% if product.available %}
  <button data-tl-action="add-to-cart" data-tl-product="{{ product.id }}">{{ 'add_to_cart' | t }}</button>
  <button data-tl-action="buy-now" data-tl-product="{{ product.id }}">{{ section.settings.buy_label }}</button>
{% else %}
  <span>{{ 'sold_out' | t }}</span>
{% endif %}
```

- `add-to-cart` يضيف قطعة واحدة ويخبر المتسوق، مثل أزرار المتجر نفسها.
- `buy-now` يضيف قطعة واحدة ويفتح صفحة إتمام الطلب. وإذا كان المنتج في السلة يفتحها مباشرة.
- إذا كانت `product.has_options` صحيحة يفتح الاثنان صفحة المنتج، لأن على المتسوق أن يختار أولًا.
- يتحقق المتجر دائمًا من المخزون والحد الأدنى والسعر. وتغيير الرقم في HTML لا يتجاوز ذلك.
- أثناء العمل يكون على الزر `aria-busy="true"`. نسّقه إذا أردت.

ضع الإجراء على رابط ليعمل الزر حتى إذا لم تُحمّل السكربتات: يفتح الرابط صفحة المنتج.

```liquid
<a href="{{ product.url }}" data-tl-action="add-to-cart" data-tl-product="{{ product.id }}">{{ 'add_to_cart' | t }}</a>
```

## wishlist

```liquid
<button class="heart" data-tl-action="wishlist" data-tl-product="{{ product.id }}" aria-label="{{ 'add_to_wishlist' | t }}">♥</button>
```

يضيف المنتج إلى مفضلة المتسوق أو يزيله منها. ويُطلب من الزائر تسجيل الدخول إذا لم يسجّله. ويكون على الزر `aria-pressed="true"` ما دام المنتج في المفضلة، فالشكل المفعّل في CSS هو `.heart[aria-pressed="true"]`.

## toggle

```liquid
<button class="help" data-tl-action="toggle" data-tl-target="size-help">{{ 'show_details' | t }}</button>

<div class="help__panel" id="size-help">
  <p>{{ section.settings.size_note }}</p>
</div>
```

يظهر الزر العنصر صاحب هذا `id` ويخفيه. استخدمه لقوائم الهاتف واللوحات.

- يبدأ الجزء مخفيًا وحده. لا تخفِه في CSS.
- ما دام مفتوحًا تكون عليه الخاصية `data-tl-open`، وعلى الزر `aria-expanded="true"`.
- يغلقه المفتاح `Escape`، ويغلقه كذلك رابط داخله ينقل إلى جزء آخر من الصفحة.
- إذا كان الزر لا يظهر على الشاشة الواسعة يتبع الجزء تنسيقك هناك. فتكون القائمة لوحة على الهاتف وصفًا على الكمبيوتر.
- للأسئلة والإجابات استخدم `details` و`summary`. لا يحتاجان إلى أي خاصية.

## عدد السلة

```liquid
<a href="{{ routes.cart_url }}">
  {{ section.settings.cart_label }}
  <span class="count" data-tl-cart-count></span>
</a>
```

يظهر الرقم إذا كان في السلة شيء، ويختفي العنصر إذا كانت فارغة. وفوق 99 يظهر `99+`. اترك العنصر فارغًا في الكود.

## زر البحث

```liquid
<a href="{{ routes.search_url }}" aria-label="بحث">🔍</a>
```

الرابط إلى صفحة المتجر الذي في `aria-label` أو نصه كلمة «بحث» يفتح خانة البحث في الصفحة نفسها. وأي رابط باسم آخر يفتح صفحة المتجر.

## روابط داخل الصفحة

```liquid
<a href="#sizes">{{ section.settings.link_label }}</a>

<div id="sizes">{{ section.settings.size_table }}</div>
```

ينقل الرابط `#sizes` إلى العنصر الذي فيه `id="sizes"`. يبحث في قسمه أولًا، ثم في بقية أقسام الكود في الصفحة.

تتغير الأرقام `id` عند رسم الصفحة، فيمكن لقسمين استخدام الرقم نفسه. وتظل `data-tl-target` و`href="#…"` و`aria-controls` تعمل، لكن `#sizes { … }` في CSS لا يعمل. استخدم الكلاسات للتنسيق.

## الأجزاء المتحركة في الأقسام المحوّلة

يكتب **تحويل إلى كود** السلايدر وصور قبل وبعد ونقاط الصور والأرقام المتحركة بخصائص تبدأ بـ `data-carousel` و`data-sf-` و`data-hs-`. تستخدمها سكربتات المتجر نفسه. اتركها كما هي، وغيّر النصوص والصور وCSS حولها.
