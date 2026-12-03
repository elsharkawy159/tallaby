---
title: Ship with Egypt Post
description: Export your Tallaby store's orders as a file ready for Wassalha, Egypt Post's service, then add the tracking numbers.
order: 120
group: Shipping and delivery
updated: 2026-12-03
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/_settings/wassalha
  - apps/dashboard/app/[locale]/(main)/orders/wassalha-export.client.tsx
  - apps/dashboard/app/[locale]/(main)/orders/wassalha-tracking.client.tsx
---

Tallaby prepares a file of your orders to upload to Wassalha, Egypt Post's service. Orders aren't sent directly, and their status doesn't update by itself.

## Set it up once

1. Open a merchant account on Wassalha and add your pickup warehouse.
2. In Tallaby, open **App Center**, then **Wassalha (Egypt Post)**.
3. Enter the store ID, merchant name and warehouse name exactly as on Wassalha.
4. Press **Save and turn on**.

## Export orders

1. On the orders page, select orders that are ready to ship.
2. Press **Export for Wassalha**, and an Excel file downloads.
3. Upload the file on the Wassalha dashboard to create the shipments.

## Add the tracking numbers

On the orders page, press **Upload Wassalha results** and choose the result file. Or paste the number on the order itself. Then change each order's status yourself.

## If an order isn't added to the file

The order must be inside Egypt and in Egyptian pounds, ready to ship, with a valid Egyptian mobile number, and not with another carrier.

## What next

- [Ship with Bosta](/orders/bosta)
- [Manage orders](/orders/manage-orders)
