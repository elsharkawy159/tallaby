---
title: Order notifications
description: Email customers under your store's name when their order is shipped, delivered, cancelled or refunded, and see what they get without the app.
order: 90
group: Products and orders
updated: 2026-12-03
sources:
  - packages/apps/src/manifests/customer-notifications.ts
  - packages/lib/src/emails/email-policy.lib.ts
  - packages/lib/src/orders/order-notification-email.lib.ts
---

The Order notifications app in Tallaby emails your customer under your store's name whenever their order's status changes. The order confirmation email goes out with or without this app.

## What does the customer get?

| Email | Without the app | With the app |
| --- | --- | --- |
| Order confirmation | Yes | Yes |
| Shipped | No | Yes |
| Delivered | No | Yes |
| Cancelled | No | Yes |
| Refund | No | Yes |

## Turn it on

1. Open **App Center › Order notifications**.
2. Check the **Price**, then press **Install** and confirm.

The app has no settings. Emails go out by themselves when you change the [order's status](/orders/manage-orders).

## Conditions

- Emails reach customers who have an email on their account, or who wrote one when they ordered. The email is optional at checkout.
- The app is paid per order from your store wallet. You see the price before you install it.
- Messages are by email only.
- Each store has its own install.

## Turn it off

Open the app's page and press **Remove**. It stops right away, and you pay nothing for orders after that. The order confirmation email keeps going out.

## Common problems

| Problem | Fix |
| --- | --- |
| The customer didn't get the email | Check that they wrote their email, and ask them to look in the spam folder |
| No shipping email went out | Check that the app is installed in this store, and that you changed the order's status |

To get alerts about new orders yourself, turn on [phone alerts](/settings/phone-alerts).

## What next

- [Manage orders](/orders/manage-orders)
- [Email campaigns](/marketing/email-campaigns)
- [All apps](/apps/overview)
