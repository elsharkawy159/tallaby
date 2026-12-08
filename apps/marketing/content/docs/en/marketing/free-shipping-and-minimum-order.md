---
title: Free shipping and minimum order
description: Make delivery free over an amount, set the smallest order you accept, and see when to use each.
order: 70
group: Offers and discounts
updated: 2026-12-08
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/shipping/shipping.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/checkout/page.tsx
  - packages/lib/src/stores/min-order.lib.ts
---

In Tallaby you can make delivery free for orders over an amount you set, and you can also set the smallest order you accept. The first gets customers to buy more, and the second stops small orders.

## Make delivery free

1. Open **Marketing tools › Free shipping & minimum order**. It takes you to **Free delivery** in the shipping settings.
2. Turn on **Free delivery**.
3. Choose **Free over an amount** and enter it, or choose **Free on every order**.
4. Save.

You pay for the delivery of these orders. The amount covers the delivery areas you added, and an area with its own amount keeps it.

## Set a minimum order

1. Open **Settings › Checkout & thank you**.
2. Scroll to **Minimum order** and turn on **Require a minimum order**.
3. Enter the amount, then press **Save minimum order**.

Customers can't place the order until their products reach this amount, and the cart tells them how much is missing. Shipping and coupons don't count.

## Which amount should you choose?

| Setting | Suggestion |
| --- | --- |
| Free delivery | A little above your average order, so customers add one more product |
| Minimum order | The smallest amount that still leaves a profit after packing and delivery |

For example, if your average order is EGP 400, try free delivery over EGP 500.

## Related settings

- Free delivery on one product: on the product's page. Delivery is free only when every item in the cart has it.
- The fewest units of a product: **Minimum order** on the product's page.

## What next

- [Shipping settings](/orders/shipping)
- [Which offer should you use?](/marketing/offers-and-coupons)
