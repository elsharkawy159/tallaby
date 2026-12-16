---
title: API المنتجات
description: اعرض منتجات متجرك على طلبي وأضفها وغيّرها واحذفها واسترجعها، مع التركيبات والصور، وابحث عن الفئة المناسبة.
order: 5
group: المرجع
updated: 2026-12-16
sources:
  - apps/backend/src/rest/routes/products.ts
  - apps/backend/src/rest/routes/categories.ts
  - packages/lib/src/products/agent-products.dto.ts
  - packages/lib/src/products/agent-products.server.ts
---

عناوين المنتجات في API طلبي تضيف المنتجات وتغيّرها كما تفعل لوحة التحكم. والأسماء والنصوص بالعربية والإنجليزية دائمًا.

## اعرض المنتجات

`GET /v1/products` · الصلاحية: `store.read`

الأحدث أولًا. ومع `updatedSince` تأتي بترتيب تغيّرها، الأقدم تغيّرًا أولًا.

| المعامل | النوع | مطلوب | المعنى |
| --- | --- | --- | --- |
| `search` | نص | لا | كلمات من الاسم العربي أو الإنجليزي، أو جزء من SKU |
| `status` | نص | لا | `active` أو `draft` أو `trash`. إذا تركته: كل ما ليس في سلة المحذوفات |
| `storeCategoryId` | رقم (id) | لا | واحدة من [فئات المتجر](#list-the-stores-categories). الفئة تشمل كل الفئات التي بداخلها |
| `maxStock` | عدد | لا | ما قيمة `quantity` له هنا هذا العدد أو أقل فقط. لا يشمل المخزون غير المحدود والطلب المسبق والحزم |
| `updatedSince` | وقت | لا | ما تغيّر في هذا الوقت أو بعده فقط، لتبقى نسختك محدّثة. ويُحسب تغيّر سعر التركيبة ومخزونها أيضًا |
| `limit`، `cursor` | عدد، نص | لا | [الصفحات](/developers/errors-and-limits#pages) |

- مع `updatedSince` ودون `status` تأتي أيضًا منتجات سلة المحذوفات، وفيها `inTrash` بقيمة `true`، فتعرف نسختك أنها خرجت من المتجر.
- تنظر `maxStock` إلى المنتج كله. لتعرف المقاس أو اللون الذي يقارب النفاد استخدم [`lowStock` في المخزون](/developers/inventory#list-stock).

```bash
curl "https://api.tallaby.com/v1/products?status=active&search=shirt" \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": [
    {
      "id": "6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10",
      "title": { "ar": "قميص قطن", "en": "Cotton shirt" },
      "status": "active",
      "inTrash": false,
      "currency": "EGP",
      "price": "349.00",
      "compareAtPrice": "450.00",
      "quantity": 24,
      "trackStock": true,
      "variants": 0,
      "sku": "SHIRT-01",
      "image": "https://example.com/shirt.webp",
      "storeCategoryId": null,
      "updatedAt": "2026-12-03T09:30:00.000Z"
    }
  ],
  "nextCursor": null
}
```

`variants` هي عدد تركيبات المنتج. و`quantity` مجموع مخزونها، أو مخزون المنتج نفسه إذا لم تكن له تركيبات. و`updatedAt` آخر تغيّر في المنتج أو في إحدى تركيباته.

## اقرأ منتجًا

`GET /v1/products/{id}` · الصلاحية: `store.read`

```bash
curl https://api.tallaby.com/v1/products/6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10 \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": {
    "id": "6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10",
    "status": "active",
    "inTrash": false,
    "sku": "SHIRT-01",
    "slug": "cotton-shirt",
    "url": "https://example.mytallaby.com/products/cotton-shirt",
    "currency": "EGP",
    "price": "349.00",
    "compareAtPrice": "450.00",
    "discountEndsAt": null,
    "quantity": 24,
    "trackStock": true,
    "isBundle": false,
    "bundleItems": null,
    "bundleAvailable": null,
    "images": ["https://example.com/shirt.webp"],
    "category": { "id": "0d0a4d3c-9d15-4b8e-8f58-5b7a3f1f2c11", "name": "Shirts", "nameAr": "قمصان" },
    "storeCategory": null,
    "condition": "new",
    "freeDelivery": false,
    "maxOrderQuantity": null,
    "weightGrams": 250,
    "copy": {
      "ar": { "title": "قميص قطن", "description": null, "bulletPoints": [] },
      "en": { "title": "Cotton shirt", "description": null, "bulletPoints": [] }
    },
    "variants": [
      {
        "id": "a2c4e6f8-1b3d-4f5a-8c7e-9d0b2f4a6c81",
        "title": { "ar": "أحمر", "en": "Red" },
        "price": "349.00",
        "compareAtPrice": null,
        "stock": 24,
        "sku": "SHIRT-01-1",
        "isDefault": true,
        "image": null
      }
    ],
    "createdAt": "2026-12-01T10:00:00.000Z",
    "updatedAt": "2026-12-03T09:30:00.000Z"
  }
}
```

| الخانة | المعنى |
| --- | --- |
| `status` | `active`: ظاهر في المتجر. `draft`: مخفي. `pending` و`rejected`: يحددهما طلبي |
| `price`، `compareAtPrice` | ما يدفعه العميل، والسعر الأعلى الذي يظهر مشطوبًا |
| `quantity` | مخزون المنتج نفسه. ومع التركيبات يكون لكل واحدة `stock` |
| `category`، `storeCategory` | فئة طلبي، وفئة المتجر نفسه |
| `copy` | النصوص بكل لغة، وفيها النص الطويل `content` ونصوص البحث `metaTitle` و`metaDescription` و`keywords` |
| `isBundle`، `bundleItems`، `bundleAvailable` | [للحزمة](/marketing/product-bundles): ما بداخلها، وكم حزمة يمكن بيعها الآن |

## أضف منتجًا

`POST /v1/products` · الصلاحية: `products.write`

هذه الأربع تحتاج إليها:

| الخانة | النوع | مطلوب | المعنى |
| --- | --- | --- | --- |
| `title` | كائن | نعم | الاسم في `ar` و`en`، حتى 255 حرفًا لكل منهما |
| `price` | مبلغ | نعم | ما يدفعه العميل، مثل `"349.00"` |
| `images` | قائمة | نعم | من 1 إلى 10 روابط `https` عامة لصور JPEG أو PNG أو WebP، حتى 5 ميجابايت للصورة. ينسخها طلبي |
| `categoryId` | رقم (id) | لا | [فئة من فئات طلبي](#search-tallabys-categories). تحتاج إليها، إلا إذا أرسلت فئة متجر أُنشئت من واحدة |

وهذه اختيارية:

| الخانة | النوع | مطلوب | المعنى |
| --- | --- | --- | --- |
| `description` | كائن | لا | النص القصير في `ar` و`en`، حتى 5,000 حرف |
| `content` | كائن | لا | النص الطويل في `ar` و`en`. يقبل HTML بسيطًا |
| `bulletPoints` | كائن | لا | قوائم نقاط قصيرة في `ar` و`en`، حتى 10 لكل منهما |
| `compareAtPrice` | مبلغ أو null | لا | السعر قبل الخصم. يجب أن يكون أعلى من `price` |
| `discountEndsAt` | وقت أو null | لا | متى ينتهي الخصم |
| `sku` | نص | لا | الكود الخاص بك. إذا تركته ينشئه طلبي |
| `quantity` | عدد | لا | مخزون المنتج الذي ليس له تركيبات |
| `trackStock` | true أو false | لا | `false`: مخزون غير محدود |
| `storeCategoryId` | رقم (id) أو null | لا | واحدة من [فئات المتجر](#list-the-stores-categories) |
| `storeCategoryName` | كائن | لا | فئة في المتجر باسمها، في `en`، وفي `ar` إذا أردت. تُضاف إذا لم تكن موجودة |
| `variants` | قائمة | لا | [التركيبات](#variants)، حتى 100 |
| `freeDelivery` | true أو false | لا | دون تكلفة توصيل لهذا المنتج |
| `maxOrderQuantity` | عدد أو null | لا | أكثر ما يمكن في الطلب الواحد |
| `condition` | نص | لا | `new` أو `renewed` أو `refurbished` أو `used_like_new` أو `used_very_good` أو `used_good` أو `used_acceptable` |
| `weightGrams` | عدد أو null | لا | الوزن بالجرام |
| `seo` | كائن | لا | لمحركات البحث، في `ar` و`en`: `metaTitle` (60 حرفًا) و`metaDescription` (160) و`keywords` (15 كلمة). إذا تركتها نأخذها من الاسم والنص |
| `publish` | true أو false | لا | `false`: يبقى مسودة. إذا تركتها يظهر في المتجر فورًا |

```bash
curl -X POST https://api.tallaby.com/v1/products \
  -H "Authorization: Bearer $TALLABY_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: product-shirt-01" \
  -d '{
    "title": {"ar": "قميص قطن", "en": "Cotton shirt"},
    "price": "349.00",
    "compareAtPrice": "450.00",
    "quantity": 24,
    "sku": "SHIRT-01",
    "categoryId": "0d0a4d3c-9d15-4b8e-8f58-5b7a3f1f2c11",
    "images": ["https://example.com/shirt.jpg"],
    "weightGrams": 250
  }'
```

يصلك `201` والمنتج كله، كما في [اقرأ منتجًا](#get-a-product). اقرأ منه `price`، لأن [تقريب الأسعار](/apps/round-prices) في المتجر قد يغيّره. واقرأ `status` أيضًا: الحساب الذي لا يستطيع النشر يصله `draft`.

يمكن أن يضيف الطلب الواحد 30 صورة جديدة، ومنها صور التركيبات، ويضيف الحساب 1,000 صورة أو 1 GB في اليوم. بعد ذلك يكون الرد `image_failed`.

المنتجات الرقمية والحزم تُنشأ من لوحة التحكم.

> [!NOTE]
> إذا لم يُنشر المتجر من قبل وكان له ثيم، فأول منتج ظاهر فيه يفتح الموقع للزوار، كما يحدث من لوحة التحكم.

### التركيبات

أعطِ كل تركيبة الخيارات نفسها بالترتيب نفسه.

| الخانة | النوع | مطلوب | المعنى |
| --- | --- | --- | --- |
| `options` | قائمة | نعم | من 1 إلى 3 خيارات، لكل منها `name` و`value` |
| `options[].name` | كائن | نعم | مثل اللون، في `ar` و`en` |
| `options[].value` | كائن | نعم | مثل أحمر، في `ar` و`en`. ويمكن أن يكون للون `swatch` مثل `"#b91c1c"` |
| `price` | مبلغ | نعم | سعر التركيبة |
| `compareAtPrice` | مبلغ | لا | سعرها قبل الخصم |
| `stock` | عدد | لا | مخزونها. إذا تركته: 0 |
| `sku` | نص | لا | الكود الخاص بها |
| `image` | نص | لا | رابط `https` لصورتها |
| `isDefault` | true أو false | لا | المختارة عند فتح الصفحة. إذا تركتها: الأولى |
| `id` | رقم (id) | لا | فقط عندما [تغيّر منتجًا](#change-a-product): التركيبة التي تبقيها |

```json
{
  "variants": [
    {
      "options": [
        { "name": { "ar": "اللون", "en": "Color" }, "value": { "ar": "أحمر", "en": "Red", "swatch": "#b91c1c" } },
        { "name": { "ar": "المقاس", "en": "Size" }, "value": { "ar": "وسط", "en": "M" } }
      ],
      "price": "349.00",
      "stock": 12,
      "sku": "SHIRT-RED-M"
    }
  ]
}
```

## غيّر منتجًا

`PATCH /v1/products/{id}` · الصلاحية: `products.write`

أرسل الخانات التي تغيّرها فقط. هي خانات [المنتج الجديد](#add-a-product) دون `publish`، وبعضها يعمل هنا بشكل مختلف:

| الخانة | النوع | مطلوب | المعنى |
| --- | --- | --- | --- |
| `status` | نص | لا | `active` يُظهر المنتج، ويحتاج إلى صورة. `draft` يخفيه |
| `images` | قائمة | لا | تستبدل الصور كلها. لتبقي صورة أرسل عنوانها كما يأتي في المنتج |
| `variants` | قائمة | لا | تستبدل التركيبات كلها. أرسل `id` كل تركيبة تبقيها. ما تتركه يُحذف، و`[]` تحذفها كلها |
| `description`، `content` | كائن أو null | لا | `null` تحذف النص |

```bash
curl -X PATCH https://api.tallaby.com/v1/products/6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10 \
  -H "Authorization: Bearer $TALLABY_KEY" \
  -H "Content-Type: application/json" \
  -d '{"price": "299.00", "compareAtPrice": null, "status": "active"}'
```

الرد هو المنتج كله. ولتغيّر المخزون وحده [غيّره من المخزون](/developers/inventory#change-stock)، فلا يمحو طلبًا يصل في اللحظة نفسها.

> [!NOTE]
> يُحفظ كل ما في الطلب أو لا يُحفظ منه شيء. إذا أرسلت `status` ولم يكن إظهار المنتج ممكنًا يصلك خطأ، ولا تتغيّر بقية الخانات.

## انقل منتجًا إلى سلة المحذوفات

`DELETE /v1/products/{id}` · الصلاحية: `products.write`

يخرج المنتج من المتجر ومن سلات المتسوقين فورًا. يمكنك استرجاعه خلال 30 يومًا، ثم يُحذف نهائيًا.

```bash
curl -X DELETE https://api.tallaby.com/v1/products/6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10 \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": { "id": "6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10", "inTrash": true }
}
```

## استرجع منتجًا من سلة المحذوفات

`POST /v1/products/{id}/restore` · الصلاحية: `products.write`

يعود بالحالة التي كان عليها. والمنتج الظاهر الذي ليس له صورة يعود مسودة. لا يحتاج إلى محتوى، والرد هو المنتج كله.

```bash
curl -X POST https://api.tallaby.com/v1/products/6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10/restore \
  -H "Authorization: Bearer $TALLABY_KEY"
```

## اعرض فئات المتجر

`GET /v1/categories` · الصلاحية: `store.read`

الفئات التي أنشأها التاجر، كلها في رد واحد: كل فئة ثم كل ما بداخلها. يمكن أن تحتوي الفئة على فئات أخرى، حتى 5 مستويات. دون معاملات.

```bash
curl https://api.tallaby.com/v1/categories \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": [
    {
      "id": "5f0b6b0a-6a3a-4c0e-8f5c-3f1c2b7d9e01",
      "name": "Men",
      "nameAr": "رجالي",
      "parentId": null,
      "parentName": null,
      "path": ["Men"],
      "pathAr": ["رجالي"],
      "platformCategoryId": null,
      "products": 12
    }
  ]
}
```

أرسل `id` في خانة `storeCategoryId` للمنتج. `parentId` هي الفئة التي تقع داخلها مباشرة، وتكون null في الفئة الرئيسية. و`path` فيها الأسماء من الفئة الرئيسية إلى الفئة نفسها. و`platformCategoryId` هي فئة طلبي التي أُنشئت منها، إن وجدت.

## ابحث في فئات طلبي

`GET /v1/platform-categories` · الصلاحية: `store.read`

في طلبي قائمة فئات واحدة لكل المتاجر، وكل منتج يحتاج إلى واحدة منها. تصلك أقرب 15 نتيجة. اختر الأدق وأرسل `id` الخاص بها في `categoryId`. هنا فئات المنتجات غير الرقمية فقط، لأن المنتجات الرقمية وفئاتها تُدار من لوحة التحكم.

| المعامل | النوع | مطلوب | المعنى |
| --- | --- | --- | --- |
| `search` | نص | نعم | كلمات بالعربية أو الإنجليزية، حتى 80 حرفًا |

```bash
curl "https://api.tallaby.com/v1/platform-categories?search=shirts" \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": [
    {
      "id": "0d0a4d3c-9d15-4b8e-8f58-5b7a3f1f2c11",
      "name": "Shirts",
      "nameAr": "قمصان",
      "parent": "Fashion",
      "parentAr": "أزياء"
    }
  ]
}
```
