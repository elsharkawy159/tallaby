---
title: Connect your store to other tools
description: What you can connect to a Tallaby store, from AI assistants and ads to your own code, and which way fits what you need.
order: 1
group: Start here
updated: 2026-12-31
sources:
  - packages/lib/src/integrations/registry.ts
  - packages/lib/src/agents/oauth.lib.ts
  - apps/backend/src/mcp/server.ts
  - apps/backend/src/rest/registry.ts
  - ROADMAP.md
---

You can connect a Tallaby store to AI assistants, ad platforms, Google tools and spreadsheets. Ad platforms and Google Analytics are in **Marketing › Tracking & pixels**, Google Sheets is in **Apps**, AI assistants and the API are in **Store settings**, and each one belongs to one store.

## What you can connect now

| You want to | Use |
| --- | --- |
| Manage orders, products and stock by chatting with Claude or ChatGPT | [AI assistants](/connect/ai-assistants) |
| Show your products in Facebook, Instagram, Google and TikTok catalogs | [Product feeds](/connect/product-feeds) |
| See your orders in a spreadsheet | [Google Sheets](/connect/google-sheets) |
| Measure ads and visits | [Tracking](/connect/tracking) |
| Build your own dashboard or app | [Tallaby API](/developers/overview) |
| Move many products in or out | [Import and export](/connect/import-and-export) |

## Is there an API?

Yes. With the [Tallaby API](/developers/overview) your own code reads and changes products, stock, orders and coupons, reads customers, and [webhooks](/developers/webhooks) tell your server when something changes. You make a key in **Store settings › API keys & webhooks**, on the [Pro plan](/payments/plans).

Often you don't need to write code. Choose the simplest way that does the job:

| You need | Use | Good to know |
| --- | --- | --- |
| Orders in your own dashboard | The [API and webhooks](/developers/build-a-dashboard) | Needs a server and some code |
| Orders in a spreadsheet | [Google Sheets](/connect/google-sheets) | Updates when you press **Export orders** |
| Products on another site or app | The [product feed](/connect/product-feeds) as XML or CSV, with no key | Up to 15 minutes behind, and read only |
| Sales events in your own analytics | Google Tag Manager. See [tracking](/connect/tracking) | It counts visits in the browser, so it isn't an order list |
| A file once in a while | [Export](/connect/import-and-export) products, orders or an ads audience | You download it by hand |

> [!WARNING]
> Never give anyone your dashboard password so their tool can read your store. No tool needs it.

## Before you connect

- Check which store is selected in the dashboard. Every connection applies to that store only, except AI assistants, where you choose the stores.
- Some connections need a published website, because they read the live store.
