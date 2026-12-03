---
title: Inventory API
description: Read the stock of every product and variant in your Tallaby store, and change up to 100 of them in one safe request.
order: 6
group: Reference
updated: 2026-12-03
sources:
  - apps/backend/src/rest/routes/inventory.ts
  - packages/lib/src/store-api/inventory/inventory.dto.ts
  - packages/lib/src/store-api/inventory/inventory.lib.ts
  - packages/lib/src/store-api/inventory/inventory.server.ts
---

The inventory addresses of the Tallaby API read and change your stock. A product without variants is one line, and a product with variants has a line for each.

## List stock

`GET /v1/inventory` · Permission: `store.read`

| Parameter | Type | Required | Meaning |
| --- | --- | --- | --- |
| `lowStock` | true or false | No | `true`: only items at their low-stock level or below, sold-out ones included |
| `productId` | id | No | Only this product and its variants |
| `search` | text | No | Part of a product's name or SKU |
| `limit`, `cursor` | number, text | No | [Pages](/developers/errors-and-limits#pages) |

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

`tracking` says how the stock works:

| `tracking` | Meaning | Can you change it here? |
| --- | --- | --- |
| `tracked` | Orders take from it | Yes |
| `unlimited` | It never runs out, and `stock` is `null` | No |
| `preorder` | Sold before it arrives, so it isn't counted | No |
| `bundle` | Its stock is that of the products inside it | No. Change those products |

Each line counts on its own here. For the stock of a whole product, all its variants together, use [`maxStock` in the products](/developers/products#list-products).

## Change stock

`POST /v1/inventory` · Permission: `products.write`

| Field | Type | Required | Meaning |
| --- | --- | --- | --- |
| `lines` | list | Yes | 1 to 100 items to change |
| `lines[].productId` | id | Yes | The product |
| `lines[].variantId` | id or null | No | The variant. Needed when the product has variants |
| `lines[].adjust` | number | No | Units to add, or to take off with a minus, such as `-2` |
| `lines[].set` | number | No | The new stock, after you counted it |
| `reason` | text | No | For the stock history: `edit` (the default), `import`, `return` or `other` |

Send `adjust` or `set` on each line, not both. `adjust` is safer while orders are coming in, because it doesn't overwrite what they took.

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

All the lines change, or none. If one is wrong, nothing is saved, and `details.lines` in the error names every line with a problem. Its `index` starts at 0.
