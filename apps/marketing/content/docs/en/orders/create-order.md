---
title: Create an order yourself
description: Record an order you took by phone or chat in your Tallaby store, or send a link for the customer to confirm.
order: 20
group: Orders and customers
updated: 2026-12-30
sources:
  - apps/dashboard/app/[locale]/(main)/orders/new/manual-order.client.tsx
  - packages/lib/src/orders/manual-order.lib.ts
---

When a customer orders from you by phone or chat, record it in Tallaby with **Create order**. Stock is taken off and the order shows with the rest.

## Create the order

1. On the orders page, press **Create order**.
2. Add the products and quantities.
3. Find the customer if they ordered before, or enter their name, number and address.
4. Choose where the order came from, such as WhatsApp or Instagram. It's optional.
5. Choose **Cash on delivery** or **Already paid to me**.
6. Add a discount if you agreed on one, and check the total.
7. Press **Create order**.

## Let the customer confirm

Press **Create and send a link** instead, and send the link on WhatsApp. The order waits, with its stock held, until the customer confirms. If they don't, cancel it yourself and the stock returns.

## See where your orders come from

The order shows its place under **Came from**. Once you've chosen one on any order, a filter for it appears above the orders list. **Sales by source** in your reports splits manual orders the same way, and the Excel file has a column for it.

## If the order isn't created

- **The address isn't covered:** add its place to your [delivery areas](/orders/shipping).
- **The number is blocked:** unblock it in [order protection](/orders/order-protection).
- **Not enough stock:** add stock, or lower the quantity in the order.

For now, this form only takes addresses in Egypt.

## What next

- [Manage orders](/orders/manage-orders)
- [Customers](/orders/customers)
