---
title: Cross-selling
description: Offer another product at a discount under a product and in the cart, so customers add more to their order.
order: 50
group: Offers and discounts
updated: 2026-12-29
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/[productId]/edit/cross-sell.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/_settings/cross-sell/cross-sell.client.tsx
  - packages/lib/src/orders/cross-sell.lib.ts
---

Cross-selling in Tallaby offers customers another product at a discount with the one they're buying, such as a case with a phone. The offer shows under the product and in the cart.

## Add an offer

1. Open **Products › All products**, then open the main product for editing.
2. Scroll to **Frequently bought with**.
3. Search for the other product and choose it.
4. Choose **Percent**, from 1 to 90, or **Amount**, and enter the discount.
5. Press **Add offer**.

You can add more than one product, and turn any offer off with the switch next to it.

## Turn all offers on or off

Open **Marketing › Marketing tools**, then **Settings** on **Cross-selling**. The **Cross-sell offers** switch shows or hides every offer in this store. Your offers stay saved while it's off.

## How is the discount counted?

- It applies only while both products are in the same order.
- Each unit of the main product gives one discounted unit of the other. If a customer buys one phone and three cases, one case is discounted.
- If the other product has a quantity offer or an automatic discount too, [only the biggest](/marketing/offers-and-coupons) applies.

> [!TIP]
> Choose a product that costs less than the main one and is used with it. The clearer the link between them, the more customers add it.

## Common problems

| Problem | Fix |
| --- | --- |
| The offer doesn't show | Check that the offer is on, that the store's switch is on, and that the other product is published and in stock |
| The discount left the cart | The customer removed the main product |

## What next

- [Downsell](/marketing/downsell)
- [Quantity offers](/marketing/quantity-offers)
- [Which offer should you use?](/marketing/offers-and-coupons)
