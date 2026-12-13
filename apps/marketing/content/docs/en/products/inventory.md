---
title: Inventory
description: Keep track of stock in your Tallaby store, restock quickly, see the reason for every change, and set a minimum order.
order: 50
updated: 2026-12-13
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/inventory/inventory.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/add/sections/inventory-section.tsx
  - packages/lib/src/orders/min-order-quantity.lib.ts
  - apps/ecommerce/app/api/cron/stock-alerts/route.ts
---

A new product in Tallaby starts with unlimited stock. Turn on stock tracking and Tallaby counts for you: every order takes from the quantity, a cancelled order puts it back, and the product shows as sold out at zero.

## Track the quantity

1. Open the product and scroll to **Inventory & variants**.
2. Turn on **Track stock** and enter the **Available quantity**.
3. Save the product.

## Hide a product when it sells out

With stock tracking on, you can turn on **Hide when out of stock**. The product leaves your store when the last unit sells, and comes back by itself when you add stock or an order is cancelled. A product you hid yourself stays hidden until you publish it.

## Restock

1. Open **Products › Inventory**. You see what is out of stock or running low.
2. Type the number of new units and press **Add**. It's added to what you have.

## See why stock changed

Press **History** next to the product to see every change and its reason: a sale, a cancellation, a return or an edit.

## Tell customers when it's back

When a product sells out, its page shows **Notify me when it's back**, and customers can leave their email. In **Products › Inventory** you see how many are waiting. Once you add stock, they get an email in your store's name by themselves, within a day.

## Tell customers stock is running out

In the product, open **Inventory & variants** and turn on **Show a low-stock alert**. It shows the real number left once it reaches the number you set, or 5 if you leave it empty.

## Set the smallest order

Under **Minimum order**, enter the fewest units of the product a customer can buy in one order. If it's more than the stock, nobody can order it.

## What next

- [Colors and sizes](/products/options)
- [Pre-order](/products/pre-order)
