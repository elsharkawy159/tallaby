---
title: الكائنات
description: كل كائن وكل خانة يقرؤها Liquid في القسم ونوعها. المنتجات والفئات والمقالات والمتجر والقائمة والثيم.
order: 13
group: المرجع
updated: 2026-12-30
sources:
  - packages/store-sections/src/code/liquid-objects.ts
  - packages/store-sections/src/code/liquid-vocabulary.ts
  - packages/store-sections/src/code/render-code.server.tsx
  - packages/store-sections/src/code/shop-links.ts
---

الكائنات هي بيانات متجرك في طلبي داخل Liquid. فيها ما يراه الزائر فقط: لا سعر تكلفة، ولا أعداد مخزون، ولا طلبات، ولا عملاء.

> [!WARNING]
> الأسعار أرقام صحيحة بأصغر وحدة: 250 جنيهًا تُكتب `25000`. اطبعها دائمًا مع [فلتر أسعار](/code/filters).

## أين يعمل كل كائن

| الكائن | أين تكون له قيمة |
| --- | --- |
| `section`، `shop`، `menu`، `request`، `routes`، `settings`، `localization` | في كل مكان |
| `block` | داخل `{% for block in section.blocks %}` |
| `product` | في صفحة المنتج وداخل بطاقة المنتج. وفي غيرهما يكون فارغًا |
| `collection`، `article`، `image` | قيم في الإعدادات وفي كائنات أخرى، مثل `section.settings.group` |

`store` اسم آخر لـ `shop`.

## section

| الخانة | النوع | القيمة |
| --- | --- | --- |
| `section.id` | نص | رقم القسم في الصفحة |
| `section.settings` | كائن | قيم [إعداداته](/code/settings) بأرقامها |
| `section.blocks` | قائمة `block` | عناصره بترتيب التاجر |

## block

| الخانة | النوع | القيمة |
| --- | --- | --- |
| `block.id` | نص | رقم العنصر. لا يتغير عند إعادة الترتيب |
| `block.type` | نص | نوعه من الـ schema |
| `block.settings` | كائن | قيم إعداداته بأرقامها |
| `block.attributes` | HTML | خاصية للوسم الخارجي للعنصر، ليتمكن المحرر من تحديده |

## product

| الخانة | النوع | القيمة |
| --- | --- | --- |
| `product.id` | نص | استخدمه في `data-tl-product` |
| `product.title` | نص | الاسم بلغة الصفحة |
| `product.handle` | نص | الجزء الأخير من عنوانه |
| `product.url` | نص | صفحته بلغة الصفحة |
| `product.price` | رقم صحيح | السعر. وإذا كانت له خيارات فهو أقل سعر |
| `product.compare_at_price` | رقم صحيح أو لا شيء | السعر قبل الخصم |
| `product.price_min`، `product.price_max` | رقم صحيح | أقل سعر وأعلى سعر بين الخيارات |
| `product.available` | صح أو خطأ | يمكن شراؤه |
| `product.featured_image` | `image` أو لا شيء | الصورة الأولى |
| `product.images` | قائمة `image` | حتى 20 في صفحة المنتج، وحتى 2 في غيرها |
| `product.variants` | قائمة | حتى 50. في صفحة المنتج فقط |
| `product.vendor` | نص | العلامة التجارية. في صفحة المنتج فقط |
| `product.type` | نص | اسم الفئة. في صفحة المنتج فقط |
| `product.on_sale` | صح أو خطأ | له سعر أعلى قبل الخصم |
| `product.discount_percent` | رقم صحيح أو لا شيء | نسبة الخصم، مثل `25` |
| `product.rating` | رقم أو لا شيء | متوسط التقييم |
| `product.review_count` | رقم صحيح | عدد التقييمات. في صفحة المنتج فقط، وفي غيرها `0` |
| `product.question_count` | رقم صحيح | عدد الأسئلة المنشورة. في صفحة المنتج فقط، وفي غيرها `0` |
| `product.has_options` | صح أو خطأ | على المتسوق أن يفتح صفحته ليشتريه: له خيارات، أو حد أدنى أكبر من 1، أو خانة مطلوبة |
| `product.trending`، `product.seasonal` | صح أو خطأ | علامات التاجر |

كل عنصر في `product.variants`:

| الخانة | النوع | القيمة |
| --- | --- | --- |
| `id` | نص | رقم الخيار |
| `title` | نص | مثل «أحمر / كبير» |
| `price` | رقم صحيح | سعره |
| `available` | صح أو خطأ | متوفر في المخزون |

```liquid
{% if product %}
  <h2>{{ product.title }}</h2>
  {% if product.price_min != product.price_max %}
    <p>{{ 'from' | t }} {{ product.price_min | money }}</p>
  {% else %}
    <p>{{ product.price | money }}</p>
  {% endif %}
  <ul>
    {% for variant in product.variants %}
      <li>{{ variant.title }}: {{ variant.price | money }}{% unless variant.available %} ({{ 'sold_out' | t }}){% endunless %}</li>
    {% endfor %}
  </ul>
{% endif %}
```

## image

| الخانة | النوع | القيمة |
| --- | --- | --- |
| `image.src` | نص | عنوان الصورة. اطبعه مع `image_url` |
| `image.alt` | نص | اسم المنتج أو الفئة. ويكون فارغًا لصورة من إعداد `image_picker`، فاكتب الوصف بنفسك |
| `image.width`، `image.height` | رقم أو لا شيء | فارغان غالبًا. حدّد المقاس في CSS |

## collection

هو فئة منتجات في المتجر.

| الخانة | النوع | القيمة |
| --- | --- | --- |
| `collection.id` | نص | رقم الفئة |
| `collection.title` | نص | اسمها بلغة الصفحة |
| `collection.handle` | نص | مفتاحها في العنوان |
| `collection.url` | نص | صفحة المنتجات وهذه الفئة مفتوحة فيها |
| `collection.image` | `image` أو لا شيء | صورتها |
| `collection.products` | قائمة `product` | حتى 24 إذا اختيرت الفئة في إعداد. وتكون فارغة إذا جاءت من مصدر |
| `collection.products_count` | رقم صحيح | عدد منتجاتها |

## article

هو مقال منشور في المدونة.

| الخانة | النوع | القيمة |
| --- | --- | --- |
| `article.id` | نص | رقم المقال |
| `article.title` | نص | عنوانه |
| `article.url` | نص | صفحته |
| `article.excerpt` | نص أو لا شيء | ملخصه القصير |
| `article.image` | `image` أو لا شيء | صورته |
| `article.published_at` | نص أو لا شيء | التاريخ للأجهزة (ISO) |
| `article.date` | نص أو لا شيء | التاريخ للقارئ بلغة الصفحة |
| `article.author` | نص أو لا شيء | كاتبه |
| `article.tags` | قائمة نصوص | وسومه |

## shop

| الخانة | النوع | القيمة |
| --- | --- | --- |
| `shop.name` | نص | اسم المتجر |
| `shop.url` | نص | عنوانه |
| `shop.logo` | `image` أو لا شيء | شعاره |
| `shop.currency` | نص | رمز العملة، مثل `EGP` |
| `shop.locale` | نص | لغة الصفحة: `ar` أو `en` |
| `shop.dir` | نص | الاتجاه: `rtl` أو `ltr` |
| `shop.description` | نص أو لا شيء | وصف المتجر |
| `shop.phone`، `shop.email`، `shop.whatsapp` | نص أو لا شيء | بيانات التواصل كما كتبها التاجر |
| `shop.phone_url` | نص أو لا شيء | رابط `tel:` |
| `shop.address` | نص أو لا شيء | عنوان المتجر في سطر واحد بلغة الصفحة |
| `shop.email_url` | نص أو لا شيء | رابط `mailto:` |
| `shop.whatsapp_url` | نص أو لا شيء | رابط محادثة WhatsApp. وإذا لم يوجد رقم WhatsApp فرابط رقم الهاتف |
| `shop.whatsapp_number` | نص أو لا شيء | رقم WhatsApp كنص. ويكون فارغًا إذا كان اسم مستخدم |
| `shop.social` | قائمة | حسابات المتجر على مواقع التواصل |
| `shop.payment_methods` | قائمة | طرق الدفع المتاحة في المتجر |

كل عنصر في `shop.social`:

| الخانة | النوع | القيمة |
| --- | --- | --- |
| `platform` | نص | مثل `instagram` |
| `url` | نص | عنوان الحساب |
| `name` | نص | اسم المنصة بلغة الصفحة |
| `icon` | HTML أو لا شيء | أيقونتها بحجم النص حولها ولونه |

كل عنصر في `shop.payment_methods`:

| الخانة | النوع | القيمة |
| --- | --- | --- |
| `type` | نص | مفتاح الطريقة |
| `name` | نص | اسمها بلغة الصفحة |
| `image` | نص أو لا شيء | عنوان شعارها |
| `is_card` | صح أو خطأ | الشعار بطاقة كاملة، فلا يحتاج إلى إطار |
| `icon` | HTML أو لا شيء | أيقونة للطرق التي ليس لها شعار |

```liquid
<p>{{ shop.name }}</p>
{% if shop.phone %}<a href="{{ shop.phone_url }}"><bdi dir="ltr">{{ shop.phone }}</bdi></a>{% endif %}
{% for account in shop.social %}
  <a href="{{ account.url }}" target="_blank" aria-label="{{ account.name }}">{{ account.icon }}</a>
{% endfor %}
{% for method in shop.payment_methods %}
  {% if method.image %}<img src="{{ method.image }}" alt="{{ method.name }}">{% else %}<span>{{ method.icon }} {{ method.name }}</span>{% endif %}
{% endfor %}
```

## menu

| الخانة | النوع | القيمة |
| --- | --- | --- |
| `menu.links` | قائمة | صفحات المتجر، والرئيسية أولًا |

كل عنصر في `menu.links`:

| الخانة | النوع | القيمة |
| --- | --- | --- |
| `title` | نص | اسم الصفحة |
| `url` | نص | عنوانها بلغة الصفحة |
| `active` | صح أو خطأ | قيمتها `false` دائمًا اليوم، فلا تستخدمها لتمييز الصفحة الحالية |

```liquid
<nav>
  {% for link in menu.links %}<a href="{{ link.url }}">{{ link.title }}</a>{% endfor %}
</nav>
```

## request

| الخانة | النوع | القيمة |
| --- | --- | --- |
| `request.locale` | نص | `ar` أو `en` |
| `request.page_type` | نص | `page` أو `product` (صفحة المنتج) أو `catalog` (البطاقات في صفحة المنتجات) |
| `request.design_mode` | صح أو خطأ | `true` في المحررات و`false` في المتجر. استخدمها لتلميحات يراها التاجر وحده |

## routes

| الخانة | النوع | القيمة |
| --- | --- | --- |
| `routes.root_url` | نص | الصفحة الرئيسية |
| `routes.collections_url` | نص | صفحة المنتجات |
| `routes.cart_url` | نص | السلة |
| `routes.search_url` | نص | صفحة المنتجات، وفيها البحث |
| `routes.blog_url` | نص | المدونة |

تتبع هذه الروابط لغة الصفحة، فاستخدمها بدل كتابة `/products` بنفسك.

## settings

هي [الهوية والألوان](/design/design-system). لا تخلط بينها وبين `section.settings`. وفي CSS استخدم [المتغيرات](/code/css-and-design-tokens) بدلًا منها.

| الخانة | النوع | القيمة |
| --- | --- | --- |
| `settings.colors` | كائن | `primary` و`secondary` و`background` و`foreground` و`muted` و`border` و`accent` و`destructive`، ما يحدده الثيم منها |
| `settings.font_heading`، `settings.font_body`، `settings.font_arabic` | نص | أسماء الخطوط |
| `settings.border_radius` | رقم أو لا شيء | استدارة الزوايا بالبكسل |
| `settings.container_max_width` | رقم أو لا شيء | عرض المحتوى بالبكسل |
| `settings.section_padding_y` | رقم أو لا شيء | المسافة فوق الأقسام وتحتها بالبكسل |

## localization

| الخانة | النوع | القيمة |
| --- | --- | --- |
| `localization.language` | كائن | فيه `iso_code` (`ar` أو `en`) و`name` (العربية أو English) |
| `localization.direction` | نص | `rtl` أو `ltr` |
