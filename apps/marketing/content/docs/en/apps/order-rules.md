---
title: Label orders with rules
description: Write a rule once, and every order that fits it gets a coloured label on the Orders page, free with every Tallaby store.
order: 130
updated: 2026-12-31
sources:
  - packages/apps/src/manifests/order-rules.ts
  - apps/dashboard/lib/order-rules/order-rules.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/_settings/order-rules/order-rules.client.tsx
---

The Order rules app in Tallaby puts a coloured label on the orders you want to notice, such as large ones. It's free and there's nothing to install.

## Add a rule

1. Open **Apps › Order rules › Settings** and press **Add a rule**.
2. Write a **Label**, such as "Big order", and choose its colour.
3. Fill in at least one condition.
4. Save.

The label shows on those orders in the Orders page, old ones included.

## What can a rule check?

| Condition | Example |
| --- | --- |
| Order total | 2,000 or more |
| Number of items | 5 or more |
| Payment | Cash on delivery, or any other way |
| Product name | Contains "gift" |

A rule with several conditions needs all of them. You can have up to 5 rules, and an order shows the label of each rule it fits.

## What rules don't do

Rules never change an order's status, send a message or cancel an order. Customers don't see the labels.

## What next

- [Manage orders](/orders/manage-orders)
- [Install and manage apps](/apps/overview)
