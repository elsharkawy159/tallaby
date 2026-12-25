# Redis plan: less load on the server and the database

Status: **Phase 0a (Souq) live 2026-12-25** (migration 0218). The rest is planned and waits for the decisions in §9 (owner request, 2026-12-25; "fix souq issue first").

"Backend" here means every server app: storefront, dashboard, admin, marketing and `apps/backend` (the API and MCP server). §6 covers `apps/backend` on its own.

## 1. The short answer

1. **Redis is worth adding, but it will not fix our biggest database load.** One group of queries, the Tallaby Souq catalog, uses **98.8% of all database query time**. It needs a precomputed table, not Redis. Do that first (Phase 0).
2. **We already cache most of the catalog**, in Next.js's own cache. Redis would not add a cache where none exists. It would make that cache **shared** between apps and copies of an app.
3. **What Redis gives us:** rate limits that survive a deploy, one shared cache with reliable clearing, AI answers we don't pay for twice, and the ability to run two copies of an app without stale pages.
4. **What must never go in Redis as a cache:** carts, orders, wallets, stock at checkout, builder drafts and integration secrets (`CLAUDE.md` rule 8).

## 2. What we measured

Production, read-only, `pg_stat_statements` from 2026-11-30 02:15 UTC to 2026-12-24 23:30 UTC (24.9 days).

| Group | Calls | Database time | Share of time |
|---|---:|---:|---:|
| **Souq catalog queries** | 451,896 | **126.1 hours** | **98.8%** |
| Every other app query | 10,324,040 | 1.5 hours | 1.2% |
| Supabase Auth | 747,430 | 0.01 hours | about 0% |
| Other (pooler, storage…) | 708,582 | 0.02 hours | about 0% |

- A Souq query takes about **1 second**, and about 18,000 run per day. On average they keep about 21% of one database CPU core busy, all day.
- All other queries average **0.5 ms**. They are cheap for the database, but each one is still a round trip and holds one of the app's 20 connections.
- The database serves nearly everything from memory (cache hit rate rounds to 100%) and is small (291 MB). It is not short of memory or disk speed for these reads.

**Most repeated small queries** (same 24.9 days):

| Query | Calls | Note |
|---|---:|---|
| Product by slug (`product_translations` + `products`) | 868,655 | Storefront product pages |
| `platform_switches` by key | 708,666 | Global setting, almost never changes |
| Product slug by id | 655,102 | |
| Seller account row | 435,121 | Dashboard session: plan, status |
| Latest `exchange_rates` row | 389,744 | Changes every 3 hours |
| "Is this seller activated" | 359,479 | Money rule, partly cached already |
| `billing_settings` row | 357,529 | Global setting |
| Product text by id and language | 310,887 | |

Switches, exchange rate and billing settings together are 1.46 million calls, about 14% of all non-Souq queries, for three things that rarely change.

### How it works today

| Part | Today | Weak point |
|---|---|---|
| Hosting | 5 Coolify apps on **one** Hetzner server, 1 copy each (checked 2026-12-25). 4 vCPU, 7.7 GB RAM, 2.0 GB used on 2026-11-20 | A second copy of an app would serve stale data |
| Catalog cache | `createCachedQuery` (`packages/cache`), stored in each app's own memory and disk | Not shared. Next.js keeps 50 MB in memory by default |
| Clearing the cache | The app that saved a change calls `/api/revalidate` on the others: 3 s timeout, one retry (`broadcast.ts`) | Reaches one copy per app. A missed call leaves old data until the time limit, up to 24 h for categories |
| Rate limits | About 145 limiters in memory (`createRateLimiter`), with 3 copies of the helper | Reset on every deploy, not shared between apps |
| API and MCP limits | Counted in Postgres (`agent_rate_windows`) | Correct, but up to 3 writes per API call |
| AI answers | In memory, 200 entries (`packages/ai/src/result-cache.server.ts`) | Lost on every deploy, so we can pay twice |
| Store lookup per request | In memory for 60 s (`custom-domain-lookup.ts`) | Fine as it is |

No app uses Redis today. `UPSTASH_REDIS_REST_*` in `turbo.json` is a leftover that no code reads.

## 3. Phase 0: fix the real load first (no Redis)

### 0a. Souq snapshot table

**Why the current cache does not hold.** Souq results are cached for 5 minutes per page, filter and language. There are up to 5,600 products (all stores) in two languages plus filter combinations, so most visits land on a page nobody opened in the last 5 minutes. Each of those runs the full 1-second query. Each run rebuilds the whole eligible catalog (store checks, content filter, duplicates), even to find **one** product.

**Why Redis alone would not help much.** The same rarely visited pages would miss in Redis too.

**Fix.** A server-only table, `souq_listed_products`, holding the finished list: product, store, category, titles, slugs, price, stock, rating and 30-day sales.

- A cron rebuilds it every 5 minutes, in one transaction, so shoppers never see a half-built list.
- Souq pages read this table with plain indexed queries.
- Heavy runs drop from about 18,000 a day to **288 a day (about 98% fewer)**.
- Freshness stays about the same as today (5 minutes). Hiding a store or product, by a seller or Admin, also deletes its rows immediately.
- The product page and checkout still read live price and stock from the store itself.

**Built differently (2026-12-25):** the tables hold only ids (`souq_listed_stores`, `souq_listed_products`), and prices, stock, titles and hides stay live. That is smaller, never shows an old price, and needs no code change in the queries that use the list. The backend's own 5-minute timer writes it, so there is no cron to set up. Measured: `ROADMAP.md` §7, 2026-12-25.

Original plan: a migration, RLS on with no policies, and owner approval for production. Files: `packages/lib/src/souq/souq-sql.server.ts`, `souq-catalog.server.ts`, one new cron route.

### 0b. Use the 60-second memory we already have

`isSwitchOnForRender` and `getBillingStateForDisplay` already keep these settings in memory for 60 s, and you approved that delay for page views on 2026-11-30. Many page-only readers still call the fresh versions (`isSwitchOn`, `getBillingState`).

Move **display-only** readers across. Orders, fees, top-ups, plan charges, transactions and crons keep reading fresh.

### 0c. Finish the Auth plan

`docs/plans/auth-calls-reduction.md` cuts calls to Supabase Auth by checking sessions locally. Its first step is a Supabase setting. Do that instead of caching sessions in Redis: a cached session could keep working after a logout or a ban.

## 4. What Redis can do for us

| # | Use | Benefit | Value now | Value with 2+ copies |
|---|---|---|---|---|
| 1 | Shared rate limits | Limits survive deploys and cover signup on both tallaby.com and the dashboard | **High** | Required |
| 2 | Shared Next.js cache | One cache per app, cleared once for every copy | Medium | **Required** |
| 3 | AI answer cache | No second payment for the same request after a deploy | Medium | High |
| 4 | "Only one at a time" locks for slow refills | 50 visitors on an expired page cause 1 query, not 50 | Medium | High |
| 5 | API and MCP rate limits | Up to 3 fewer Postgres writes per call | Low (197 logged calls in total) | Medium |
| 6 | Cache clearing through Redis instead of HTTP calls | No missed clears between apps | Medium | High |
| 7 | Real counters, such as "viewing now" | The product page number is random today | Your choice | Your choice |

**Not worth it now:**

- **A job queue in Redis.** (Changed 2026-12-25: approved for reliability, not load; see [`redis-bullmq.md`](redis-bullmq.md).) WhatsApp, webhooks and emails already use safe Postgres queues that can't lose a row. The WhatsApp loop's 240,000 checks took about 4 seconds of database time in 25 days.
- **Sessions in Redis.** See 0c.
- **Images in Redis.** They stay on disk and on Cloudflare. They would fill Redis quickly.

## 5. What to cache

| Data | Cache it? | How long | Cleared when |
|---|---|---|---|
| Store profile, theme, published site | Yes | 1 h | Seller saves or publishes |
| Product page, product lists, filters | Yes | 15 min to 1 h | That store's product changes |
| Tallaby categories, brands | Yes | 24 h | Admin edits |
| Reviews shown on a product | Yes | 15 min | New or edited review |
| Sitemaps, product feeds | Yes | As today | That store's catalog changes |
| Souq lists | Yes, over the Phase 0 table | 5 min | The snapshot is rebuilt |
| Reports and GA4 views (counts only) | Yes | As today | Time limit only |
| Switches, exchange rate, billing settings, for display | Yes, app memory | 60 s | Time limit only |
| AI answers | Yes, per seller | 10 min, as today | Time limit only |
| "Seller is activated" (yes only) | As today | 24 h | Never needs it: it can't be undone |
| Seller plan and status for access checks | **No** (possible later for display, up to 30 s, with your OK) | | |
| Carts, orders, customers, addresses | **Never** | | |
| Wallets, top-ups, fees, payouts | **Never** | | |
| Stock and price at checkout | **Never**, always read fresh | | |
| Builder drafts, integration keys, payment keys | **Never** | | |

Every store entry keeps the seller id **and** store id in its key and tags, as today.

## 6. `apps/backend` (API and MCP)

It has little traffic today, so Redis is about being ready, not about saving load now.

- **Move:** `hitAgentRateLimits` to Redis counters (Phase 2). Keep the Postgres version as the fallback, so an outage never means unlimited API calls.
- **Keep in Postgres:** API keys and permissions (a revoked key must stop at once), idempotency keys (they prevent double orders and must survive a restart), the activity log, webhook and WhatsApp queues, and payment callbacks.
- **Later, if API traffic grows:** cache public `GET` answers for 30–60 s per store.

## 7. How to build it

### Where Redis runs

| Option | Good | Bad |
|---|---|---|
| **A. Redis on our Hetzner server, in Coolify (recommended)** | Private network, under 1 ms away, no new bill | Shares the server's memory; stops if the server stops (so do the apps) |
| B. Hosted Redis (Upstash and similar) | Nothing to run | A network trip on every read, usage billing, store data at one more company |
| C. No Redis | Nothing to do | Can't run two copies of an app safely |

Pick A while everything is on one server. If a second server is added, both use the same Redis over Hetzner's private network.

### Settings

- **Private only:** no public port, a password, `REDIS_URL` in Coolify env only (rule 10).
- **Memory limit 512 MB**, with a container limit above it so Redis can never starve the apps. Check free memory on the server first.
- **Eviction `volatile-lru`:** when full, Redis drops the least used entries that have a time limit. Every entry has one, except the small list of "last cleared" times, which must never be dropped.
- **No saving to disk.** A restart starts empty, which is safe. Restoring an old copy could bring back data that was already cleared.
- One new package, `packages/redis`, with the `redis` client: one connection per process, 100 ms timeout, and a pause after repeated errors so a slow Redis never slows a page.
- Keys: `tby:<env>:<app>:<use>:…`. Staging and production never share one.

### If Redis is down

| Use | What happens |
|---|---|
| Page cache | Falls back to a small in-memory cache, then the database |
| Rate limits | Fall back to today's in-memory limiter |
| API limits | Fall back to Postgres |
| AI answers | Call the model again |

The site must stay up in every case. With `REDIS_URL` unset, everything behaves exactly as today. That is also the **rollback**.

### Phases

**Phase 1: foundation (small).** Create Redis in Coolify, add `packages/redis`, a health check, and an Admin line showing hit rate and memory. Remove the unused `UPSTASH_*` entries. Nothing depends on it yet.

**Phase 2: rate limits (medium).**
- One shared limiter in `packages/lib/src/http`, replacing the 3 copies. Count and expiry are set in one atomic step.
- The check becomes `async`, so every caller needs an `await`. A missed `await` would let everyone through, so add a lint rule or a test that catches it.
- Move first: login and signup, order placement, wallet top-up, AI routes, public forms, uploads. The rest can stay in memory until there is a second copy.
- Then the API and MCP limits.

**Phase 3: shared Next.js cache (large, the riskiest).**
- A custom `cacheHandler` for Next.js 16.5.1, storefront first, then dashboard, admin and marketing. Our `createCachedQuery` calls don't change.
- Start from a maintained community handler if it passes our tests on 16.5.1. Next.js's docs list several. Otherwise write a small one.
- Must be right:
  - **Pages are keyed by deploy id.** Otherwise a new deploy could serve old HTML that points to deleted files. Data entries can outlive a deploy, as today.
  - **Both ways of clearing work:** "gone now" (`updateTag`, so a seller sees their own save) and "serve old while refreshing" (`revalidateTag(tag, "max")`).
  - **A clear that failed because Redis was down** wipes that app's entries when Redis returns.
  - Page entries hold binary data and maps that plain JSON breaks.
- `"use cache"` functions stay in memory. Only a few use it, for 60 s settings.
- Keep the HTTP clearing calls until all apps use Redis and have run for two weeks. Then clear through Redis and delete `broadcast.ts`.

**Phase 4: extras (small each).** AI answers in Redis, per seller. The one-at-a-time lock for slow refills (reports, feeds, sitemaps). Locks only save work here. **Money and stock stay protected by Postgres**, never by a Redis lock.

**Phase 5: a second copy of the storefront (separate decision).** Possible only after Phases 2 and 3. It also needs the same Next.js Server Actions encryption key on both copies, and total database connections checked against the limit of 90 (each copy can open 20).

## 8. How we will know it worked

| Measure | Today | Target |
|---|---|---|
| Souq database time | About 5 hours a day | Under 15 minutes a day |
| Souq product and store pages, first visit | About 1 s of query time | Under 50 ms |
| Switch, rate and billing queries | About 58,000 a day | Under 15,000 a day |
| Rate limits after a deploy | Reset | Kept |
| Shared cache hit rate, storefront | Not measured | Over 85% |
| Site with Redis switched off | n/a | Works, tested before launch |

Tests before each launch: two stores never see each other's data; a saved product shows at once; Redis stopped in the middle of traffic; a deploy during traffic; checkout unchanged.

Reset `pg_stat_statements` (with your OK) after Phase 0 so the before and after are clean.

## 9. Decisions needed

1. **Do Phase 0 first?** Recommended: yes. It removes almost all the database load and needs no Redis.
2. **Redis on our own server (option A)?** Recommended: yes.
3. **How far to go now?** Recommended: Phases 0, 1 and 2. Do Phase 3 when you want a second copy of an app, or if we see stale pages. With one copy of each app, today's cache already does most of that job.
4. **Is a 5-minute delay on Souq still fine?** It matches today.

Creating the Redis service is done by you in Coolify, since our API token can only read and deploy.

## 10. Not verified yet

- Free memory on the server today. The 2.0 GB figure is from 2026-11-20 with 4 apps running; there are 5 now.
- Real cache hit rates: Next.js does not report them, so Phase 1 adds the measurement.
- How much of the Souq traffic is search bots. If it is most of it, a crawl limit helps too.
- Which community cache handler works with 16.5.1 and our `cacheComponents` setting.
