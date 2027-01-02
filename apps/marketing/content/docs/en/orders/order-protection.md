---
title: Order protection
description: Cut fake and refused orders in your Tallaby store: WhatsApp confirmation, blocking numbers, and orders from your country only.
order: 60
group: Orders and customers
updated: 2027-01-02
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/protection/page.tsx
  - packages/lib/src/stores/order-countries.lib.ts
---

Tallaby has three tools that cut fake and refused orders, under **Store settings › Order protection**. If most of your orders are cash on delivery, add a [deposit](/orders/deposit) too.

## Ask for confirmation on WhatsApp

With every new order, the customer gets [an automatic WhatsApp message](/apps/whatsapp-order-notifications) and confirms or cancels with a button. If they don't answer, send your own message:

1. Pick the **Message language**, Arabic or English. The ready-made message changes to it. Edit the **WhatsApp order confirmation message** if you like and save it. Your own text stays as you wrote it.
2. On a new order, press **Ask to confirm** to open the chat with the message ready. It has the products, the total, and the customer's address and mobile number.
3. When the customer agrees, press **Confirm order**.

Orders not confirmed within 24 hours are highlighted.

## Block a number

Enter the number and reason under **Block customer phones** and press **Block**. They can't order from this store, and aren't told they're blocked. You can also block from the order or the customers page.

## Take orders from your countries only

Turn on **Orders from my country only** to refuse orders from outside the countries you deliver to. If we can't tell where a customer is, the order goes through.

## What next

- [Deposit](/orders/deposit)
- [Customers](/orders/customers)
