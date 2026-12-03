---
title: API المخزون
description: اقرأ مخزون كل منتج وكل تركيبة في متجرك على طلبي، وغيّر حتى 100 منها في طلب واحد آمن.
order: 6
group: المرجع
updated: 2026-12-03
sources:
  - apps/backend/src/rest/routes/inventory.ts
  - packages/lib/src/store-api/inventory/inventory.dto.ts
  - packages/lib/src/store-api/inventory/inventory.lib.ts
  - packages/lib/src/store-api/inventory/inventory.server.ts
---

عناوين المخزون في API طلبي تقرأ مخزونك وتغيّره. المنتج الذي ليس له تركيبات سطر واحد، والمنتج الذي له تركيبات، مثل المقاسات والألوان، له سطر لكل تركيبة.

## اعرض المخزون

`GET /v1/inventory` · الصلاحية: `store.read`

| المعامل | النوع | مطلوب | المعنى |
| --- | --- | --- | --- |
| `lowStock` | true أو false | لا | `true`: ما وصل إلى حد المخزون المنخفض أو أقل فقط، ومنه ما نفد |
| `productId` | رقم (id) | لا | هذا المنتج وتركيباته فقط |
| `search` | نص | لا | جزء من اسم المنتج أو من SKU |
| `limit`، `cursor` | عدد، نص | لا | [الصفحات](/developers/errors-and-limits#pages) |

```bash
curl "https://api.tallaby.com/v1/inventory?lowStock=true" \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": [
    {
      "productId": "6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10",
      "variantId": null,
      "title": "Cotton shirt",
      "variantTitle": null,
      "sku": "SHIRT-01",
      "status": "active",
      "tracking": "tracked",
      "stock": 3,
      "lowStockLevel": 5,
      "isLow": true
    }
  ],
  "nextCursor": null
}
```

تقول `tracking` كيف يعمل المخزون:

| `tracking` | المعنى | هل تغيّره من هنا؟ |
| --- | --- | --- |
| `tracked` | تخصم منه الطلبات | نعم |
| `unlimited` | لا ينفد أبدًا، و`stock` تساوي `null` | لا |
| `preorder` | يُباع قبل وصوله، فلا يُحسب | لا |
| `bundle` | مخزونه هو مخزون المنتجات التي بداخله | لا. غيّر تلك المنتجات |

هنا يُحسب كل سطر وحده. لمخزون المنتج كله بكل تركيباته معًا استخدم [`maxStock` في المنتجات](/developers/products#list-products).

## غيّر المخزون

`POST /v1/inventory` · الصلاحية: `products.write`

| الخانة | النوع | مطلوب | المعنى |
| --- | --- | --- | --- |
| `lines` | قائمة | نعم | من 1 إلى 100 عنصر تغيّره |
| `lines[].productId` | رقم (id) | نعم | المنتج |
| `lines[].variantId` | رقم (id) أو null | لا | التركيبة. تحتاج إليها عندما تكون للمنتج تركيبات |
| `lines[].adjust` | عدد | لا | ما تضيفه، أو ما تخصمه بعلامة ناقص مثل `-2` |
| `lines[].set` | عدد | لا | المخزون الجديد بعد أن عددته |
| `reason` | نص | لا | لسجل المخزون: `edit` (الافتراضي) أو `import` أو `return` أو `other` |

أرسل `adjust` أو `set` في كل سطر، وليس الاثنين. `adjust` أكثر أمانًا والطلبات تصل، لأنها لا تمحو ما خصمته الطلبات.

```bash
curl -X POST https://api.tallaby.com/v1/inventory \
  -H "Authorization: Bearer $TALLABY_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: restock-2026-12-03-001" \
  -d '{
    "lines": [
      {"productId": "6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10", "adjust": 10}
    ],
    "reason": "edit"
  }'
```

```json
{
  "data": {
    "changed": 1,
    "lines": [
      {
        "productId": "6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10",
        "variantId": null,
        "before": 3,
        "after": 13
      }
    ]
  }
}
```

تتغير كل السطور أو لا يتغير شيء. إذا كان سطر خاطئًا فلا يُحفظ شيء، وفي `details.lines` داخل الخطأ كل سطر فيه مشكلة. ويبدأ `index` من 0.
