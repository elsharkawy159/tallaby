---
title: Customers API
description: Read the people who ordered from your Tallaby store, with how many orders they received, refused or cancelled, and what they spent.
order: 8
group: Reference
updated: 2026-12-03
sources:
  - apps/backend/src/rest/routes/customers.ts
  - packages/lib/src/store-api/customers/customers.dto.ts
  - packages/lib/src/store-api/customers/customers.server.ts
---

The customers address of the Tallaby API lists everyone who ordered from your store, the last buyer first. It only reads, because customers come from orders.

> [!WARNING]
> Names, phones and addresses are personal data. Take only what you need, keep it on your server, and delete what you no longer use.

## List customers

`GET /v1/customers` · Permission: `customers.read`

| Parameter | Type | Required | Meaning |
| --- | --- | --- | --- |
| `search` | text | No | Part of a name, phone or email |
| `filter` | text | No | `all` (the default), `repeat` for two orders or more, or `refused` for people who refused or returned an order |
| `limit`, `cursor` | number, text | No | [Pages](/developers/errors-and-limits#pages) |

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

| Field | Meaning |
| --- | --- |
| `id` | The customer in this store. It can hold their phone, so treat it as personal data too |
| `name`, `governorate`, `city` | From their latest order |
| `orders` | All their orders, without test orders |
| `delivered` | Orders they received |
| `refused` | Orders they refused or returned |
| `cancelled` | Orders that were cancelled or refunded |
| `deliveryRate` | Delivered orders out of delivered and refused ones, 0 to 100. `null` before any order ends |
| `totalSpent` | Their orders that weren't cancelled, refused or refunded |

To find the orders of one customer, [search orders](/developers/orders#list-orders) by their phone.
