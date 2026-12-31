---
title: Print product labels
description: Print labels with the name, price and barcode of your products, on A4 label sheets or a label printer, free with every Tallaby store.
order: 120
updated: 2026-12-31
sources:
  - packages/apps/src/manifests/label-printer.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/_settings/label-printer/label-printer.client.tsx
  - apps/dashboard/lib/labels/labels.lib.ts
---

The Product labels app in Tallaby prints stickers with a product's name, price and barcode. It's free and there's nothing to install.

## Print labels

1. Open **Apps › Product labels › Settings**.
2. Search for a product and press **Add**. A product with options has a label for each option.
3. Set the number of labels for each one.
4. Choose the **Label size**: an A4 sheet or a label printer.
5. Choose what to **Show on the label**: name, price or barcode.
6. Press **Print**.

## In the print window

- **A4 sheet:** choose A4, 100% scale and no margins.
- **Label printer:** choose your printer and the same paper size, with no margins.

Try one page on plain paper first and hold it against your label sheet.

## Where does the barcode come from?

From the barcode saved on the option, or from the product's SKU if there isn't one.

| Problem | Fix |
| --- | --- |
| A label prints without a barcode | Give the product a short SKU in English letters and numbers, or choose a larger label |
| The labels don't line up with the sheet | Check the scale is 100% and the margins are off |

## What next

- [QR codes](/apps/qr-codes)
- [Install and manage apps](/apps/overview)
