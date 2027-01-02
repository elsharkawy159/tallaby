---
title: Import and export
description: Move products, orders and ads audiences in and out of your store with files, and what each file holds.
order: 8
group: Your data
updated: 2027-01-02
sources:
  - apps/dashboard/lib/product-excel.ts
  - apps/dashboard/lib/product-sheet.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/_components/import-export-button.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/add/from-file/from-file.dto.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/excel-update/excel-update.dto.ts
  - apps/dashboard/app/[locale]/(main)/orders/manage-orders-export.lib.ts
  - packages/lib/src/audiences/audiences.lib.ts
---

In Tallaby you can bring many products in from a file, change them all at once with Excel, and download your products, orders and customers.

## Bring products in

Three ways, from **Products**:

| Way | Best for | Limits |
| --- | --- | --- |
| **Import / Export › Add many products from a file** | Any price list or catalog. The columns are matched for you, and missing texts can be written with AI | CSV, XLSX, TSV or PDF, 5 MB, 500 products, 20 PDF pages |
| **Import / Export › Import Products** | A file with the template's columns | Excel or CSV, 1 MB a file |
| The import app in **Apps › Import & export** | Products of a store you have on another platform | It copies photos, prices and variants |

Keep the page open while products are added. If the connection drops, what was added stays: press **Add** again for the rest.

The steps are in [import products](/products/import-products). To add one at a time, see [add products](/products/add-products).

## The columns of the template

Press **Import / Export › Download Template** for a ready file. It has one complete test product, a list of your store's categories, and a sheet that explains each column. Delete the test product before you upload.

| Column | What to write |
| --- | --- |
| Name (Arabic), Name (English) | The product's name. Needed in at least one language |
| Price, Sale price | The price is needed. The sale price is lower, and customers pay it. One number, or one for each value, such as `350, 350, 400` |
| Stock per variant | The stock of each size or color, not the total. One number, or one for each value, such as `10, 10, 5` |
| Option 1, Values 1 | Such as Size, then `S, M, L`. The same for options 2 and 3 |
| Photo links | Links that start with `https`, with `;` between them |
| Category, Brand | Your store's, or a new name that we add for you |
| Description, Search title, Search description | Optional |
| SKU, Weight (grams), Condition | Optional. Leave the SKU empty and one is made for you |
| Status | Active or Draft. A product needs a photo to be published |

Files made from the previous template still work.

## Change many products with Excel

Choose **Import / Export › Update products from Excel**.

1. Press **Download sheet**. It has the products on the screen, with their variants.
2. Change prices, stock, status or SKU. An empty cell leaves that value as it is.
3. Upload the sheet and read the list of changes. Nothing is saved until you apply it.

One sheet takes up to 3,000 rows. Don't change the id columns, because they find each row.

## Take data out

| What | Where | File |
| --- | --- | --- |
| Products | **Products › Import / Export › Export Products** | Excel, with the template's columns and the options. If variants differ in price or stock, it has a number for each one |
| Orders | **Orders › Export** | Excel, with the customer, address, products and amounts |
| An ads audience | **Customers › Customers › Export audience** | CSV for Meta or TikTok |

Products and orders follow the filters on the page. Choose a tab or search first, and the file holds only those. You can also tick some orders and export just them.

## Data that updates by itself

A file is a copy of one moment. Use [Google Sheets](/connect/google-sheets) for orders and the [product feed](/connect/product-feeds) for products. If you have a developer, the [Tallaby API](/developers/overview) reads and changes both from your own code.
