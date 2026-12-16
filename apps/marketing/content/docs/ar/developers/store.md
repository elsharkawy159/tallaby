---
title: API المتجر والتقارير
description: اقرأ بيانات متجرك على طلبي وأرقامه في الأيام التي تختارها، وفيها الطلبات والمبيعات وأفضل المنتجات والمخزون المنخفض.
order: 4
group: المرجع
updated: 2026-12-16
sources:
  - apps/backend/src/rest/routes/store.ts
  - packages/lib/src/store-api/store/store.dto.ts
  - packages/lib/src/store-api/store/store.server.ts
---

في API طلبي عنوانان عن متجرك: واحد يعطيك بياناته، والآخر أرقامه.

## اقرأ المتجر

`GET /v1/store` · الصلاحية: `store.read`

دون معاملات. وهو أول طلب مناسب لتتأكد أن المفتاح يعمل.

```bash
curl https://api.tallaby.com/v1/store \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": {
    "id": "3e1d7a52-6f0b-4a8e-9b1c-5d2f8e7a4c90",
    "name": "Example store",
    "url": "https://example.mytallaby.com",
    "subdomain": "example",
    "customDomain": null,
    "description": "Cotton clothes.",
    "category": { "ar": "أزياء", "en": "Fashion" },
    "currency": "EGP",
    "defaultLanguage": "ar",
    "timeZone": "Africa/Cairo",
    "status": "active",
    "website": "published",
    "contact": { "phone": null, "whatsapp": null, "email": "hello@example.com" },
    "createdAt": "2026-10-01T08:00:00.000Z"
  }
}
```

| الخانة | المعنى |
| --- | --- |
| `url` | عنوان المتجر: نطاقه الخاص إذا كان له نطاق |
| `currency` | عملة كل الأسعار في هذا المتجر |
| `status` | `active` (فعّال) أو `archived` (مؤرشف) أو `suspended` (موقوف). التغيير ممكن في المتجر الفعّال فقط |
| `website` | `published`: يفتحه الزوار. `draft`: لم يُنشر قط. `unpublished`: أوقفته |

## اقرأ أرقام المتجر

`GET /v1/overview` · الصلاحية: `store.read`

الطلبات والمبيعات بين يومين، ولعدد الأيام نفسه قبلهما للمقارنة.

| المعامل | النوع | مطلوب | المعنى |
| --- | --- | --- | --- |
| `from` | يوم | لا | أول يوم، مثل `2026-11-04`. إذا تركته: 30 يومًا حتى `to` |
| `to` | يوم | لا | آخر يوم، وهو داخل في الحساب. إذا تركته: اليوم |

يمكنك طلب 366 يومًا على الأكثر.

```bash
curl "https://api.tallaby.com/v1/overview?from=2026-11-04&to=2026-12-03" \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": {
    "from": "2026-11-04",
    "to": "2026-12-03",
    "currency": "EGP",
    "orders": 42,
    "sales": "14658.00",
    "previous": { "orders": 30, "sales": "10470.00" },
    "ordersByStatus": [
      { "status": "new", "orders": 5 },
      { "status": "delivered", "orders": 31 }
    ],
    "bestProducts": [
      {
        "productId": "6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10",
        "title": "Cotton shirt",
        "units": 21,
        "orders": 19,
        "sales": "7329.00"
      }
    ],
    "lowStock": { "count": 0, "items": [] }
  }
}
```

| الخانة | المعنى |
| --- | --- |
| `orders` | الطلبات في هذه الأيام. تُحسب الملغية، ولا تُحسب طلبات التجربة ولا مدفوعات البطاقة التي لم تكتمل |
| `sales` | ثمن ما فيها من منتجات، دون الطلبات الملغية والمرتجعة والمستردة، ودون التوصيل |
| `previous` | الرقمان نفسهما للأيام التي قبلها مباشرة |
| `ordersByStatus` | أين وصلت هذه الطلبات الآن، حسب [الحالة](/developers/orders#order-statuses) |
| `bestProducts` | أعلى 5 منتجات في قيمة المبيعات |
| `lowStock` | ما يقارب النفاد الآن، مهما كانت الأيام التي طلبتها: عددها، وأقل 10 منها |
