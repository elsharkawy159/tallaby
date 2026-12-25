---
title: Products page and filters
description: How shoppers filter the products page of your Tallaby store, when each filter shows, and how to change its layout.
order: 65
updated: 2026-12-25
sources:
  - apps/ecommerce/app/[locale]/(shop)/storefront/[subdomain]/products/page.tsx
  - apps/ecommerce/lib/store-site/shop-filters.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/shop-filters.client.tsx
---

The products page of your Tallaby store lists all your products, and shoppers filter them to find what they want. Filters show by themselves once your store has 8 products or more.

## What shoppers can filter by

- **Category, price and brand**
- **Color and size**, from your products' options
- **Rating**: 3 stars and up, or 4 stars and up
- **On sale** and **In stock**

Each choice shows how many products it has. On phones, shoppers press **Filters** to open them.

## When a filter shows

A filter shows only when it helps. Color, for example, needs two colors or more, and **On sale** shows when some products are discounted, not all of them.

To get the color and size filters, add [colors and sizes](/products/options) to your products. Write each color the same way every time, or it shows twice.

## Change the layout

1. Open **Store settings › General**.
2. In the **Products page filters** card, choose a layout:
   - **Theme default**: themes choose the side column or the top bar.
   - **Side column**: filters beside the products.
   - **Top bar**: filters above the products.
   - **Off**: no filters.
3. Press **Save changes**.

## If filters don't show

- Your store has fewer than 8 published products.
- Your store has more than 5,000 products. Filters don't work at that size yet.
- **Products page filters** is set to **Off**.

## What next

- [Categories](/products/categories)
- [Colors and sizes](/products/options)
