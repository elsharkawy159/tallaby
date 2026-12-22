---
title: Remove Tallaby badge
description: Hide “Built with Tallaby” from the bottom of your store, and see what happens on Pro, at renewal and when you remove the app.
order: 70
group: Store website
updated: 2026-12-22
sources:
  - packages/apps/src/manifests/remove-branding.ts
  - packages/lib/src/billing/app-billing.server.ts
---

The Remove Tallaby badge app takes “Built with Tallaby” off the bottom of every page in your store, so the store carries only your name.

## Hide the badge

1. Open **Apps › Remove Tallaby badge**.
2. Check the **Price**, then press **Install**.
3. Confirm the price.

The badge disappears without publishing the website, and the app has no settings. If you have more than one store, install it in each one you want.

## How is it paid?

- It's charged to your store wallet every month: EGP 50 for each store. You see the price on the app's page before you install it.
- It's free while you're on Pro. If Pro ends, the app is charged from its next renewal date.
- If your wallet can't pay the renewal, you have 3 days to top up, then the badge comes back.

## Bring the badge back

Open the app's page and press **Remove**. The app stays until the end of the paid month, then the badge comes back.

> [!NOTE]
> This app doesn't change your store's address. To have your name in the address too, [connect your own domain](/start/custom-domain).

## What next

- [Plans](/payments/plans)
- [Header and footer](/design/header-and-footer)
- [All apps](/apps/overview)
