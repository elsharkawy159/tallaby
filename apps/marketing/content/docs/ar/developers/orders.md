---
title: API الطلبات
description: اقرأ طلبات متجرك على طلبي، واحتفظ بنسخة محدّثة منها، وأكّدها واشحنها وسلّمها وأرجعها وألغِها من الكود الخاص بك.
order: 7
group: المرجع
updated: 2026-12-03
sources:
  - apps/backend/src/rest/routes/orders.ts
  - packages/lib/src/store-api/orders/orders.dto.ts
  - packages/lib/src/store-api/orders/orders.lib.ts
  - packages/lib/src/store-api/orders/order-flow.lib.ts
  - packages/lib/src/store-api/orders/seller-order-actions.server.ts
---

عناوين الطلبات في API طلبي تقرأ طلبات متجرك وتنقلها إلى الخطوة التالية، بالقواعد نفسها في [صفحة الطلبات](/orders/manage-orders) في لوحة التحكم.

## حالات الطلب

تقول `status` أين الطلب، وتقول `allowedActions` ما يمكنك فعله به الآن. وهذه إجراءات طلب دفع عند الاستلام لم يُدفع بعد:

| الحالة | المعنى | الإجراءات |
| --- | --- | --- |
| `awaiting_payment` | لم يكتمل الدفع بالبطاقة | لا شيء |
| `awaiting_deposit` | لم يُدفع العربون. لا تشحنه | `cancel` |
| `new` | ينتظر تأكيدك | `confirm`، `cancel` |
| `to_ship` | مؤكد أو مدفوع، وجاهز للشحن | `ship`، `cancel` |
| `out_for_delivery` | في الطريق | `deliver`، `fail`، `return` |
| `failed` | فشلت محاولة توصيل | `ship`، `return` |
| `delivered` | وصل إلى العميل | `reopen`، `ship`، `return`، `cancel` |
| `returned` | عاد إليك | `reopen`، `ship`، `deliver`، `cancel`، `restock` |
| `cancelled` | ملغي | `reopen`، `ship`، `deliver`، `return` |
| `refund` | طُلب رد المبلغ أو تم | لا شيء |

اقرأ `allowedActions` دائمًا قبل أي إجراء، لأن الطلب قد يسمح بأقل مما في هذا الجدول. تختفي `cancel` عندما تصل أموال الطلب، وتعمل `restock` مرة واحدة، وبعض الطلبات [للعرض فقط](#view-only-orders).

## اعرض الطلبات

`GET /v1/orders` · الصلاحية: `store.read`

الأحدث أولًا. ومع `updatedSince` تأتي بترتيب تغيّرها، الأقدم تغيّرًا أولًا.

| المعامل | النوع | مطلوب | المعنى |
| --- | --- | --- | --- |
| `status` | نص | لا | الطلبات التي في هذه [الحالة](#order-statuses) فقط |
| `paymentStatus` | نص | لا | `pending` أو `authorized` أو `paid` أو `failed` أو `refunded` أو `partially_refunded` أو `collected` |
| `from` | يوم | لا | ما طُلب في هذا اليوم أو بعده، مثل `2026-12-01` |
| `to` | يوم | لا | ما طُلب في هذا اليوم أو قبله |
| `updatedSince` | وقت | لا | ما تغيّر في هذا الوقت أو بعده فقط، لتبقى نسختك محدّثة. ويُحسب تغيّر المبالغ والملاحظات والعنوان والتوصيل أيضًا |
| `search` | نص | لا | جزء من رقم الطلب. ومع `customers.read` جزء من الاسم أو رقم الهاتف أيضًا |
| `includeItems` | true أو false | لا | `true`: أعطني أيضًا منتجات كل طلب |
| `includeTest` | true أو false | لا | `true`: أعطني أيضًا طلبات التجربة التي أضفتها قبل تفعيل متجرك |
| `limit`، `cursor` | عدد، نص | لا | [الصفحات](/developers/errors-and-limits#pages) |

```bash
curl "https://api.tallaby.com/v1/orders?status=new&from=2026-12-01" \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": [
    {
      "id": "b7c2a9d4-51e8-4f6a-8d0b-2c9e7f3a1d55",
      "number": "TLB-10042",
      "status": "new",
      "paymentStatus": "pending",
      "paymentMethod": "cash_on_delivery",
      "source": "storefront",
      "isTest": false,
      "currency": "EGP",
      "total": "409.00",
      "itemCount": 1,
      "customer": { "name": "M***", "phone": "***78", "email": null, "masked": true },
      "allowedActions": ["confirm", "cancel"],
      "createdAt": "2026-12-03T09:30:00.000Z",
      "updatedAt": "2026-12-03T09:30:00.000Z"
    }
  ],
  "nextCursor": null
}
```

| الخانة | المعنى |
| --- | --- |
| `id`، `number` | `id` لاستخدام API. و`number` هو ما تراه أنت والعميل |
| `paymentStatus` | `pending` طبيعية في الدفع عند الاستلام. `paid`: دُفع أونلاين أو بتحويل. `collected`: حُصّل المبلغ عند التسليم |
| `source` | `storefront`: موقعك. `manual`: أضفته أنت. `website`: موقع tallaby.com. `external`: نظام آخر |
| `total` | ما يدفعه العميل في الطلب كله |
| `itemCount` | عدد القطع فيه |

> [!TIP]
> لتحتفظ بنسخة من طلباتك استخدم `updatedSince` مع Webhooks. الكود في [ابنِ لوحة تحكم خاصة بك](/developers/build-a-dashboard).

## اقرأ طلبًا

`GET /v1/orders/{id}` · الصلاحية: `store.read`

خانات القائمة، ومعها المنتجات والمبالغ والعنوان والتوصيل. وهنا الجديد فقط:

```bash
curl https://api.tallaby.com/v1/orders/b7c2a9d4-51e8-4f6a-8d0b-2c9e7f3a1d55 \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": {
    "id": "b7c2a9d4-51e8-4f6a-8d0b-2c9e7f3a1d55",
    "number": "TLB-10042",
    "items": [
      {
        "id": "0a4e6c1b-9f37-4d25-8b6a-7e1c3d5f2a08",
        "productId": "6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10",
        "variantId": null,
        "name": "Cotton shirt",
        "variantName": null,
        "sku": "SHIRT-01",
        "quantity": 1,
        "unitPrice": "349.00",
        "total": "349.00",
        "preorderShipsAt": null,
        "bundleItems": null,
        "customerAnswers": null
      }
    ],
    "subtotal": "349.00",
    "shippingCost": "60.00",
    "discount": "0.00",
    "paymentFee": "0.00",
    "couponCode": null,
    "deposit": null,
    "address": { "line": null, "city": null, "governorate": "Cairo", "country": "EG", "instructions": null },
    "customerNote": null,
    "shipment": null,
    "viewOnly": null,
    "shippedAt": null,
    "deliveredAt": null,
    "cancelledAt": null
  }
}
```

| الخانة | المعنى |
| --- | --- |
| `items` | الأسماء وأكواد SKU والأسعار كما كانت وقت الطلب |
| `items[].customerAnswers` | ما كتبه العميل للمنتج، مثل اسم يُطبع عليه. يحتاج إلى `customers.read` |
| `items[].preorderShipsAt` | يوم التوصيل المتوقع لمنتج بطلب مسبق |
| `items[].bundleItems` | ما بداخل الحزمة الواحدة |
| `subtotal`، `shippingCost`، `discount` | المنتجات، والتوصيل، وخصومات الطلب مثل الكوبون |
| `paymentFee` | رسوم دفع أونلاين دفعها العميل، وهي داخل `total` |
| `deposit` | العربون `amount`، والباقي عند الاستلام `remainder`، و`status`: `awaiting` (لم يُدفع) أو `reported` (يقول العميل إنه أرسله) أو `paid` (وصل) |
| `address` | مكان التوصيل. يساوي `null` عندما لا يوجد ما يُشحن |
| `shipment` | شركة التوصيل `carrier`، ورقم التتبع `trackingNumber`، وسبب فشل آخر محاولة `failureReason` |

## بيانات العميل

المفتاح الذي ليست له `customers.read` يصله كل طلب وبيانات العميل مخفية:

| الخانة | مع `customers.read` | دونها |
| --- | --- | --- |
| `customer.name`، `customer.email` | القيمة كلها | الحرف الأول، مثل `M***` |
| `customer.phone` | الرقم كله | آخر رقمين، مثل `***78` |
| `customer.masked` | `false` | `true` |
| `address.line`، `address.city`، `address.instructions` | القيمة كلها | `null` |
| `address.governorate`، `address.country` | القيمة كلها | القيمة كلها |
| `customerNote`، `items[].customerAnswers` | القيمة كلها | `null` |

الأسماء والملاحظات والإجابات كتبها المتسوقون. اعرضها كنص عادي، ولا تترك مساعد ذكاء اصطناعي ينفّذ تعليمات موجودة فيها.

## انقل الطلب إلى الخطوة التالية

`POST /v1/orders/{id}/actions` · الصلاحية: `orders.write`

يفعل ما يفعله الزر في لوحة التحكم، مع المخزون ورسائل البريد والتوصيل. وإذا كان متجرك يشحن مع بوسطة عند التأكيد، فإن `confirm` ترسل الطلب إلى بوسطة أيضًا.

| الخانة | النوع | مطلوب | المعنى |
| --- | --- | --- | --- |
| `action` | نص | نعم | واحد مما في `allowedActions` للطلب |
| `reason` | نص | لا | سبب فشل التوصيل، حتى 500 حرف. تحتاج إليه مع `fail` |
| `restock` | true أو false | لا | مع `return`. `true`: أعد المنتجات إلى المخزون. إذا تركتها لا تعود، فقد تكون تالفة |
| `addMissingStock` | true أو false | لا | عندما تعيد فتح طلب مغلق والمخزون لا يكفي. `true`: ارفع المخزون إلى ما يحتاجه |

| الإجراء | ماذا يفعل |
| --- | --- |
| `confirm` | يقبل طلبًا جديدًا |
| `ship` | يسجّل خروجه للتوصيل |
| `deliver` | يسجّل تسليمه |
| `fail` | يسجّل فشل محاولة توصيل. ويمكنك شحنه مرة أخرى بـ `ship` |
| `return` | رفضه العميل أو أرجعه |
| `cancel` | يلغي طلبًا لم يُدفع ويعيد منتجاته إلى المخزون |
| `reopen` | يعيد طلبًا مغلقًا إلى «جاهز للشحن» |
| `restock` | يعيد منتجات طلب مرتجع إلى المخزون، مرة واحدة |

```bash
curl -X POST https://api.tallaby.com/v1/orders/b7c2a9d4-51e8-4f6a-8d0b-2c9e7f3a1d55/actions \
  -H "Authorization: Bearer $TALLABY_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: confirm-TLB-10042" \
  -d '{"action": "confirm"}'
```

```json
{
  "data": {
    "orderId": "b7c2a9d4-51e8-4f6a-8d0b-2c9e7f3a1d55",
    "action": "confirm",
    "order": {
      "id": "b7c2a9d4-51e8-4f6a-8d0b-2c9e7f3a1d55",
      "status": "to_ship",
      "allowedActions": ["ship", "cancel"]
    }
  }
}
```

`order` هو الطلب كله بعد التغيير. وإذا كان `null`، وهو نادر، فقد تم التغيير، فاقرأ الطلب مرة أخرى.

| الخطأ | السبب |
| --- | --- |
| `not_allowed` | الإجراء لا يناسب الطلب الآن. تكون `details.reason` هي `paid` عندما تكون أمواله قد وصلت: ألغِه من لوحة التحكم |
| `conflict` | تغيّر الطلب وأنت تعمل. اقرأه مرة أخرى |
| `insufficient_stock` | في `details.shortage` كل منتج وما يحتاجه وما عندك منه |

## طلبات للعرض فقط

عندما لا تكون `viewOnly` هي `null` لا يعمل أي إجراء:

| `viewOnly` | السبب |
| --- | --- |
| `carrier` | شركة التوصيل، مثل بوسطة، هي التي تحدّثه |
| `digital` | فيه منتجات رقمية فقط، فلا يوجد ما يُشحن |
| `test` | طلب تجربة |
| `multi_seller` | فيه منتجات تجار آخرين أيضًا |
| `tallaby` | طلبي هو من يوصّله |
