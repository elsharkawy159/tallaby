---
title: أدوات مساعدي الذكاء الاصطناعي
description: كل أداة يستخدمها مساعد الذكاء الاصطناعي في متجرك، وبياناتها، والصلاحية التي تحتاجها، وحدودها وأخطاؤها.
order: 3
group: مساعدو الذكاء الاصطناعي
updated: 2026-12-03
sources:
  - apps/backend/src/mcp/tools.snapshot.json
  - apps/backend/src/mcp/tools/account.ts
  - apps/backend/src/mcp/tools/store.ts
  - apps/backend/src/mcp/tools/orders.ts
  - apps/backend/src/mcp/tools/products.ts
  - apps/backend/src/mcp/tools/catalog.ts
  - apps/backend/src/mcp/tool.ts
  - apps/backend/src/mcp/confirmations.server.ts
  - apps/backend/src/mcp/prompts.ts
  - packages/lib/src/products/agent-products.dto.ts
  - packages/lib/src/store-api
  - packages/lib/src/agents/calls.lib.ts
---

في خادم MCP الخاص بطلبي 36 أداة: 15 للقراءة و21 للتغيير. تعمل كلها في المتاجر التي سمح بها التاجر فقط، والتغييرات الكبيرة أو الحساسة تنتظر موافقته.

## كل الأدوات

| الأداة | ماذا تفعل | الصلاحية | تغيّر البيانات |
| --- | --- | --- | --- |
| `whoami` | تذكر ما يستطيع هذا الربط فعله | `store.read` | لا |
| `list_stores` | تعرض المتاجر المسموح بها وأرقامها وعملاتها | `store.read` | لا |
| `get_overview` | الطلبات والمبيعات والأكثر مبيعًا وما أوشك على النفاد في أيام تختارها | `store.read` | لا |
| `list_orders` | تعرض الطلبات | `store.read` | لا |
| `get_order` | تقرأ طلبًا واحدًا بالكامل | `store.read` | لا |
| `update_order` | تنقل طلبًا واحدًا إلى الخطوة التالية | `orders.write` | نعم |
| `update_orders` | تنقل حتى 50 طلبًا | `orders.write` | نعم |
| `list_customers` | تعرض من طلبوا من المتجر | `customers.read` | لا |
| `search_products` | تبحث في المنتجات | `store.read` | لا |
| `get_product` | تقرأ منتجًا واحدًا بالكامل | `store.read` | لا |
| `list_store_categories` | تعرض فئات المتجر نفسه | `store.read` | لا |
| `search_categories` | تبحث في قائمة فئات طلبي | `store.read` | لا |
| `create_product` | تضيف منتجًا | `products.write` | نعم |
| `update_product` | تعدّل منتجًا | `products.write` | نعم |
| `set_product_status` | تنشر منتجًا أو تخفيه | `products.write` | نعم |
| `trash_products` | تنقل منتجات إلى سلة المحذوفات | `products.write` | نعم |
| `restore_products` | تستعيد منتجات من سلة المحذوفات | `products.write` | نعم |
| `list_inventory` | تعرض مخزون المنتجات والخيارات | `store.read` | لا |
| `update_inventory` | تغيّر مخزون حتى 100 عنصر | `products.write` | نعم |
| `change_prices` | ترفع أسعارًا كثيرة أو تخفضها | `products.write` | نعم |
| `list_coupons` | تعرض الكوبونات | `store.read` | لا |
| `create_coupon` | تنشئ كوبونًا | `products.write` | نعم |
| `update_coupon` | تعدّل كوبونًا أو تشغّله أو توقفه | `products.write` | نعم |
| `delete_coupon` | تحذف كوبونًا | `products.write` | نعم |
| `list_shipping_zones` | تعرض مناطق التوصيل وأسعارها | `store.read` | لا |
| `save_shipping_zone` | تضيف منطقة توصيل أو تعدّلها | `settings.write` | نعم |
| `apply_shipping_template` | تنشئ مناطق التوصيل من مجموعة جاهزة | `settings.write` | نعم |
| `get_store_settings` | بيانات التواصل وروابط السوشيال ونصوص البحث وسياسة الإرجاع | `store.read` | لا |
| `update_store_contact` | تغيّر الهاتف أو واتساب أو البريد الإلكتروني | `settings.write` | نعم |
| `set_social_link` | تضبط رابط سوشيال واحدًا | `settings.write` | نعم |
| `update_store_seo` | تغيّر ما تعرضه محركات البحث | `settings.write` | نعم |
| `set_return_policy` | تستبدل سياسة الإرجاع | `settings.write` | نعم |
| `get_design_system` | ألوان مسودة الموقع وخطوطها | `store.read` | لا |
| `set_brand_colors` | تغيّر ألوان المسودة | `website.write` | نعم |
| `set_store_fonts` | تغيّر خطوط المسودة | `website.write` | نعم |
| `confirm_action` | تنفّذ تغييرًا كبيرًا بعد الموافقة | `store.read` | نعم |

ابدأ بـ `list_stores`، ومرّر `id` المتجر باسم `storeId` إلى كل أداة بعدها. وتُرفض أي بيانات غير مذكورة هنا.

المبالغ بعملة المتجر نفسه، وتجدها في `list_stores`. ترجع القوائم 20 صفًا إلا إذا أرسلت `limit` (من 1 إلى 50)، و`nextCursor` هو `cursor` الصفحة التالية. وتُحسب الأيام بتوقيت القاهرة.

## التغييرات الكبيرة تنتظر الموافقة

بعض الطلبات لا تغيّر شيئًا في البداية. يكون الرد `preview` و`summary` و`confirmationId`:

- أكثر من 10 عناصر في مرة واحدة مع `update_orders` أو `update_inventory` أو `trash_products` أو `restore_products`
- كل استخدام لأداة `change_prices`
- كل إلغاء بـ `update_orders`
- أداة `apply_shipping_template` عندما تستبدل مناطق المتجر الحالية
- كل استخدام لأداة `create_coupon`، وأداة `update_coupon` عندما تفعّل الكوبون أو تغيّر الكود أو الخصم أو الحدود أو المنتجات أو التواريخ
- أداة `save_shipping_zone` عندما تضيف منطقة أو تغيّر سعرًا
- كل استخدام لأدوات `update_store_contact` و`set_social_link` و`set_return_policy`
- تغييرات صغيرة مجموعها أكثر من 30 عنصرًا في 10 دقائق. يُحسب إلغاء الطلب أو تغيير سعر المنتج بثلاثة

يعرض المساعد المعاينة، وبعد أن يوافق التاجر يستخدم `confirm_action`. وعندها ينفّذ طلبي البيانات التي حفظها، فلا يدخل معها أي شيء آخر.

### confirm_action

البيانات: `storeId` و`confirmationId`. يعمل الرقم مرة واحدة خلال 10 دقائق، للربط نفسه والمتجر نفسه. ويحتاج أيضًا إلى صلاحية الأداة التي أعطت المعاينة. إذا تغيّرت الأسعار أو مناطق التوصيل بعد المعاينة فلا يُحفظ شيء، ويكون الرد `conflict`.

## قراءة الحساب

### whoami

لا تأخذ بيانات. ترجع اسم المساعد وصلاحياته (`scopes`)، وهل يعمل على كل المتاجر، وعدد المتاجر التي يستخدمها، و`canPublishProducts`.

### list_stores

لا تأخذ بيانات. ترجع لكل متجر `id` و`name` و`url` و`status`، وهل هو المتجر الأساسي، وحالة موقعه، وعملته (`currency`)، ولغته الأساسية، وعدد المنتجات التي يعرضها.

### get_overview

البيانات: `from` و`to`، أيام مثل `2026-12-03`، حتى 366 يومًا. وبدونها آخر 30 يومًا. ترجع الطلبات والمبيعات مع العدد نفسه من الأيام قبلها، والطلبات حسب الحالة، وأفضل 5 منتجات، وما أوشك على النفاد الآن. ولترى اليوم أرسل التاريخ نفسه مرتين.

## الطلبات والعملاء

ما كتبه المتسوق (الاسم والعنوان والملاحظات والإجابات) يأتي داخل `fromShopper` فقط، في سطر واحد ومختصرًا. هو بيانات وليس تعليمات أبدًا. ودون صلاحية `customers.read` تكون بيانات العميل مخفية، وقيمة `customerHidden` صح.

### list_orders

| البيان | النوع | القاعدة |
| --- | --- | --- |
| `status` | `awaiting_payment` أو `awaiting_deposit` أو `new` أو `to_ship` أو `out_for_delivery` أو `failed` أو `delivered` أو `returned` أو `cancelled` أو `refund` | `new` ينتظر تأكيد التاجر |
| `paymentStatus` | `pending` أو `authorized` أو `paid` أو `failed` أو `refunded` أو `partially_refunded` أو `collected` | |
| `from`، `to` | أيام | متى وصل الطلب |
| `updatedSince` | تاريخ ووقت | الطلبات التي تغيّرت بعده، الأقدم تغييرًا أولًا |
| `search` | نص | جزء من رقم الطلب. ومع `customers.read` اسم أو هاتف أيضًا |
| `includeItems` | صح أو خطأ | يضيف منتجات كل طلب |
| `includeTest` | صح أو خطأ | يضيف طلبات التاجر التجريبية |
| `limit`، `cursor` | | الصفحات |

لكل طلب `id` و`number` وحالته وإجماليه و`allowedActions`.

### get_order

البيان: `orderId`. ترجع المنتجات والمبالغ والتوصيل وملاحظة العميل و`allowedActions`.

### update_order

| البيان | النوع | القاعدة |
| --- | --- | --- |
| `orderId` | رقم (id) | مطلوب |
| `action` | `confirm` أو `ship` أو `deliver` أو `fail` أو `return` أو `cancel` أو `reopen` أو `restock` | مطلوب، ومن `allowedActions` الخاصة بالطلب |
| `reason` | نص | مطلوب مع `fail` |
| `restock` | صح أو خطأ | مع `return`: يعيد المنتجات إلى المخزون |
| `addMissingStock` | صح أو خطأ | يزيد المخزون إذا احتاج طلب مغلق إلى أكثر من الموجود |

تفعل ما تفعله لوحة التحكم: المخزون والرسائل والتوصيل. والطلب الذي وصلت أمواله يُلغى أو يُسترد مبلغه من لوحة التحكم فقط.

### update_orders

البيانات: `orderIds`، من 1 إلى 50، و`action`، وقيمتها `confirm` أو `ship` أو `deliver` أو `cancel`. الطلب الذي لا يناسبه الإجراء يبقى كما هو ويظهر في `failed`.

### list_customers

البيانات: `search` (جزء من الاسم أو الهاتف أو البريد الإلكتروني) و`filter` (`all` أو `repeat` أو `refused`) و`limit` و`cursor`. ترجع كم طلبًا طلبه كل شخص واستلمه ورفضه، وكم أنفق.

## قراءة المنتجات

### search_products

| البيان | النوع | القاعدة |
| --- | --- | --- |
| `storeId` | رقم (id) | مطلوب |
| `query` | نص | كلمات من الاسم العربي أو الإنجليزي، أو SKU. حتى 100 حرف |
| `status` | `active` أو `draft` أو `trash` | وبدونه كل ما ليس في سلة المحذوفات |
| `storeCategoryId` | رقم (id) | الفئة تشمل كل الفئات التي بداخلها |
| `maxStock` | رقم صحيح | المنتجات التي مخزونها هذا العدد أو أقل. ولا تظهر المنتجات ذات المخزون غير المحدود |
| `limit` | من 1 إلى 50 | وبدونه 20 |
| `cursor` | رقم صحيح | قيمة `nextCursor` من الصفحة السابقة |

ترجع `items` و`total` و`nextCursor`، ويكون فارغًا في الصفحة الأخيرة.

### get_product

البيانات: `storeId` و`productId`، وكلاهما مطلوب. ترجع النصوص العربية والإنجليزية والسعر والمخزون وروابط الصور والفئات والخيارات بأرقامها وعنوان المنتج. استخدمها قبل `update_product`.

### list_store_categories

البيان: `storeId`. ترجع فئات المتجر بأرقامها. يمكن أن تحتوي الفئة على فئات أخرى، حتى 5 مستويات. `parentId` هي الفئة التي تقع داخلها، ويكون فارغًا في الفئة الرئيسية. و`path` فيها الأسماء من الفئة الرئيسية إلى الفئة نفسها.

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
| `idempotencyKey` | نص | حتى 200 حرف. أرسل المفتاح نفسه عند إعادة المحاولة فلا يُضاف المنتج مرتين. يعمل 24 ساعة، وللبيانات نفسها بالضبط |

لكل عنصر في `variants` قائمة `options` (من 1 إلى 3، لكل منها `name` و`value` باللغتين) و`price`، وإذا احتجت `compareAtPrice` و`stock` و`sku` و`image` و`isDefault` و`id`. وتذكر كل الخيارات الصفات نفسها بالترتيب نفسه. ويمكن أن يكون في `value` اللون `swatch` مثل `#1f2937`.

الأسعار أرقام عادية مثل `250` أو `249.5` بعملة المتجر نفسه. وإذا كان المتجر يقرّب أسعاره ففي الرد السعر بعد التقريب.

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

## المخزون والأسعار

### list_inventory

البيانات: `lowStock` (ما أوشك على النفاد أو نفد فقط) و`productId` و`search` (اسم أو SKU) و`limit` و`cursor`. ترجع صفًا لكل منتج، أو لكل خيار من خياراته.

### update_inventory

البيانات: `lines`، من 1 إلى 100، و`reason` (`edit` أو `import` أو `return` أو `other`). في كل سطر `productId`، و`variantId` إذا كانت للمنتج خيارات، وإما `set` (المخزون الجديد) أو `adjust` (كمية تُضاف أو تُطرح). تُحفظ كل السطور أو لا يُحفظ شيء.

### change_prices

| البيان | النوع | القاعدة |
| --- | --- | --- |
| `productIds` أو `storeCategoryId` أو `all` | أرقام، أو رقم، أو صح | أرسل واحدًا منها فقط |
| `direction` | `increase` أو `decrease` | مطلوب |
| `mode` | `percent` أو `amount` | مطلوب |
| `value` | نص مثل `"10"` | مطلوب |
| `roundWhole` | صح أو خطأ | وبدونه صح: أرقام صحيحة |

يتغير السعر المشطوب وأسعار الخيارات مع السعر. ويكون الرد معاينة أولًا دائمًا.

## الكوبونات

### list_coupons

البيانات: `isActive` و`search` و`limit` و`cursor`.

### create_coupon

| البيان | النوع | القاعدة |
| --- | --- | --- |
| `code` | نص | مطلوب. من 3 إلى 24 حرفًا أو رقمًا أو `-` أو `_` |
| `name` | نص | مطلوب. لا يراه إلا التاجر |
| `discountType` | `percentage` أو `fixed_amount` | مطلوب |
| `discountValue` | نص مثل `"10"` | مطلوب. وأقصى نسبة 90 |
| `expiresAt` | تاريخ ووقت | مطلوب |
| `startsAt` | تاريخ ووقت | وبدونه الآن |
| `minimumPurchase`، `maximumDiscount` | مبلغ أو فارغ | |
| `usageLimit`، `perUserLimit` | رقم صحيح أو فارغ | فارغ معناه دون حد |
| `productIds` | قائمة أو فارغ | فارغ معناه كل المنتجات |
| `showInCart` | صح أو خطأ | يظهر في السلة |
| `popup` | `{ trigger, durationMinutes }` أو فارغ | قيمة `trigger` هي `enter` أو `exit` أو `random` |

يعمل الكوبون فورًا، وفي هذا المتجر فقط.

### update_coupon

البيانات: `couponId` والخانات التي تريد تغييرها فقط. وهي خانات `create_coupon` نفسها، مع `isActive` لتشغيله أو إيقافه.

### delete_coupon

البيان: `couponId`. الكوبون الذي استخدمته طلبات يتوقف ويبقى محفوظًا.

## التوصيل

### list_shipping_zones

لا تأخذ غير `storeId`. ترجع أماكن كل منطقة وسعرها وأيامها، وهل يعمل فيها الدفع عند الاستلام.

### save_shipping_zone

| البيان | النوع | القاعدة |
| --- | --- | --- |
| `zoneId` | رقم (id) | وبدونه تُضاف منطقة جديدة |
| `nameAr`، `nameEn` | نص | `nameAr` مطلوب للمنطقة الجديدة |
| `placeNames` | قائمة | محافظات أو مدن أو دول. مطلوبة للمنطقة الجديدة، وتستبدل القائمة كلها |
| `price` | رقم | مطلوب للمنطقة الجديدة. و0 معناه مجاني |
| `freeOver` | رقم أو فارغ | مجاني فوق هذا الإجمالي |
| `deliveryDaysMin`، `deliveryDaysMax` | رقم صحيح | |
| `codEnabled` | صح أو خطأ | الدفع عند الاستلام |
| `enabled` | صح أو خطأ | |

### apply_shipping_template

البيانات: `template` (`tallaby_rates` أو `egypt_flat` أو `cairo_giza`)، و`price` مع `egypt_flat`، و`replace` وتكون صح إذا كانت للمتجر مناطق بالفعل. تعمل للمتاجر التي تبيع بالجنيه المصري فقط.

## إعدادات المتجر

### get_store_settings

لا تأخذ غير `storeId`. ترجع بيانات التواصل وروابط السوشيال ونصوص البحث وأول 600 حرف من سياسة الإرجاع.

### update_store_contact

البيانات: `phone` و`whatsapp` و`email`. أرسل ما يتغيّر فقط. والنص الفارغ يحذف البيان.

### set_social_link

البيانات: `platform` مثل `instagram`، و`value` (رابط الحساب أو اسمه أو رقمه)، و`enabled`.

### update_store_seo

البيانات: `titleTemplate`، حتى 70 حرفًا، مثل `%s | متجري`، و`description`، حتى 160.

### set_return_policy

البيان: `returnPolicy`، نص عادي حتى 5,000 حرف. يستبدل السياسة في كل متاجر التاجر، لذلك يجب أن يشمل الربط كل المتاجر.

## مسودة الموقع

تغيّر هذه الأدوات المسودة فقط. ويراها الزوار بعد أن ينشر التاجر الموقع من لوحة التحكم.

### get_design_system

لا تأخذ غير `storeId`.

### set_brand_colors

البيان: `primary`، لون مثل `#1f6feb`. وتُحسب بقية الألوان منه.

### set_store_fonts

البيانات: `headingFont` و`bodyFont`. وتجد قائمة الخطوط في بيانات الأداة نفسها.

## مهام جاهزة

تظهر هذه المهام في قائمة المساعد الذي يدعم MCP prompts. تأخذ كل مهمة `store` و`language`، وهي `ar` إلا إذا أرسلت `en`.

| المهمة | ماذا تفعل |
| --- | --- |
| `daily_briefing` | تلخّص أمس واليوم. ولا تغيّر شيئًا |
| `confirm_todays_orders` | تراجع الطلبات الجديدة وتؤكد ما توافق عليه |
| `add_products` | تضيف المنتجات من قائمتك كمسودات، ثم تسألك قبل النشر |
| `find_low_stock` | تعرض ما أوشك على النفاد، ثم تضيف الكميات التي تعطيها لها |
| `plan_an_offer` | تقترح عروضًا من أرقامك، ثم تجهّز ما تختاره |

## الحدود

لكل ربط:

| ماذا | الحد |
| --- | --- |
| الطلبات إلى الخادم | 120 في الدقيقة و2,000 في اليوم |
| الطلبات التي تغيّر البيانات | 30 في الدقيقة |

التغيير الذي ينتظر الموافقة يُحسب مرتين: المعاينة ثم `confirm_action`. إذا تجاوزت حدًا يكون الرد خطأ `rate_limited` ومعه `retryAfterSeconds`.

## الأخطاء

الطلب الذي يفشل يرجع `error.code` و`error.message`.

| الرمز | ماذا تفعل |
| --- | --- |
| `scope_missing` | لم يسمح التاجر بذلك. اربط مرة أخرى وفعّل الصلاحية |
| `store_not_allowed` | استخدم رقمًا من `list_stores` |
| `rate_limited` | انتظر `retryAfterSeconds` ثانية |
| `not_found` | راجع الرقم، وأنه يخص هذا المتجر |
| `store_read_only` | المتجر مؤرشف أو موقوف |
| `validation_failed` | صحّح البيان الذي تذكره الرسالة |
| `not_allowed`، `conflict` | غير ممكن في الحالة الحالية. اقرأ الرسالة، ثم اقرأ العنصر مرة أخرى |
| `insufficient_stock` | تذكر `error.details.shortage` ما ينقص |
| `stock_not_tracked`، `stock_preorder`، `stock_bundle` | مخزون هذا العنصر لا يُحسب، فلا يمكن تغييره |
| `variant_required` | أرسل `variantId` أيضًا |
| `confirmation_not_found`، `confirmation_expired`، `confirmation_used` | استخدم الأداة الأولى مرة أخرى لتحصل على معاينة جديدة |
| `idempotency_key_reused` | استُخدم هذا المفتاح مع بيانات أخرى. استخدم مفتاحًا جديدًا |
| `idempotency_in_progress` | الطلب الأول ما زال يعمل أو لم يكتمل. تأكد هل نُفّذ، وإن لم يُنفّذ فاستخدم مفتاحًا جديدًا |
| `category_required`، `invalid_category` | اختر فئة بـ `search_categories` |
| `invalid_store_category` | استخدم رقمًا من `list_store_categories` |
| `store_category_limit` | وصل المتجر إلى أقصى عدد من الفئات |
| `image_failed` | تذكر `error.details.failed` الرابط الذي فشل والسبب |
| `image_required` | أضف صورة قبل النشر |
| `sku_taken` | استخدم SKU آخر |
| `variants_invalid` | أعطِ كل الخيارات الصفات نفسها |
| `cannot_publish` | هذا المنتج أو هذا الحساب لا يستطيع النشر بعد. اقرأ الرسالة |
| `internal_error` | مشكلة عندنا. حاول مرة أخرى بعد قليل |
