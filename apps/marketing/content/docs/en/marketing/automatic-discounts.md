---
title: Automatic discounts
description: A discount that applies in your store with no code. A percent off, buy X get Y, or a free gift over an amount.
order: 30
group: Offers and discounts
updated: 2026-12-29
sources:
  - apps/dashboard/app/[locale]/(main)/marketing/discounts/discount-rules.client.tsx
  - packages/lib/src/orders/automatic-discounts.lib.ts
---

An automatic discount in Tallaby applies in the customer's cart on its own, with no code to type. Use it for seasonal sales, “buy 2 get 1” offers and free gifts.

## Create an automatic discount

1. Open **Marketing › Marketing tools**, then **Settings** on **Automatic discounts**.
2. Press **Add a discount**.
3. Enter a **Name**. Customers see it in the cart and on their order, such as “Summer sale”.
4. Choose the **Type** and fill in its fields.
5. Set when it starts and ends. Leave **Starts** empty to start now, and **Ends** empty to keep it running.
6. Press **Save discount**.

## Types

| Type | How it works |
| --- | --- |
| **Percent off** | 1 to 90% off all products or some categories |
| **Buy X get Y** | You set how many units, and the percent off the extra ones. 100% means free. The cheapest units get the discount |
| **Free gift over an amount** | The customer takes one gift from 1 to 10 products you choose, and it comes out of your stock |

For example, with “buy 2 get 1 free”, the customer adds 3 units or more to the cart, and the cheapest one is free.

## Rules to know

- A discount is for one store. Add it in each store you want it in.
- If you choose a category, the discount covers every category inside it too.
- The gift's amount is counted after product offers and before a coupon.
- If more than one discount fits a product, it gets [only the biggest](/marketing/offers-and-coupons).
- Turn a discount off at any time with the switch next to it. Deleting it is final.
- To stop them all at once, free gifts included, turn off **Automatic discounts** in **Marketing tools**. They stay saved.

## Common problems

| Problem | Fix |
| --- | --- |
| There are no categories to choose | Add your [product categories](/products/categories) first |
| The discount doesn't show in the cart | Check that it's on and has started, and that the product is in the chosen category |
| The gift doesn't show | Make sure it's published and in stock |

## What next

- [Which offer should you use?](/marketing/offers-and-coupons)
- [Coupons](/marketing/coupons)
- [Quantity offers](/marketing/quantity-offers)
