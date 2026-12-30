---
title: General settings
description: Change your Tallaby store's logo, name, contact details, address, languages, currency and policies, clear its cache, or delete it.
order: 10
updated: 2026-12-30
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/page.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/store-general.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/show-sku.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/store-cache.server.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/delete-store.client.tsx
  - packages/lib/src/stores/server.ts
  - apps/ecommerce/lib/products/sku-search.lib.ts
---

General settings in Tallaby set who your store is: its logo, name, industry, contact details, address, languages and currency. Open them from **Store settings › General**, and press **Save changes** after any edit.

## Name and industry

Upload your logo, then enter the **Store name** and description. **How customers see you** shows your browser tab and your shared link as you type. Choose the closest **Industry**, and we show you the best-fitting themes first. The tab icon, colours and fonts are in [Brand & style](/design/design-system).

## Contact details

Add your phone, WhatsApp, email and social accounts. They show at the bottom of your store, and you can leave a field empty to hide it.

Enter your **Legal business name** as on your commercial register. See [Business and contact](/settings/business-and-contact).

## Address

Add your street, apartment, city, state, postal code and country. New themes show the address in the footer and on the contact page, and your policy pages show it too. In an older design, add it yourself in the website editor.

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

## Policies

Write your return, shipping and privacy policies, and they show in all your stores. See [Policies](/settings/policies).

## Clear store cache

Your store keeps ready copies of its pages so they open fast. If a recent change isn't showing yet, press **Clear cache** and confirm. It doesn't delete products, orders or settings. The first visits after it may be slower, and you can do it once every 10 minutes.

## Delete your store

1. In **Danger zone**, press **Delete store**.
2. Type the store's name, then confirm.

The store closes at once: customers can't open it or order. We keep its products and orders, and your wallet and plan don't change. Its monthly paid apps end with the month you already paid. You can restore it for 30 days from **My stores › Deleted stores**, if your plan has room for one more store. After 30 days you can't restore it yourself.

If you have several stores, delete the others before your main store. Only the store's owner can delete it. To close everything, [delete your account](/settings/delete-account).

## What next

- [Business and contact](/settings/business-and-contact)
- [Delivery areas](/orders/shipping)
