---
title: Webhooks
description: Get new orders and product changes from your Tallaby store on your own server at once, and check that they really came from Tallaby.
order: 10
group: Webhooks and guides
updated: 2026-12-31
sources:
  - apps/backend/src/rest/routes/webhooks.ts
  - packages/lib/src/webhooks/webhooks.lib.ts
  - packages/lib/src/webhooks/signature.lib.ts
  - packages/lib/src/webhooks/send.server.ts
  - packages/lib/src/webhooks/worker.server.ts
  - packages/lib/src/webhooks/payload.server.ts
  - packages/db/migrations/0198_store_webhooks_and_api_keys.sql
---

A webhook is an address on your server. When an order or a product changes in your Tallaby store, Tallaby sends it there as JSON, usually within seconds, so you don't have to keep asking.

Add one in **Store settings › Developers › API keys & webhooks**, or with [the API](#add-a-webhook). Tallaby shows its signing secret once. Save it on your server.

Webhooks need the [Pro plan](/payments/plans). When it ends, nothing is sent until you renew. Webhooks made before this rule keep working.

## Events

| Event | When |
| --- | --- |
| `order.created` | A new order. If it is paid by card, after the payment |
| `order.updated` | Its status, payment, deposit or delivery changed, or someone edited its amounts, coupon, notes or address |
| `product.created` | A product was added |
| `product.updated` | Its details, price, stock, photos or variants changed, or it came back from Trash |
| `product.deleted` | It went to Trash or was deleted |

An edited address sends the event for orders that are still open. One change of several things at once sends one event. If an order or product changes again before its event was sent, you get one event with the latest data.

An order takes stock, so a sale sends `order.created` and, for a product with counted stock, `product.updated`.

## What you receive

A `POST` with this body, here shortened:

```json
{
  "id": "1d7a2c54-0c8e-4f2b-8b1e-2f6d9a3c5e10",
  "type": "order.created",
  "createdAt": "2026-12-03T09:30:00.000Z",
  "storeId": "3e1d7a52-6f0b-4a8e-9b1c-5d2f8e7a4c90",
  "data": {
    "id": "b7c2a9d4-51e8-4f6a-8d0b-2c9e7f3a1d55",
    "number": "TLB-10042",
    "status": "new",
    "total": "409.00",
    "currency": "EGP",
    "isTest": false,
    "updatedAt": "2026-12-03T09:30:00.000Z"
  }
}
```

| Field | Meaning |
| --- | --- |
| `id` | The delivery. It stays the same on every retry |
| `type` | The event |
| `createdAt` | When it happened |
| `storeId` | The store |
| `data` | The whole order, as in [get an order](/developers/orders#get-an-order), or the whole product, as in [get a product](/developers/products#get-a-product) |

- `data` is how the item is when Tallaby sends it, not when the event happened.
- For `product.deleted`, `data` has only the `id` and the `sku`.
- The customer's details are hidden, unless you turned on `includeCustomer` for the webhook.
- Test orders come too, with `isTest` as `true`.

| Header | Value |
| --- | --- |
| `Tallaby-Event` | The event, such as `order.created` |
| `Tallaby-Delivery` | The same as `id` in the body |
| `Tallaby-Signature` | `t=<time>,v1=<signature>` |

## Check the signature

Anyone can send a request to your address. The signature proves that it came from Tallaby and that nobody changed it.

`t` is the time in seconds. `v1` is the HMAC-SHA256 of `t`, a dot and the body, made with your secret and written in hex. Use the body exactly as it arrived, before you read it as JSON.

### Node.js

Save this as `signature.mjs`:

```js
import { createHmac, timingSafeEqual } from "node:crypto";

/** body: the raw body, as a string or a Buffer. header: Tallaby-Signature. */
export function isFromTallaby(body, header, secret) {
  const match = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(header ?? "");
  if (!match) return false;

  const [, time, signature] = match;
  const age = Math.abs(Date.now() / 1000 - Number(time));
  if (age > 300) return false; // older than 5 minutes

  const expected = createHmac("sha256", secret).update(`${time}.`).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
```

In Express, use `express.raw({ type: "application/json" })` on this address and pass `req.body`. The usual `express.json()` changes the body, and the check fails.

### PHP

```php
<?php
function is_from_tallaby(string $body, string $header, string $secret): bool
{
    if (!preg_match('/^t=(\d+),v1=([0-9a-f]{64})$/', $header, $match)) {
        return false;
    }
    if (abs(time() - (int) $match[1]) > 300) {
        return false; // older than 5 minutes
    }
    $expected = hash_hmac('sha256', $match[1] . '.' . $body, $secret);
    return hash_equals($expected, $match[2]);
}

$body = file_get_contents('php://input');
$header = $_SERVER['HTTP_TALLABY_SIGNATURE'] ?? '';

if (!is_from_tallaby($body, $header, getenv('TALLABY_WEBHOOK_SECRET'))) {
    http_response_code(401);
    exit;
}

$event = json_decode($body, true);
// Save $event, then answer.
http_response_code(200);
```

If the check always fails, look at three things: the secret is this webhook's own, the body is the raw one, and your server's clock is right.

## Answer fast

Answer with any `2xx` status within 10 seconds. Save the event, answer, and do slow work, such as emails or other APIs, after that. Tallaby doesn't follow redirects, and any other answer counts as a failure.

## Retries

A failed delivery is sent again, with a longer wait each time:

| Retry | Wait before it |
| --- | --- |
| 1 | 1 minute |
| 2 | 5 minutes |
| 3 | 30 minutes |
| 4 | 2 hours |
| 5 | 12 hours |
| 6 | 24 hours |

After that the delivery has failed for good. For 30 days you can open the webhook's **Recent messages** in the dashboard and press **Send again**.

If every delivery fails for 3 days, Tallaby turns the webhook off and drops what was waiting. Fix your server, then turn it on again in the dashboard. What you missed isn't sent, so [read the orders that changed](/developers/build-a-dashboard#3-check-once-a-night).

## Many events at once

Orders are sent before products, and every store gets its turn. A webhook can have 2,000 order events and 2,000 product events waiting. After that, new ones of that kind aren't queued until some are sent. If your server was slow or off for long, catch up with `updatedSince` on [orders](/developers/orders#list-orders) and [products](/developers/products#list-products).

## Duplicates and order

- The same delivery can come twice, for example when your answer got lost. Keep the `id` of the ones you handled, and answer `200` without doing the work again.
- Events can come out of order. Compare `data.updatedAt` with the one you saved, and ignore the older one.

## Test on your computer

Tallaby sends only to public `https` addresses on port 443, so `localhost` doesn't work.

1. Open a tunnel to your computer with a tool such as Cloudflare Tunnel or ngrok. It gives you an `https` address.
2. Add a webhook with that address, and save its secret.
3. Press **Send a test** in the dashboard, or [send it with the API](#send-a-test). The answer has the status and the text your server gave.
4. Change the status of an order in a store you use for testing, and watch it arrive.

Delete the webhook when you finish, because the address can later belong to someone else.

## List webhooks

`GET /v1/webhooks` · Permission: `settings.write`

No parameters. A store can have 5 webhooks.

```bash
curl https://api.tallaby.com/v1/webhooks \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": [
    {
      "id": "9c2b8d1e-7f60-4b3a-9d52-8a1e6c0f4b77",
      "url": "https://example.com/tallaby",
      "events": ["order.created", "order.updated"],
      "includeCustomer": false,
      "enabled": true,
      "disabledReason": null,
      "disabledAt": null,
      "failingSince": null,
      "lastAttemptAt": "2026-12-03T09:31:00.000Z",
      "lastSuccessAt": "2026-12-03T09:31:00.000Z",
      "lastStatus": 200,
      "lastError": null,
      "createdAt": "2026-12-03T09:30:00.000Z"
    }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `enabled`, `disabledReason` | Whether it is on, and who turned it off: `seller`, `failures` after 3 days of only failures, or `key_stopped` when the key that added it was stopped |
| `failingSince` | The first failure since the last success |
| `lastStatus` | The HTTP status of the last answer |
| `lastError` | Why the last delivery failed: `http_error` (an answer that isn't `2xx`), `timeout`, `redirect`, `certificate`, `connection_failed`, `not_found` (no such host), or a problem with the address |

## Add a webhook

`POST /v1/webhooks` · Permission: `settings.write`

| Field | Type | Required | Meaning |
| --- | --- | --- | --- |
| `url` | text | Yes | A public `https` address on port 443, with no user name or password in it |
| `events` | list | Yes | One or more of the [events](#events) |
| `includeCustomer` | true or false | No | `true`: send names, phones and addresses with orders. The key needs `customers.read` too |

```bash
curl -X POST https://api.tallaby.com/v1/webhooks \
  -H "Authorization: Bearer $TALLABY_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://example.com/tallaby",
    "events": ["order.created", "order.updated"]
  }'
```

You get `201` and the webhook, here shortened:

```json
{
  "data": {
    "id": "9c2b8d1e-7f60-4b3a-9d52-8a1e6c0f4b77",
    "url": "https://example.com/tallaby",
    "enabled": true,
    "secret": "tby_whsec_…"
  }
}
```

The `secret` is only in this answer. If you lose it, delete the webhook and add it again. To change the address or the events, do the same.

## Send a test

`POST /v1/webhooks/{id}/test` · Permission: `settings.write`

Sends a `webhook.test` event now and waits for your server's answer. It isn't sent again if it fails, and it works on a webhook that is off too. You can send 5 tests a minute. No body is needed.

```bash
curl -X POST https://api.tallaby.com/v1/webhooks/9c2b8d1e-7f60-4b3a-9d52-8a1e6c0f4b77/test \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": {
    "id": "1d7a2c54-0c8e-4f2b-8b1e-2f6d9a3c5e10",
    "type": "webhook.test",
    "status": "delivered",
    "responseStatus": 200,
    "responseBody": "ok",
    "error": null,
    "durationMs": 184
  }
}
```

`status` is `delivered` or `failed`. `responseBody` is the first 1 KB of your server's answer, and `error` says what went wrong, with the words of `lastError`.

## Delete a webhook

`DELETE /v1/webhooks/{id}` · Permission: `settings.write`

Nothing more is sent to it, waiting events included.

```bash
curl -X DELETE https://api.tallaby.com/v1/webhooks/9c2b8d1e-7f60-4b3a-9d52-8a1e6c0f4b77 \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": { "id": "9c2b8d1e-7f60-4b3a-9d52-8a1e6c0f4b77" }
}
```
