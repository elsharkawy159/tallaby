---
title: Inventory
description: Keep track of stock in your Tallaby store, restock quickly, see the reason for every change, and set a minimum order.
order: 50
updated: 2026-12-03
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/inventory/inventory.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/add/sections/inventory-section.tsx
  - packages/lib/src/orders/min-order-quantity.lib.ts
---

Tallaby tracks each product's stock by itself: every order takes from the quantity, a cancelled order puts it back, and the product shows as sold out at zero.

## Set the quantity

Enter the **Available quantity** in the product's **Inventory & variants** section. A new product starts with 12, so enter the real number before you publish.

For made-to-order items, turn **Track stock** off and stock becomes unlimited.

## Restock

1. Open **Products › Inventory**. You see what is out of stock or running low.
2. Type the number of new units and press **Add**. It's added to what you have.

## See why stock changed

Press **History** next to the product to see every change and its reason: a sale, a cancellation, a return or an edit.

## Tell customers stock is running out

In the product, turn on **Show a low-stock alert**. It shows the real number left once it reaches the number you set, or 5 if you leave it empty.

## Set the smallest order

Under **Minimum order**, enter the fewest units of the product a customer can buy in one order. If it's more than the stock, nobody can order it.

## What next

- [Colors and sizes](/products/options)
- [Pre-order](/products/pre-order)
