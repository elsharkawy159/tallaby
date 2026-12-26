---
title: Countdown bar
description: Add a bar at the top of your Tallaby store with your offer's message and the time left until it ends.
order: 34
group: Store website
updated: 2026-12-26
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/_settings/countdown-bar/countdown-bar.client.tsx
  - packages/lib/src/stores/countdown-bar.lib.ts
---

The countdown bar in Tallaby shows your offer's message and the time left until it ends, at the top of your store's pages.

## Add the bar

1. Open **Apps › Countdown bar** and press **Install**, then **Open settings**.
2. Write the message in Arabic and English, such as “Sale ends in”.
3. Under **Offer ends**, choose the day and time.
4. If you want, add a **Page the bar opens**, such as `/products`.
5. Choose your store's color or another one, then press **Save changes**.

The bar shows days, hours, minutes and seconds. If you write one language only, it shows in the other one too.

## When the offer ends

The bar goes away by itself. It never starts again unless you choose a new date.

> [!NOTE]
> The bar only shows the time. It doesn't change prices: end the discount itself in [automatic discounts](/marketing/automatic-discounts) or [coupons](/marketing/coupons), at the same time.

## Where does it show?

Above the header on your store's pages. It doesn't show at checkout, or on order and account pages.

## What next

- [Which offer should you use?](/marketing/offers-and-coupons)
- [Trust badges](/apps/trust-badges)
- [All apps](/apps/overview)
