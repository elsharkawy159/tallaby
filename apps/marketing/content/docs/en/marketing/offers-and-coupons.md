---
title: Which offer should you use?
description: How coupons, automatic discounts, quantity offers, bundles and cross-selling differ in Tallaby, and how they add up in the cart.
order: 10
group: Offers and discounts
updated: 2026-12-29
sources:
  - packages/lib/src/orders/line-discounts.lib.ts
  - packages/lib/src/orders/automatic-discounts.lib.ts
  - apps/dashboard/app/[locale]/(main)/coupons/page.tsx
  - apps/dashboard/app/[locale]/(main)/marketing/discounts/page.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/marketing/tools/marketing-tools.lib.ts
---

In Tallaby, use a coupon if you want a code customers type, and an automatic discount if you want one that applies on its own. For an offer on one product, use quantity offers, a bundle or cross-selling.

## Choose by your goal

| Your goal | Use |
| --- | --- |
| A code to share with your followers | [Coupon](/marketing/coupons) |
| A discount on everything or a category | [Automatic discount](/marketing/automatic-discounts) |
| Buy X get Y, or a gift over an amount | [Automatic discount](/marketing/automatic-discounts) |
| A lower price for buying more of a product | [Quantity offers](/marketing/quantity-offers) |
| Several products at one price | [Product bundle](/marketing/product-bundles) |
| Another product at a discount with this one | [Cross-selling](/marketing/cross-sell) |
| A last offer for someone leaving checkout | [Downsell](/marketing/downsell) |
| Free delivery over an amount | [Free shipping](/marketing/free-shipping-and-minimum-order) |

You cover the cost of every discount.

## Turn your tools on in one place

Open **Marketing › Marketing tools**. It lists every tool that helps you sell more: cross-selling, downsell, bundles, quantity offers, automatic discounts, free delivery, the sales pop-up, the countdown bar, trust badges, the size chart and QR codes.

- Turn a tool on or off with its switch. Your offers and settings stay saved while it's off.
- Press **Settings** to set it up.
- Bundles, free delivery and QR codes have no switch: you set them on their own pages.

## What if offers overlap?

1. Each product in the cart gets one offer only: the biggest of its quantity offer, its cross-sell offer and your automatic discount.
2. Then a coupon applies to what's left.

For example, a product costs EGP 200, with a 10% automatic discount and a 20% quantity offer. Only the quantity offer applies, so it costs EGP 160. If the customer also uses a 10% coupon, they pay EGP 144.

## Before you announce an offer

- Work out the final price, and make sure it covers the product and the delivery.
- Try the cart yourself on your phone.
- Set an end date, so you don't leave the offer on by mistake.

## What next

- [Create a coupon](/marketing/coupons)
- [Create an automatic discount](/marketing/automatic-discounts)
- [Tell your customers with an email campaign](/marketing/email-campaigns)
