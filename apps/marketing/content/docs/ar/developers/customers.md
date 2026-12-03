---
title: API العملاء
description: اقرأ من اشترى من متجرك على طلبي، وكم طلبًا استلم أو رفض أو ألغى، وكم أنفق.
order: 8
group: المرجع
updated: 2026-12-03
sources:
  - apps/backend/src/rest/routes/customers.ts
  - packages/lib/src/store-api/customers/customers.dto.ts
  - packages/lib/src/store-api/customers/customers.server.ts
---

عنوان العملاء في API طلبي يعرض كل من طلب من متجرك، وآخر من اشترى أولًا. وهو للقراءة فقط، لأن العملاء يأتون من الطلبات.

> [!WARNING]
> الأسماء وأرقام الهواتف والعناوين بيانات شخصية. خذ ما تحتاجه فقط، واحفظه على الخادم الخاص بك، واحذف ما لم تعد تستخدمه.

## اعرض العملاء

`GET /v1/customers` · الصلاحية: `customers.read`

| المعامل | النوع | مطلوب | المعنى |
| --- | --- | --- | --- |
| `search` | نص | لا | جزء من اسم أو رقم هاتف أو بريد إلكتروني |
| `filter` | نص | لا | `all` (الافتراضي)، أو `repeat` لمن له طلبان أو أكثر، أو `refused` لمن رفض طلبًا أو أرجعه |
| `limit`، `cursor` | عدد، نص | لا | [الصفحات](/developers/errors-and-limits#pages) |

```bash
curl "https://api.tallaby.com/v1/customers?filter=repeat" \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": [
    {
      "id": "p:01000000000",
      "name": "Customer name",
      "phone": "01000000000",
      "email": null,
      "governorate": "Cairo",
      "city": "Nasr City",
      "orders": 3,
      "delivered": 2,
      "refused": 0,
      "cancelled": 0,
      "deliveryRate": 100,
      "totalSpent": "1047.00",
      "currency": "EGP",
      "firstOrderAt": "2026-10-12T17:05:00.000Z",
      "lastOrderAt": "2026-12-03T09:30:00.000Z"
    }
  ],
  "nextCursor": null
}
```

| الخانة | المعنى |
| --- | --- |
| `id` | العميل في هذا المتجر. قد يكون فيه رقم هاتفه، فعامله كبيانات شخصية أيضًا |
| `name`، `governorate`، `city` | من آخر طلب له |
| `orders` | كل طلباته، دون طلبات التجربة |
| `delivered` | الطلبات التي استلمها |
| `refused` | الطلبات التي رفضها أو أرجعها |
| `cancelled` | الطلبات التي أُلغيت أو رُدّ مبلغها |
| `deliveryRate` | نسبة ما استلمه مما استلمه ورفضه، من 0 إلى 100. تساوي `null` قبل أن ينتهي أي طلب |
| `totalSpent` | طلباته التي لم تُلغَ ولم تُرفض ولم يُردّ مبلغها |

لتجد طلبات عميل واحد [ابحث في الطلبات](/developers/orders#list-orders) برقم هاتفه.
