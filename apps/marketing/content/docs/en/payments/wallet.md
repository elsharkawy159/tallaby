---
title: Wallet
description: Top up your Tallaby wallet, see what is taken from it, when you need a first top-up, and where every transaction is.
order: 40
updated: 2027-01-01
keywords: [المحفظة, شحن المحفظة, الرصيد, wallet, top up, balance, ضريبة, vat, tax]
sources:
  - apps/dashboard/app/[locale]/(main)/wallet/page.tsx
  - apps/dashboard/app/[locale]/(main)/wallet/transactions/page.tsx
  - apps/dashboard/app/[locale]/(main)/wallet/wallet-plans.client.tsx
  - packages/lib/src/billing/billing.lib.ts
  - packages/lib/src/billing/order-lock.lib.ts
  - docs/seller-top-up-rules.md
---

Your wallet is a balance that pays for Tallaby's services: the order fee on the Starter plan, the Plus or Pro subscription, and apps and credits you buy. Your customers' order money never goes into it.

## Top up the wallet

1. Open **Wallet**.
2. Choose an amount, from EGP 300 to EGP 20,000. There is no VAT on top-ups.
3. Choose how you pay:
   - **Online payment:** card, Meeza or mobile wallet on a secure payment page. The balance is added right away.
   - **A manual transfer**, such as InstaPay: send the money and upload the receipt. It's added after review.

After an online payment goes through, press **Back to where you were** to return to the page you came from. If there is none, the button opens your next setup step or Home.

The balance is in Egyptian pounds, never expires, and is shared by all your stores. A balance you held in US dollars before 22 December 2026 was converted to Egyptian pounds at that day's rate.

## When do you need a first top-up?

Top up at least EGP 300 within 7 days of creating your store. EGP 300 covers 150 orders on the Starter plan. After that, all your stores go offline until you top up once, and then they come back right away. If your transfer is being reviewed, your store stays online.

We email you the day before your store goes offline. If it goes offline, we also send you one WhatsApp message with a link to top up. Your dashboard keeps working as usual, and Home reminds you to top up.

Before the first top-up, email campaigns aren't sent, you have fewer AI credits, and you can't connect [Google Search Console](/marketing/google-search-console).

## Get a plan from the wallet

**Plans** is at the bottom of the wallet page. Pick Plus or Pro and pay online, and your plan starts as soon as the payment is confirmed. See [Plans](/payments/plans).

## Check your transactions

Open **Wallet activity** to see every charge and top-up, its date and the store it belongs to.

## If the balance goes below zero

Your store keeps taking orders. Top up to cover the difference, because paid services need a balance.

## What next

- [Plans](/payments/plans)
- [AI credits](/payments/ai-credits)
