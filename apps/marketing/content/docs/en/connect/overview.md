---
title: Connect your store to other tools
description: What you can connect to a Tallaby store now, what isn't available yet, and the nearest ways to get your data out.
order: 1
group: Start here
updated: 2026-12-03
sources:
  - packages/lib/src/integrations/registry.ts
  - packages/lib/src/agents/oauth.lib.ts
  - apps/backend/src/mcp/server.ts
  - ROADMAP.md
---

You can connect a Tallaby store to AI assistants, ad platforms, Google tools and spreadsheets. Most connections are in **App Center** in the dashboard, and each one belongs to one store.

## What you can connect now

| You want to | Use |
| --- | --- |
| Manage products by chatting with Claude or ChatGPT | [AI assistants](/connect/ai-assistants) |
| Show your products in Facebook, Instagram, Google and TikTok catalogs | [Product feeds](/connect/product-feeds) |
| See your orders in a spreadsheet that updates every day | [Google Sheets](/connect/google-sheets) |
| Measure ads and visits | [Tracking](/connect/tracking) |
| Move many products in or out | [Import and export](/connect/import-and-export) |

## Is there an API?

Not yet. Tallaby has no public REST API and no webhooks for sellers. So a dashboard or an app you build yourself can't read orders or change products in a store with an API key today.

These are the nearest ways that work now:

| You need | What works today | What it doesn't do |
| --- | --- | --- |
| Orders in your own dashboard | Connect [Google Sheets](/connect/google-sheets), then read the sheet with Google's own API | The sheet updates once a day, or when you press **Export orders** |
| Products on another site or app | Read the [product feed](/connect/product-feeds) as XML or CSV, with no key | It can be up to 15 minutes behind, and it's read only |
| To add or change products from code | Connect an MCP client. See [access and security](/connect/ai-access-and-security) | Products only. There are no tools for orders or customers |
| Sales events in your own analytics | Send them with Google Tag Manager. See [tracking](/connect/tracking) | It counts visits in the browser, so it isn't an order list |
| A file once in a while | [Export](/connect/import-and-export) products, orders or an ads audience | You download it by hand |

> [!WARNING]
> Never give anyone your dashboard password so their tool can read your store. No tool needs it.

## Before you connect

- Check which store is selected in the dashboard. Every connection applies to that store only, except AI assistants, where you choose the stores.
- Some connections need a published website, because they read the live store.
