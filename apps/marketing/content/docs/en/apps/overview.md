---
title: Install and manage apps
description: Find an app for your store, install or connect it, see what it costs before you turn it on, remove it, and find each app's guide.
order: 10
updated: 2026-12-31
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/app-center.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/[slug]/app-actions.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/app-install.client.tsx
  - packages/apps/src/registry.ts
  - apps/dashboard/app/[locale]/apps/install/install-app.client.tsx
  - packages/lib/src/billing/app-billing.server.ts
---

**Apps** in Tallaby holds extra features you can add to your store, such as shipping companies, payment gateways, order messages and Google Sheets. Each app works only in the store you chose it for.

## Install an app

1. Open **Apps** from the side menu.
2. Search by name, or choose a category.
3. Open the app and read **What it does** and its **Price**.
4. Press its button, then **Open settings** if it has any.

You can also start from [apps.tallaby.com](https://apps.tallaby.com/en): open an app and press its button. A window asks which store to add it to.

| What you see | What it means |
| --- | --- |
| **Install** | It works once it's installed |
| **Connect** | It needs your account with another company, such as a shipping company, a payment gateway or Google |
| **Open settings** | Your store already has it |
| **Request it** or **Coming soon** | It isn't available yet. Press **Request it** to tell us you want it |

The **Installed** tab shows what's running in your store.

## Which apps are on from the start?

Two apps are on in every store and send your customer a free order confirmation: one [on WhatsApp](/apps/whatsapp-order-notifications) and one [by email](/apps/order-notifications). You can remove either one.

## What does an app cost?

You see the price on the app's page before you turn it on. If it has one, Tallaby asks you to confirm, then charges your wallet. Most paid apps are monthly. Order status messages are paid per order.

Other companies, such as carriers and payment gateways, take their own fees from your account with them.

## Remove an app

Open the app's page and press **Remove**, or disconnect it in its settings.

- A paid monthly app stays until the end of the month, with no refund.
- Order status messages stop right away.
- Disconnecting deletes the saved connection. You can connect again.

If your wallet can't pay for a renewal, you get a message in the dashboard and have 3 days to top up before the app stops.

## Where are the other tools?

These come with every store, so they aren't in **Apps**:

- **Marketing › Marketing tools:** offers, discounts, pop-ups, the size chart and QR codes.
- **Marketing › Tracking & pixels:** pixels, Google Analytics, Search Console and product feeds.
- **Store settings:** payment methods with [Tallaby Pay](/payments/tallaby-pay), delivery areas and prices, Connect AI and API keys.

## Where is each guide?

| Tool | Guide |
| --- | --- |
| Order messages to customers | [WhatsApp](/apps/whatsapp-order-notifications) and [email](/apps/order-notifications) |
| Payment gateways | [Paymob, Kashier, PayTabs and others](/payments/card-gateways) |
| Search problems in your store | [Check your store's SEO](/apps/seo-audit) |
| Labels on important orders | [Label orders with rules](/apps/order-rules) |
| Price and barcode labels | [Print product labels](/apps/product-labels) |
| Shipping companies | [Bosta](/orders/bosta), [ShipBlu](/orders/shipblu) and [Egypt Post](/orders/egypt-post) |
| Pixels, Google Analytics and Tag Manager | [Tracking](/connect/tracking) |
| Google Sheets, product feeds and AI assistants | [What you can connect](/connect/overview) |
| Coupons and offers | [Which offer should you use?](/marketing/offers-and-coupons) |

Can't find what you need? Press **Request an app** at the bottom of the page.

## What next

- [Add a WhatsApp button](/apps/whatsapp-button)
- [Show trust badges](/apps/trust-badges)
- [Add a countdown bar](/apps/countdown-bar)
- [Add a size chart](/apps/size-chart)
- [Top up your wallet](/payments/wallet)
