---
title: Payment methods
description: Turn on cash on delivery, InstaPay, wallets and online payment in your Tallaby store, and see where the money goes.
order: 10
updated: 2026-12-31
keywords: [الدفع, الدفع عند الاستلام, كاش, انستاباي, فودافون كاش, cash on delivery, cod, instapay, payment]
sources:
  - packages/lib/src/payments/store-methods.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/payments/page.tsx
---

You choose your Tallaby store's payment methods under **Store settings › Payment methods**. The money comes straight to you, except with Tallaby Pay, where you withdraw your share.

## Compare the methods

| Method | Where the money goes | Where it works |
| --- | --- | --- |
| **Cash on delivery** | Cash at delivery | Set by your delivery areas |
| **InstaPay** | Your account | Egypt |
| **Vodafone Cash**, **e& Cash**, **Orange Cash** and **WE Pay** | Your wallet | Egypt |
| [Tallaby Pay](/payments/tallaby-pay) | Tallaby Pay earnings, then you withdraw | Stores in Egyptian pounds, on Plus and Pro |
| [Paymob, EasyKash, Fawaterak, MyFatoorah or OPay](/payments/card-gateways) | Your gateway account | Stores in Egyptian pounds |
| [Kashier, XPay or PayTabs](/payments/card-gateways) | Your gateway account | Egyptian pounds or your store's currency |

Tallaby Pay is built in. Add the other gateways from **Apps**.

## Turn on InstaPay or a wallet

1. Press **Set up** next to the method.
2. Enter the **Account holder name** and the number or address customers send money to. An InstaPay payment link is easiest for them.
3. Press **Save and turn on**.

Customers send the money after ordering. Make sure it arrived before you confirm the order.

## Adjust cash on delivery

Press **Edit** to add a fee, a maximum order value or instructions for customers. You can also ask for a [deposit](/orders/deposit).

## If something goes wrong

- **You can't turn a method off:** it's the last one on. Turn on another first.
- **Cash on delivery doesn't show:** check the [customer's area](/orders/shipping) and the maximum. It also doesn't show with digital products.

## What next

- [Card payment gateways](/payments/card-gateways)
- [Deposit](/orders/deposit)
