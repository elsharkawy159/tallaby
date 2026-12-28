---
title: Starter, Basic and Pro plans
description: Compare Tallaby's three plans: the price, order fee, stores, AI credits and limits, yearly billing, and how to change or cancel a plan.
order: 50
updated: 2026-12-28
sources:
  - packages/lib/src/plans/index.ts
  - packages/lib/src/billing/billing.lib.ts
  - packages/lib/src/billing/plan-prices.lib.ts
  - apps/dashboard/app/[locale]/(main)/settings/plan/plan-live.client.tsx
  - apps/dashboard/app/[locale]/(main)/wallet/wallet-plans.client.tsx
---

Tallaby has three plans: Starter, which is free, with no subscription and a small fee per order, and Basic and Pro, with a monthly price and no order fees. Everyone starts on Starter.

## Compare the plans

| | Starter | Basic | Pro |
| --- | --- | --- | --- |
| Monthly price | None | EGP 499 | EGP 1,499 |
| Yearly price | None | EGP 4,990 | EGP 14,990 |
| Fee per order | EGP 2 | None | None |
| Stores | 1 | Up to 5 | Up to 10 |
| Store languages | 2 | 3 | No limit |
| Team members | 2 | 5 | 10 |
| AI credits a month | 120 | 600 | 2,000 |
| Campaign emails a month | 500 | 3,000 | 10,000 |
| Tallaby Pay | No | Yes | Yes |

On Starter, the fee is taken when the order is created, whatever happens to it later. For card orders, it is taken when the payment is confirmed.

Everything else is the same. No plan takes a percentage of your sales, but [Tallaby Pay](/payments/tallaby-pay) has its own fee if you turn it on. A store that already had Tallaby Pay keeps it on Starter.

## Prices in your currency

Plan prices and your wallet are in Egyptian pounds (EGP). The wallet is charged the price in EGP, whatever your store's currency.

## Pay yearly

A year costs the same as 10 months, so you get 2 months free: EGP 4,990 for Basic (about EGP 416 a month) or EGP 14,990 for Pro, taken from your wallet at once.

## AI credits renew every week

Your plan's AI credits come every week, from Saturday 00:00 Cairo time: 30 on Starter, 150 on Basic and 500 on Pro. Unused credits don't carry over. Credits you buy never expire. Your dashboard shows when the next ones come.

## Change your plan

1. Open **Wallet** and go down to **Plans**.
2. Pick Basic or Pro, monthly or yearly.
3. Pay on the payment page. Your plan starts as soon as the payment is confirmed.

You pay the full price of the plan, and your wallet balance stays as it is. If your balance is below zero, we add the difference to the amount.

To pay from your [wallet](/payments/wallet) balance instead, pick the plan on **Plan & usage**.

A bigger plan starts now, at its full price. A smaller plan starts when your paid period ends, with no refund.

The plan renews from your wallet balance, so top up before the renewal date. If the balance isn't enough, you have 3 days to top up before you move back to Starter.

## Cancel

Cancel from **Plans** in the wallet or on **Plan & usage**. You keep your plan until the end of the period you paid for, with no refund.

On Starter you keep the stores you already have, but you can't add more than 1.

## What next

- [Wallet](/payments/wallet)
- [Several stores](/start/several-stores)
