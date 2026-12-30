---
title: API errors and limits
description: What every Tallaby API error code means and what to do, with rate limits, pages, safe retries, dates and money.
order: 3
group: Start here
updated: 2026-12-31
sources:
  - apps/backend/src/rest/errors.ts
  - apps/backend/src/rest/http.ts
  - apps/backend/src/rest/request.ts
  - packages/lib/src/agents/calls.lib.ts
  - packages/lib/src/agents/calls.server.ts
  - packages/lib/src/store-api/errors.lib.ts
  - packages/lib/src/store-api/common.dto.ts
---

Every error of the Tallaby API has the same shape, and the same rules for limits, pages, dates and money work on every address.

## The shape of an error

```json
{
  "error": {
    "code": "validation_failed",
    "message": "price: must be a decimal string such as \"149.50\"",
    "details": {
      "issues": [{ "path": "price", "message": "must be a decimal string such as \"149.50\"" }]
    }
  }
}
```

Let your code check the status and `code`. The `message` is in English, for developers, and its words can change. `details` is there only when there is more to say.

## All error codes

| Status | Code | What to do |
| --- | --- | --- |
| 400 | `invalid_json` | Fix the body. It must be one JSON object in UTF-8 |
| 400 | `invalid_content_type` | Add the header `Content-Type: application/json` |
| 400 | `body_too_large` | Send less than 1 MB, for example fewer lines in a request |
| 400 | `invalid_idempotency_key` | Use 1 to 200 English letters, digits or signs, with no spaces |
| 401 | `unauthorized` | Check the `Authorization` header. The key may be stopped or expired |
| 403 | `plan_required` | The store's plan has no API. Upgrade to [Pro](/payments/plans) |
| 403 | `scope_missing` | Make a key that has the permission in `details.scope` |
| 403 | `store_read_only` | The store is archived or suspended. You can read it, not change it |
| 403 | `store_unavailable` | The key's store was deleted. Use a key of another store |
| 404 | `not_found` | Check the address and the id. An item of another store isn't found either |
| 409 | `conflict` | It changed meanwhile, or the value is taken, such as a coupon code. Read it again, then retry |
| 409 | `not_allowed` | The item can't do that now. For an order, read `allowedActions` |
| 409 | `insufficient_stock` | There isn't enough stock. `details` says what is missing |
| 409 | `sku_taken` | Another product has this SKU. Use another one |
| 409 | `cannot_publish` | The account can't publish, the product was taken down, or a digital product has no file. Read the `message` |
| 409 | `store_category_limit` | The store has 1,000 categories already. Use one of them |
| 409 | `limit_reached` | The store has 5 webhooks already. Delete one first |
| 409 | `not_available` | Webhooks aren't available right now. Try later |
| 409 | `idempotency_key_reused` | You used this `Idempotency-Key` for a different request. Send a new key |
| 409 | `idempotency_in_progress` | The first request is still running or never finished. Check whether the change was made |
| 422 | `validation_failed` | Fix the fields in `details.issues` |
| 422 | `category_required` | Send `categoryId`. Find one in [Tallaby's categories](/developers/products#search-tallabys-categories) |
| 422 | `invalid_category` | There is no such Tallaby category, or it is for the other kind of product |
| 422 | `invalid_store_category` | There is no such category in this store. [List them](/developers/products#list-the-stores-categories) |
| 422 | `image_failed` | Tallaby couldn't use some photos. `details.failed` says which and why |
| 422 | `image_required` | Add a photo before you show the product |
| 422 | `variants_invalid` | Give every variant the same options in the same order, with no repeats |
| 422 | `variant_required` | The product has variants. Say which one with `variantId` |
| 422 | `stock_not_tracked` | The product has unlimited stock, so there is nothing to change |
| 422 | `stock_preorder` | The product is on pre-order, so its stock isn't counted |
| 422 | `stock_bundle` | Change the stock of the products inside the bundle |
| 422 | `invalid_url` | Use a public `https` address for the webhook, on port 443 |
| 429 | `rate_limited` | Wait the seconds in `Retry-After`, then send it again |
| 500 | `internal_error` | It's on our side. After a change, check whether it was made before you send it again |

If `500` keeps coming, send Tallaby support the `requestId` in `details`.

A field or parameter the API doesn't know is refused with `validation_failed`, so you notice a typing mistake at once.

## Rate limits

Each key has its own limits:

| Limit | Requests |
| --- | --- |
| In a minute | 120 |
| In a minute, for changes (`POST`, `PATCH`, `DELETE`) | 30 |
| In a day, from midnight UTC | 20,000 |

Every answer says where you are in this minute: `RateLimit-Limit`, `RateLimit-Remaining`, and `RateLimit-Reset`, the seconds until it starts again. Over a limit you get `429`, and `Retry-After` says how many seconds to wait. Refused requests count too, so wait before you try again.

> [!TIP]
> Don't ask for orders every few seconds. [Webhooks](/developers/webhooks) bring them to you.

## Pages

A list gives up to `limit` items: 50 if you don't say, 100 at most. `nextCursor` opens the next page, and it is `null` on the last one.

```bash
curl "https://api.tallaby.com/v1/orders?status=new&limit=100" \
  -H "Authorization: Bearer $TALLABY_KEY"
```

To get the next page, send the same request and add `cursor` with the value of `nextCursor`. Keep the same filters, and don't read or build a cursor yourself.

In the products list, a product that changes while you read can move to another page. If you copy all products, go by `id`, so none is saved twice, and read the list again later.

## Send a change safely

A connection can drop after Tallaby made your change and before you got the answer. Send an `Idempotency-Key` with every `POST`, `PATCH` and `DELETE`, and a repeat changes nothing twice.

```bash
curl -X POST https://api.tallaby.com/v1/inventory \
  -H "Authorization: Bearer $TALLABY_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: restock-2026-12-03-001" \
  -d '{"lines": [{"productId": "6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10", "adjust": 10}]}'
```

- Choose a new key for each change, such as a UUID or your own document number.
- No answer? Send exactly the same request with the same key. If it was done, you get its result, with the header `Idempotent-Replayed: true`.
- A key is remembered for 24 hours.
- After an error that isn't `500`, you can fix the request and use the same key again.

## Dates

- Times are ISO 8601 in UTC, such as `2026-12-03T09:30:00.000Z`. The times you send need a time zone too: `Z` or `+02:00`. In an address, write `+` as `%2B`.
- Days, such as `from` and `to`, look like `2026-12-03` and are counted in Cairo time.

## Money

- Money is text with two decimals, such as `"349.00"`, so nothing is lost in rounding. Send it as text too: `"price": "349.00"`, not `349`.
- `currency` says which money it is, such as `EGP` or `SAR`. Never assume Egyptian pounds.
