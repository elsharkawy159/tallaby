---
title: Downsell
description: Offer a cheaper product or a coupon to someone who tries to leave checkout without ordering.
order: 60
group: Offers and discounts
updated: 2026-12-29
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/_settings/downsell/downsell.client.tsx
  - packages/lib/src/downsell/downsell.lib.ts
  - apps/ecommerce/app/[locale]/(shop)/cart/checkout/_components/checkout-downsell.client.tsx
---

Downsell in Tallaby shows a customer one offer if they try to leave checkout without ordering. For each product you pick one offer: a cheaper product, or one of your coupons.

## Turn it on and add an offer

1. Open **Marketing › Marketing tools** and turn on **Downsell**.
2. Press **Settings**, then **Add offer**.
3. Under **Product**, choose the product that is in the customer's cart.
4. Under **Offer**, choose **Cheaper product** or **Coupon**.
5. Choose the cheaper product or the coupon, then press **Save offer**.

| Offer | What the customer does in one tap |
| --- | --- |
| **Cheaper product** | Swaps the product in their cart for the cheaper one |
| **Coupon** | Applies the coupon to their order, with its usual rules |

## When does it show?

- Only at checkout on your store website.
- On a computer, when the customer moves to close the page. On a phone, when they scroll quickly back up, or come back after opening another app.
- Once per visit, for the first product in the cart that has an offer.

## When doesn't it show?

- If the other product is no longer cheaper, or your store no longer shows it.
- If the coupon has ended or is off.
- If you turned it off in **Marketing tools**. Your offers stay saved.

You can add one offer per product, and up to 200 offers in a store.

## What next

- [Create a coupon](/marketing/coupons)
- [Cross-selling](/marketing/cross-sell)
- [Which offer should you use?](/marketing/offers-and-coupons)
