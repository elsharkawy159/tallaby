---
title: Product bundles
description: Sell several of your products together as one product at one price, and see how bundle stock works and what can't be added.
order: 45
group: Offers and discounts
updated: 2026-12-03
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/[productId]/edit/bundle.client.tsx
  - packages/lib/src/products/bundles.lib.ts
---

A bundle in Tallaby is a product made of several products from your store, at one price you set, such as a gift box or a care set. The customer pays the bundle's price, and stock is taken from each product in it.

## Create a bundle

1. [Add a new product](/products/add-products) with the bundle's name, photos and price, and save it. Don't give it variants.
2. Open the product for editing and scroll to **Product bundle**.
3. Turn on **This product is a bundle**.
4. Search for each product and add it, and enter its **Quantity**. If it has variants, choose one.
5. Press **Save bundle**.

## How is stock counted?

A bundle has no stock of its own. Tallaby shows you how many bundles you can sell from its products' stock. For example, a bundle has two candles and a mug, and you have 10 candles and 3 mugs, so you can sell 3 bundles.

If one of its products runs out, the bundle stops selling until you restock.

## Rules

- Up to 10 products in a bundle, and 1 to 99 units of each.
- A bundle can't hold a digital product, a pre-order product or another bundle.
- A product with variants, or a digital one, can't be a bundle.

## Common problems

| Problem | Fix |
| --- | --- |
| You can't sell any bundles now | Add stock to the product that's short, and choose a variant for each product that has them |
| One of the products is in Trash | Restore it, or remove it from the bundle |

> [!TIP]
> In the bundle's description, write what customers save compared with buying each product alone.

## What next

- [Which offer should you use?](/marketing/offers-and-coupons)
- [Cross-selling](/marketing/cross-sell)
