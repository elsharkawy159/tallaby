---
title: Cancellations and returns
description: What to do in Tallaby when a customer cancels, doesn't receive or returns an order, and who refunds each payment method.
order: 30
group: Orders and customers
updated: 2026-12-31
keywords: [المرتجعات, مرتجع, استرجاع, refund, returns, return]
sources:
  - apps/dashboard/app/[locale]/(main)/orders/order-flow.lib.ts
  - apps/dashboard/app/[locale]/(main)/orders/orders.server.ts
  - packages/lib/src/tallaby-pay/release.lib.ts
---

In Tallaby you record a cancellation, a failed delivery or a return from the order itself, and choose whether the items go back into stock.

## What do you record?

| What happened | Press |
| --- | --- |
| The customer cancelled before shipping | **Cancel order**, and the items go back into stock |
| They didn't answer or weren't there | **Delivery failed** and say why, then **Send out again** |
| The parcel came back to you | **Mark returned** |

When you mark a return, turn off **Put the items back in stock** if they came back damaged.

## Who refunds the money?

- **Cash on delivery or transfer:** you, if you received the money.
- **Your own gateway, such as Paymob or Kashier:** from the gateway's dashboard.
- **Tallaby Pay:** Tallaby before delivery, and you after it. See [Tallaby Pay](/payments/tallaby-pay).

There's no cancel button on an order paid in advance. Contact Tallaby support.

## Orders with Bosta

Cancel the shipment first, then the order. Bosta records returns by itself. ShipBlu orders work the same way.

## Write your policy

Write your exchange and return terms under [policies](/settings/policies), so customers know them before they buy.

## What next

- [Manage orders](/orders/manage-orders)
- [Order protection](/orders/order-protection)
