---
title: Get started with the Tallaby API
description: Read and change your Tallaby store from your own code. Send your first request in two minutes, and see what the API can and can't do.
order: 1
group: Start here
updated: 2026-12-31
keywords: [api, rest api]
sources:
  - apps/backend/src/rest/registry.ts
  - apps/backend/src/rest/http.ts
  - apps/backend/src/rest/openapi.ts
  - docs/superpowers/specs/2026-12-03-public-api-design.md
---

The Tallaby API lets your own code work with one Tallaby store: read and change its products, stock, orders and coupons, and read its customers. With webhooks, Tallaby tells your server when something changes. It needs the [Pro plan](/payments/plans). [AI assistants](/connect/ai-assistants) connect on every plan.

## Send your first request

1. In the dashboard, open **Store settings › Developers › API keys & webhooks** and press **New key**. Copy the key, because it is shown once.
2. Put the key in your terminal:

```bash
export TALLABY_KEY="tby_pat_…"
```

3. Ask for your store:

```bash
curl https://api.tallaby.com/v1/store \
  -H "Authorization: Bearer $TALLABY_KEY"
```

You get your store as JSON, here shortened:

```json
{
  "data": {
    "name": "Example store",
    "url": "https://example.mytallaby.com",
    "currency": "EGP",
    "status": "active",
    "website": "published"
  }
}
```

Then ask for your last five orders:

```bash
curl "https://api.tallaby.com/v1/orders?limit=5" \
  -H "Authorization: Bearer $TALLABY_KEY"
```

## The basics

| What | Value |
| --- | --- |
| Address | `https://api.tallaby.com/v1` |
| Key | The header `Authorization: Bearer tby_pat_…` |
| Store | Every key works for one store, so you never send a store id |
| Body | JSON, with the header `Content-Type: application/json` |
| One item | `{ "data": { … } }` |
| A list | `{ "data": [ … ], "nextCursor": "…" }` |
| An error | `{ "error": { "code": "…", "message": "…" } }` |

Call the API from a server, never from a web page or a phone app. Anyone could read the key there.

## What you can do

| You want to | Page |
| --- | --- |
| Read the store and its numbers | [Store](/developers/store) |
| Add, change and remove products | [Products](/developers/products) |
| Read and change stock | [Inventory](/developers/inventory) |
| Read orders, confirm them and ship them | [Orders](/developers/orders) |
| Read customers | [Customers](/developers/customers) |
| Make and change coupons | [Coupons](/developers/coupons) |
| Be told when something changes | [Webhooks](/developers/webhooks) |

## What the API can't do

These stay in the dashboard:

- **Money:** your wallet, top-ups, payouts and payment accounts.
- **Paid orders:** cancelling or refunding an order when money for it is already in.
- **Your account:** domains, the keys of connected apps, and deleting a store.
- **Orders and website:** adding an order, or changing the website's design.

## For tools and AI

The whole API is described in one OpenAPI 3.1 file: [api.tallaby.com/v1/openapi.json](https://api.tallaby.com/v1/openapi.json). It needs no key. Import it into Postman, make a client from it, or give it to an AI assistant and ask for the code you need.

To manage the store by chatting, with no code, use [AI assistants](/connect/ai-assistants).

## Version 1 stays the same

`v1` only gains things. A field is never renamed or removed, but new fields can appear in answers, so let your code ignore the ones it doesn't know.

## What next

- [Keys and permissions](/developers/keys)
- [Errors and limits](/developers/errors-and-limits)
- [Build your own dashboard](/developers/build-a-dashboard)
