---
title: Connect Bosta
description: Connect your Bosta account to your Tallaby store, send orders in one click or automatically, and print labels.
order: 110
group: Shipping and delivery
updated: 2026-12-30
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/_settings/bosta
  - apps/dashboard/app/[locale]/(main)/orders/bosta-ship.client.tsx
  - packages/lib/src/integrations/registry.ts
---

Connect your Bosta account to your Tallaby store to send it orders inside Egypt in one click, with the order's status updating by itself. You need a Bosta business account.

## Connect the account

1. Open **Store settings › Shipping & delivery** and choose **Use a shipping company**.
2. Open the **Shipping companies** tab and press **Connect Bosta**.
3. Follow the steps to create an API key in your Bosta account. Copy it right away, because it shows only once.
4. Paste the key and press **Verify key**.
5. Complete the preferences and press **Finish**.

## Send orders

- **By hand:** press **Ship with Bosta** on the order, check the area and size, then send.
- **Automatically:** choose **Automatically when I confirm an order** in **Store settings › Shipping & delivery › Shipping companies**.

Once sent, the tracking number shows, and you can **Print label**.

## The money

You pay Bosta directly under your own agreement, and they send you the cash on delivery amounts. Customers pay your store's [delivery area](/orders/shipping) price.

## If something goes wrong

- **The order wasn't sent:** the address usually needs an area. Open the order, choose the area, then try again.
- **The order needs your attention:** Bosta reported a refusal or delay. Contact the customer.
- **You want to cancel:** cancel the shipment first, from the order or Bosta's dashboard.

## What next

- [Ship with Egypt Post](/orders/egypt-post)
- [Manage orders](/orders/manage-orders)
