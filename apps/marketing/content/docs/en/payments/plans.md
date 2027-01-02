---
title: Tallaby pricing and plans
description: Compare Starter (free), Plus and Pro: price, order fee, stores and limits, how long you can pay for, and how to renew, change or cancel.
order: 50
updated: 2027-01-02
keywords: [الأسعار, الباقات, بكام, السعر, سعر طلبي, أسعار الباقات, الاشتراك, اشتراك شهري, pricing, price, prices, cost, how much, how much is tallaby, plans, subscription, free plan, باقة مجانية]
sources:
  - packages/lib/src/plans/index.ts
  - packages/lib/src/billing/billing.lib.ts
  - packages/lib/src/billing/plan-prices.lib.ts
  - apps/dashboard/app/[locale]/(main)/settings/plan/plan-live.client.tsx
  - apps/dashboard/app/[locale]/(main)/wallet/wallet-plans.client.tsx
  - apps/dashboard/app/[locale]/(main)/settings/billing/page.tsx
---

Tallaby has three plans: Starter, which is free, with no subscription and a small fee per order, and Plus and Pro, with a monthly price and no order fees. Everyone starts on Starter.

## Compare the plans

| | Starter | Plus | Pro |
| --- | --- | --- | --- |
| Monthly price | None | EGP 499 | EGP 1,199 |
| Price for 3 months | None | EGP 1,497 | EGP 3,597 |
| Price for 6 months | None | EGP 2,495 | EGP 5,995 |
| Yearly price | None | EGP 4,990 | EGP 11,990 |
| Fee per order | EGP 2 | None | None |
| Stores | 1 | Up to 5 | Up to 10 |
| Store languages | 2 | 3 | No limit |
| Team members | 3 | 5 | 15 |
| AI credits a month | 120 | 600 | 2,000 |
| Campaign emails a month | 500 | 3,000 | 10,000 |
| Tallaby Pay | No | Yes | Yes |
| [Affiliates](/marketing/affiliates) | No | Yes | Yes |
| [Google Sheets](/connect/google-sheets) | No | Yes | Yes |
| [Product and channel reports](/start/dashboard-tour#reports) | No | Yes | Yes |
| [API keys and webhooks](/developers/overview) | No | No | Yes |

On Starter, the fee is taken when the order is created, whatever happens to it later. For card orders, it is taken when the payment is confirmed.

Everything else is the same. No plan takes a percentage of your sales, but [Tallaby Pay](/payments/tallaby-pay) has its own fee if you turn it on. If Tallaby Pay is already on in your store, it stays on when you move to Starter, until you turn it off.

## Prices in your currency

Plan prices and your wallet are in Egyptian pounds (EGP). The wallet is charged the price in EGP, whatever your store's currency.

## Pay yearly

A year costs the same as 10 months, so you get 2 months free: EGP 4,990 for Plus (about EGP 416 a month) or EGP 11,990 for Pro, taken from your wallet at once.

You can also pay for 3 or 6 months. Six months cost the same as 5, so you get 1 month free. Three months have no discount.

## AI credits renew every week

Your plan's AI credits come every week, from Saturday 00:00 Cairo time: 30 on Starter, 150 on Plus and 500 on Pro. Unused credits don't carry over. Credits you buy never expire. Your dashboard shows when the next ones come.

## Change your plan

1. Open **Wallet** and go down to **Plans**.
2. Pick Plus or Pro, and how long to pay for: 1, 3, 6 or 12 months.
3. Pay on the payment page. Your plan starts as soon as the payment is confirmed.

You pay the full price of the plan, and your wallet balance stays as it is. If your balance is below zero, we add the difference to the amount.

To pay from your [wallet](/payments/wallet) balance instead, pick the plan on **Plan & usage**.

A bigger plan starts now, at its full price, and what's left of your current period isn't refunded. Pay for the same period as now, or a longer one. A smaller plan starts when your paid period ends, with no refund.

The plan renews from your wallet balance, so top up before the renewal date. If the balance isn't enough, you have 3 days to top up before you move back to Starter.

## Renew before the end date

1. Open **Plan & usage** or **Billing** and press **Renew now**.
2. Pick 1, 3, 6 or 12 months. You see the new end date.
3. Press **Pay**. The price is taken from your wallet.

The new period is added after your current end date, so you lose no days. If your plan is already paid more than a year ahead, you can renew it later.

## See your bills and invoices

Open **Store settings › Billing**. It has three tabs:

- **Overview:** your plan, the next renewal and your wallet balance.
- **Invoices:** the plans, apps, domains and credits you bought. Open one to print it or save it as a PDF.
- **Invoice details:** the company name, address and tax number shown on your invoices.

The invoices are proof of payment, not tax invoices. Order fees are in [your wallet transactions](/payments/wallet#check-your-transactions).

## Cancel

Cancel from **Plans** in the wallet or on **Plan & usage**. You keep your plan until the end of the period you paid for, with no refund.

On Starter you keep the stores you already have, but you can't add more than 1.

Features of the plan stop when it ends, and nothing is deleted. Your API keys, webhooks and Google Sheets connection are kept, and work again when you upgrade. If you made them before these features needed a paid plan, they keep working.

## What next

- [Wallet](/payments/wallet)
- [Several stores](/start/several-stores)
