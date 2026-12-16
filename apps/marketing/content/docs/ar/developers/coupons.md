---
title: API الكوبونات
description: اعرض كوبونات متجرك على طلبي وأضفها وغيّرها واحذفها، مع الحدود والتواريخ والمنتجات المختارة والنافذة المنبثقة.
order: 9
group: المرجع
updated: 2026-12-16
sources:
  - apps/backend/src/rest/routes/coupons.ts
  - packages/lib/src/store-api/coupons/coupons.dto.ts
  - packages/lib/src/store-api/coupons/coupons.lib.ts
  - packages/lib/src/store-api/coupons/coupons.server.ts
---

عناوين الكوبونات في API طلبي تفعل ما تفعله [صفحة الكوبونات](/marketing/coupons): تدير الأكواد التي تخصم نسبة أو مبلغًا من الطلب.

## اعرض الكوبونات

`GET /v1/coupons` · الصلاحية: `store.read`

الأحدث أولًا.

| المعامل | النوع | مطلوب | المعنى |
| --- | --- | --- | --- |
| `isActive` | true أو false | لا | الكوبونات المفعّلة فقط، أو المتوقفة فقط |
| `search` | نص | لا | جزء من الكود أو الاسم |
| `limit`، `cursor` | عدد، نص | لا | [الصفحات](/developers/errors-and-limits#pages) |

```bash
curl "https://api.tallaby.com/v1/coupons?isActive=true" \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": [
    {
      "id": "e4f1b6a8-3c7d-4a92-b05e-6d8c1f2e9a33",
      "code": "WELCOME10",
      "name": "Welcome offer",
      "discountType": "percentage",
      "discountValue": "10.00",
      "minimumPurchase": "300.00",
      "maximumDiscount": null,
      "currency": "EGP",
      "usageLimit": 100,
      "usageCount": 12,
      "perUserLimit": 1,
      "productIds": null,
      "showInCart": false,
      "popup": null,
      "allStores": false,
      "isActive": true,
      "state": "active",
      "discountGiven": "420.00",
      "startsAt": "2026-12-03T09:30:00.000Z",
      "expiresAt": "2027-01-01T00:00:00.000Z",
      "createdAt": "2026-12-03T09:30:00.000Z"
    }
  ],
  "nextCursor": null
}
```

| الخانة | المعنى |
| --- | --- |
| `state` | هل يعمل الآن: `active` (يعمل) أو `scheduled` (لم يبدأ) أو `expired` (انتهى) أو `used_up` (استُخدم كله) أو `off` (متوقف) |
| `discountGiven` | كل ما خصمه من طلبات هذا المتجر. اقرأه من هذه القائمة: يساوي `null` بعد التغيير |
| `allStores` | يعمل في كل متاجر الحساب. إذا كان في الحساب أكثر من متجر فغيّره من لوحة التحكم |

## أضف كوبونًا

`POST /v1/coupons` · الصلاحية: `products.write`

| الخانة | النوع | مطلوب | المعنى |
| --- | --- | --- | --- |
| `code` | نص | نعم | ما يكتبه العميل: من 3 إلى 24 حرفًا إنجليزيًا أو رقمًا أو `-` أو `_`. يُحفظ بحروف كبيرة. وقد يكون متجر آخر على طلبي قد أخذه |
| `name` | نص | نعم | اسم تراه أنت فقط، حتى 80 حرفًا |
| `discountType` | نص | نعم | `percentage` (نسبة) أو `fixed_amount` (مبلغ) أو `free_shipping` (بلا رسوم توصيل في هذا المتجر) |
| `discountValue` | مبلغ | نعم | النسبة، حتى `"90"`، أو المبلغ. مع `free_shipping` أرسل `"0"` |
| `expiresAt` | وقت | نعم | متى يتوقف |
| `startsAt` | وقت | لا | متى يبدأ. إذا تركته: الآن |
| `minimumPurchase` | مبلغ أو null | لا | أقل طلب يعمل عليه |
| `maximumDiscount` | مبلغ أو null | لا | أكثر ما تخصمه النسبة |
| `usageLimit` | عدد أو null | لا | كم مرة يُستخدم في المجموع |
| `perUserLimit` | عدد أو null | لا | كم مرة يستخدمه العميل الواحد |
| `productIds` | قائمة أرقام (id) أو null | لا | هذه المنتجات فقط، حتى 500. `null`: كل المنتجات |
| `showInCart` | true أو false | لا | اعرضه للعملاء في السلة |
| `popup` | كائن أو null | لا | اعرضه في نافذة منبثقة في المتجر |
| `popup.trigger` | نص | نعم | متى تظهر: `enter` عند الدخول، أو `exit` عند الخروج، أو `random` في وقت عشوائي |
| `popup.durationMinutes` | عدد | نعم | كم دقيقة أمام الزائر ليستخدمه، حتى 43,200 (30 يومًا) |

```bash
curl -X POST https://api.tallaby.com/v1/coupons \
  -H "Authorization: Bearer $TALLABY_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: coupon-welcome10" \
  -d '{
    "code": "WELCOME10",
    "name": "Welcome offer",
    "discountType": "percentage",
    "discountValue": "10",
    "minimumPurchase": "300",
    "usageLimit": 100,
    "perUserLimit": 1,
    "expiresAt": "2027-01-01T00:00:00Z"
  }'
```

يصلك `201` والكوبون، وهو هنا مختصر:

```json
{
  "data": {
    "id": "e4f1b6a8-3c7d-4a92-b05e-6d8c1f2e9a33",
    "code": "WELCOME10",
    "discountType": "percentage",
    "discountValue": "10.00",
    "usageCount": 0,
    "isActive": true,
    "state": "active"
  }
}
```

## غيّر كوبونًا

`PATCH /v1/coupons/{id}` · الصلاحية: `products.write`

أرسل الخانات التي تغيّرها فقط: أي خانة من [الكوبون الجديد](#add-a-coupon)، أو هذه الخانة.

| الخانة | النوع | مطلوب | المعنى |
| --- | --- | --- | --- |
| `isActive` | true أو false | لا | فعّل الكوبون أو أوقفه |

```bash
curl -X PATCH https://api.tallaby.com/v1/coupons/e4f1b6a8-3c7d-4a92-b05e-6d8c1f2e9a33 \
  -H "Authorization: Bearer $TALLABY_KEY" \
  -H "Content-Type: application/json" \
  -d '{"isActive": false}'
```

```json
{
  "data": {
    "id": "e4f1b6a8-3c7d-4a92-b05e-6d8c1f2e9a33",
    "code": "WELCOME10",
    "isActive": false,
    "state": "off"
  }
}
```

## احذف كوبونًا

`DELETE /v1/coupons/{id}` · الصلاحية: `products.write`

```bash
curl -X DELETE https://api.tallaby.com/v1/coupons/e4f1b6a8-3c7d-4a92-b05e-6d8c1f2e9a33 \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": { "couponId": "e4f1b6a8-3c7d-4a92-b05e-6d8c1f2e9a33", "result": "deleted" }
}
```

إذا استُخدم الكوبون في طلبات سابقة تكون `result` هي `turned_off`: يتوقف ويبقى في سجل تلك الطلبات.
