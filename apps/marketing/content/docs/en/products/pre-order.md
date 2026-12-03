---
title: Pre-order
description: Take orders for a product in your Tallaby store before it arrives, and set the delivery date customers see.
order: 100
updated: 2026-12-03
sources:
  - packages/lib/src/products/preorder.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/add/sections/inventory-section.tsx
---

Pre-order in Tallaby lets you sell a product before it reaches you. Customers see the expected delivery date before they order.

## Turn on pre-order

1. Open the product and scroll to **Inventory & variants**.
2. Turn on **Pre-order**.
3. Choose the **Expected delivery date**, then save the product.

The date shows on the product page and is saved with each order.

## Stock during pre-order

Stock isn't counted while pre-order is on, so there's no limit on orders. Keep count yourself.

## When the goods arrive

1. Turn off **Pre-order**.
2. Turn on **Track stock** and enter what's left after the pre-orders.
3. Save the product and start preparing the earlier orders.

If the date changes, edit it on the product and tell the people who already ordered. Older orders keep the first date.

## What next

- [Inventory](/products/inventory)
- [Deposit](/orders/deposit)
