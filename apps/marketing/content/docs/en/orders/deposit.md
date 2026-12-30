---
title: Deposit
description: Ask for part of the money upfront with cash on delivery in your Tallaby store, as a share or a fixed amount, and set the places and order total.
order: 70
group: Orders and customers
updated: 2026-12-30
sources:
  - packages/lib/src/orders/cod-deposit.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/payments/page.tsx
  - apps/dashboard/app/[locale]/(main)/orders/deposit.client.tsx
---

A deposit in Tallaby makes customers who choose cash on delivery pay a share first, and the rest when the order arrives. It cuts fake and refused orders.

## Turn on the deposit

1. Open **Store settings › Payment methods** and scroll to **Deposit**.
2. Turn on **Ask for a deposit on cash on delivery**.
3. Choose **Share of the total** (from 1% to 90%) or **Fixed amount** (the same amount on every order).
4. Choose the places: everywhere, certain places, or everywhere except some.
5. Choose every order, or orders from a certain total.
6. Press **Save deposit settings**.

You need cash on delivery on, and another payment method on so customers can pay the deposit.

## When an order with a deposit arrives

1. It shows as **Awaiting deposit**. Don't ship it yet.
2. For a transfer, check your account, then press **Deposit received** or **Not received**. Card payments confirm by themselves.
3. Confirm the order and ship it. The courier collects only the rest.

If the deposit isn't paid, the order stays open and its stock stays held. It is never cancelled by itself: cancel it when you decide to.

## How is it worked out?

A share is rounded up to the nearest 5. A fixed amount stays as you set it. The deposit is never more than the order total: if an order costs less than your fixed amount, the customer pays the whole order first.

## What next

- [Order protection](/orders/order-protection)
- [Payment methods](/payments/payment-methods)
