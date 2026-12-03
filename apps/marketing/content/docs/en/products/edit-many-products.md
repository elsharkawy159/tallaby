---
title: Edit many products at once
description: Change the price, stock or status of many products in your Tallaby store at once, from the list or with an Excel file.
order: 30
updated: 2026-12-03
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/bulk-edit/bulk-edit.dto.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/excel-update/excel-update.dto.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/_components/import-export-button.client.tsx
---

In Tallaby you can edit many products together: select them on the **Products** page, or change them in an Excel file.

## From the products list

1. Open the **Products** page and select what you want to change.
2. Press **Edit selected**.
3. Choose one change: price, discount, stock or publishing.
4. Press **Preview**, then apply it.

You can edit up to 500 products at a time, and undo it within 10 minutes.

## With an Excel file

1. On the **Products** page, press **Import / Export**.
2. Choose **Update products from Excel** and download the sheet.
3. Change prices, stock or status.
4. Upload the sheet, check the changes, then apply them.

It takes an `.xlsx` file of up to 3,000 rows. Don't change the product id and variant id columns. An empty cell leaves the value as it is, except the sale price: leaving it empty removes the discount.

## Download your products

From **Import / Export**, choose **Export Products**. The file has the products your filters show.

## What next

- [Inventory](/products/inventory)
- [Import products](/products/import-products)
