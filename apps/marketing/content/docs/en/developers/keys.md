---
title: API keys and permissions
description: Make a Tallaby API key, give it only the permissions it needs, keep it safe on your server, and stop it when you no longer use it.
order: 2
group: Start here
updated: 2026-12-31
sources:
  - packages/lib/src/agents/api-keys.lib.ts
  - packages/lib/src/agents/api-keys.server.ts
  - packages/lib/src/agents/scopes.lib.ts
  - packages/lib/src/agents/oauth.server.ts
  - apps/backend/src/rest/http.ts
---

A Tallaby API key opens one store to your code. It can do only what its permissions allow, and you can stop it at any moment. Keys need the [Pro plan](/payments/plans).

## Make a key

1. Choose the store in the dashboard.
2. Open **Store settings › Developers › API keys & webhooks** and press **New key**.
3. Give it a name that says who uses it, such as "Reports dashboard". Choose its permissions and when it expires.
4. Press **Create key**, copy the key and save it on your server.

The key starts with `tby_pat_` and is shown once. Tallaby keeps no copy that can be read, so if you lose it, make a new one and stop the old one.

A store can have 10 active keys. Use one key for each tool, so you can stop one without breaking the others.

## Permissions

| Permission | What the key can do |
| --- | --- |
| `store.read` | Read the store, its numbers, products, stock, categories, coupons and orders. Every key has it |
| `customers.read` | Read customers, and see names, phones and addresses in orders |
| `products.write` | Add and change products, stock and coupons |
| `orders.write` | Confirm, ship, deliver, return and cancel orders |
| `settings.write` | Read, add, test and delete webhooks |

A new key has only `store.read` until you choose more. Without `customers.read`, orders still come, with the [customer's details hidden](/developers/orders#customer-details).

A key's permissions don't change. To give it more or less, make a new key.

## Keep it safe

> [!WARNING]
> Whoever has the key can do what it can do. Never put it in a web page, a phone app, a public repository or a chat.

- Keep it in an environment variable or your host's secret settings, not in the code.
- Send it only to `https://api.tallaby.com`, in the `Authorization` header.
- Browsers can't call the API, because it sends no CORS headers. Let your page ask your server, and your server ask Tallaby.

## When a key ends

| What happened | What the API answers |
| --- | --- |
| You stopped the key, or it expired | `401` `unauthorized` |
| The seller's account is blocked | `401` `unauthorized` |
| The store was deleted | `403` `store_unavailable` |
| The Pro plan ended | `403` `plan_required`. The key works again when you renew |

Keys made before the API needed Pro keep working on any plan.

To stop a key, press **Stop** next to it. It can't be turned on again. The webhooks it added through the API go off with it. If you still need one of them, turn it on again in the dashboard.

A key works only with the API. AI assistants have [their own connection](/connect/ai-assistants).

An expiry date is optional. Set one for a key you give to someone for a short job. Expired keys don't count in the 10.

## Replace a key without stopping your tool

1. Make a new key with the same permissions.
2. Put it on your server and check that requests work.
3. Stop the old one. It stops working at once.

If a key leaked, stop it first, then make the new one. Check your webhooks, products, orders and coupons for anything you didn't add or change, and delete any webhook you don't know.
