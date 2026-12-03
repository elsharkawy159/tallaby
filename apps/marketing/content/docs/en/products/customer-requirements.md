---
title: Ask customers for details
description: Ask customers for a name to print, a photo or a choice with a product in your Tallaby store, at an extra price if you want.
order: 110
updated: 2026-12-03
sources:
  - packages/lib/src/products/customer-fields.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/customer-fields/customer-fields-section.client.tsx
  - apps/dashboard/app/[locale]/(main)/orders/customer-inputs.client.tsx
---

The **Customer requirements** section in Tallaby adds fields to the product page that customers fill in before buying, such as a name to print or a photo. It suits printed and handmade products.

## Add a field

1. Open the product and scroll to **Customer requirements**.
2. Add **Text**, **Photo upload** or **Choice list**.
3. Enter the field's name in Arabic and English.
4. Turn on **The customer must fill it** if you can't work without it.
5. Enter an **Extra price** if it costs more, then save the product.

The price is added to each unit when the customer fills the field. In a list, each choice can have its own price.

## Where do you see the answers?

In the order's details, under the product. You can open the photos and download them. Nobody else sees them.

## Limits

- Up to 10 fields per product.
- Photos are JPG, PNG or WebP up to 10 MB, and up to 5 in a field.
- If a field is required, quick-buy buttons open the product page first.

## What next

- [Colors and sizes](/products/options)
- [Manage orders](/orders/manage-orders)
