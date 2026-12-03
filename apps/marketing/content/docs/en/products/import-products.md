---
title: Import products
description: Add many products to your Tallaby store from an Excel, CSV or PDF file, from product links, or from another store.
order: 20
updated: 2026-12-03
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/add/from-file/from-file.dto.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/add/from-file/from-file.lib.ts
  - packages/lib/src/integrations/registry.ts
---

To add many products to your Tallaby store at once, upload your file as it is. Tallaby works out the columns, and nothing is added before you agree.

## Upload a file

1. Open **Products › Add product** and choose **Upload a products file**.
2. Upload the file and check **Which column holds what**.
3. Check the products that are ready, and the rows that won't be added and why.
4. Press **Add all products**.

Every row needs a name and a price. No file? Press **Download the file template**. If text is missing, AI writes it, and you see how many credits it takes before you start.

## Limits

- Excel, CSV and TSV up to 500 products and 5 MB, or a PDF up to 20 pages.
- Photo links start with `https` and anyone can open them.
- Put a product's sizes in one row, or each size is added as a separate product.

## If something goes wrong

- **Products saved as drafts:** they lack a photo or stock, or their category or name needs checking. Complete them, then publish.
- **Adding stopped:** upload the same file again, and we skip what was added.

## Add from product links

1. Open **Products › Add product** and choose **Product link**.
2. Paste one link, or several with one per line, up to 25.
3. One link opens the product form filled in. Several open a list where you check them, then save them together.

Check the name, photos and price before you publish, and only use photos and text you have the right to use. Some websites don't let their pages be read. If you see that you fetched many links, try again after 10 minutes.

## Move your products from another store

If your current store is on the platform the **Shopify import** app supports, move its products directly:

1. In your current store's admin, create a custom app with the `read_products` and `read_inventory` scopes, and copy its Admin API token.
2. In Tallaby, open **App Center**, then the app.
3. Enter your shop address, paste the token, then connect.
4. Press **Check products**, choose a category, then press **Import products**.

They arrive as drafts for you to check. Prices aren't converted between currencies, and the first 50 variants of each product are imported.

## What next

- [Edit many products at once](/products/edit-many-products)
- [Categories](/products/categories)
