---
title: Connect ShipBlu
description: Connect your ShipBlu account to your Tallaby store, send orders to it from the Orders page, and print labels.
order: 115
group: Shipping and delivery
updated: 2026-12-31
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/_settings/shipblu
  - apps/dashboard/app/[locale]/(main)/orders/shipblu-ship.client.tsx
  - packages/lib/src/shipping/shipblu-ship.server.ts
---

Connect your ShipBlu account to your Tallaby store to send it orders inside Egypt from the Orders page, with the order's status updating by itself. You need a ShipBlu account.

## Connect the account

1. Open **Apps › ShipBlu**, then its **Settings**.
2. In your ShipBlu account, open **Settings › Integrations** and create an API key.
3. Paste the key in Tallaby and press **Connect**.
4. Choose your usual package size, and whether to request the pickup right away.

## Send an order

1. Press **Ship with ShipBlu** on the order.
2. Check the governorate and city, and choose the area.
3. Press **Send to ShipBlu**.

The tracking number then shows on the order, and you can **Print label**.

## The pickup

ShipBlu comes for the package only after a pickup request. Tallaby requests it when you send the order. If you turned that off, press **Request pickup** on the order.

## The money

You pay ShipBlu directly under your own agreement, and they send you the cash on delivery amounts. Customers pay your store's [delivery area](/orders/shipping) price.

## If something goes wrong

- **The order wasn't sent:** open it to see the reason, fix it, then press **Retry ShipBlu**.
- **The order needs your attention:** ShipBlu reported a failed delivery, a delay or a return. Contact the customer or ShipBlu.
- **You want to cancel:** press **Cancel shipment** on the order before ShipBlu picks it up.

## What next

- [Connect Bosta](/orders/bosta)
- [Manage orders](/orders/manage-orders)
