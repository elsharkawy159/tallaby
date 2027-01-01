---
title: Digital products
description: Sell files customers download from your Tallaby store, such as books and designs: adding files, payment and the download link.
order: 80
updated: 2027-01-01
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/_digital/digital-files.lib.ts
  - packages/lib/src/digital/access.lib.ts
  - packages/lib/src/payments/digital-checkout.lib.ts
  - packages/lib/src/digital/deliver.server.ts
---

A digital product on Tallaby is a file the customer downloads after paying, such as a book, design or video. It needs no shipping or stock.

## Add the product

1. Open **Products** and press **Add new product**.
2. In **Basic information**, choose **Digital**.
3. Press **Add files** and wait for them to finish uploading.
4. Choose a category for digital products, complete the name, photo and price, then publish.

Up to 10 files, 100 MB each. A digital product has no colors or sizes.

## What does checkout ask for?

Name, phone and email only. There is no address and no shipping cost, and the file goes to that email. If the cart also has a product to ship, the customer adds the address and pays shipping as usual.

## How does the customer pay?

Cash on delivery doesn't work when the cart has a digital product, so turn on [another payment method](/payments/payment-methods).

- **Paid online:** once the payment is confirmed, the customer gets the download link by email.
- **Transfer:** check that the money arrived, then press **Payment received** in the order. The link goes out by email right away.

## When is the order delivered?

An order with only digital products moves through three steps: **Awaiting payment**, **Confirmed**, then **Delivered** once the link is sent. You have nothing to ship or mark. If you use Tallaby Pay, the order's money is released when it is delivered. After that, any refund is between you and the customer.

If a link can't be made, for example when the license keys run out, the order stays **Confirmed**.

## The download link

Customers get the link by email, and you can also send it on WhatsApp from the order. It works once, within 7 days. If a customer needs it again, press **New link**. If you cancel, return or refund the order, the link stops.

## What next

- [Payment methods](/payments/payment-methods)
- [Manage orders](/orders/manage-orders)
