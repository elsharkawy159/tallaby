---
title: Build your own dashboard
description: Keep a copy of your Tallaby orders on your server with a first full read, webhooks and a nightly check, in plain Node.js.
order: 11
group: Webhooks and guides
updated: 2026-12-03
sources:
  - apps/backend/src/rest/routes/orders.ts
  - packages/lib/src/store-api/orders/orders.server.ts
  - packages/lib/src/webhooks/signature.lib.ts
  - packages/lib/src/webhooks/webhooks.lib.ts
---

To show your Tallaby orders in your own dashboard, keep a copy of them on your server and let your pages read the copy. It is fast, it stays under the [limits](/developers/errors-and-limits#rate-limits), and it works even when the connection drops.

Three parts keep the copy right:

1. **A first read** brings the orders you already have.
2. **Webhooks** bring each change when it happens.
3. **A nightly check** brings anything a webhook missed.

## Before you start

- Node.js 20 or newer. No packages are needed.
- A [key](/developers/keys) with `store.read`. Add `customers.read` only if your dashboard shows names and phones.
- A server with a public `https` address. While you build, [use a tunnel](/developers/webhooks#test-on-your-computer).

Make a folder and save the [signature check](/developers/webhooks#nodejs) in it as `signature.mjs`.

## 1. Read the orders

Save this as `orders.mjs`. It asks for every order that changed since a time, page by page, and saves them in a file.

```js
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const API = "https://api.tallaby.com/v1";
const FILE = "orders.json";

const copy = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : { syncedAt: null, orders: {} };
const writeCopy = () => writeFileSync(FILE, JSON.stringify(copy));

async function get(path) {
  const response = await fetch(API + path, {
    headers: { Authorization: `Bearer ${process.env.TALLABY_KEY}` },
  });
  if (response.status === 429) {
    const seconds = Number(response.headers.get("retry-after") ?? 60);
    await new Promise((done) => setTimeout(done, seconds * 1000));
    return get(path);
  }
  const answer = await response.json();
  if (!response.ok) throw new Error(`${answer.error.code}: ${answer.error.message}`);
  return answer;
}

function keep(order) {
  if (order.isTest) return;
  const saved = copy.orders[order.id];
  // An older version must not replace a newer one.
  if (saved && saved.updatedAt > order.updatedAt) return;
  // A webhook sends more fields than the list, such as the address: keep them.
  copy.orders[order.id] = { ...saved, ...order };
}

/** For webhooks: saves one order. */
export function saveOrder(order) {
  keep(order);
  writeCopy();
}

/** The first time: every order. Later: what changed since the last time. */
export async function syncOrders() {
  const startedAt = new Date();
  // A minute earlier than the last sync, so nothing falls between the two.
  const since = copy.syncedAt ? new Date(Date.parse(copy.syncedAt) - 60_000) : new Date(0);
  let cursor = null;
  do {
    const query = new URLSearchParams({ updatedSince: since.toISOString(), includeItems: "true", limit: "100" });
    if (cursor) query.set("cursor", cursor);
    const page = await get(`/orders?${query}`);
    page.data.forEach(keep);
    cursor = page.nextCursor;
  } while (cursor);
  copy.syncedAt = startedAt.toISOString();
  writeCopy();
}

export const allOrders = () => Object.values(copy.orders);
```

With 100 orders a page, 10,000 orders take 100 requests.

## 2. Receive the changes

Save this as `server.mjs`:

```js
import { createServer } from "node:http";
import { allOrders, saveOrder, syncOrders } from "./orders.mjs";
import { isFromTallaby } from "./signature.mjs";

const server = createServer(async (request, response) => {
  const answer = (status, text) => response.writeHead(status).end(text);

  if (request.method === "POST" && request.url === "/tallaby") {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = Buffer.concat(chunks);

    const signature = request.headers["tallaby-signature"];
    if (!isFromTallaby(body, signature, process.env.TALLABY_WEBHOOK_SECRET)) return answer(401, "wrong signature");

    const event = JSON.parse(body.toString("utf8"));
    if (event.type.startsWith("order.")) saveOrder(event.data);
    return answer(200, "ok");
  }

  if (request.method === "GET" && request.url === "/health") return answer(200, `${allOrders().length} orders`);
  answer(404, "not found");
});

server.listen(3000);

// 3. The first read now, then a check every 24 hours.
const sync = () => syncOrders().catch((error) => console.error("Sync failed:", error.message));
await sync();
setInterval(sync, 24 * 60 * 60 * 1000);
```

Then:

1. Add a webhook with your address and `/tallaby` at the end, such as `https://example.com/tallaby`, for `order.created` and `order.updated`.
2. Start the server with your key and the webhook's secret:

```bash
export TALLABY_KEY="tby_pat_…"
export TALLABY_WEBHOOK_SECRET="tby_whsec_…"
node server.mjs
```

3. Send a test from the webhook, then place an order in your store. It appears in `orders.json`.

Saving the same order twice changes nothing, so a repeated delivery is safe here. If you send an email or print a label for each event, [skip the ones you handled](/developers/webhooks#duplicates-and-order).

## 3. Check once a night

The last lines of `server.mjs` already do it. A webhook can miss a change, for example when your server was off for long. `updatedSince` gives every order that changed since the last check, so the copy becomes right again.

If your server restarts, it checks at once and goes on from `syncedAt`.

To keep a copy of your products too, do the same with [`updatedSince` in the products](/developers/products#list-products) and the `product` events.

## 4. Show your numbers

`allOrders()` has what your pages need. For example, the orders waiting for you to confirm them:

```js
const waiting = allOrders().filter((order) => order.status === "new");
```

For sales, best products and low stock, don't count them yourself. Ask for [the store's numbers](/developers/store#get-the-stores-numbers) every few minutes, and they match your reports in the dashboard.

## Before others use it

- Put a login on every page. Your copy is your store's private data.
- Move from a file to a database, such as SQLite or Postgres, when you have thousands of orders. Use the order's `id` as the key.
- To let people confirm and ship from your page, your server sends [order actions](/developers/orders#move-an-order-on) with a key that has `orders.write`. Show only the buttons in `allowedActions`.
