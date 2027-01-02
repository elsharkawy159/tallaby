---
title: Manage orders
description: From a new order to delivery in your Tallaby store: confirming, shipping, updating many orders at once, printing and exporting.
order: 10
group: Orders and customers
updated: 2026-12-31
keywords: [الطلبات, الأوردرات, orders, إلغاء الطلب]
sources:
  - apps/dashboard/app/[locale]/(main)/orders/order-flow.lib.ts
  - apps/dashboard/app/[locale]/(main)/orders/orders-page-frame.tsx
  - apps/dashboard/app/[locale]/(main)/orders/print-orders-button.client.tsx
---

Every order in your Tallaby store is under **Orders › All orders**. Confirm an order after checking it, mark it out for delivery, then mark it delivered.

## An order's steps

1. Open the **To confirm** tab, then the order.
2. Check the products, address and payment. You can call the customer or message them on WhatsApp from the order.
3. Press **Confirm order**.
4. When it leaves with the courier, press **Mark out for delivery**.
5. Once it's received, press **Mark delivered**.

To update many orders, select them in the list and choose the action.

## What does the customer get?

With every new order, they get a confirmation [on WhatsApp](/apps/whatsapp-order-notifications), and [by email](/apps/order-notifications) if they gave one. On WhatsApp they can confirm or cancel the order with a button, and its status changes by itself.

To message them as the order moves, turn on **Order status messages** in either app's settings.

## Before you confirm

- **Paid by transfer:** make sure the money reached your account. A screenshot alone isn't enough.
- **Awaiting payment:** the customer hasn't finished paying online.
- **Awaiting deposit:** don't ship before the [deposit](/orders/deposit) arrives.
- **A “Possible duplicate” or refused orders alert:** call the customer first.

## Print and export

Press **Print** for invoices (A4), packing slips (A6) or a picking list. Press **Export** to download orders as an Excel file.

## If you set the wrong status

Open the order and use **Change status**. Bosta and ShipBlu orders update by themselves and can't be changed here.

## What next

- [Cancellations and returns](/orders/returns-and-cancellations)
- [Create an order yourself](/orders/create-order)
