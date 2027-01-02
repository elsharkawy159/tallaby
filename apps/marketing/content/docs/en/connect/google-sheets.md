---
title: Google Sheets
description: Export your store's orders to a Google spreadsheet in one click, what each column holds, and how to build reports on it.
order: 6
group: Your data
updated: 2026-12-31
keywords: [جوجل شيت, شيت, google sheets, sheets]
sources:
  - packages/lib/src/integrations/google-sheets.lib.ts
  - packages/lib/src/integrations/google-sheets.server.ts
  - apps/dashboard/messages/en.json
---

Connect Google Sheets to Tallaby and your store's orders go to a spreadsheet, one row for each order. The sheet updates when you press **Export orders**. It needs the [Plus or Pro plan](/payments/plans). A sheet you connected before that rule keeps working.

## Connect

1. Open **Apps › Google Sheets** and press **Connect Google Sheets**.
2. Choose your Google account and allow access.
3. Press **Create spreadsheet**. Tallaby makes one in your Google Drive.
4. Press **Export orders**, then **Open spreadsheet**.

Tallaby can open only the spreadsheets it creates for you, and nothing else in your Google Drive.

## What each row holds

| Column | Value |
| --- | --- |
| Order ID, Order number | The order's fixed id, which Tallaby uses to find the row, then the number you and the customer see |
| Date (UTC) | When it was placed. Cairo is two hours ahead of UTC, or three in summer time |
| Status, Payment status, Payment method | As codes, such as `pending` or `cash_on_delivery` |
| Customer, Phone, City | From the delivery address |
| Items, Subtotal, Shipping, Discount, Total | The number of pieces, then the amounts as plain numbers |
| Currency | Such as `EGP` |

## How it updates

- Press **Export orders** to add new orders and update the old ones. Nothing is sent on its own.
- An order has one row. Exporting again updates the row and never adds it twice.
- Each export sends the newest 5,000 orders.

## Build your own report

> [!WARNING]
> Keep the tab's name, **Orders**, and keep the first 15 columns where they are. Tallaby writes to them by place, so moved columns get mixed values.

- Add your own columns after the last one, or work in another tab with formulas that read from **Orders**.
- You can connect the sheet to a reporting tool that reads Google Sheets. The data is as fresh as the last update.
- To feed a dashboard you build yourself, use the [Tallaby API](/developers/build-a-dashboard). It gets each order at once.
- The sheet has customers' names and phones. Share it only with people who need it.

For an Excel file with more details of each order, use **Export** on the [orders page](/orders/manage-orders).
