---
title: Tracking and pixels
description: Connect Meta, TikTok, Snapchat, Google Analytics and Google Tag Manager to your store, and see which events each one gets.
order: 7
group: Your data
updated: 2026-12-29
keywords: [بيكسل, بكسل, فيسبوك بيكسل, pixel, facebook pixel, meta pixel, google analytics]
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/marketing/tracking/page.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/marketing/tracking/pixels.client.tsx
  - packages/lib/src/integrations/registry.ts
  - packages/lib/src/integrations/validate.ts
  - packages/lib/src/integrations/meta-tracking.lib.ts
  - apps/ecommerce/lib/storefront-events.client.ts
  - apps/ecommerce/lib/tracking-consent.lib.ts
  - apps/dashboard/messages/en.json
---

For tracking in Tallaby you paste an id, and your store sends visits and sales to the platform. You never add code. Each tool belongs to one store.

## Connect

1. Open **Marketing › Tracking & pixels**.
2. For Facebook, TikTok or Snapchat, paste the id under the platform and press **Add**. You can add up to 10 pixels per platform.
3. For Google Analytics, Google Tag Manager or the Meta Conversions API, open it from the **More tracking tools** list on the same page and paste your id.

Tracking starts once your store is published.

| Tool | What to paste | Where to find it |
| --- | --- | --- |
| Meta Pixel | Pixel ID, 15 or 16 digits | Meta Events Manager › Data sources |
| TikTok Pixel | Pixel ID, 20 letters and digits | TikTok Ads Manager › Tools › Events |
| Snapchat Pixel | Pixel ID, 36 characters with dashes | Snapchat Ads Manager › Events Manager |
| Google Analytics 4 | Measurement ID, `G-…` | Google Analytics › Admin › Data streams |
| Google Tag Manager | Container ID, `GTM-…` | At the top of your container |

New events can take up to 20 minutes to show in the platform.

## Which events are sent

| In the store | Meta | TikTok | Snapchat | Google Analytics and Tag Manager |
| --- | --- | --- | --- | --- |
| A product page is opened | `ViewContent` | `ViewContent` | `VIEW_CONTENT` | `view_item` |
| A product is added to the cart | `AddToCart` | `AddToCart` | `ADD_CART` | `add_to_cart` |
| Checkout is opened | `InitiateCheckout` | `InitiateCheckout` | `START_CHECKOUT` | `begin_checkout` |
| An order is placed | `Purchase` | `Purchase` | `PURCHASE` | `purchase` |

Visits to pages are sent too. Events carry the product ids, the value and the currency.

## More for Meta

- **Choose the events.** Press **Choose events and verify your domain** under your Facebook pixel, then switch each event on or off. `Lead`, for a shopper who wrote an address but didn't order, starts off.
- **Meta Conversions API** sends the purchase from our servers too, so it arrives even when the browser blocks the pixel. Meta counts the two as one. With several pixels, it goes to the one marked **Main** only.
- **Send Purchase when delivered.** With the Conversions API connected, refused and cancelled orders then never count as sales.
- **Domain verification.** Paste the tag Meta gives you. It needs your own domain, not a `mytallaby.com` address.

## Google Tag Manager

Use it when you need a tag that isn't on this page. The store puts the Google events above in the data layer, with an `ecommerce` object that has `items`, `value` and `currency`, and `transaction_id` for a purchase.

> [!WARNING]
> Tag Manager runs whatever you add to your container. You are responsible for those tags and for any visitor consent they need.

Choose one way for Google Analytics. With it connected here and a Google Analytics tag in your container too, every event is counted twice.

## Privacy

Tracking starts when a visitor opens the store. A visitor can stop it from **Cookie settings** at the bottom of the page. If your country needs more than that, ask someone who knows its rules.

## Check that it works

1. Open your store in a normal browser window with no ad blocker.
2. Open a product, add it to the cart and go to checkout.
3. Look for the events in the platform's live or test view. For Meta, that is Events Manager › Test events.
