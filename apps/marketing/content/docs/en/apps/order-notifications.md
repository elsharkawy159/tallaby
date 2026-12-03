---
title: Email customer order notifications
description: Your customer gets a free order confirmation email. Add order status emails, or stop the emails for the store or for one customer.
order: 90
group: Products and orders
updated: 2026-12-03
sources:
  - packages/apps/src/manifests/customer-notifications.ts
  - packages/lib/src/emails/email-policy.lib.ts
  - packages/lib/src/order-messages/order-messages.server.ts
---

This Tallaby app emails your customer a confirmation of each order, in your store's name. It's free and on in every store, so there's nothing to set up.

## What does the customer get?

| Email | When |
| --- | --- |
| Order confirmation | With every new order |
| Shipped, delivered, cancelled and refund | Only if you turn on **Order status messages** |

Emails reach customers who have an email on their account, or who gave one when they ordered. You choose whether [checkout](/settings/checkout) asks for it.

## Turn on order status messages

1. Open **App Center › Email customer order notifications**, then **Open settings**.
2. Check the price next to **Order status messages**.
3. Turn the switch on.

Emails then go out by themselves when the [order's status](/orders/manage-orders) changes.

## What does it cost?

The order confirmation is free. Order status messages have a price per order, shown in the settings and paid from your [store wallet](/payments/wallet). You pay once per order, however many emails it gets. An order that gets none costs nothing.

## Turn it off

- **The confirmation or the status messages:** turn off their switch in the app's settings.
- **All order emails:** open the app's page and press **Remove**.
- **One customer:** turn off their messages from [Customers](/orders/customers#stop-order-messages). This stops WhatsApp messages too.

Each store has its own settings.

## Common problems

| Problem | Fix |
| --- | --- |
| The customer didn't get the email | Check that they gave their email, and ask them to look in the spam folder |
| No shipping email went out | Check that **Order status messages** is on in this store, and that you changed the order's status |

To get alerts about new orders yourself, turn on [phone alerts](/settings/phone-alerts).

## What next

- [WhatsApp customer order notifications](/apps/whatsapp-order-notifications)
- [Manage orders](/orders/manage-orders)
- [Email campaigns](/marketing/email-campaigns)
