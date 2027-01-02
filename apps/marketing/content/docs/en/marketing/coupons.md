---
title: Coupons
description: Create a discount code, choose its products, conditions and dates, and show it in the cart or as a pop-up.
order: 20
group: Offers and discounts
updated: 2026-12-16
keywords: [كوبون, كود خصم, coupon, discount code, promo code]
sources:
  - apps/dashboard/app/[locale]/(main)/coupons/_components/coupon-editor.tsx
  - apps/dashboard/app/[locale]/(main)/coupons/_components/coupons.lib.ts
  - packages/lib/src/orders/coupon-popup.lib.ts
---

A coupon in Tallaby is a code customers enter at checkout to get a discount. Create it in **Marketing › Coupons**, and share it with whoever you like.

## Create a coupon

1. Open **Marketing › Coupons** and press **Create coupon**.
2. Enter a **Code** of 3 to 24 English letters or numbers, or press **Generate**.
3. Enter a **Name**. Customers see it next to the discount.
4. Under **Apply on**, choose one store or all your stores.
5. Choose **Percentage**, from 1 to 90, **Fixed amount**, or **Free delivery**. With a percentage you can set a **Max discount**. **Free delivery** has no amount: customers pay no delivery fee on your store, and it has no pop-up.
6. Choose **All my products** or **Selected products**. To pick products, choose one store.
7. Set the conditions, the start date and the end date, then press **Create coupon**.

## Conditions

| Condition | What it does |
| --- | --- |
| **Minimum spend** | The least a customer must spend on your products for the code to work |
| **Total uses** | The code stops after this many |
| **Uses per customer** | How many times one customer can use it |

Leave a condition empty if you don't need it.

## How do customers learn about it?

- **Show in the cart:** everyone shopping in your store sees the code and can apply it.
- **Show as a pop-up on your store:** each visitor sees it once, when they enter, when they're leaving or at a random time. Set the **Time to use the discount** with it. It shows as a countdown on product pages.
- If the code is for certain customers, leave both off and send it to them yourself.

## Common problems

| Problem | Fix |
| --- | --- |
| “That code is already used on Tallaby” | A code can't repeat across all stores. Add your store's name to it |
| The code doesn't work for a customer | Check the dates, the minimum spend, the products and the number of uses |
| The coupon is **Used up** | Edit the coupon and raise the number |

If you delete a coupon that was used on orders, it's switched off and kept in your order history.

## What next

- [How offers add up](/marketing/offers-and-coupons)
- [Show a coupon to someone leaving checkout](/marketing/downsell)
- [Send the code in an email campaign](/marketing/email-campaigns)
