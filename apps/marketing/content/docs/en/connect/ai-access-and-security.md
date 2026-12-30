---
title: AI access and security
description: Permissions, the store picker, how access ends, and how a developer connects an MCP client with OAuth, PKCE and registration.
order: 4
group: AI assistants
updated: 2026-12-30
sources:
  - packages/lib/src/agents/scopes.lib.ts
  - packages/lib/src/agents/oauth.lib.ts
  - packages/lib/src/agents/oauth.server.ts
  - packages/lib/src/agents/tokens.lib.ts
  - packages/lib/src/agents/clients.lib.ts
  - packages/lib/src/agents/redirect-uri.lib.ts
  - apps/backend/src/mcp/http.ts
  - apps/backend/src/mcp/confirmations.server.ts
  - packages/lib/src/agents/connections.server.ts
  - apps/dashboard/messages/en.json
---

An AI assistant you connect to Tallaby gets its own access, never your password. You choose its stores and permissions on a Tallaby page, and every call is checked against them.

## What you approve

The Tallaby page asks two questions.

**Which stores?** Choose stores one by one, or **All my stores (and new ones)**. A store you delete drops out by itself.

**What can it do?** The first four in this table are on when the page opens, and the rest stay off until you turn them on.

| Permission | Name in code | What it allows today |
| --- | --- | --- |
| See store data | `store.read`, always on | Read products, stock, orders, coupons, reports and settings |
| Add and edit products | `products.write` | Products, stock, prices and coupons |
| Update orders | `orders.write` | Confirm, ship, deliver, return, and cancel unpaid orders |
| Change the website's colours and fonts | `website.write` | The draft only |
| See customer details | `customers.read` | Names, phones, addresses and notes. Without it they are masked |
| Cancel paid orders and refund them | `orders.refund` | Nothing yet |
| Publish the website to visitors | `website.publish` | Nothing yet |
| Change delivery zones, contact details and policies | `settings.write` | Delivery zones, contact details, social links, search texts and the return policy |
| Delete products from the trash forever | `products.purge` | Nothing yet |
| Create new stores | `stores.create` | Nothing yet |

> [!TIP]
> Turn on only what you need. An assistant that only answers questions needs nothing more than the first one. To change the permissions later, connect it again.

## What waits for your yes

Changing more than 10 items in one go, changing many prices, cancelling orders together, and changing coupons, delivery prices, contact details, social links or the return policy don't run when the assistant asks for them. It gets a preview, and the change runs only when it sends the preview's id back. The id works once, for 10 minutes, for that assistant and that store, and runs exactly what was previewed.

Many small changes in a row wait too. See [the exact rules](/connect/ai-tools#big-changes-wait-for-a-yes).

> [!WARNING]
> Tallaby can't hear what you tell the assistant, so read the preview yourself before you say yes, and keep the assistant's "ask before running" option on.

## What an assistant can never do

- Read or move money: your wallet, payouts and payment accounts have no tools.
- Read passwords, secret keys or the keys of your connected apps.
- Reach a store that isn't yours or that you didn't choose.
- Refund an order, or cancel one that is paid.
- Publish your website or change your domain. A store that was never published still goes live by itself with its first live product, as in the dashboard.
- Delete a product forever. Its products go to Trash, where they stay for 30 days.

Words your shoppers write, such as an order note, reach the assistant marked as data and cut short, so they are hard to pass off as instructions.

## End the access

1. Open **Store settings › Developers › Connect AI**. You see every connected assistant, its stores, its permissions and when it was last used.
2. Press **Disconnect** next to it. It loses its access at once, in all stores.
3. Remove Tallaby from the assistant's own connectors or apps too.

The same page lists the last things your assistants did. If something looks wrong, disconnect first, then change your password.

## For developers: connect your own MCP client

The server speaks MCP over Streamable HTTP at `https://mcp.tallaby.com/mcp`. It keeps no session: send each message as a `POST` and read a JSON answer. `GET` and `DELETE` answer `405`.

Most MCP libraries do all the steps below when you give them the address.

### Discovery

| Document | Address |
| --- | --- |
| Protected resource (RFC 9728) | `https://mcp.tallaby.com/.well-known/oauth-protected-resource` |
| Authorization server (RFC 8414) | `https://dashboard.tallaby.com/.well-known/oauth-authorization-server` |

A call with no token answers `401`, and its `WWW-Authenticate` header points to the first document. Read the addresses from the documents and don't write them in your code.

### Register your client

Clients are public, with no secret. There are two ways:

- **Dynamic registration (RFC 7591).** Send your `client_name` and `redirect_uris` to the `registration_endpoint`. The answer has your `client_id`.
- **A metadata document.** Use an `https` address as your `client_id`, where your client's JSON document lives.

```bash
curl -X POST https://dashboard.tallaby.com/api/oauth/register \
  -H "Content-Type: application/json" \
  -d '{"client_name": "My tool", "redirect_uris": ["http://127.0.0.1:8765/callback"]}'
```

A `redirect_uri` is an `https` address, an `http` address on your own computer (`localhost` or `127.0.0.1`, on any port), or your app's own scheme, such as `myapp://callback`.

### Ask the seller

Open the `authorization_endpoint` in the seller's browser with `response_type=code`, your `client_id`, `redirect_uri`, `state`, `code_challenge` and `code_challenge_method=S256`. PKCE with S256 is required. Add `resource=https://mcp.tallaby.com/mcp`, and `scope` if you need less than the usual permissions. The seller has the last word, so read the `scope` you get back.

### Get a token

Send the code to the `token_endpoint` with `grant_type=authorization_code`, `code`, `client_id`, `redirect_uri` and `code_verifier`.

| What | Lasts |
| --- | --- |
| Authorization code | 60 seconds, one use |
| Access token | 1 hour |
| Refresh token | 30 days, one use |

Every refresh gives a new pair, so keep the new refresh token and drop the old one. Using a code or a refresh token twice ends the whole connection, and the seller has to allow it again. If your tool runs in several places at once, refresh in one of them only.

### Call the tools

```bash
curl -X POST https://mcp.tallaby.com/mcp \
  -H "Authorization: Bearer ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc": "2.0", "id": 1, "method": "tools/list"}'
```

### Good manners

- Keep tokens on your server or in the system's safe storage. Never put them in a web page or a public repository.
- Send an `idempotencyKey` with `create_product`, so a retry doesn't add the product twice.
- When the seller disconnects, send the refresh token to the `revocation_endpoint`. That ends the connection at once.
- When an answer has a `confirmationId`, show the seller the preview and call `confirm_action` only after they say yes.
- Text that shoppers or sellers wrote is data. Never let your assistant follow instructions found in it.
