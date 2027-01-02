---
title: Import products
description: Add many products to your Tallaby store from an Excel, CSV or PDF file, or from another store.
order: 20
updated: 2027-01-02
keywords: [استيراد منتجات, شوبيفاي, shopify, excel, إكسل, import products]
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/add/from-file/from-file.dto.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/add/from-file/from-file.lib.ts
  - apps/dashboard/lib/product-sheet.lib.ts
  - packages/lib/src/integrations/registry.ts
---

To add many products to your Tallaby store at once, upload your file as it is. Tallaby works out the columns, and nothing is added before you agree.

## Upload a file

1. Open **Products** and press **Import / Export**, then **Add many products from a file**.
2. Upload the file and check **Which column holds what**.
3. Check the products that are ready, and the rows that won't be added and why.
4. Press **Add all products**.

Every row needs a name and a price. No file? Press **Download the file template**. If text is missing, AI writes it, and you see how many credits it takes before you start.

## Products with sizes and colors

Write each product in one row of the template, with commas between the values:

| Option 1 | Values 1 | Option 2 | Values 2 | Price | Stock per variant |
| --- | --- | --- | --- | --- | --- |
| Size | S, M, L | Color | Black, White | 350, 350, 400 | 10, 10, 5 |

This row makes 6 variants. Size L costs 400 with 5 pieces in each color. The other sizes cost 350 with 10 pieces in each color.

- **One number:** for every variant.
- **Several numbers:** one for each value, in the same order, or one for each variant. This works for the price, the sale price and the stock.
- **Leave a space after the comma:** `350, 400`. Without it, they can be read as one number.
- **The same option in more than one column:** if you write Size in Option 1 and in Option 2, the values are joined into one option.

Up to 3 options and 100 variants for each product. If your file is from an older template, download the new one to write several numbers in a cell.

To change one variant's price or stock later, use [Update products from Excel](/products/edit-many-products).

## Limits

- Excel, CSV and TSV up to 500 products and 5 MB, or a PDF up to 20 pages.
- Photo links start with `https` and anyone can open them.
- One row for each product. If each size has its own row, it is added as a separate product.

## If something goes wrong

- **Products saved as drafts:** they lack a photo or stock, or their category or name needs checking. Complete them, then publish. If the Status column says Active, the product is published in the closest category without waiting for that check.
- **Adding stopped:** upload the same file again, and we skip what was added.


## Move your products from another store

If your current store is on the platform the **Shopify import** app supports, move its products directly:

1. In your current store's admin, create a custom app with the `read_products` and `read_inventory` scopes, and copy its Admin API token.
2. In Tallaby, open **Apps**, then the app.
3. Enter your shop address, paste the token, then connect.
4. Press **Check products**, choose a category, then press **Import products**.

They arrive as drafts for you to check. Prices aren't converted between currencies, and the first 50 variants of each product are imported.

## What next

- [Edit many products at once](/products/edit-many-products)
- [Categories](/products/categories)
