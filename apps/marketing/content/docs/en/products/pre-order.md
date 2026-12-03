---
title: Pre-order
description: Take orders for a product in your Tallaby store before it arrives, and set the delivery date customers see if you want.
order: 100
updated: 2026-12-04
sources:
  - packages/lib/src/products/preorder.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/add/sections/inventory-section.tsx
---

Pre-order in Tallaby lets you sell a product before it reaches you. Customers see that it's a pre-order, and when it arrives if you set that.

## Turn on pre-order

1. Open the product and scroll to **Inventory & variants**.
2. Turn on **Pre-order**.
3. Set the delivery if you want: the **Expected delivery date** for a fixed day, or a number of days after the order, such as 15.
4. Save the product.

It shows on the product page and is saved with each order. With days, each order's date is counted from the day it was placed.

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
