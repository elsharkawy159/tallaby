---
title: Store and reports API
description: Read your Tallaby store's details and its numbers for the days you choose, with orders, sales, best products and low stock.
order: 4
group: Reference
updated: 2026-12-16
sources:
  - apps/backend/src/rest/routes/store.ts
  - packages/lib/src/store-api/store/store.dto.ts
  - packages/lib/src/store-api/store/store.server.ts
---

Two addresses of the Tallaby API tell you about your store: one gives its details, the other its numbers.

## Get the store

`GET /v1/store` · Permission: `store.read`

No parameters. It is a good first request to check a key.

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

| Field | Meaning |
| --- | --- |
| `url` | The store's address: its own domain if it has one |
| `currency` | The currency of every price in this store |
| `status` | `active`, `archived` or `suspended`. Only an active store can be changed |
| `website` | `published`: visitors can open it. `draft`: never published. `unpublished`: turned off |

## Get the store's numbers

`GET /v1/overview` · Permission: `store.read`

Orders and sales between two days, and for the same number of days before them, to compare.

| Parameter | Type | Required | Meaning |
| --- | --- | --- | --- |
| `from` | day | No | The first day, such as `2026-11-04`. Left out: 30 days up to `to` |
| `to` | day | No | The last day, included. Left out: today |

You can ask for 366 days at most.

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

| Field | Meaning |
| --- | --- |
| `orders` | Orders placed in these days. Cancelled ones count. Test orders and unfinished card payments don't |
| `sales` | The price of the items in them, without cancelled, returned and refunded orders, and without delivery |
| `previous` | The same two numbers for the days right before |
| `ordersByStatus` | Where those orders are now, by [status](/developers/orders#order-statuses) |
| `bestProducts` | The 5 products that sold for the most |
| `lowStock` | What is running out now, whatever days you asked for: how many items, and the lowest 10 |
