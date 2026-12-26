---
title: General settings
description: Change your Tallaby store's name, description, industry, contact details, languages and currency.
order: 10
updated: 2026-12-26
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/page.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/store-general.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/show-sku.client.tsx
  - apps/ecommerce/lib/products/sku-search.lib.ts
---

General settings in Tallaby set who your store is: its name, industry, contact details, languages and currency. Open them from **Store settings › General**, and press **Save changes** after any edit.

## Name and industry

Enter the **Store name** and description. Choose the closest **Industry**, and we show you the best-fitting themes first. The logo and favicon are in the [Brand & style](/design/design-system).

## Contact details

Add your phone, WhatsApp, email and social accounts. They show at the bottom of your store, and you can leave a field empty to hide it.

## Languages

Choose Arabic, English or both, and set the **Default language**. See [A store in Arabic and English](/design/languages).

## Currency

Choose the currency you sell in and how its symbol looks.

> [!WARNING]
> Prices aren't converted when you change the currency: 100 pounds becomes 100 riyals. Check your prices and coupons, and add delivery areas for the new country.

## Products in this store

The store shows all its published products. To show only some, choose **Only selected products** and pick them.

## Products page filters

Choose where filters show on your products page, or turn them off. See [Products page and filters](/products/products-page).

## Product code (SKU)

Turn on **Show the product code (SKU)** to show each product's code under its price. When a shopper chooses an option with its own code, that code shows instead. Codes Tallaby made because you left the field empty don't show.

Shoppers can search your store by code, even when it's hidden. They type the start of the code, at least 3 characters, with or without dashes and spaces: `BP 12` finds `BP-1234`. A search with no numbers must be the whole code.

## What next

- [Business and contact](/settings/business-and-contact)
- [Delivery areas](/orders/shipping)
