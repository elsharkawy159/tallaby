---
title: Checkout and thank-you page
description: Add fields to your Tallaby store's checkout, set a minimum order and write the thank-you message.
order: 40
updated: 2026-12-13
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/checkout/page.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/checkout/checkout-settings.client.tsx
  - packages/lib/src/stores/min-order.lib.ts
---

You control your Tallaby store's checkout and thank-you page from **Store settings › Checkout & thank you**.

## Add fields to checkout

Name, phone number and address are always required. You can also add:

- Email.
- Another phone number.
- Order notes.
- A question you write yourself.

For each field, choose **Hidden**, **Optional** or **Required**, and set the order. Every extra field can make some customers stop, so ask only for what you need.

## Set a minimum order

1. Turn on **Require a minimum order** and enter the amount.
2. Save.

It counts the products' value, without shipping and coupons. The cart tells customers how much more to add.

## Edit the thank-you page

- Write a message shown after ordering, such as when you'll call to confirm.
- Turn on the **“Confirm on WhatsApp” button** so customers message you with their order number written.
- Turn on **Suggest products** to show up to 4 products in stock.

## If the WhatsApp button doesn't show

Add your store's WhatsApp or phone number in the [general settings](/settings/general).

## What next

- [Payment methods](/payments/payment-methods)
- [Order protection](/orders/order-protection)
