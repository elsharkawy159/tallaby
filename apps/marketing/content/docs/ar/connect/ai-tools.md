---
title: أدوات مساعدي الذكاء الاصطناعي
description: كل أداة يستخدمها مساعد الذكاء الاصطناعي في متجرك، وبياناتها، والصلاحية التي تحتاجها، وحدودها وأخطاؤها.
order: 3
group: مساعدو الذكاء الاصطناعي
updated: 2026-12-03
sources:
  - apps/backend/src/mcp/tools/account.ts
  - apps/backend/src/mcp/tools/products.ts
  - apps/backend/src/mcp/tool.ts
  - packages/lib/src/products/agent-products.dto.ts
  - packages/lib/src/products/agent-products.server.ts
  - packages/lib/src/agents/calls.lib.ts
---

في خادم MCP الخاص بطلبي 11 أداة: 6 للقراءة و5 لتغيير المنتجات. تعمل كلها في المتاجر التي سمح بها التاجر فقط.

## كل الأدوات

| الأداة | ماذا تفعل | الصلاحية | تغيّر البيانات |
| --- | --- | --- | --- |
| `whoami` | تذكر ما يستطيع هذا الربط فعله | `store.read` | لا |
| `list_stores` | تعرض المتاجر المسموح بها وأرقامها | `store.read` | لا |
| `search_products` | تبحث في المنتجات | `store.read` | لا |
| `get_product` | تقرأ منتجًا واحدًا بالكامل | `store.read` | لا |
| `list_store_categories` | تعرض فئات المتجر نفسه | `store.read` | لا |
| `search_categories` | تبحث في قائمة فئات طلبي | `store.read` | لا |
| `create_product` | تضيف منتجًا | `products.write` | نعم |
| `update_product` | تعدّل منتجًا | `products.write` | نعم |
| `set_product_status` | تنشر منتجًا أو تخفيه | `products.write` | نعم |
| `trash_products` | تنقل منتجات إلى سلة المحذوفات | `products.write` | نعم |
| `restore_products` | تستعيد منتجات من سلة المحذوفات | `products.write` | نعم |

ابدأ بـ `list_stores`، ومرّر `id` المتجر باسم `storeId` إلى كل أداة بعدها. وتُرفض أي بيانات غير مذكورة هنا.

## قراءة الحساب

### whoami

لا تأخذ بيانات. ترجع اسم المساعد وصلاحياته (`scopes`)، وهل يعمل على كل المتاجر، وعدد المتاجر التي يستخدمها، و`canPublishProducts`.

### list_stores

لا تأخذ بيانات. ترجع لكل متجر `id` و`name` و`url` و`status`، وهل هو المتجر الأساسي، وحالة موقعه، ولغته الأساسية، وعدد المنتجات التي يعرضها.

## قراءة المنتجات

### search_products

| البيان | النوع | القاعدة |
| --- | --- | --- |
| `storeId` | رقم (id) | مطلوب |
| `query` | نص | كلمات من الاسم العربي أو الإنجليزي، أو SKU. حتى 100 حرف |
| `status` | `active` أو `draft` أو `trash` | وبدونه كل ما ليس في سلة المحذوفات |
| `storeCategoryId` | رقم (id) | الفئة الرئيسية تشمل فئاتها الفرعية |
| `maxStock` | رقم صحيح | المنتجات التي مخزونها هذا العدد أو أقل. ولا تظهر المنتجات ذات المخزون غير المحدود |
| `limit` | من 1 إلى 50 | وبدونه 20 |
| `cursor` | رقم صحيح | قيمة `nextCursor` من الصفحة السابقة |

ترجع `items` و`total` و`nextCursor`، ويكون فارغًا في الصفحة الأخيرة.

### get_product

البيانات: `storeId` و`productId`، وكلاهما مطلوب. ترجع النصوص العربية والإنجليزية والسعر والمخزون وروابط الصور والفئات والخيارات بأرقامها وعنوان المنتج. استخدمها قبل `update_product`.

### list_store_categories

البيان: `storeId`. ترجع فئات المتجر بأرقامها. للفئات مستويان، ويكون `parentId` فارغًا في الفئة الرئيسية.

### search_categories

| البيان | النوع | القاعدة |
| --- | --- | --- |
| `storeId` | رقم (id) | مطلوب |
| `query` | نص | مطلوب. بالعربية أو الإنجليزية، حتى 80 حرفًا |
| `productKind` | `physical` أو `digital` | وبدونه `physical` |

ترجع حتى 15 نتيجة. ويحتاج كل منتج إلى واحدة من هذه الفئات.

## تغيير المنتجات

### create_product

| البيان | النوع | القاعدة |
| --- | --- | --- |
| `storeId` | رقم (id) | مطلوب |
| `title` | `{ ar, en }` | مطلوب باللغتين، حتى 255 حرفًا |
| `price` | رقم | مطلوب. ما يدفعه العميل، وأكبر من 0 |
| `images` | قائمة روابط | مطلوب، من 1 إلى 10. روابط `https` عامة لصور JPEG أو PNG أو WebP، كل صورة حتى 5 ميجابايت |
| `categoryId` | رقم (id) | من `search_categories`. مطلوب إلا إذا كانت لفئة المتجر فئة من طلبي |
| `description` | `{ ar, en }` | حتى 5,000 حرف |
| `content` | `{ ar, en }` | الوصف الطويل، HTML أو نص عادي، حتى 50,000 حرف |
| `bulletPoints` | `{ ar: [], en: [] }` | حتى 10، كل واحدة حتى 300 حرف |
| `seo` | `{ ar, en }` | `metaTitle` (60) و`metaDescription` (160) و`keywords` (15، كل كلمة حتى 40 حرفًا) |
| `compareAtPrice` | رقم أو فارغ | السعر قبل الخصم. يُحسب فقط إذا كان أعلى من `price` |
| `discountEndsAt` | تاريخ ووقت | متى ينتهي الخصم |
| `quantity` | رقم صحيح | المخزون لمنتج ليس له خيارات |
| `trackStock` | صح أو خطأ | `false` معناها مخزون غير محدود |
| `sku` | نص | حتى 100 حرف. منتج واحد لكل SKU |
| `storeCategoryId` | رقم (id) | من `list_store_categories` |
| `storeCategoryName` | `{ ar, en }` | يجد فئة المتجر باسمها أو يضيفها. و`en` مطلوب |
| `variants` | قائمة | حتى 100. الشرح بالأسفل |
| `freeDelivery` | صح أو خطأ | |
| `maxOrderQuantity` | من 1 إلى 10,000 | أقصى كمية في الطلب الواحد |
| `condition` | `new` أو `renewed` أو `refurbished` أو `used_like_new` أو `used_very_good` أو `used_good` أو `used_acceptable` | وبدونه `new` |
| `weightGrams` | رقم صحيح | الوزن للشحن بالجرام |
| `publish` | صح أو خطأ | `false` يتركه مسودة. وبدونه يُنشر المنتج الذي له صورة |
| `idempotencyKey` | نص | حتى 200 حرف. أرسل المفتاح نفسه عند إعادة المحاولة فلا يُضاف المنتج مرتين. يعمل 24 ساعة |

لكل عنصر في `variants` قائمة `options` (من 1 إلى 3، لكل منها `name` و`value` باللغتين) و`price`، وإذا احتجت `compareAtPrice` و`stock` و`sku` و`image` و`isDefault` و`id`. وتذكر كل الخيارات الصفات نفسها بالترتيب نفسه. ويمكن أن يكون في `value` اللون `swatch` مثل `#1f2937`.

الأسعار أرقام عادية مثل `250` أو `249.5` بعملة المتجر نفسه. تتحدث شروح الأدوات عن الجنيه المصري، فأخبر المساعد بالعملة إذا كان متجرك يستخدم غيرها. وإذا كان المتجر يقرّب أسعاره ففي الرد السعر بعد التقريب.

### update_product

البيانات: `storeId` و`productId` والخانات التي تريد تغييرها فقط. وهي خانات `create_product` نفسها، دون `publish` و`idempotencyKey`.

- تحتاج `title` و`description` و`content` و`bulletPoints` إلى اللغتين.
- `images` تستبدل القائمة كلها. احتفظ بالصورة بإرسال رابطها من `get_product`.
- `variants` تستبدل القائمة كلها. أرسل `id` كل خيار تحتفظ به، واترك الخيار لتحذفه، أو أرسل قائمة فارغة لتحذفها كلها.
- لا تنشر المنتج ولا تخفيه. استخدم `set_product_status`.

### set_product_status

البيانات: `storeId` و`productId` و`status`، وقيمتها `active` أو `draft`. يحتاج المنتج إلى صورة ليكون `active`.

### trash_products

البيانات: `storeId` و`productIds`، من 1 إلى 50. تختفي المنتجات من المتجر ومن سلات المتسوقين، ويمكن استعادتها خلال 30 يومًا.

### restore_products

البيانات: `storeId` و`productIds`، من 1 إلى 50. يعود كل منتج بحالته السابقة. والمنتج الذي ليس له صورة يعود مسودة.

## الحدود

لكل ربط:

| ماذا | الحد |
| --- | --- |
| الطلبات إلى الخادم | 120 في الدقيقة و2,000 في اليوم |
| الطلبات التي تغيّر البيانات | 30 في الدقيقة |

إذا تجاوزت حدًا يكون الرد خطأ `rate_limited` ومعه `retryAfterSeconds`.

## الأخطاء

الطلب الذي يفشل يرجع `error.code` و`error.message`.

| الرمز | ماذا تفعل |
| --- | --- |
| `scope_missing` | لم يسمح التاجر بذلك. اربط مرة أخرى وفعّل الصلاحية |
| `store_not_allowed` | استخدم رقمًا من `list_stores` |
| `rate_limited` | انتظر `retryAfterSeconds` ثانية |
| `not_found` | راجع رقم المتجر أو المنتج |
| `store_read_only` | المتجر مؤرشف أو موقوف |
| `category_required`، `invalid_category` | اختر فئة بـ `search_categories` |
| `invalid_store_category` | استخدم رقمًا من `list_store_categories` |
| `store_category_limit` | وصل المتجر إلى أقصى عدد من الفئات |
| `image_failed` | تذكر `error.details.failed` الرابط الذي فشل والسبب |
| `image_required` | أضف صورة قبل النشر |
| `sku_taken` | استخدم SKU آخر |
| `variants_invalid` | أعطِ كل الخيارات الصفات نفسها |
| `cannot_publish` | هذا المنتج أو هذا الحساب لا يستطيع النشر بعد. اقرأ الرسالة |
| `internal_error` | مشكلة عندنا. حاول مرة أخرى بعد قليل |
