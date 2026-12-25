# Redis and BullMQ: audit and implementation plan

Status: **Phases 0–5 built 2026-12-25, not deployed, all off** (owner: "you can start phases 0 and continue", "BullMQ will run on Redis", "no need for daily google sheets export"). What is left is turning it on: [`docs/ops/jobs-runbook.md`](../ops/jobs-runbook.md) §2. Where the code differs from this plan: §21. It extends [`redis.md`](redis.md) (same day): that plan covers caching; this one adds jobs, reliability and rollout, and changes one of its conclusions (§7.1).

Labels: **Measured** = read from production or the repo on 2026-12-25. **Estimate** = my judgement. **Not verified** = listed in §17.2.

---

## 1. Executive summary

**Recommendation: build a Postgres outbox first, then Redis and BullMQ on top of it. Don't add a Redis page cache yet.**

1. **Load is not the reason to do this.** Production had 220 orders in 30 days, never more than 1 in a minute, 1,468 emails and 499 WhatsApp messages (measured). Postgres handles that easily.
2. **Reliability is the reason.** Work that follows an order (emails, WhatsApp, digital downloads) is sent once, straight after the commit. If the backend is restarting at that moment, the work is lost and nothing retries it.
3. **The fix is an outbox, a Postgres table written in the same transaction as the order.** BullMQ alone can't fix it: a job added after the commit can be lost in exactly the same way.
4. **BullMQ then earns its place** with schedules kept in code, retries, rate limits and a screen to inspect failures. Today the schedule is typed by hand into Coolify, and **4 of our 26 cron jobs were never added there** (measured).
5. **Most of the requested caching already exists** in Next.js's own cache. Redis makes it shared, which matters only when an app runs as two copies. All five run as one.
6. **The big database problem is already being fixed without Redis.** Souq queries were 98.8% of database time. The new Souq list is live on production and refreshing (measured).

| Phase | What | Redis? | Priority |
|---|---|---|---|
| 0 | Baseline, checkout timeouts, missing cron jobs | No | P0 |
| 1 | Outbox for order and payment follow-up work | No | P0 |
| 2 | Redis, worker process, monitoring | Yes | P1 |
| 3 | BullMQ: schedules, then outbox jobs, then campaigns | Yes | P1 |
| 4 | Shared rate limits, AI answers | Yes | P1/P2 |
| 5 | Failure drills, load test, alerts, docs | Yes | P1 |
| 6 | Shared Next.js cache, second storefront copy | Yes | P3, separate decision |

---

## 2. Current architecture and findings

### 2.1 What runs today

| Part | Today | Source |
|---|---|---|
| Hosting | 5 Coolify apps (admin, backend, dashboard, marketing, storefront), 1 copy each, on one Hetzner server. **No memory or CPU limit on any container** (measured) | Coolify API |
| `apps/shipping` | Not in Coolify | Coolify API |
| Server | CPX32: 4 vCPU, 7.7 GB RAM, 2.0 GB used, 61 GB disk free. **Dated 2026-11-20, with 4 apps** | `hetzner-migration.md` §7 |
| Deploy | Push to `main` → GitHub Actions builds the image → GHCR → Coolify pulls it. Node 24. No Compose file | `.github/workflows/*-image.yml`, `apps/*/Dockerfile` |
| CI tests | **None.** The workflows build images and check uptime | `.github/workflows/` |
| Backend | Hono, bundled to one file. Serves `/api`, `/v1` and `/mcp`, and runs four in-process loops | `apps/backend/src/server.ts` |
| Database | Supabase Postgres 17, 291 MB, 90 connections max. Each app process opens up to 20 | `packages/db/src/drizzle/database.ts` |
| Auth on internal calls | Shared secret (`INTERNAL_API_SECRET`); crons use `CRON_SECRET` | `apps/backend/src/lib/middleware.ts` |
| Tenant checks | In code: Drizzle bypasses RLS, so queries filter by seller and store | `CLAUDE.md` rule 5 |
| Logs | `console.error` lines through `logServerError`. No Sentry, no metrics | `packages/db/src/log.ts` |
| Monitoring | A 30-minute uptime check that emails on failure, plus watchdogs that restart a hung app | `uptime.yml`, `pool-watchdog.ts`, `apps/ecommerce/instrumentation.ts` |
| Redis / BullMQ | Not used. `UPSTASH_REDIS_REST_*` in `turbo.json` is a leftover | repo search |

### 2.2 Caching today

- `createCachedQuery` (`packages/cache/src/cached.ts`) is the only allowed wrapper around `unstable_cache`. More than 50 named queries use it, with typed tags, versioned names and time limits (`profiles.ts`: 10 minutes to 24 hours).
- A save clears its tags locally, then calls `/api/revalidate` on the other apps, with a 3 s timeout and one retry (`broadcast.ts`). If both tries fail, old data stays until its time limit.
- Store hosts are kept in memory for 60 s, misses for 30 s (`apps/ecommerce/lib/custom-domain-lookup.ts`).

### 2.3 Background work today

**We already have several careful Postgres queues.** They claim rows with `FOR UPDATE SKIP LOCKED` and should be kept.

| Work | File | Safe after a crash? |
|---|---|---|
| Store webhooks | `packages/lib/src/webhooks/worker.server.ts` | Yes: rows come from database triggers, 7 tries, stale rows requeued |
| WhatsApp sends | `packages/lib/src/whatsapp/dispatch.server.ts` | Yes, **once the row exists** |
| Campaign emails | `packages/lib/src/email-campaigns/email-campaigns.server.ts` | Yes, but leftovers wait for the 08:00 daily run |
| Seller push | `apps/dashboard/lib/push/push-alerts.server.ts` | Yes: database trigger plus a run every minute |
| Bosta auto-ship | `packages/lib/src/shipping/bosta-ship.server.ts` | Yes, but the retry runs once a day |
| Souq list, clean-ups | `apps/backend/src/lib/souq-listing.ts`, `housekeeping.ts` | Yes, they repeat |
| **Order emails** | `packages/lib/src/orders/notify.ts` | **No** |
| **Queuing an order's WhatsApp message** | `notifyOrderWhatsApp`, same file | **No** |
| **Digital delivery after payment** | `apps/backend/src/lib/after-gateway-payment.ts` | **No** |

### 2.4 Email protection we can build on

`sendOnce` (`apps/backend/src/lib/emails/send-once.ts`) claims a unique row in `email_deliveries` and passes a Resend idempotency key. That makes retries safe, with one gap: B5 below.

---

## 3. Bottlenecks and reliability gaps

| # | Finding | Evidence | Fix | Priority |
|---|---|---|---|---|
| **B1** | **Checkout waits for messages.** After the commit, `placeOrderFromCart` awaits the confirmation email, then the seller email call, then WhatsApp | `packages/lib/src/orders/place-order.ts:1409-1426`. Order start to email sent: 1.15 s typical, 1.59 s at p95, 165 emails (measured; includes part of the order transaction) | Phase 1 | P0 |
| **B2** | **Those email calls have no timeout.** A hung backend hangs checkout | `postEmail` in `packages/lib/src/orders/notify.ts` | Phase 0 | P0 |
| **B3** | **Follow-up work is lost** if the backend is down or the process stops right after the commit | Same files. Of 99 orders where the customer typed an email, 1 has no confirmation row (measured; the cause may be a mute or a setting, not a loss) | Phase 1 | P0 |
| **B4** | **A paid digital order can miss its download link.** If the process dies between the payment commit and delivery, the gateway's retry is answered "duplicate" and delivery is skipped. A seller or Admin can only fix it by hand | `routes/kashier.ts` (`if (paid)`), `store-gateways.server.ts:1138`. No customer is affected so far: 0 paid digital orders (measured) | Phase 1 | P0 |
| **B5** | **A crash between claiming and sending an email blocks it for good**, because later tries see "duplicate" | `claimEmailDelivery`. 0 rows stuck today (measured) | Phase 1 | P0, needed before any retry |
| **B6** | **4 cron jobs have no scheduled task, and 1 is off** (table below) | Coolify API vs `apps/*/vercel.json` (measured) | Phase 0, then 3 | P0 |
| **B7** | Campaign "Send now" runs up to 4 minutes inside the dashboard process. A deploy stops it until 08:00 | `email-campaigns.server.ts` (`after()`) | Phase 3 | P1 |
| **B8** | A campaign's chosen send time is only checked once a day, at 08:00 UTC | `email-campaigns` cron | Phase 3 | P1 |
| **B9** | Rate limits live in memory, so every deploy resets them. About 145 limiters, 3 copies of the helper | `packages/lib/src/http/rate-limit.lib.ts` and two copies | Phase 4 | P1 |
| **B10** | No response-time numbers exist for any app | No tooling found | Phase 0 | P0 |
| **B11** | The host lookup empties its whole cache at 5,000 entries, so a flood of made-up hosts slows real stores | `custom-domain-lookup.ts` | Phase 4 | P2 |

**B6 in detail**

| Job | On the server | Effect |
|---|---|---|
| `storefront-ui-languages` | Missing | An interrupted store-language fill is not resumed |
| `mate-questions-cleanup` | Missing | The 90-day deletion of Mate questions never runs. Mate went on 2026-12-09, so the first rows are due in March 2027 |
| `aged-order-fees` | Missing | None: `manual-order-links` runs the same work |
| `seller-first-week` | Missing | None: `seller-setup-reminders` runs the same work |
| `google-sheets` | Exists, **disabled** | Daily Sheets export doesn't run. Please confirm this is on purpose |

**Outside this plan, but worth attention:** 76 of 1,468 emails bounced in 30 days, **5.2%** (measured). High bounce rates can hurt delivery of all our mail. Most bounces are store-created and store-offline emails, so checking the address at signup would help more than any queue.

---

## 4. Proposed architecture

```text
 Browser
    │
 Cloudflare ── Traefik (Coolify)
    │
    ├─ storefront ─┐
    ├─ dashboard ──┤  business write + outbox row
    ├─ admin ──────┤  in ONE transaction
    ├─ marketing   │
    └─ backend ────┘──────────────► Supabase Postgres
       (API, MCP, payment             orders, money, stock
        callbacks)                    job_outbox  ◄── the truth about pending work
         │                                 │
         │ rate limits,                    │ relay: claims rows every 2 s
         │ AI answers (Phase 4)            ▼
         │                            worker (new container)
         ▼                             ├─ relay ──► redis-queue ──► BullMQ workers
     redis-cache                       ├─ schedules (replaces Coolify tasks)
     (may lose data)                   └─ Bull Board (private)
                                              │
                                              ▼
                              Resend · WhatsApp · Bosta · Meta · /api/cron/*
```

Three rules hold it together:

1. **Postgres knows what must be done. Redis only runs it.** If `redis-queue` is wiped, the relay adds the unfinished rows again.
2. **The web apps never connect to BullMQ.** They write a row. Redis being down can't fail or slow an order, and there is no queue client to start in a request.
3. **Two Redis instances**, because their settings conflict: BullMQ needs `noeviction`, a cache needs eviction.

---

## 5. Redis caching strategy

### 5.1 What to do

- **Keep `createCachedQuery` as the only catalog cache.** A second Redis layer beside it would hold the same data twice and need its own clearing.
- **Use Redis directly** only where Next.js's cache doesn't fit: counters, AI answers and locks.
- **Later, if we run two copies of an app,** put Redis *underneath* Next.js as its cache handler (Phase 6). Those queries, their tags and all clearing code stay as they are.

The pattern is cache-aside: read the cache, else read Postgres and store the result. Write-through was rejected because many paths write products (dashboard, Admin, API, MCP, imports, triggers), and one missed path would leave wrong data.

### 5.2 Rules

| Topic | Rule |
|---|---|
| Key format | `tby:<env>:v1:<use>:<sellerId>:<storeId>:<hash>`; platform-wide data uses `platform` in place of the ids |
| Tenant isolation | Store-data helpers require `sellerId` and `storeId` as typed arguments, taken from the session or the request host, never the client. Access is checked **before** the cache is read |
| Time limits | Every cache key has one, ±10% random so entries don't expire together |
| Cache stampede | One refill per process, plus a short `SET NX PX` lock across processes for slow refills only. A waiter that gets no answer in 200 ms reads Postgres |
| Missing items | "Not found" is cached for 30–60 s, and only for well-formed ids and slugs |
| Clearing | By tag through `@workspace/cache`. Never `KEYS`; `SCAN` only in manual scripts |
| A clear racing a refill | A refill records the tag's version before its query and is thrown away if the version changed |
| Personal data | Never cached. IP addresses and phones in limiter keys are HMAC-hashed |
| Redis down | 100 ms timeout, then a 10 s pause before trying again. Every use has a fallback |

**Never in Redis:** carts, orders, customers, wallets, fees, payouts, checkout price or stock, sessions, builder drafts, integration keys (`CLAUDE.md` rule 8).

---

## 6. Cache inventory

### 6.1 Every area you listed

| Area | Today | Decision | Priority |
|---|---|---|---|
| Store settings, branding | Cached, `apps/ecommerce/lib/storefront.server.ts` | Keep; shared in Phase 6 | P3 |
| Published site, theme, sections | Cached, `lib/store-site/published-site.server.ts` | Keep; Phase 6 | P3 |
| Domain and subdomain lookup | Memory, 60 s, `custom-domain-lookup.ts` | Keep. Redis would add a network trip to every request. Fix B11 | P2 |
| Product lists | Cached, `lib/products/product-list.server.ts` | Keep; Phase 6 | P3 |
| Product details | Cached, `actions/products.ts` | Keep; Phase 6 | P3 |
| Categories | Cached 24 h | Keep; Phase 6 | P3 |
| Navigation menus | Not checked as a separate query. Published design data comes from the published site | Nothing new | – |
| Public shipping details | Cached for SEO, `lib/store-seo/offer-shipping.server.ts` | Keep. **Checkout shipping stays uncached** | – |
| Plans and feature access | Read fresh; display-only reads kept 60 s | **No Redis.** A cached plan could allow or refuse wrongly | – |
| Dashboard data | Reports and traffic cached, `reports.server.ts`, `lib/analytics/*` | Keep; Phase 6 | P3 |
| Analytics totals | Cached | Keep | P3 |
| Rate limits | Memory | **Move the important ones to Redis** | **P1** |
| AI answers | Memory, 200 entries | **Move to Redis** | P2 |
| Switches, exchange rate, billing display | 60 s memory exists, but many readers skip it | Finish `redis.md` §3 0b. No Redis | P1 |
| Souq lists | New ids-only tables, live | Measure again after a week | P1 |

### 6.2 New Redis entries

| | Rate limits | AI answers | API/MCP counters | Next.js shared cache |
|---|---|---|---|---|
| **Source** | `packages/lib/src/http/rate-limit.lib.ts` | `packages/ai/src/result-cache.server.ts` | `hitAgentRateLimits`, `packages/lib/src/agents/calls.server.ts` | `packages/cache/src/cached.ts` |
| **Key** (after `tby:<env>:v1:`) | `rl:<name>:<hmac(ip or user)>` | `ai:<sellerId>:<feature>:<sha256>` | `api:<grantId>:<bucket>:<window>` | `next:<app>:<cache key>` |
| **Why** | Limits survive a deploy and are shared across apps | Don't pay twice after a deploy | Fewer writes per API call | Needed for two copies |
| **Expected gain** | Protection, not speed | Small: about $1.80 of AI cost in 30 days in total (measured) | Small: very little API traffic | None with one copy |
| **Time limit** | The limiter's window | 10 min, as today | The window | As today |
| **Cleared by** | Expiry | Expiry; the input is in the key | Expiry | Existing tags |
| **Old data OK?** | Yes | Yes, same input | Yes | Yes, as today |
| **Redis down** | Today's in-memory limiter | Call the model | Today's Postgres counter | Small memory cache, then Postgres |
| **Main risk** | A forgotten `await` (§13) | One seller seeing another's text: prevented by `sellerId` in the key | Limits briefly off | Serving old pages after a deploy |
| **Phase / priority** | 4 / P1 | 4 / P2 | 4 / P3 | 6 / P3 |
| **Difficulty** | Medium: many callers | Small | Small | Large |

### 6.3 What clears what

These rules exist in `packages/cache/src/invalidate.ts` and stay the single source. Redis adds no new clearing code before Phase 6.

| Change | Cleared |
|---|---|
| Product created, edited, deleted | Product, its slugs, store, seller, category and brand; lists when it becomes visible or hidden |
| Price | Product, lists, category, brand |
| Stock | Product; lists only when it sells out or returns |
| Category | Store categories and lists |
| Theme, settings, publish | That store's site and settings |
| Custom domain | The domain and its store; memory lookups expire within 60 s |
| Plan or permissions | Nothing: read fresh |

---

## 7. BullMQ queues and jobs

### 7.1 Is BullMQ the right tool?

`redis.md` §4 said a Redis job queue is "not worth it now". **On load, that is still true.** What changed is the evidence in B3–B8: lost work, and schedules that drift from the code.

| | A. BullMQ on Redis | B. BullMQ 6 on Postgres | C. Our own Postgres workers |
|---|---|---|---|
| New infrastructure | One small Redis | None | None |
| Schedules in code, retries, rate limits | Yes | Yes, per its docs | We write them |
| Job screen | Bull Board | **Not stated in the docs** | We build one |
| Maturity | "Most battle-tested", per its docs | Newer; no stability label | Already running here |
| Risk for us | One more service | Needs a dedicated `LISTEN` connection. Pooler support isn't documented, and our pool already hung once (2026-12-09) | More code to maintain |

**Recommendation: A.** Redis is wanted for rate limits anyway, and it keeps job traffic off Supabase. The outbox makes this reversible: only the runner changes.

If you'd rather run fewer services, **Phase 1 plus option C is a sound place to stop** at today's volume.

### 7.2 Settings for every job

| Setting | Value |
|---|---|
| Payload | `{ v: 1, outboxId }` or `{ v: 1, schedule }`. No names, phones, addresses or tokens. Checked with zod, 4 KB limit |
| Job id | `ob-<outboxId>-<generation>`; a manual retry raises the generation |
| Delivery | **At least once.** Every handler must be safe to run twice |
| Backoff | Exponential with 0.5 jitter |
| Timeout | BullMQ has none, so each handler gets an `AbortController` |
| Kept | Completed: 24 h or 1,000. Failed: 14 days or 5,000. The outbox row is the long-term record: 30 days |
| Final failure | Row becomes `failed`, is logged, and shows in Admin with **Retry** |
| Order | Not guaranteed. Handlers re-read the order's current state |

### 7.3 Queues

| Queue | For | Jobs at once | Rate limit | Priority |
|---|---|---:|---|---|
| `messages` | Emails and WhatsApp rows | 4 | 2 per second (**confirm our Resend limit**) | High |
| `fulfillment` | Digital delivery, Bosta, Meta | 3 | None at first | High |
| `schedules` | Cron jobs | 2 | None | Normal |
| `bulk` | Campaigns; later, imports | 1 | Shares the email limit | Low |

Per-store limits stay in our SQL claims, since BullMQ's free version has no per-group limits. The total of 10 jobs at once stays well under the worker's 20 database connections.

### 7.4 Jobs to build

**Follow-up work.** Producer: the outbox row, written inside the transaction. Worker: `apps/backend/src/worker/handlers/`.

| Job (queue) | Today | Trigger | Tries / first wait / timeout | Safe to repeat because | User sees | Difficulty |
|---|---|---|---|---|---|---|
| `order-confirmation-email` (messages) | `place-order.ts:1409` | Order commit | 8 / 30 s / 20 s | `email_deliveries` claim + Resend key | Checkout finishes sooner; email a few seconds later | Medium |
| `seller-order-email` (messages) | `place-order.ts:1423`, payment callbacks | Order or payment commit | 5 / 30 s / 20 s | Same claim | Nothing: these emails are paused by policy | Small |
| `order-whatsapp` (messages) | `notifyOrderWhatsApp` | Order commit or status change | 5 / 15 s / 10 s | One row per order and event; our dispatcher sends it | Same message, not lost | Small |
| `order-status-email` (messages) | `sendOrderEventEmail`: 6 callers | Shipped, delivered, cancelled | 6 / 30 s / 20 s | Email claim | Same | Medium |
| `refund-email` (messages) | `order.ts:913`, `kashier.ts` | Refund commit | 6 / 30 s / 20 s | Email claim | Same | Small |
| `digital-delivery` (fulfillment) | `kashier.ts:249`, `paymob.ts:287`, `after-gateway-payment.ts:14` | Payment commit | 8 / 10 s / 30 s | Lock per order + unique line index (0190) | Link arrives even after a crash | Medium |
| `bosta-auto-ship` (fulfillment) | `seller-order-actions.server.ts:543` | Order confirmed | 3 / 60 s / 30 s | The existing auto-ship claim. **Only "surely not created" errors retry**; an unclear answer goes to the existing check | Failed shipments retry in minutes, not the next day | Medium |
| `campaign-send` (bulk) | `after()` in `email-campaigns.server.ts` | "Send now", or the send time | 5 / 60 s / 4 min per batch | Recipient claims; one job sends one batch, then queues the next | Survives a deploy; goes out on time | Medium |

`digital-delivery` needs one more fix. `fulfillDigitalOrderItems` emails only links created in that call, so a crash after creating them would skip the email. Links get their own `digital-delivery-email` row, written in the same transaction.

**Schedules.** One list in code, `apps/backend/src/worker/schedules.ts`. BullMQ calls the **existing** `/api/cron/<name>` route with `CRON_SECRET`, so no business logic moves.

| Group | Jobs | Tries |
|---|---|---|
| Move first (clean-ups) | `mate-questions-cleanup`, `checkout-leads`, `store-build-intakes`, `form-submissions-retention`, `product-trash`, `customer-uploads` | 3, after 5 min |
| Then | `storefront-ui-languages`, `exchange-rate`, `custom-domains`, `bosta-sync`, `stock-alerts`, `abandoned-carts`, `seller-setup-reminders`, `fee-trial-reminders`, `top-up-reminders`, `email-campaigns` (every 10 min instead of daily), `seller-push`, `admin-push` | 3, after 1–5 min |
| **Last, one at a time (money)** | `tallaby-pay-release`, `cod-deposits`, `plan-renewals`, `manual-order-links`, `welcome-gifts` | 2, after 10 min |
| Drop as duplicates | `aged-order-fees`, `seller-first-week` | – |
| Your decision | `google-sheets` (disabled today) | 3 |

All are described in their code or in `hetzner-migration.md` as safe to run twice. I'll confirm that again for each money job before moving it.

### 7.5 What stays out of the queue

| Work | Why |
|---|---|
| Order creation, stock, coupons, fees, payment checks | Must be right before we answer the customer |
| Account-deletion code email | The page must know whether it was sent |
| AI product autofill: 5.4 s typical, 6.9 s p95 (measured) | The seller is watching. Streaming feels faster than a queue |
| AI chat, website editing, Mate, SEO text (all under 4 s p95, measured) | Same |
| Webhook and WhatsApp send loops | They work, and hold fairness and pricing rules. They only move to the worker process |
| Payment callbacks | Verified and saved synchronously. Only the follow-up moves |
| Order pages' cache clearing | Must happen straight away |

### 7.6 Later, only when needed

| Idea | Today | When |
|---|---|---|
| Shopify import in the background | The browser drives it page by page (`shopify-import.server.ts`) | Sellers with large shops lose imports by closing the tab |
| Import from a file | One batch per request, 60 s (`from-file-run.server.ts`) | Same |
| Image processing | Next.js, stored on disk and Cloudflare | Server CPU becomes a problem |
| Meta catalog sync | Meta reads our cached feed | A push API is wanted |
| Large exports | Not checked for background needs | One times out |
| SMS | **Doesn't exist** as an order channel | A product decision |

---

## 8. Consistency and reliability

### 8.1 The outbox

**Introduce it now, for order and payment follow-up only.** Webhooks (`store_webhook_events`, 0198) already work this way, so the pattern is known here.

Migration `0219_job_outbox.sql`: additive, RLS on, no policies.

| Column | Purpose |
|---|---|
| `id`, `kind`, `ref_id` | What to do, and for which order or record |
| `seller_id`, `store_id` | For checks and support; no foreign keys, so an order never waits on them |
| `payload` | Small extras such as language; object, 4 KB limit |
| `dedupe_key` (unique) | For example `order-confirmation-email:<orderId>` |
| `status` | `pending → queued → done`, or `failed` / `skipped` |
| `attempts`, `generation`, `run_at`, `locked_until`, `last_error` | Retries and recovery |
| `created_at`, `finished_at` | Age and clean-up |

**Flow**

1. The order transaction inserts its rows (`ON CONFLICT DO NOTHING`). Order and work are saved together, or neither is.
2. The relay claims due rows every 2 s (`SKIP LOCKED`), adds them to BullMQ and marks them `queued` for 15 minutes.
3. The handler reloads the row and the order, checks they match, does the work and marks it `done`.
4. A row still `queued` after 15 minutes is added again with a new generation.

**An outbox problem must never block a sale.** The insert runs in a savepoint: if it fails, we log it and send the old way after the commit. The migration must still go in before the code.

`OUTBOX_MODE` = `off` (today's behaviour), `direct` (the backend runs rows itself, no Redis) or `bullmq`. It is also the rollback.

### 8.2 When something fails

| Failure | What happens |
|---|---|
| `redis-queue` down | Orders are unaffected. Rows wait in Postgres and run when it returns |
| `redis-queue` loses its data | The relay adds unfinished rows again. Schedules are recreated when the worker starts |
| Worker crashes mid-job | BullMQ runs the job again after about 30 s; the claims stop a second send |
| Worker down for long | Rows wait; the alert fires after 10 minutes |
| Backend restarting | Orders still save their rows |
| Resend, Meta or Bosta down | Retries with growing waits, then `failed`, then Retry in Admin |
| External rate limit (429) | The queue pauses for the time asked, without using up a try |
| Email claimed, then a crash | New rule: a claim older than 10 minutes with no send may be taken again, with the same Resend key |
| Bosta answers unclearly | Never retried blindly: look it up first |
| Postgres down | Checkout is down, as today. Jobs wait |

**Duplicates that remain possible:** WhatsApp has no idempotency key for sends. Our dispatcher already marks unclear sends `unknown` and doesn't resend them. That stays.

**Shutdown:** on `SIGTERM` the worker stops taking jobs, waits up to 25 s, then exits. The container's stop time must be 30 s or more.

---

## 9. Monorepo structure

**The worker is a second entry point of `apps/backend`, run as its own container.** The email templates, senders and WhatsApp code live in `apps/backend/src/lib` (about 2,500 lines). A separate `apps/worker` would mean moving all of it first, for no gain today.

```text
apps/backend/src/
  server.ts              API, unchanged
  worker.ts              new process: relay, BullMQ workers, schedules, health
  worker/handlers/*.ts   one file per job
  worker/schedules.ts    the only cron list
packages/
  db/src/outbox/         enqueueOutbox(tx, …), claim, finish; beside inventory and wallet
  redis/                 connections, keys, timeout and pause, limiter
  queues/                job names, zod payloads, queue options; no database code
```

| Question | Answer |
|---|---|
| Who may use what | Apps → `lib` → `db`. `queues` and `redis` import no workspace code, so no cycles |
| Who opens queue connections | Only `worker.ts` |
| Cache connections | One lazy client per process, on `globalThis`, never during `next build` |
| Settings | One zod check at start. A bad worker config stops the worker; a missing cache URL means "no Redis" |
| Types | Payload types come from the zod schemas. A job without a handler fails to compile |
| Scaling | More worker containers. Claims and locks already allow it |

Main function: `enqueueOutbox(tx, { kind, refId, dedupeKey, sellerId, storeId, payload?, runAt? }): Promise<void>`.

---

## 10. Infrastructure and hosting

### 10.1 Where Redis runs

| | 1. Docker on our server | 2. Own small server | 3. Managed |
|---|---|---|---|
| Extra cost | €0 | About €6 a month | About $10–20 a month |
| Speed | Same machine | Private network | Depends on region |
| If it fails | Fails with the apps | Separately | Provider handles it |
| Work for us | Small | One more server to patch | Least |
| Data location | Ours | Ours | One more company |

**Recommendation: 1.** Every app is already on that server, so a separate Redis wouldn't keep the site up. Move to option 2 when a second app server is added. Pay-per-command plans don't suit BullMQ, which polls constantly.

### 10.2 The two instances

| | `redis-queue` (Phase 2) | `redis-cache` (Phase 4) |
|---|---|---|
| Memory | 256 MB, container 384 MB | 256 MB, container 384 MB; more in Phase 6 |
| When full | `noeviction` (BullMQ requires it) | `volatile-lru` |
| Saved to disk | AOF, every second | No |
| Disk | 1 GB volume | None |
| Backup | Not needed: rebuilt from Postgres | Not needed |

Rate limits go in the cache instance on purpose: an attacker filling it with keys must not be able to stop the queue.

### 10.3 Capacity

- **Estimate for all of it:** 0.8–1.1 GB of RAM at the limits, under 5% of one CPU at today's volume.
- With 5.7 GB free on 2026-11-20 it should fit. **Check free memory first**: that number is old, and another app has been added.
- **Set memory limits on the existing apps too.** Without them, one leak can take down everything, Redis included.
- **Database:** the worker can open up to 20 connections, though its work uses far fewer. Supabase had 31 in use of 90 (measured, one moment).

### 10.4 Versions (npm, 2026-12-25)

| Package | Version | Notes |
|---|---|---|
| `bullmq` | 6.9.1 | Needs Redis 6.2+. Repeatable jobs are gone; use `upsertJobScheduler` |
| `ioredis` | 6.2.0 | Node 20+; we run 24. BullMQ accepts 5 or newer |
| `@bull-board/api`, `@bull-board/hono` | 9.15.1 | Fits our Hono backend |
| Redis image | Pin the current stable release | Valkey should work; not confirmed as officially supported |

Workers need `maxRetriesPerRequest: null`. Don't use ioredis's `keyPrefix`; use BullMQ's `prefix`.

---

## 11. Docker and deployment

| Topic | Plan |
|---|---|
| Containers | `tallaby-backend` (as is), `tallaby-worker`, `redis-queue`, `redis-cache` |
| Image | A `worker` target in `apps/backend/Dockerfile` running `dist/worker.mjs`, published as `tallaby-worker` |
| Network | Coolify's internal Docker network. **No public port** |
| Compose | Only for local use, `docker-compose.dev.yml`. Production stays on Coolify |
| Health | Worker `/health`: checks Redis, Postgres and the last relay run. Redis: `PING` |
| Restart | `unless-stopped` |
| Env | `REDIS_QUEUE_URL`, `REDIS_CACHE_URL`, `OUTBOX_MODE`, `SCHEDULES_ENABLED`; the worker also needs the backend's email, WhatsApp and database variables, and `CRON_SECRET` |
| CI/CD | New `worker-image.yml`, copied from `backend-image.yml`. New `test.yml` with Postgres and Redis services |
| Order | Migration → Redis → worker (idle) → apps with the mode `off` → switch the mode |
| Rolling deploy | Two workers may overlap safely |
| Payload changes | Workers accept version N and N−1 for one release. Deploy workers before producers |
| Scaling | Add workers. Kubernetes isn't needed |

**Rollback.** Schedules: `SCHEDULES_ENABLED=0` and turn the Coolify tasks back on. Jobs: `OUTBOX_MODE=direct`. Everything: `OUTBOX_MODE=off`, after pending rows are finished. The table can stay.

You create the Redis services and the worker app in Coolify, since our token can only read and deploy. **That token expires around 2026-12-26.**

---

## 12. Security and tenants

| Topic | Plan |
|---|---|
| Tenant checks in jobs | The payload isn't trusted. The handler loads the row, then the order, and stops if its store doesn't match |
| Money or permissions | Checked again in the handler, as `sendTimeSkip` does for WhatsApp |
| Bad or huge payloads | zod and a 4 KB limit; rejected jobs fail without retries |
| Redis access | Private network, long password, dangerous commands (`FLUSHALL`, `KEYS`, `CONFIG`) blocked for app users. TLS once Redis leaves the server |
| Bull Board | Behind Cloudflare Access, and the worker checks the Access token too. Read-only at first; retries go through Admin, which keeps an audit log |
| Logs | Ids only, through `logServerError` |
| Cache clearing | Still needs `REVALIDATE_SECRET` |
| AI limits | Credits and daily caps stay in Postgres. Redis only stops bursts |
| Limits per seller | API limits stay per key; campaign and webhook fairness stays in SQL |
| Found on the way (P2) | `internalApiAuth` compares the secret with `!==`. Use the constant-time compare already in `packages/cache/src/handler.ts` |

---

## 13. Testing

We use Vitest, with database tests behind `TEST_DATABASE_URL`. Redis tests follow the same pattern behind `TEST_REDIS_URL`. Tests never use production.

| Area | Must prove |
|---|---|
| Outbox | A rolled-back order leaves no row; a failed insert still creates the order; the same key twice gives one row |
| Two relays | Each row is queued once |
| Handlers | Running twice sends one email, one WhatsApp row, one download link |
| Crash points | Stop after the claim, after the send, and after the payment commit; each recovers |
| Tenants | A row whose store doesn't match its order does nothing; two sellers with the same AI input never share an answer |
| Redis | Off at start, lost mid-request, slow, wiped: checkout still works |
| Limits | The new method returns an object, `await limiter.consume(key)` → `{ ok }`, so a forgotten `await` **fails to compile** |
| Schedules | Every `/api/cron/*` route is in the list or marked as dropped. This would have caught B6 |
| Providers | 429, 500, timeout and bad address each do the right thing |
| Whole flow | Test order → confirmation; paid digital order → link; cancel → emails. There is no E2E runner, so these are logged by hand in `PLAN.md` §23 |
| Load | 20 orders a minute for 10 minutes against a **non-production** database |

**Blocker to solve:** staging isn't reachable, and Docker isn't available on this computer. The load test and drills need a test database (§19, decision 7).

---

## 14. Monitoring

There is no metrics tool today, so this starts with what we have.

| What | Where |
|---|---|
| Waiting, active, failed, stalled, retries, duration, oldest job | Bull Board, plus a summary in Admin › System |
| Outbox: pending, oldest, failed | Admin › System, read from Postgres, so it works when Redis is down |
| Redis memory, evictions, connections, hits, slow commands | A check every minute from `INFO` and `SLOWLOG`, in Admin › System |
| Schedules: last run, result, next run | Same page |

**Alerts** use the existing uptime workflow, which already emails you. It gets one more URL, a status page showing only `ok` or `failing`.

| Alert | When |
|---|---|
| Work is stuck | Oldest pending row over 10 min |
| Jobs failing | 5 or more failed in an hour, or any failed `digital-delivery` |
| Worker gone | No sign of life for 3 min |
| Redis nearly full | Over 75% |
| Queue instance evicting | Any |
| Schedule missed | Twice its interval |

GitHub runs that check every 30 minutes at best. If you want faster alerts, use a dedicated uptime service.

### Baseline and comparison

| Measure | Today | How |
|---|---|---|
| Order start → confirmation sent | 1.15 s typical, 1.59 s p95 | SQL, repeatable |
| Orders without expected messages | Not reliably known | Outbox after Phase 1 |
| Response times p50/p95/p99, checkout included | **Unknown** | Traefik logs with duration, one week |
| Database time by query | Souq 98.8% up to 2026-12-24 | `pg_stat_statements`, compared as differences between snapshots |
| Database connections | 31 of 90, one moment | Sampled every 5 min for a week |
| Server CPU, RAM, disk | Out of date | Coolify |
| Cache hit rate | Unknown | Counter in `createCachedQuery`, sampled |
| Page speed | Not collected here | Search Console and Lighthouse on 5 stores |

Compare the same weekdays, one week before and one after. **SEO and page speed can't change in Phases 1–5**: no page rendering or caching is touched.

---

## 15. Costs and resources

Prices come from third-party pages in December 2026, before VAT. **Check them before buying.**

| Item | Monthly | Resources |
|---|---|---|
| Recommended setup (Phases 0–5) | **€0 extra**, if memory allows | ~0.8–1.1 GB RAM, 1 GB disk (estimate) |
| Separate Redis server (CX23) | ~€6 with IPv4; one page listed it as sold out | 2 vCPU, 4 GB |
| Managed Redis (Upstash fixed) | ~$10 (250 MB) or ~$20 (1 GB) each | – |
| Bull Board, BullMQ | Free (MIT) | – |
| Cloudflare Access | Expected free for a small team; not checked | – |

I don't expect lower bills. The gain is reliability and a faster checkout.

---

## 16. Roadmap

"My time" is a rough guess at my own working time, including tests and review. The waiting periods are real days and matter more.

### Phase 0: baseline and quick fixes (P0, no Redis)

- **Goal:** know today's numbers and close the two easiest gaps.
- **Tasks:** collect the §14 baseline; add a 3 s timeout to `postEmail`; add the two missing Coolify tasks (`storefront-ui-languages`, `mate-questions-cleanup`); add the test that compares cron routes with one list; remove `UPSTASH_*`.
- **Depends on:** you, for the Coolify tasks.
- **My time:** ~20 min. **Wait:** 7 days of numbers; Phase 1 can be built meanwhile.
- **Risk:** a slow email is cut off for the caller. The backend normally finishes it anyway.
- **Done when:** the numbers are in this file, both tasks have run once, and a stopped backend delays checkout by seconds, not minutes.
- **Tests:** timeout and cron-list tests.
- **Rollback:** revert.

### Phase 1: outbox (P0, no Redis)

- **Goal:** no lost follow-up work, and a faster checkout.
- **Tasks**
  1. Migration `0219`, schema, `packages/db/src/outbox`.
  2. Let `sendOnce` and order confirmation retake a claim older than 10 minutes (B5).
  3. Handlers, and a `direct` runner in the backend, shaped like the webhook loop.
  4. Write rows in `place-order.ts`, compared with the old sends for a few days before they replace them.
  5. Write rows in the four payment paths, for digital delivery first.
  6. Status, cancel and refund messages; Bosta auto-ship.
  7. Admin › System with Retry.
- **Depends on:** approval to touch checkout and payment follow-up (`CLAUDE.md` rule 4) and to apply `0219`.
- **My time:** ~1–1.5 h. **Wait:** 7 days in `direct`.
- **Risk:** it touches checkout. The savepoint and `OUTBOX_MODE=off` limit that. **Fees, stock and totals don't change.**
- **Done when:** the backend can be stopped during 10 test orders and every message still arrives once; checkout no longer waits for email.
- **Tests:** outbox, crash and tenant tests from §13.
- **Rollback:** `OUTBOX_MODE=off`.

### Phase 2: Redis and the worker (P1)

- **Goal:** the infrastructure, with nothing depending on it.
- **Tasks:** `packages/redis`, `packages/queues`; `worker.ts` with health check and shutdown; Docker target; `worker-image.yml`, `test.yml`; local Compose file; `redis-queue` in Coolify; memory limits on all apps; Bull Board.
- **Depends on:** free memory checked; you create the services.
- **My time:** ~45 min. **Wait:** 2–3 days idle.
- **Risk:** memory pressure on a shared server.
- **Done when:** the worker survives a Redis restart, and Redis can't be reached from the internet.
- **Tests:** connection, shutdown and config tests.
- **Rollback:** stop the containers.

### Phase 3: BullMQ takes over (P1)

- **Goal:** schedules in code, jobs with retries, campaigns that survive deploys.
- **Tasks:** clean-up schedules; the other schedules; `OUTBOX_MODE=bullmq`; campaign sending; move the webhook, WhatsApp, Souq and housekeeping loops into the worker; money schedules last, one at a time. Turn off each Coolify task as its schedule moves.
- **Depends on:** Phases 1 and 2.
- **My time:** ~1 h. **Wait:** 3 days per group, about 2 weeks.
- **Risk:** a job running twice during the move, or not at all.
- **Done when:** 14 days with no missed schedule and no row pending over 10 minutes.
- **Tests:** schedule list, run-twice and Redis-wipe tests.
- **Rollback:** per group, §11.

### Phase 4: Redis for limits and AI (P1/P2)

- **Goal:** limits that survive deploys.
- **Tasks:** `redis-cache`; one shared limiter with `consume()`; move login, signup, orders, top-up, AI, uploads and public forms first; AI answers; host-lookup fix (B11). API counters only if API traffic grows.
- **Depends on:** Phase 2.
- **My time:** ~45 min. **Wait:** 3 days.
- **Risk:** real customers blocked, for example many people behind one mobile IP. Log-only for 2 days first.
- **Done when:** a limit holds across a deploy, and every app works with Redis stopped.
- **Tests:** limits, fallback and isolation tests.
- **Rollback:** unset `REDIS_CACHE_URL`.

### Phase 5: hardening (P1)

- **Goal:** proof that it holds.
- **Tasks:** drills (stop Redis, wipe it, kill the worker, fail each provider); load test; alerts; security review; a one-page runbook; before-and-after numbers here.
- **Depends on:** a test environment.
- **My time:** ~45 min plus test runs. **Wait:** none.
- **Risk:** low.
- **Done when:** each row of §8.2 has been tried and the result written down.
- **Rollback:** not needed.

### Phase 6: shared Next.js cache and a second storefront (P3, separate decision)

- **Start when:** one storefront copy is too busy, or you want deploys and crashes with no downtime.
- **Tasks:** as in `redis.md` §7, Phase 3 and 5. Next.js 16 has **two** settings: `cacheHandler` for `unstable_cache` and pages, and `cacheHandlers` for `"use cache"`. We use both kinds, so both need checking. Also a shared Server Actions key.
- **Risk:** the highest here: old pages, or another deploy's files. This is the one phase that can affect SEO.
- **My time:** ~2 h plus a week of watching.
- **Rollback:** unset the handler.

---

## 17. Risks and trade-offs

### 17.1 Main risks

| Risk | Answer |
|---|---|
| More parts to run, at a volume that doesn't need them | Phase 1 stands alone. You can stop there |
| One server is still a single point of failure | Unchanged. Redis doesn't fix it; a second server would |
| Emails up to ~2 s later | Checkout is faster in exchange |
| Job duplicates | Claims and unique keys; WhatsApp's limit is in §8.2 |
| Outbox grows | Finished rows deleted after 30 days |
| BullMQ 6 and ioredis 6 are recent | Pinned versions; ioredis 5 is a fallback |
| Schedules depend on the worker | Alert after 3 minutes; Coolify tasks kept, switched off, for a month |

### 17.2 Not verified

- Free memory on the server today, and which pooler mode production uses.
- Our Resend rate limit, and how long Resend keeps idempotency keys.
- Whether BullMQ bundles cleanly with our esbuild setup. First thing to try in Phase 2.
- Whether the storefront reaches the backend inside the server or through Cloudflare.
- Souq load since the fix. Only the refresh was checked: 2,103 products and 65 stores.
- Why 53 of 210 storefront orders have no confirmation row. Usually there is no address, since only 99 customers typed one, but I didn't check each order.

---

## 18. Files

**Create**

| Phase | Files |
|---|---|
| 0 | A cron-list test; `docs/ops/baseline.sql` |
| 1 | `packages/db/migrations/0219_job_outbox.sql`; `packages/db/src/outbox/{index,outbox.types,outbox.server}.ts` + tests; `apps/backend/src/worker/run-outbox.ts`; `apps/backend/src/worker/handlers/{order-confirmation-email,seller-order-email,order-status-email,refund-email,order-whatsapp,digital-delivery,digital-delivery-email,bosta-auto-ship}.ts` + tests; `apps/admin/app/(dashboard)/system/{page.tsx,system.server.ts,system.data.tsx,system.client.tsx}` |
| 2 | `packages/redis/*`; `packages/queues/*`; `apps/backend/src/worker.ts`; `apps/backend/src/worker/{relay,health,bull-board}.ts`; `docker-compose.dev.yml`; `.github/workflows/{worker-image,test}.yml` |
| 3 | `apps/backend/src/worker/schedules.ts`; `apps/backend/src/worker/handlers/{schedule,campaign-send}.ts` |
| 4 | `packages/redis/src/rate-limit.ts` + tests |
| 5 | `docs/ops/jobs-runbook.md` |

**Modify**

| Phase | Files |
|---|---|
| 0 | `packages/lib/src/orders/notify.ts`; `turbo.json` |
| 1 | `packages/db/src/drizzle/schema.ts`; `packages/db/package.json`; `packages/lib/src/orders/{place-order,cod-deposit.server,customer-order-actions.server}.ts`; `packages/lib/src/payments/store-gateways.server.ts`; `packages/lib/src/tallaby-pay/settle.server.ts`; `packages/lib/src/digital/fulfillment.ts`; `packages/lib/src/shipping/apply-seller-shipment.server.ts`; `packages/lib/src/store-api/orders/seller-order-actions.server.ts`; `apps/backend/src/routes/{kashier,paymob,emails}.ts`; `apps/backend/src/lib/{after-gateway-payment,email-delivery,housekeeping}.ts`; `apps/backend/src/server.ts`; `apps/ecommerce/actions/order.ts`; `apps/admin/actions/orders.ts`; Admin sidebar and messages |
| 2 | `apps/backend/{Dockerfile,package.json,scripts/build-node.mjs,.env.example}`; `pnpm-lock.yaml`; `turbo.json` |
| 3 | `apps/backend/src/server.ts`; `apps/dashboard/app/[locale]/(main)/marketing/emails/email-campaigns.server.ts`; `.github/workflows/uptime.yml` |
| 4 | `packages/lib/src/http/rate-limit.lib.ts`; the two copies in `apps/admin/lib` and `apps/dashboard/lib` (removed); the first group of callers; `packages/ai/src/result-cache.server.ts`; `apps/ecommerce/lib/custom-domain-lookup.ts` |
| All | `ROADMAP.md`, `PLAN.md`, `CLAUDE.md`, `docs/caching-and-data-fetching.md` |

---

## 19. Decisions for you

| # | Decision | Recommendation |
|---|---|---|
| 1 | Start with Phases 0 and 1? | **Yes** |
| 2 | May Phase 1 change the steps *after* an order or payment is saved? Fees, totals and stock stay the same | **Yes**; rule 4 needs your approval |
| 3 | Migration `0219` on production, after a rolled-back test run | **Yes**, asked again at the time |
| 4 | BullMQ on Redis, BullMQ on Postgres, or our own workers | **BullMQ on Redis** |
| 5 | Redis on our current server | **Yes**, after checking free memory |
| 6 | Order: jobs before caching, unlike your draft | **Yes**: the caching is mostly there already |
| 7 | A test database for drills and load tests | **Yes**: a small separate Supabase project or a local Postgres |
| 8 | Is `google-sheets` off on purpose? | You tell me |
| 9 | Bull Board behind Cloudflare Access | **Yes** |
| 10 | Phase 6 | **Not now** |

---

## 20. Final priorities

| Priority | Do |
|---|---|
| **P0** | Email timeout · missing cron jobs · baseline · outbox for orders and payments · claims that can be retaken |
| **P1** | `redis-queue` and the worker · schedules in code · BullMQ for outbox jobs and campaigns · memory limits · alerts and drills · shared limits for login, orders and AI · finish the 60 s display cache (`redis.md` 0b) |
| **P2** | AI answers in Redis · host-lookup fix · constant-time secret check · move the remaining limiters |
| **P3** | Shared Next.js cache and a second storefront · API counters in Redis · background imports |

---

## 21. What was built differently (2026-12-25)

| Plan | Built | Why |
|---|---|---|
| `OUTBOX_MODE` variable (§8.1) | A `job_outbox` switch in Admin › System | One place for every app, no redeploy; the variable could be set in one app and forgotten in another |
| BullMQ retries jobs (§7.2) | Postgres decides about every retry; a job runs one claim | One source of truth, so a wiped Redis can't lose or repeat a retry |
| Rows wait while Redis is down (§8.2) | After 15 seconds the worker does them itself | No delay for customers |
| `packages/queues` (§9) | Kinds in `packages/db/src/outbox`, the rest in `apps/backend/src/worker` | Only the worker uses BullMQ |
| Email limit 2 a second (§7.3) | 5 a second | Resend allows 10 a second per team |
| `campaign-send` job (§7.4) | The campaigns schedule runs every 10 minutes | It already claims and resumes, so it covers a deploy and the chosen time |
| Email timeout 3 s (§16) | 5 s | The slowest hand-over measured was 3.7 s |
| A row stays `queued` 15 minutes | 5 minutes | Faster recovery |
| API counters in Redis (Phase 4) | Not built | Almost no API traffic |

**After a separate strict review (same day), fixed and tested:** at most 200 jobs wait in a queue, so a big backlog can't outgrow its lease and loop; the health check sees rows that are handed over but never finished; unreadable settings are tried again instead of counting as "no"; a late message the order has moved past isn't sent; a full Redis counts as down.

Answers to §17.2: Resend keeps idempotency keys for 24 hours; BullMQ bundles cleanly into one file. **Still open:** free memory on the server, the pooler mode, and a first Docker build (no Docker on this computer).

Measured on this computer (200 orders, 10 at once, email call simulated at 600 ms): checkout p50 1,245 → 112 ms, p95 1,278 → 157 ms.

---

### Sources

Production: read-only totals through the Supabase connector, and app and task lists from the Coolify API, 2026-12-25. Database time shares: `redis.md` §2. Versions: npm registry.

- BullMQ: [going to production](https://docs.bullmq.io/guide/going-to-production), [connections](https://docs.bullmq.io/guide/connections), [compatibility](https://docs.bullmq.io/guide/redis-tm-compatibility), [schedulers](https://docs.bullmq.io/guide/job-schedulers), [rate limits](https://docs.bullmq.io/guide/rate-limiting), [PostgreSQL](https://docs.bullmq.io/guide/postgresql), [v5 to v6](https://docs.bullmq.io/guide/migrations/migrate-from-v5-to-v6), [timeouts](https://docs.bullmq.io/patterns/timeout-jobs)
- Next.js: [cacheHandlers](https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheHandlers), [incremental cache handler](https://nextjs.org/docs/app/api-reference/config/next-config-js/incrementalCacheHandlerPath), and the 16.5.1 docs in `node_modules`
- Prices: [Hetzner calculator](https://costgoat.com/pricing/hetzner), [Hetzner 2026 changes](https://northflank.com/blog/hetzner-cloud-server-price-increases), [Upstash](https://upstash.com/pricing/redis)
