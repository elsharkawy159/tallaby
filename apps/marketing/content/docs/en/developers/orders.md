---
title: Orders API
description: List and read the orders of your Tallaby store, keep a copy in sync, and confirm, ship, deliver, return or cancel them from your code.
order: 7
group: Reference
updated: 2026-12-03
sources:
  - apps/backend/src/rest/routes/orders.ts
  - packages/lib/src/store-api/orders/orders.dto.ts
  - packages/lib/src/store-api/orders/orders.lib.ts
  - packages/lib/src/store-api/orders/order-flow.lib.ts
  - packages/lib/src/store-api/orders/seller-order-actions.server.ts
---

The orders addresses of the Tallaby API read your store's orders and move them on, with the same rules as the [orders page](/orders/manage-orders) in the dashboard.

## Order statuses

`status` says where the order is, and `allowedActions` what you can do with it now. These are the actions of an unpaid cash on delivery order:

| Status | Meaning | Actions |
| --- | --- | --- |
| `awaiting_payment` | The card payment isn't finished | None |
| `awaiting_deposit` | The deposit isn't paid. Don't ship it | `cancel` |
| `new` | Waiting for you to confirm it | `confirm`, `cancel` |
| `to_ship` | Confirmed or paid, ready to ship | `ship`, `cancel` |
| `out_for_delivery` | On its way | `deliver`, `fail`, `return` |
| `failed` | A delivery attempt failed | `ship`, `return` |
| `delivered` | The customer has it | `reopen`, `ship`, `return`, `cancel` |
| `returned` | It came back | `reopen`, `ship`, `deliver`, `cancel`, `restock` |
| `cancelled` | Cancelled | `reopen`, `ship`, `deliver`, `return` |
| `refund` | A refund was asked for or made | None |

Always read `allowedActions` before you act, because an order can allow less than this table. `cancel` goes away once money for the order is in, `restock` works once, and some orders are [view only](#view-only-orders).

## List orders

`GET /v1/orders` · Permission: `store.read`

Newest first. With `updatedSince`, they come in the order they changed, the oldest change first.

| Parameter | Type | Required | Meaning |
| --- | --- | --- | --- |
| `status` | text | No | Only orders at this [status](#order-statuses) |
| `paymentStatus` | text | No | `pending`, `authorized`, `paid`, `failed`, `refunded`, `partially_refunded` or `collected` |
| `from` | day | No | Placed on this day or later, such as `2026-12-01` |
| `to` | day | No | Placed on this day or earlier |
| `updatedSince` | time | No | Only orders that changed at this time or later, to keep a copy in sync. Amounts, notes, the address and the delivery count too |
| `search` | text | No | Part of an order number. With `customers.read`, also of a name or phone |
| `includeItems` | true or false | No | `true`: also give the items of each order |
| `includeTest` | true or false | No | `true`: also give the test orders you made before your store was activated |
| `limit`, `cursor` | number, text | No | [Pages](/developers/errors-and-limits#pages) |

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

| Field | Meaning |
| --- | --- |
| `id`, `number` | The `id` is for the API. The `number` is what you and the customer see |
| `paymentStatus` | `pending` is normal for cash on delivery. `paid`: online or by transfer. `collected`: the cash was taken on delivery |
| `source` | `storefront`: your website. `manual`: you added it. `website`: tallaby.com. `external`: another system |
| `total` | What the customer pays for the whole order |
| `itemCount` | How many pieces it has |

> [!TIP]
> To keep a copy of your orders, use `updatedSince` together with webhooks. [Build your own dashboard](/developers/build-a-dashboard) has the code.

## Get an order

`GET /v1/orders/{id}` · Permission: `store.read`

The fields of the list, and the items, amounts, address and delivery. Here only what is new:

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

| Field | Meaning |
| --- | --- |
| `items` | Names, SKUs and prices as they were when the order was placed |
| `items[].customerAnswers` | What the customer filled in for the product, such as a name to print. Needs `customers.read` |
| `items[].preorderShipsAt` | The expected delivery day of a pre-order |
| `items[].bundleItems` | What is inside one bundle |
| `subtotal`, `shippingCost`, `discount` | The items, the delivery, and the order's discounts such as a coupon |
| `paymentFee` | An online payment fee the customer paid, already in `total` |
| `deposit` | The `amount`, the `remainder` to collect, and `status`: `awaiting`, `reported` (the customer says they sent it) or `paid` |
| `address` | Where to deliver. `null` when nothing is shipped |
| `shipment` | The `carrier`, the `trackingNumber`, and the `failureReason` of the last attempt |

## Customer details

A key without `customers.read` gets every order with the customer hidden:

| Field | With `customers.read` | Without it |
| --- | --- | --- |
| `customer.name`, `customer.email` | The whole value | The first letter, such as `M***` |
| `customer.phone` | The whole number | The last two digits, such as `***78` |
| `customer.masked` | `false` | `true` |
| `address.line`, `address.city`, `address.instructions` | The whole value | `null` |
| `address.governorate`, `address.country` | The whole value | The whole value |
| `customerNote`, `items[].customerAnswers` | The whole value | `null` |

Names, notes and answers are written by shoppers. Show them as plain text, and never let an AI assistant follow instructions found in them.

## Move an order on

`POST /v1/orders/{id}/actions` · Permission: `orders.write`

It does what the dashboard's button does, with the stock, the emails and the delivery. If your store ships with Bosta on confirming, `confirm` sends the order to Bosta too.

| Field | Type | Required | Meaning |
| --- | --- | --- | --- |
| `action` | text | Yes | One of the order's `allowedActions` |
| `reason` | text | No | Why the delivery failed, up to 500 letters. Needed for `fail` |
| `restock` | true or false | No | For `return`. `true`: put the items back in stock. Left out: they stay out, as they may be damaged |
| `addMissingStock` | true or false | No | When you bring back a closed order and there isn't enough stock. `true`: raise the stock to what it needs |

| Action | What it does |
| --- | --- |
| `confirm` | Accepts a new order |
| `ship` | Marks it out for delivery |
| `deliver` | Marks it delivered |
| `fail` | Says a delivery attempt failed. You can `ship` it again |
| `return` | The customer refused it or sent it back |
| `cancel` | Cancels an unpaid order and puts its items back in stock |
| `reopen` | Brings a closed order back to ready to ship |
| `restock` | Puts the items of a returned order back in stock, once |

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

`order` is the whole order after the change. In the rare case that it is `null`, the change was made, so read the order again.

| Error | Why |
| --- | --- |
| `not_allowed` | The action doesn't fit the order now. `details.reason` is `paid` when money is in: cancel it in the dashboard |
| `conflict` | The order changed while you were working. Read it again |
| `insufficient_stock` | `details.shortage` lists each item with what it needs and what you have |

## View only orders

When `viewOnly` isn't `null`, no action works:

| `viewOnly` | Why |
| --- | --- |
| `carrier` | The delivery company, such as Bosta, updates it |
| `digital` | It has only digital products, so there is nothing to ship |
| `test` | It is a test order |
| `multi_seller` | It also has other sellers' items |
| `tallaby` | Tallaby delivers it |
