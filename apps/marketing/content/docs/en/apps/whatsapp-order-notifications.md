---
title: WhatsApp customer order notifications
description: Your customer gets a free WhatsApp message to confirm or cancel each order. Add order status messages, or stop them any time.
order: 85
group: Products and orders
updated: 2026-12-04
sources:
  - packages/apps/src/manifests/whatsapp.ts
  - packages/lib/src/whatsapp/events.lib.ts
  - packages/lib/src/whatsapp/charge.server.ts
  - packages/lib/src/whatsapp/inbound.lib.ts
  - packages/lib/src/order-messages/order-messages.server.ts
---

This Tallaby app sends your customer a WhatsApp message with every new order, with buttons to confirm or cancel it. It's free and on in every store, so there's nothing to set up.

The message comes from Tallaby's official number, in your store's name. A line under the phone number at checkout tells customers to expect it.

## What does the customer get?

| Message | When |
| --- | --- |
| Order confirmation | With every new order |
| Confirmed, shipped, out for delivery, delivered and cancelled | Only if you turn on **Order status messages** |

When the customer presses **Confirm order** or **Cancel order**, the order's status changes by itself, and you get a notification that opens the order. They can cancel only while the order is waiting for confirmation.

If your store asks for a deposit, the button confirms the order only after you receive the deposit.

## Turn on order status messages

1. Open **App Center › WhatsApp customer order notifications**, then **Open settings**.
2. Check the price next to **Order status messages**.
3. Turn the switch on, and keep some balance in your [store wallet](/payments/wallet).

## What does it cost?

The order confirmation is free. Order status messages have a price per order, shown in the settings and paid from your store wallet. You pay once per order, when the first one is delivered, however many follow. An order that gets none costs nothing.

## Turn it off

- **The confirmation or the status messages:** turn off their switch in the app's settings.
- **All WhatsApp order messages:** open the app's page and press **Remove**.
- **One customer:** turn off their messages from [Customers](/orders/customers#stop-order-messages). This stops order emails too.

Customers can reply **STOP** to stop these messages from every store on Tallaby, and **START** to get them again.

## If a message didn't arrive

Open **Message history** in the app's settings to see each message and its status. Then check that:

- The phone number is right and has WhatsApp.
- The customer didn't reply STOP, and you didn't turn off their messages.
- Your wallet has balance, if only the status messages are missing.

## What next

- [Email customer order notifications](/apps/order-notifications)
- [Order protection](/orders/order-protection)
- [Add a WhatsApp button](/apps/whatsapp-button)
