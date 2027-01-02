---
title: Tallaby Pay
description: Take online payments with no gateway account: turning on Tallaby Pay, the fee, when you get paid, withdrawals and refunds.
order: 20
updated: 2027-01-02
keywords: [طلبي باي, سحب الفلوس, سحب الأموال, فلوسي, تقسيط, tallaby pay, withdraw, payout]
sources:
  - packages/lib/src/tallaby-pay/release.lib.ts
  - packages/lib/src/tallaby-pay/payouts.lib.ts
  - packages/lib/src/identity/identity.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/earnings/page.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/payments/gateways.client.tsx
  - packages/lib/src/plans/index.ts
---

Tallaby Pay lets your customers pay online without you opening a payment gateway account. Tallaby receives the payment, and you withdraw your share after the order is delivered.

## Turn it on

It's on the Plus and Pro plans. It works in stores that sell in Egyptian pounds and have no other gateway connected.

On Starter, it shows a **Plus** badge and **Turn on** is disabled. If Tallaby Pay is already on in your store, it stays on. Once you turn it off, you need Plus or Pro to turn it on again.

1. Open **Store settings › Payment methods**.
2. Press **Turn on** next to **Tallaby Pay**.
3. Read the terms. They show the fee, when the money becomes available and the minimum withdrawal.
4. Agree and confirm.

## Who pays the fee?

Choose **You** to have it taken from each order, or **Your customer** to have it added to their total so you get the full amount. A change applies to new orders only.

## Where is the money?

Under **Reports › Tallaby Pay earnings**, a separate balance for each store. Money stays **Waiting for delivery** until you mark the order **Delivered** and any waiting time in the terms has passed. Then it moves to **Available to withdraw**.

## Withdraw your earnings

1. Complete the **Identity check** once for all your stores. Write your legal name and add clear photos:
   - **National ID:** the front and the back.
   - **Passport:** the photo page.
   - **Commercial register:** the document.
2. Choose InstaPay, a bank account or a mobile wallet in the same legal name.
3. Enter the amount and press **Request withdrawal**.

Only the Tallaby team can open your photos. If we refuse them, you see the reason and can send them again. If Tallaby Partners or Talent already confirmed your ID, you don't send it again here.

The Tallaby team reviews the request and sends the money by hand. You can have one open request at a time.

## Refunds

- **Before delivery:** Tallaby refunds the customer and takes the amount from your earnings. Contact support.
- **After delivery:** you refund the customer yourself.

If refunds are more than your earnings, new sales cover the difference first.

## What next

- [Payment methods](/payments/payment-methods)
- [Manage orders](/orders/manage-orders)
