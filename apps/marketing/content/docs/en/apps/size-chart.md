---
title: Size chart
description: Add a “Find my size” button to product pages, so shoppers enter their measurements and see the right size before they order.
order: 20
group: Store website
updated: 2026-12-29
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/_settings/size-chart/size-chart.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/_settings/size-chart/size-chart-editor.client.tsx
  - packages/lib/src/size-charts/size-chart.lib.ts
---

The size chart in Tallaby adds a “Find my size” button to the product page. Shoppers enter their height and weight, or their foot length, and see the size closest to them.

## Add a chart

1. Open **Marketing › Marketing tools**, turn on **Size chart**, then press **Settings**.
2. Press **New size chart**.
3. Choose a ready-made chart: T-shirts & tops, pants & jeans, shoes or dresses. Or start from a **Blank chart**.
4. Change the numbers to fit your products. Each size has a from and a to for every measurement.
5. Enter numbers under **Try it** to see the result a shopper would get.
6. Press **Save chart**.
7. Press **Apply to**, choose categories or products, then press **Save**.

The button shows only on products a chart is applied to.

## Which chart is used?

- If a product has its own chart and its category has another, the product's chart is used.
- A category's chart also covers the categories inside it. If one of them has its own chart, that one is used.
- A product or category has one chart. If you apply a new one, it moves to it.

> [!TIP]
> Measure a piece of every size yourself, and don't rely on another maker's chart. A few centimeters are behind many returns.

## Useful options

- Ask for the fit: tight, regular or loose. Tight suggests one size smaller, and loose one size larger.
- Show the sizes to shoppers as a table next to the suggestion.
- A short tip in Arabic and English, such as “The fabric doesn't stretch”.

## Limits

Up to 20 charts in a store, and 30 sizes and 8 measurements in a chart. If you turn it off, the button disappears and your charts stay saved.

## What next

- [Product options and sizes](/products/options)
- [Product categories](/products/categories)
- [All marketing tools](/marketing/offers-and-coupons)
