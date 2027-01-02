---
title: Checkout and thank-you page
description: Sort and add checkout fields, offer store pickup, change the page's design, and write the thank-you message.
order: 40
updated: 2027-01-02
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/checkout/page.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/checkout/checkout-settings.client.tsx
  - packages/lib/src/stores/checkout-form.lib.ts
  - packages/lib/src/stores/fulfillment-options.lib.ts
  - packages/lib/src/stores/min-order.lib.ts
---

You control your Tallaby store's checkout and thank-you page from **Store settings › Checkout & thank you**. Two tabs, **Checkout** and **Thank you**, keep the two pages apart. The preview beside the settings shows the page you have open as you change it.

## Add fields to checkout

In **Checkout form**:

- **Sort:** Drag & Drop a field to move it.
- **Hide or show:** press the eye button. Full name, mobile number and address details always stay, because every order needs them.
- **Require:** tick **Required** beside a field.
- **Add a description:** press the message button beside a field and write one short line, such as "We call you before we ship". It shows under the field at checkout.
- **Add your own:** press **Your own field**, write its name and choose a type: short text, long text, number, a list of choices, a tick box or a date.
- **Another phone number:** turn on **Ask for another phone number**.
- **Phone numbers from abroad:** turn on **Accept numbers from any country**. Shipping companies in Egypt need an Egyptian number.

The answers show in the order's details, on its printout and in your orders export. Every extra field can make some customers stop, so ask only for what you need.

## Why can't I hide the governorate?

It stays when something in your store depends on it: delivery prices that change by place, a connected shipping company, or a deposit you ask for in some places only.

## Choose how customers get their orders

In **How customers get their orders**, keep at least one on:

- **Delivery:** to the customer's address, with your [delivery prices](/orders/shipping).
- **Pickup from your store:** add at least one place with its address and opening hours. The customer pays no delivery fee, and pays cash at your store.
- **Digital products:** sent to the customer after they pay.

A pickup order has a **Pickup** label in your orders. Press **Ready for pickup** when it's ready, then **Mark picked up** when the customer takes it.

## Change the checkout design

In **Checkout design**, choose the form then the summary, the summary then the form, or one column. Phones always show one column. You can also change the words on the order button and add a note above it.

## Set a minimum order

1. Turn on **Require a minimum order** and enter the amount.
2. Save.

It counts the products' value, without shipping and coupons. The cart tells customers how much more to add.

## Buy now button and email

- **"Buy now" button:** lets customers order one product without the cart. Turn it off to always use the cart.
- **Require an email:** off at first. Order emails go only to customers who have an email.

## Edit the thank-you page

Open the **Thank you** tab.

- Write a message shown after ordering, such as when you'll call to confirm.
- Turn on the **“Confirm on WhatsApp” button** so customers message you with their order number written.
- Turn on **Suggest products** to show up to 4 products in stock.

## If the WhatsApp button doesn't show

Add your store's WhatsApp or phone number in the [general settings](/settings/general).

## What next

- [Payment methods](/payments/payment-methods)
- [Order protection](/orders/order-protection)
