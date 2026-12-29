# WhatsApp order notifications (ROADMAP.md F-109)

Design and architecture of Tallaby's WhatsApp Business integration. Owner request 2026-11-26. Two providers (§1a): Twilio (default, owner 2026-12-01) and Meta's own Cloud API. Setup: Twilio [`whatsapp-twilio-setup.md`](whatsapp-twilio-setup.md) (Sandbox test first: [`whatsapp-twilio-local-test.md`](whatsapp-twilio-local-test.md)), Meta [`whatsapp-meta-setup.md`](whatsapp-meta-setup.md).

Official APIs only: Twilio's WhatsApp API (a BSP) and Meta's Graph API (`graph.facebook.com`). No unofficial API, no browser automation.

Every message's full text (templates, free replies and the manual wa.me messages, Arabic and English): [`whatsapp-messages.md`](whatsapp-messages.md). It is generated: after changing any WhatsApp message or prefilled wa.me text, run `pnpm --filter @workspace/lib whatsapp:catalog` (a test fails while it is stale), and add a new prefilled message to its registry in `packages/lib/scripts/whatsapp-catalog.lib.ts`.

## 1. Decisions

| # | Decision | Why |
| - | -------- | --- |
| D1 | **One Tallaby number** sends for every store, through **Twilio** (a BSP; allowed by the owner on 2026-12-01) or through Meta's Cloud API directly (kept). Admin picks the provider (§1a). The display name is **Tallaby / طلبي**. Every message names the store as the seller and Tallaby as the platform: "your order … from {store} on Tallaby". Sellers never get access to the number. | Meta's Messaging Policy forbids impersonating another business and speaking in its voice without permission. Its Terms (§4.1c, §4.4) forbid reselling or sublicensing the platform. Tallaby messaging about orders placed through Tallaby, under its own brand, fits both. A BSP does not change this: the sender is still Tallaby's own number. Per-store numbers would need Tech Provider status, Embedded Signup and App Review; that is a later option (§9). |
| D2 | **Templates are Tallaby's, in code** (`packages/lib/src/whatsapp/templates.lib.ts`), utility category, Arabic + English, named parameters. Sellers choose events; they do not write template text. | Template quality and category are judged on the whole WABA. One seller's promotional wording could get our utility templates reclassified as marketing (about 18× the price) or paused. |
| D3 | **The order confirmation is free; the status messages are a paid pack** (owner, 2026-12-03, ROADMAP.md F-127). The pack is every event but `order_placed`, off by default, **$0.05 per order** (`orderStatusUsdCents` in the manifest). It is a `per_order` row of the `whatsapp` app in `store_app_installs`. An order pays once, when its first status message is delivered (`charge.server.ts`; wallet claim `<store>:whatsapp:order:<order>`), and that message's `price_usd_cents` shows it. Before a status message goes out the wallet must be able to pay, else the row is `skipped` (`insufficient_balance`) and the pack gets the engine's 3-day grace and bell. `whatsapp_settings.seller_price_usd_cents` is unused and stays 0. Tallaby pays the provider. | Five messages to an Egyptian number cost $0.043 (Twilio $0.005 + Meta utility $0.0036 each). Other countries cost more (F-127b). |
| D4 | **On by default, no checkbox** (owner, 2026-12-03). One line under the phone at checkout names Tallaby and WhatsApp («ستصلك رسائل طلبك على واتساب من طلبي.»), shown while the store sends the confirmation (`confirmation.server.ts`). The order keeps only the language (`metadata.whatsapp.locale`). A seller can stop messages to one customer (`store_message_mutes`, 0202: email and WhatsApp). | Owner instruction. The line is there because Meta requires opt-in that names the business; Egypt's law 151/2020 asks for explicit consent, so this is weaker than the old checkbox. |
| D5 | **Opt-out is global per phone.** STOP, إيقاف, الغاء الاشتراك or "unsubscribe" in a reply stops every Tallaby message to that phone, for every store. A new order never lifts it; only a START, تفعيل or ابدأ reply does. | Meta requires honouring every opt-out request. |
| D6 | **Off until configured.** Nothing sends unless all of these hold: the admin global switch is on, the env of the row's provider is set, and the store has WhatsApp on. Each store's WhatsApp default when the admin turns WhatsApp on is an admin setting (default **on** since 2026-12-02: the app is installed for every store, and a seller can remove it). | Deploying is safe, and admin controls Tallaby's Meta spend. |
| D7 | **Secrets live only in the backend** (`apps/backend`, `api.tallaby.com`). The Next apps queue events through the internal API (Bearer `INTERNAL_API_SECRET`), like order emails do. | CLAUDE.md rule 10. One place holds the Meta and Twilio secrets. |

## 1a. Providers (F-109f, owner 2026-12-01)

- **Switch**: Admin › WhatsApp › Settings, `whatsapp_settings.provider` (`twilio` | `meta`, default `twilio`). Choosing another provider, or saving with the switch on, needs that provider's backend env to be complete (else `provider_not_configured`).
- **Each row keeps its provider.** `whatsapp_messages.provider` is stamped at enqueue and the dispatcher sends through it. Switching does not move queued rows. Admin **Retry** of a failed, unknown or retryable-skipped row re-queues it on the **active** provider.
- **Skip and fail titles** (dispatcher): `provider_not_configured` (skipped: the row's provider has no env; Admin may retry), `order_moved_on` (skipped, both providers: the order moved past `pending` before its confirm template went out), `template_not_approved` (failed: a Twilio template that is missing, not submitted or refused, or still in review after 24 hours). A Twilio template still in Meta's review (`pending`) keeps the message `queued` with `template_pending`: every 10 minutes the worker asks Twilio, stores the new template status and sends as soon as it is approved, with no Sync needed. The wait uses no attempt, and needs `WHATSAPP_WORKER=1`.
- **`wamid` is the provider's message id**: Meta's `wamid.…`, Twilio's `SM…` (or `MM…`). Still UNIQUE, and the key that status callbacks match.
- **Twilio sending**: `POST https://api.twilio.com/2010-04-01/Accounts/{AccountSid}/Messages.json`, form-encoded, Basic auth (the API key pair if set, else Account SID and Auth Token), 15 s timeout, `From=whatsapp:<TWILIO_WHATSAPP_FROM>`. Templates go by `ContentSid` (`HX…`, `whatsapp_templates.content_sid`) with `ContentVariables` as **numbered** values (`"1"`, `"2"`, …). Twilio content has **no footer**, so the `Tallaby · طلبي` footer is dropped there. Plain replies in the 24 h window go as `Body`. The status callback URL is set per message: `<TWILIO_WEBHOOK_BASE_URL>/api/webhooks/twilio/whatsapp/status?m=<message id>&a=<attempt>`.
- **Twilio webhooks** (backend, public, `apps/backend/src/routes/twilio-whatsapp.ts`):
  - `POST /api/webhooks/twilio/whatsapp`: inbound messages and quick-reply taps. Answers `200` with an empty TwiML `<Response/>`.
  - `POST /api/webhooks/twilio/whatsapp/status`: status callbacks. Answers `204`.
  - Both: `413` over 64 KB, `503` while the Twilio env is missing, `403` on a missing or wrong `X-Twilio-Signature`, and `200`/`204` with no work for another `AccountSid` or an inbound `To` that is not our number.
  - Signature: base64 HMAC-SHA1, keyed with `TWILIO_AUTH_TOKEN`, of `TWILIO_WEBHOOK_BASE_URL + path + query` followed by every POST param sorted by key as `key+value`. Constant-time compare. It uses the configured public URL, never the `Host` header.
  - A callback matches its row by SID, or by `?m=` and `a=` while `wamid` is still empty (Twilio can call back before the send response is stored). Status only moves forward. `failed`/`undelivered` with a retryable code on a `sending` or `sent` row goes back to `queued` with the normal backoff and its SID cleared (so later callbacks of the old attempt match nothing); a permanent code, or no attempts left, makes it `failed`.
  - Button taps and STOP replies reuse the same signed payloads and order functions as Meta (§4).
- **Cost split**: Twilio does not report Meta's price, so on the first `sent` or `delivered` of a Twilio row `meta_cost_micros` is an **estimate** (`meta_rate_micros.utility` for a template, 0 for a plain reply) and `provider_fee_micros` = `whatsapp_settings.twilio_fee_micros` (Admin setting, default 5000 = $0.005 per message). Meta rows keep `provider_fee_micros = 0`.
- **Scope**: every template is approved on Twilio and every event is on in Admin (checked 2026-12-03).

## 2. Events and templates

| Event key | When it is queued | Template (`name`, v1) | Buttons |
| --------- | ----------------- | --------------------- | ------- |
| `order_placed` | Order placed and not `payment_processing` (or online payment confirmed) | `tallaby_order_placed` when the order is `pending` (awaits confirmation); `tallaby_order_received` otherwise | Quick reply **Confirm order / تأكيد الطلب** and **Cancel order / إلغاء الطلب** (pending only) |
| `order_confirmed` | Seller or admin confirms. **Not sent** when the shopper confirmed by button (they get a free in-session reply instead). | `tallaby_order_confirmed` | — |
| `order_shipped` | (Not sent for a pickup order, F-194: only `order_placed` and `order_cancelled` are.) Order goes `shipped` (shipment picked up / Bosta) | `tallaby_order_shipped` | URL button **Track order** → `https://tallaby.com/wa/t/{{1}}` (signed token, redirects to the carrier or store order page) |
| `order_out_for_delivery` | Order or shipment goes `out_for_delivery` | `tallaby_order_out_for_delivery` | URL button (same as shipped) |
| `order_delivered` | Order goes `delivered` | `tallaby_order_delivered` | — |
| `order_cancelled` | Order goes `cancelled` (seller, admin, system). **Not sent** when the shopper cancelled by button. | `tallaby_order_cancelled` | — |

Body parameters (named): `customer_name`, `store_name`, `order_number`, `total` (formatted in the order currency), and, for shipped, `carrier` and `tracking_number`.

`tallaby_order_placed` (owner 2026-12-02, name unchanged since no provider approved it yet) copies the seller's own wa.me order message (`ORDER_CONFIRM_DEFAULTS` in the dashboard's `order-confirm.lib.ts`): `🛍️ *store*`, greeting, `#order number`, the items, an invoice summary (subtotal, delivery fee, discount, bold total), the delivery address, and the "please confirm" line. Its parameters, in body order: `store_name`, `customer_name`, `order_number`, `items`, `subtotal`, `shipping`, `discount`, `total`, `address` (Twilio variables `1`–`9`, then `10` confirm and `11` cancel). Every value is one line (`whatsAppOrderDetailsParams` in `order-message.lib.ts`): `items` is the store's own lines of the order as `name - variant ×qty` joined with `، ` / `, `, cut at a whole item with `… و{n} منتجات أخرى` / `… and {n} more` past 300 characters; `address` is address line 1, line 2, city and state joined the same way (200 max, `-` when none); the amounts use the total's formatter, and the discount is always shown (`0` in the currency when there is none). The caps keep the longest rendered body under 1024 characters in both languages. Footer: `Tallaby · طلبي`. No promotional text, coupons or "shop again" lines, so the templates stay utility. Template names are suffixed with a version when their text changes (`_v2`), because an approved template's category can't change and edits are limited.

Language: the shopper's checkout locale (saved on the order), else the store's `default_locale`, else `ar`. The Meta language codes are `ar` and `en`.

## 3. Data (migration `0180_whatsapp.sql`)

Migration `0194_whatsapp_twilio.sql` (after `0180`) adds: `whatsapp_settings.provider` (default `twilio`) and `twilio_fee_micros` (default 5000), `provider` (`meta | twilio`) on `whatsapp_messages`, `whatsapp_inbound` and `whatsapp_templates`, `whatsapp_messages.provider_fee_micros`, `whatsapp_templates.content_sid` (`HX…`), and the templates key `(provider, name, language)`.

Apply `0194` only together with deploying the F-109f code, right before the deploy: older code upserts templates on `(name, language)`, and that upsert fails after the key swap. Applying it also switches an existing `whatsapp_settings` row to `twilio` (the column default), so if Meta was sending, it stops queueing new messages until Admin > WhatsApp switches the provider back to Meta.

All tables are server-only (RLS on, no policies). Money columns: seller price in integer US cents. Meta cost in integer **micro-USD**, because Meta's rates (about $0.0036) are below one cent.

- **`whatsapp_settings`**: a single row (`id = 1`). It holds:
  - `enabled` (bool, default false)
  - `stores_default_on` (bool, default **true**, owner 2026-12-02: the order confirmation app is on for every existing and new store as soon as admin turns `enabled` on; a seller's uninstall writes a store row with `enabled = false`, which overrides it)
  - `seller_price_usd_cents` (int ≥ 0, default 0)
  - `meta_rate_micros` jsonb (`{utility, marketing, authentication, service}` in micro-USD, editable by admin; seeded `{utility: 3600, authentication: 3600, marketing: 64400, service: 3600}`, to be checked against Meta's Egypt rate card)
  - `events_enabled` (text[], global per-event switch; default `{order_placed}`, the order confirmation only, owner 2026-12-02)
  - `updated_at` and `updated_by`
- **`store_whatsapp_settings`**: `store_id` PK (FK stores, CASCADE), `seller_id` (FK sellers, CASCADE), `enabled`, `events` (text[], the chosen event keys), `updated_at`. No row means the admin default applies. Since F-127 only `order_placed` in `events` is read (the free confirmation); the status events come from the paid pack.
- **`whatsapp_contacts`**: `phone` PK, in E.164 digits without `+` (`201XXXXXXXXX`). It holds:
  - `wa_user_id` (Meta BSUID, nullable)
  - `opted_in_at`, `opted_out_at`, `opt_in_source` (`checkout` before F-127, no longer written), `consent_version`
  - `last_store_id` (SET NULL)
  - `last_inbound_at` (opens the 24 h service window)
  - `created_at` and `updated_at`
- **`whatsapp_messages`** is both the outbox and the history. Its columns:
  - Identity:
    - `id` (uuid)
    - `seller_id` (CASCADE), `store_id` (CASCADE), `order_id` (CASCADE)
    - `event` (CHECK on the event keys, plus `reply` for in-session replies)
    - `dedupe_key` (UNIQUE; `order:<orderId>:<event>`, or `reply:<inboundWamid>`)
  - What was sent:
    - `to_phone`, `locale`
    - `kind` (`template | text`)
    - `template_name`, `template_language`
    - `payload` jsonb (the rendered parameters, no secrets)
  - Status:
    - `status` (`queued | sending | sent | delivered | read | failed | skipped | unknown`)
    - `attempts`, `next_attempt_at`, `claimed_at`
    - `wamid` (UNIQUE, nullable; the provider's message id)
    - `error_code`, `error_title`, `error_detail`
  - Pricing:
    - `pricing_category`, `pricing_type` (from the status webhook)
    - `meta_cost_micros` (int, set when the webhook reports a paid `pricing.type`; computed from `meta_rate_micros` at that time)
    - `price_usd_cents` (what the seller was charged; 0 for now)
  - Timestamps: `created_at`, `sent_at`, `delivered_at`, `read_at`, `failed_at`
  - Indexes:
    - partial index on (`next_attempt_at`) WHERE `status = 'queued'`
    - (`store_id`, `created_at desc`)
    - (`status`, `created_at desc`)
- **`whatsapp_inbound`**: `wamid` PK (Meta's inbound message id, the dedupe), `from_phone`, `wa_user_id`, `type`, `context_wamid`, `body` (capped at 1000 chars), `action` (`confirm | cancel | stop | other`), `order_id` (SET NULL), `result` (`confirmed | cancelled | already | refused | not_found | opted_out | ignored`), `created_at`. Kept 90 days; an F-109 cleanup cron task is left for later.
- **`whatsapp_templates`**: (`name`, `language`) PK, `meta_template_id`, `category`, `status` (`not_submitted | pending | approved | rejected | paused | disabled`), `rejected_reason`, `quality`, `synced_at`. It mirrors Meta's state for admin and is updated by the `message_template_status_update` webhook and the admin "Sync" button.
- The `seller_notifications` type check is widened (guarded, from its live definition) with `whatsapp_order_confirmed` and `whatsapp_order_cancelled`, so the seller's bell shows when a shopper confirms or cancels by WhatsApp.
- `orders.metadata.whatsapp = { locale }` is written by checkout (older orders also have `optIn`, `consentVersion` and `at`, no longer read). It is not a column.

## 4. Flow

```
order event (place-order, seller/admin/shipping/Bosta status change)
  └─ @workspace/lib/orders/notify.ts  notifyOrderWhatsApp(orderId, event)   best-effort, after commit
       └─ POST backend /api/whatsapp/order-event   (internal auth)
            └─ enqueueOrderWhatsApp: gates (D6) → INSERT whatsapp_messages ON CONFLICT (dedupe_key) DO NOTHING
            └─ dispatchWhatsAppMessages({ ids: [new id] })   immediate send attempt
backend worker (setInterval 15 s in the Node server, WHATSAPP_WORKER=1) + POST /api/whatsapp/dispatch (cron fallback)
  └─ claim: UPDATE … SET status='sending', claimed_at=now() WHERE id IN (SELECT … WHERE status='queued' AND next_attempt_at<=now() ORDER BY next_attempt_at LIMIT 50 FOR UPDATE SKIP LOCKED)
  └─ stale 'sending' rows (claimed > 10 min ago) → 'unknown' (never re-sent automatically: Meta has no idempotency key)
  └─ POST graph.facebook.com/{v}/{PHONE_NUMBER_ID}/messages  (biz_opaque_callback_data = message id)
       ok → 'sent', wamid ; retryable error → 'queued', next_attempt_at = backoff ; permanent → 'failed'
Meta webhook → backend GET/POST /api/webhooks/whatsapp
  └─ GET: hub.verify_token check, echo hub.challenge
  └─ POST: X-Hub-Signature-256 = HMAC-SHA256(raw body, APP_SECRET), constant-time; 401 otherwise; reply 200 fast
       statuses[] → update by wamid, status only moves forward (sent < delivered < read; failed is final unless already delivered/read); pricing → pricing_* + meta_cost_micros
       messages[] → INSERT whatsapp_inbound ON CONFLICT DO NOTHING (dedupe) → button payload / STOP → action
       message_template_status_update → whatsapp_templates
```

- **Gates** (all must hold, checked at enqueue *and* again at send): admin `enabled`; the event in `events_enabled`; WhatsApp on for the store (row, or the admin default); the event is the confirmation and the store has it on, or a status event and the store has the pack; the seller did not stop messages to this customer; the contact is not opted out; for a status event at send, the wallet can pay; the phone normalises to a valid E.164 number; the env is set. A failed gate means no row, except one that fails only at send, which becomes `skipped`.
- **Phone**: Egyptian `01XXXXXXXXX` / `+201…` / `00201…` → `201XXXXXXXXX`. Other countries are accepted when already E.164 (F-61e stores `+9665…`). Otherwise the message is not sent.
- **Retries**: retryable codes are 130429, 131048, 131056, 131057, 131000, 131016, 5xx and network errors before the request was sent. Backoff is 1 min, 5 min, 30 min, 2 h; 5 sends in total, then `failed`. For 131056 (pair rate limit), the next try is at least 10 s later. Permanent codes are 131026, 131047, 131049, 131050, 131051, 132xxx, 133010 and 190 (190 also logs an ops alert). A timeout after the request body was sent → `unknown`.
- **Throughput**: the dispatcher sends with concurrency 10 per batch, far under Meta's 80 msg/s per number. Per-recipient spacing: a queued message for a phone that got a message in the last 10 s waits.
- **Buttons**: the quick-reply payload is `TB1.<c|x>.<messageId>.<sig>`, where `sig` = first 16 hex chars of HMAC-SHA256(`WHATSAPP_PAYLOAD_SECRET`, `c|x:messageId`). An inbound tap is accepted only when the signature is valid, `context.id` equals that message's `wamid` (when present), and the sender phone or BSUID matches the message's recipient. The order is re-read and changed through the **same lib functions the dashboard and the store use**, with their status guards, restock, emails and Bosta auto-ship:
  - confirm: `pending` → `confirmed`
  - cancel: only a `pending` order (owner 2026-12-02: a `confirmed` order is refused), with nothing paid or collected, no wallet payment, no paid or reported deposit and no open shipment
  - an order whose COD deposit is still due also gets the buttons (owner 2026-12-03); Confirm then changes nothing and the reply says the deposit comes first, and the same button confirms the order once it is paid
  - a repeated tap → `already`
  - an order that has moved on → `refused`, with a reply explaining why

  The reply is a free-form text message (service, inside the 24 h window the tap opened), in the message's language.
- **Tracking link** `https://tallaby.com/wa/t/<token>` (ecommerce route): the token is a signed order id (`signOrderAccess`). It redirects to the carrier tracking URL (Bosta `bostaTrackingUrl`), else to the order's page on the store's own host. It stays valid 60 days.
- **No cache** for any of this (CLAUDE.md rule 8: orders and messaging).

## 5. Seller dashboard

App manifest `whatsapp` in `packages/apps` (free, toggle, settings route `whatsapp`), named **WhatsApp customer order notifications** / «إشعارات الطلب للعميل على واتساب» (owner, 2026-12-03). Installed for every store by default (`stores_default_on`); removing it writes the store row off and ends the paid pack. Page: `stores/[storeId]/apps/whatsapp/settings`.

- Two switches, shared with the email app (`_settings/order-messages`): the order confirmation, "Free", on by default; the order status messages, with their price per order, off by default. While the admin has WhatsApp off, a "Coming soon" note and nothing editable.
- Each message has an Arabic and English preview, rendered from the code template with the store's name and sample order data.
- Stats for the last 30 days: sent, delivered, read, failed, confirmed and cancelled by button, and cost.
- Message history: server-paginated (50 rows), filtered by status and event. It shows the time, order number (links to `/orders?order=`), event, masked phone (`+20 10•••••123`), status and price. Store-scoped through `requireStore(storeId)`; every query filters `seller_id` and `store_id`.

## 6. Admin

Page `apps/admin/app/(dashboard)/whatsapp` (sidebar under Settings), guarded by `validateAdminAccess("canManageSettings")`.

- **Settings**: global switch, stores' default, per-event switches, seller price per message (cents; shows "Free" at 0, and saving a price above 0 is refused until charging is approved), Meta rates per category (micro-USD, shown as $).
- **Connection**: whether the env is set (booleans only, never values), and the phone number's display name, quality rating and messaging limit, read from Graph `GET /{PHONE_NUMBER_ID}`.
- **Templates**: the code templates × languages, their Meta status, "Submit to Meta" (`POST /{WABA_ID}/message_templates`) and "Sync statuses".
- **Usage**: per day and per store for 7, 30 or 90 days. It shows messages, delivered %, Meta cost, revenue (seller charges), profit = revenue − cost, and button confirms and cancels.
- **Messages to sellers** (F-138d): a read-only list, 50 a page, of every row with a seller and no store (today the store-offline message, §11), newest first: seller (link to their Admin page, with the email), store name from the payload, event, masked phone, status, and the queued, sent, delivered and read times (Cairo), plus the error when failed. Status filter buttons show the count per status. No retry here; Failed messages retries them.
- **Failed messages**: a list with error code and title. **Retry** re-queues a `failed` or `unknown` row (attempts reset, gates re-checked); retrying `unknown` asks for a confirmation first, because it may send a duplicate. **Bulk retry** handles retryable codes.

## 7. Env (backend only)

| Variable | What |
| -------- | ---- |
| `WHATSAPP_ACCESS_TOKEN` | System user permanent token (`whatsapp_business_messaging`, `whatsapp_business_management`) |
| `WHATSAPP_PHONE_NUMBER_ID` | The Tallaby number's id |
| `WHATSAPP_WABA_ID` | WhatsApp Business Account id |
| `WHATSAPP_APP_SECRET` | Meta app secret (webhook signature) |
| `WHATSAPP_VERIFY_TOKEN` | Random string, set in the app's webhook config |
| `WHATSAPP_PAYLOAD_SECRET` | Random 32+ bytes, signs button payloads |
| `WHATSAPP_GRAPH_VERSION` | Default `v27.0` |
| `WHATSAPP_WORKER` | `1` on the Node server to run the 15 s dispatch loop |

The ecommerce app needs nothing new (the tracking route uses the existing order-access secret).

### Twilio (F-109f)

| Variable | What |
| -------- | ---- |
| `TWILIO_ACCOUNT_SID` | `AC` + 32 hex |
| `TWILIO_AUTH_TOKEN` | 32+ chars (webhook signature, and send auth when no API key) |
| `TWILIO_API_KEY_SID` and `TWILIO_API_KEY_SECRET` | Optional pair (`SK` + 32 hex, 32+ chars); both or neither |
| `TWILIO_WHATSAPP_FROM` | Our sender in E.164, `+` and 8 to 15 digits |
| `TWILIO_WHATSAPP_REMINDER_FROM` | Optional, same shape: the second sender, for cart reminders only (§12). Never the same number as the one above |
| `TWILIO_MESSAGING_SERVICE_SID` | Optional, `MG` + 32 hex |
| `TWILIO_WEBHOOK_BASE_URL` | Public `https://` origin of the backend (optional path, no query), trailing `/` stripped |

`WHATSAPP_PAYLOAD_SECRET` and `WHATSAPP_WORKER` are shared by both providers. A malformed value counts as not configured. Go-live steps: [`whatsapp-twilio-setup.md`](whatsapp-twilio-setup.md).

## 8. Security checklist

- The Twilio webhooks check `X-Twilio-Signature` before any database work (§1a). The Meta webhook signature is checked on the raw bytes, in constant time, before any parse. The webhook path is public only through `/api/webhooks/`. The body is size-capped (1 MB).
- Button payloads are HMAC-signed and bound to the message's wamid and recipient. The client never sends an order or store id.
- Tenant isolation: the seller page uses `requireStore`, and every query has `seller_id` + `store_id`. Admin uses its guard.
- The token and secrets are never logged. Phone numbers are masked in seller UI and logs. Inbound text is capped and never rendered as HTML.
- Inbound message text is data, never instructions (no AI processing of replies).

## 9. Later (not built)

- Per-store numbers (Tech Provider + Embedded Signup + App Review).
- A pack price per country (F-127b). WhatsApp marketing broadcasts (F-16c), marketing category with separate opt-in. OTP (F-02f) on authentication templates.

## 10. Code

- Migration: `packages/db/migrations/0180_whatsapp.sql`; Drizzle: `whatsappSettings`, `storeWhatsappSettings`, `whatsappContacts`, `whatsappMessages`, `whatsappInbound`, `whatsappTemplates` in `packages/db/src/drizzle/schema.ts`.
- Pure rules (`@workspace/lib/whatsapp`; `@workspace/lib/whatsapp/templates` is client-safe), in `packages/lib/src/whatsapp/`:
  - `events.lib.ts`: event keys, statuses, `canAdvanceStatus`.
  - `phone.lib.ts`: `toWhatsAppPhone`, `maskPhone`.
  - `templates.lib.ts`: the code templates, previews, Graph send components, Meta submission bodies.
  - `payload.lib.ts`: signed quick-reply payloads.
  - `errors.lib.ts`: Graph error classes and retry backoff.
  - `signature.lib.ts`: `X-Hub-Signature-256` check.
  - `inbound.lib.ts`: webhook parsing, `detectOptOut`, `metaCostMicros`.
- Twilio (F-109f):
  - `packages/db/migrations/0194_whatsapp_twilio.sql`.
  - `config.server.ts`: env for both providers, `getTwilioConfig`, `twilioWebhookUrl`, `twilioStatusCallbackUrl`.
  - `twilio.server.ts`: Messages API and Content API calls.
  - `twilio-inbound.lib.ts`: webhook signature check, form, status and inbound parsing.
  - `twilio-webhook.server.ts`: inbound and status handling (row matching, forward-only status, requeue, cost split).
  - `templates-sync.server.ts`: submit and sync templates on the active provider.
  - `dispatch.server.ts`: sending through each row's provider. `admin.server.ts`: provider switch, retry on the active provider.
  - `apps/backend/src/routes/twilio-whatsapp.ts`: the two webhook routes.
- Seller messages (F-138, §11):
  - `packages/db/migrations/0205_whatsapp_seller_messages.sql`.
  - `events.lib.ts`: `SELLER_WHATSAPP_EVENTS`, `sellerStoreOfflineDedupeKey`.
  - `templates.lib.ts`: `tallaby_seller_store_offline`, buttons `topup_support`, `SELLER_TOP_UP_URL`, `SELLER_SUPPORT_URL` (from `@workspace/lib/support/contact`).
  - `seller-offline.lib.ts`: caps, Cairo hours, phone choice, `isOfflineForTrial`, the template gate.
  - `seller-offline.server.ts`: `runSellerStoreOfflineWhatsApp` and `sellerOfflineSendTimeSkip` (used by `dispatch.server.ts`).
  - `apps/backend/src/routes/whatsapp.ts` `POST /api/whatsapp/seller-store-offline`; `apps/ecommerce/app/api/cron/seller-setup-reminders/route.ts` calls it.

## 11. Seller messages (F-138)

Messages to **sellers**, not shoppers. One so far: `seller_store_offline` (owner, 2026-12-08).

- **Who:** a seller whose stores are offline because the trial ended without a top-up: not activated, no manual top-up in review, trial end passed (the trial emails' rules: `accountFilters`, `activated`, `manualTopUpInReview` and `trialEndSql`), confirmed per seller with `readOrderLockStrict` (`isOfflineForTrial`; an error skips the seller for that run). They must have a store with `site_status = 'published'` (not deleted) that has an active product in it, so a store the seller unpublished doesn't count. Phone: `users.phone`, else `sellers.support_phone`, normalised by `toWhatsAppPhone`; an opted-out phone is skipped.
- **Once, ever:** dedupe key `seller:<sellerId>:store_offline`, `ON CONFLICT (dedupe_key) DO NOTHING`. It is not limited to sellers who went offline recently, so the same run drains the backlog.
- **When and how many:** the hourly ecommerce job `/api/cron/seller-setup-reminders` (Coolify) makes one best-effort `POST /api/whatsapp/seller-store-offline` to the backend (Bearer `INTERNAL_API_SECRET`; callable by hand the same way). Its failure never stops the emails. A run queues at most 10 (`SELLER_STORE_OFFLINE_PER_RUN`), at most 40 a Cairo day counted from `whatsapp_messages` (`SELLER_STORE_OFFLINE_DAILY_CAP`), only from 10:00 to 21:00 Cairo. Sellers with a real order (`orders.is_test = false`) first, then the most recently offline. It then sends them at once (`dispatchWhatsAppMessages({ ids })`); the 15 s worker picks up the rest.
- **Gates before queueing:** a provider env; `whatsapp_settings.enabled`; the active provider's env; migration 0205 (both checks know the event; else `migration_missing`, also if an insert hits the old check); the template's `ar` row for the active provider is `approved` (Twilio: with its content SID), else `template_not_approved`. The approval gate matters: the dispatcher fails a template still pending after 24 h and the dedupe makes the message once ever, so queueing early would lose it. After Twilio or Meta approves, press **Sync** in Admin › WhatsApp › Templates so the stored status is `approved`. `events_enabled` and the store switches don't apply: they list order events only.
- **Gates at send** (`sellerOfflineSendTimeSkip`): the phone opted out → `opted_out`; the seller topped up or a top-up is in review → `seller_not_offline`; the lock can't be read → `lock_unreadable` (all `skipped`).
- **Template** `tallaby_seller_store_offline` (utility, Arabic for every seller, English defined too): one parameter `store_name` (the primary, else oldest, published store with an active product, max 60). Two static URL buttons, no variables: **اشحن المحفظة** → `https://dashboard.tallaby.com/wallet?topup=1&notice=store-offline` and **تواصل مع الدعم** → `https://tallaby.com/wa/support` (our own redirect, `apps/marketing/app/wa/support/route.ts`, to `https://wa.me/@tallaby`: a button URL is fixed at approval and Meta may refuse wa.me links). Twilio: `twilio/call-to-action` with two `URL` actions; Meta: a `BUTTONS` component with two URL buttons. The payload stores only `{ params: { store_name } }`.
- **Rows:** `seller_id` set, `store_id` and `order_id` NULL, `price_usd_cents` 0 (Tallaby pays). No seller's store history or stats shows them (they filter `store_id`); Admin's usage, failed list and retry show them (event label "Store offline (to seller)"), and a retried row passes the send gates again. Admin › WhatsApp › Messages to sellers lists them all, with who got each one, its status and when it was sent, delivered and read (F-138d).

## 12. Cart reminders (F-158)

Two paid App Center apps: `cart_reminders_whatsapp` and `cart_reminders_email`. Design and rules:
[`2026-12-27-cart-reminder-apps-design.md`](superpowers/specs/2026-12-27-cart-reminder-apps-design.md). Code: `packages/lib/src/cart-reminders/`.

- **Source:** open checkout leads (`store_checkout_leads`). An order closes its lead by trigger, so nothing goes out after an order.
- **Run:** `/api/cron/cart-reminders` (storefront app, every 10 minutes from `schedules.ts`) calls `POST /api/cart-reminders/run` on the backend.
  It picks the carts that are due, writes a `store_cart_reminder_sends` row, and queues a `whatsapp_messages` row (event `cart_reminder`) or sends the email.
  The limits are exact: one store's sends wait for each other on its install row.
- **Dropped before it leaves:** the dispatcher asks everything again and marks the message `skipped`: `cart_closed` (ordered, or the shopper corrected their phone), `opted_out`, `outside_hours`, `insufficient_balance`, `too_late` (it waited 24 hours), `store_offline`, `app_removed`, `switched_off`. The cart gets its turn back, and the run plans it again once the reason is gone.
- **Price:** EGP 6 per message (`CART_REMINDER_PRICE_PIASTRES`), charged through `postStoreWalletEntry`: WhatsApp on the first `delivered` or `read`, email after Resend accepted it. One claim per message, so a second callback charges nothing.
- **Cost:** marketing category. `whatsapp_settings.meta_rate_micros.marketing` estimates it, like utility (§1a). **Check the Egypt marketing rate on Meta's own rate card before turning it on:** the $0.0644 used for the price came from another company's page.
- **Second number:** `TWILIO_WHATSAPP_REMINDER_FROM`. Marketing messages get blocked and reported more, and that lowers the rating of the number that sends them, so order confirmations keep their own. Both numbers must be in the same WhatsApp Business Account, because the approved template belongs to that account. Without the second number no reminder is queued.
- **STOP** sent to the reminder number stops only reminders (`whatsapp_contacts.marketing_opted_out_at`). STOP sent to the main number stops everything.
- **Template:** `tallaby_cart_reminder`, category MARKETING, Arabic and English. Its button opens `https://tallaby.com/wa/c/<token>`, a signed reminder id valid 7 days, which goes to the store's cart and fills it only if it is empty. It never signs anyone in.
- **Admin:** WhatsApp › Cart reminders has a switch for each app (`platform_switches`, off by default), what WhatsApp still needs, and 30-day totals. WhatsApp can't be turned on until its number and template are ready.

**Go live, in this order:**

1. Done 2026-12-27: `0221` on production and the deploy of the five apps. **Left:** redeploy `tallaby-worker` in Coolify. Its schedule starts the reminders, so none goes out before that.
2. Email: turn it on in Admin › WhatsApp › Cart reminders.
3. WhatsApp: register a second sender in Twilio, in the same WhatsApp Business Account, with the same inbound webhook as the first ([`whatsapp-twilio-setup.md`](whatsapp-twilio-setup.md)). Set `TWILIO_WHATSAPP_REMINDER_FROM` on the backend **and** the worker.
4. Submit `tallaby_cart_reminder` in Admin › WhatsApp › Templates, wait for Meta's approval, then sync.
5. Save the marketing rate in Admin › WhatsApp › Settings, then turn the WhatsApp app on.
6. The same day: public docs page and its two rows in `docs-links.ts` (rule 22), changelog entry (rule 24), ROADMAP.md §2.1.

**Undo:** turn the switches off. Waiting messages are dropped before they leave.
