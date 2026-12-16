---
title: Coupons API
description: List, add, change and delete the coupons of your Tallaby store, with limits, dates, chosen products and the pop-up.
order: 9
group: Reference
updated: 2026-12-16
sources:
  - apps/backend/src/rest/routes/coupons.ts
  - packages/lib/src/store-api/coupons/coupons.dto.ts
  - packages/lib/src/store-api/coupons/coupons.lib.ts
  - packages/lib/src/store-api/coupons/coupons.server.ts
---

The coupons addresses of the Tallaby API do what the [coupons page](/marketing/coupons) does: they manage codes that take a percent or an amount off an order.

## List coupons

`GET /v1/coupons` · Permission: `store.read`

Newest first.

| Parameter | Type | Required | Meaning |
| --- | --- | --- | --- |
| `isActive` | true or false | No | Only coupons that are turned on, or only those turned off |
| `search` | text | No | Part of the code or the name |
| `limit`, `cursor` | number, text | No | [Pages](/developers/errors-and-limits#pages) |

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

| Field | Meaning |
| --- | --- |
| `state` | Whether it works now: `active`, `scheduled` (not started), `expired`, `used_up` or `off` |
| `discountGiven` | What it took off this store's orders in all. Read it from this list: it is `null` after a change |
| `allStores` | It works in every store of the account. With more than one store, change it in the dashboard |

## Add a coupon

`POST /v1/coupons` · Permission: `products.write`

| Field | Type | Required | Meaning |
| --- | --- | --- | --- |
| `code` | text | Yes | What customers type: 3 to 24 English letters, digits, `-` or `_`. Saved in capitals. Another store on Tallaby may have taken it |
| `name` | text | Yes | A name only you see, up to 80 letters |
| `discountType` | text | Yes | `percentage`, `fixed_amount`, or `free_shipping` (no delivery fee on this store) |
| `discountValue` | money | Yes | The percent, up to `"90"`, or the amount. For `free_shipping`, send `"0"` |
| `expiresAt` | time | Yes | When it stops working |
| `startsAt` | time | No | When it starts. Left out: now |
| `minimumPurchase` | money or null | No | The smallest order it works on |
| `maximumDiscount` | money or null | No | The most a percentage takes off |
| `usageLimit` | number or null | No | How many times it can be used in all |
| `perUserLimit` | number or null | No | How many times one customer can use it |
| `productIds` | list of ids or null | No | Only these products, up to 500. `null`: every product |
| `showInCart` | true or false | No | Show it to customers in the cart |
| `popup` | object or null | No | Show it in a pop-up on the store |
| `popup.trigger` | text | Yes | When it shows: `enter` on arrival, `exit` on leaving, or `random` |
| `popup.durationMinutes` | number | Yes | Minutes the visitor has to use it, up to 43,200 (30 days) |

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

You get `201` and the coupon, here shortened:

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

## Change a coupon

`PATCH /v1/coupons/{id}` · Permission: `products.write`

Send only the fields to change: any field of [a new coupon](#add-a-coupon), or this one.

| Field | Type | Required | Meaning |
| --- | --- | --- | --- |
| `isActive` | true or false | No | Turn the coupon on or off |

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

## Delete a coupon

`DELETE /v1/coupons/{id}` · Permission: `products.write`

```bash
curl -X DELETE https://api.tallaby.com/v1/coupons/e4f1b6a8-3c7d-4a92-b05e-6d8c1f2e9a33 \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": { "couponId": "e4f1b6a8-3c7d-4a92-b05e-6d8c1f2e9a33", "result": "deleted" }
}
```

If orders already used the coupon, `result` is `turned_off`: it stops working and stays in their history.
