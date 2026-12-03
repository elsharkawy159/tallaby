# Public API, webhooks and better AI tools: design (F-17, F-29; owner, 2026-12-03)

**Owner:** "yes build public apis and improve the MCP skills/apis". **Why:** a seller's developer wants the store's data in their own dashboard; assistants (Claude, ChatGPT) can only touch products today. Free on every plan, like MCP. Owners only (no staff yet).

## Approach

| Option | Trade-off |
|---|---|
| **One service layer, two doors (chosen)** | `packages/lib/src/store-api/` holds every operation with zod input, store scoping and permissions. REST (`api.tallaby.com/v1`) and MCP (`mcp.tallaby.com`) are thin wrappers. The dashboard's order actions call the same code, so rules can't drift. |
| REST calling the dashboard | No extraction, but cookies and `"use server"` actions aren't an API. |
| Expose Supabase/PostgREST | Skips every business rule. |

## Keys

- Reuse 0133: an API key is an `agent_tokens` row of kind `pat` (`tby_pat_…`, only the hash stored, shown once) under its own `agent_grants` row for **one store**, client kind `pat`. `resolveAgentActor` already accepts it. Name, permissions, optional expiry, last used. At most 10 active keys per store.
- A key works only on REST: `/mcp` accepts assistants' OAuth tokens only, whose stores and permissions the seller chose for an assistant (security review, 2026-12-03). Stopping a key also turns off the webhooks it made.
- The assistants' permissions that REST uses. `customers.read` decides whether orders carry names, phones and addresses; without it they are masked. New keys start with `store.read` only.
- Every request checks key, seller status, store ownership and permission, then the durable rate limit, then runs, then logs to `agent_tool_calls` with `source = 'api'`. A blocked seller, a revoked key or a deleted store stops at once.

## REST v1

- `https://api.tallaby.com/v1/…`, `Authorization: Bearer tby_pat_…`, JSON. Outside `/api` and its shared secret. No CORS: keys belong on a server. The store comes from the key, never from the URL or body.
- Lists: `limit` (1–100, default 50) and an opaque `cursor`; answer `{ data, nextCursor }`. One object: `{ data }`. Error: `{ error: { code, message, details? } }` with 400/401/403/404/409/422/429/500. `429` has `Retry-After`. `Idempotency-Key` on every POST, PATCH and DELETE. Dates are ISO 8601 UTC. Money is a decimal string plus `currency`, never assumed to be EGP.

| Area | Endpoints |
|---|---|
| Store | `GET /v1/store` · `GET /v1/overview?from&to` |
| Products | `GET /v1/products` · `POST` · `GET /v1/products/{id}` · `PATCH` · `DELETE` (Trash) · `POST …/restore` |
| Stock | `GET /v1/inventory` · `POST /v1/inventory` (set or adjust, up to 100 lines, with a reason) |
| Categories | `GET /v1/categories` · `GET /v1/platform-categories?search` |
| Orders | `GET /v1/orders` (status, date, updatedSince, search) · `GET /v1/orders/{id}` · `POST /v1/orders/{id}/actions` (exactly the actions the dashboard allows on that order) |
| Customers | `GET /v1/customers` (needs `customers.read`) |
| Coupons | `GET` · `POST` · `PATCH /v1/coupons/{id}` · `DELETE` |
| Webhooks | `GET` · `POST` · `DELETE /v1/webhooks/{id}` · `POST …/test` |

Never in the API or MCP: wallet, top-ups, payouts, payment accounts, integration secrets, domains, staff, deleting a store. Refunding or cancelling a paid order stays in the dashboard.

`GET /v1/openapi.json` is made from the same zod schemas. v1 only gains fields; a rename or removal needs v2.

## Webhooks

- Events: `order.created`, `order.updated` (status, payment or delivery), `product.created`, `product.updated`, `product.deleted`.
- **Outbox by trigger**, so every code path is covered: AFTER triggers on `orders`, `order_items` and `products` insert one row per store that has an active webhook for the event. A trigger error never blocks an order (caught). An order that waits for card payment sends `order.created` when it leaves `payment_processing`. Test orders are marked `isTest`.
- A worker in `apps/backend/src/server.ts` (same shape as WhatsApp's, `WEBHOOKS_WORKER=1`) claims due rows with `FOR UPDATE SKIP LOCKED`, builds the payload through the service layer at send time, and posts `{ id, type, createdAt, storeId, data }`. Headers: `Tallaby-Event`, `Tallaby-Delivery`, `Tallaby-Signature: t=<unix>,v1=<hex hmac-sha256 of "t.body">`.
- 10 s timeout, 2xx is success, no redirects, the response body is not read past 1 KB. Retries after 1 m, 5 m, 30 m, 2 h, 12 h and 24 h, then failed. After 3 days of only failures the webhook is turned off and the seller is told on its page.
- **SSRF:** https only, port 443, no credentials in the URL; the resolved address must be public and the connection goes to that checked address (the rules of `safe-fetch.server.ts`). Checked on save and on every send.
- At most 5 webhooks per store. The signing secret is shown once and stored encrypted (`INTEGRATIONS_ENCRYPTION_KEY`). A webhook carries customer details only if it was created with that choice. Deliveries are kept 30 days.

## Migration 0198 (`0197` is left for F-122)

Additive, idempotent, RLS on, no policies: `store_webhooks`, `store_webhook_events` (outbox and delivery state), the triggers, and `'api'` in `agent_tool_calls_source_check` (source `api` also needs a grant). The code must work before it is applied: keys and REST run, webhooks answer "not available yet", and the activity log falls back to a source the old check allows.

## Assistants (MCP)

- **Tools on the same services:** overview, orders (list, get, act, act on many), customers, coupons, stock, bulk price changes, shipping zones, store info, social links, policies, design colours and fonts (the settings, shipping and design ones wrap the `packages/agent` skills). Every result is short and paginated.
- **Confirm is enforced by the server:** a bulk change (more than 10 items), a bulk price change, or cancelling orders in bulk answers with a preview and a `confirmationId` (10 minutes, once, `agent_pending_actions`); `confirm_action` runs exactly what was previewed.
- **Currency** comes from the store in every tool and in the instructions. Text written by shoppers is returned in its own fields and described as data.
- **Skills (MCP prompts):** Daily briefing, Confirm today's orders, Add products, Find what is running out, Plan an offer. Arabic and English.
- Not in this round: website builder sections and publish (F-29h, F-29i), creating a store (F-29l).

## Dashboard

- App Center › **AI assistants**: the connected assistants (name, stores, permissions, last used), **Disconnect**, and the last 50 actions.
- New app **API and webhooks** (`developer_api`): keys (create, shown once, revoke), webhooks (add, test, recent deliveries, send again, turn off) and a link to the docs.
- Every action checks the seller and the store on the server.

## Docs and tests

- New docs section `developers` (never `api`: the app keeps `/api/` for itself): overview, keys, errors and limits, one page per area with request and answer, webhooks with a signature check in Node and PHP, and a "build your own dashboard" guide; `connect` pages updated (`CLAUDE.md` rule 22).
- Tests: a key of store A can't read or change anything of store B, for every endpoint and tool; missing permission; masked customers; cursor paging; idempotent replay; signature; SSRF cases; retries; triggers never block an order (integration, `TEST_DATABASE_URL`); the dashboard's order actions behave exactly as before.
