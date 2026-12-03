---
title: Round prices
description: Round your product prices to easy numbers when you save them, and round your current prices after a preview.
order: 80
group: Products and orders
updated: 2026-12-03
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/price-rounding.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/price-rounding-apply.client.tsx
  - packages/lib/src/products/price-rounding.lib.ts
---

The Round prices app in Tallaby turns prices into easy numbers when you save a product, such as 1,213 into 1,220. It helps if you work out prices from your cost or an exchange rate.

## Turn rounding on

1. Open **App Center › Round prices**, then **Open settings**.
2. Turn on **Round prices automatically**.
3. Choose the number under **Round to the nearest**, such as 5, 10 or 50.
4. Choose the **Direction**: round up, round down or nearest.
5. Check the example, then press **Save changes**.

| Price | Nearest 10, round up | Nearest 10, nearest |
| --- | --- | --- |
| 1,213 | 1,220 | 1,210 |
| 246 | 250 | 250 |

## A rule for each price range

Press **Add a price range** to round small prices one way and large ones another. For example, prices up to 500 to the nearest 5, and above that to the nearest 50. You can have up to 5 ranges.

## Round your current prices

Turning rounding on doesn't change the prices you have. To change them:

1. Save the rule first.
2. Press **Round existing prices**.
3. Check the new price of each product and variant.
4. Confirm the change.

> [!WARNING]
> This changes the prices your customers see now, and it can't be undone automatically. [Export your products](/connect/import-and-export) first to keep the old prices.

## What does it cover?

- The price and the compare-at price, for products and their variants.
- If both prices round to the same number, the discount shown on the product is removed.
- It works in this store only.

## What next

- [Edit many products at once](/products/edit-many-products)
- [Which offer should you use?](/marketing/offers-and-coupons)
