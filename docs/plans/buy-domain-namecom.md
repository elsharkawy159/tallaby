# Buy a domain from the dashboard (name.com) — plan

**Feature:** ROADMAP.md F-133 · **Status:** Planned, not built · **Written:** 2026-12-06
**Owner request (2026-12-06):** "add on the domains page on dashboard a buy domain page that integrated with name.com … so seller able to buy a domain from dashboard.tallaby.com using his tallaby wallet balance and auto integrated with his store".

**Goal:** a seller searches for a domain on Website › Domain, pays from the Tallaby wallet (USD), and minutes later the store is live on it. They never touch DNS or a registrar account. Renewals are paid from the wallet too.

---

## Built 2026-12-27 (behind the `domain_purchase` switch, off)

Owner decisions: seller price = USD cost × 56 + EGP 150, rounded up to EGP 50 (`domain-pricing.lib.ts`); the seller is the registrant; the Reseller Agreement is accepted. Code: `packages/lib/src/domains` (client, pricing, orders, DNS, renewals, webhook, admin), dashboard `actions/domain-purchase.ts` and `domain-buy-card.client.tsx`, crons `domain-orders` and `domain-renewals`, webhook `/api/webhooks/namecom`, Admin › Domains › Bought domains, migration `0222` (not applied). Differences from this plan: seller and store keys are SET NULL, not RESTRICT (7-year record keeping, and account deletion keeps working); webhook dedupe is by `eventId` (`namecom_webhook_events`), not nonce; Admin has Retry only (refunds stay automatic); renewal orders end in `registered`. The Reseller Agreement also needs, at go-live: the name.com Registration Agreement accepted by each buyer (the checkout checkbox, stored in `domain_orders.agreement_accepted_at`), a link to the ICANN registrant rights (checkout), every fee published (docs page), our terms naming Name.com, Inc. as the sponsoring registrar and saying its Registration Agreement wins in a conflict, and our own support for buyers.

## 0. Recheck 2026-12-24 (read this first)

- **Wallets are EGP again** since 2026-12-23 (0217, `docs/plans/egp-pricing.md`). This plan was written for USD wallets; every "USD", "cents" and "no exchange rate" line below is out of date. name.com still bills Tallaby in USD, so the seller price is now **USD cost × a rate set in code + margin, in integer piastres**, rounded to a clean EGP number, and the exchange risk is ours (risk table §9 changes). Renewals are re-priced in EGP 30 days before, with the same rule. Owner decision needed: the rate (fixed constant updated by hand vs. a buffer over 53.9007) and the margin in EGP.
- **Resolved from name.com's site:** reselling needs no application, fee, deposit or volume ("No fees, no application, no sales call"); the account turns on reselling at `/account/reseller`. Verify Contact and premium-list endpoints need an approved reseller account (ask support; v1 doesn't need them). 2FA can stay on: turn on "name.com API Access" under Account Settings › Security, or the API answers `403`. Tokens: Account Settings › Security › API Tokens (one dev, one production). Webhooks are at-least-once (retried, schedule undocumented), so dedupe on `eventId`. Sandbox `api.dev.name.com`, username + `-test`, own token, preloaded credit, some TLDs missing. Volume pricing only by custom rate card (reseller@name.com).
- **Still open:** the API Reseller Agreement text (the page didn't render for a fetch; the owner reads and accepts it when enabling reselling) and `.eg`/`.com.eg` (needs `GET /tldpricing?tlds=eg` with a token).
- **Next free migration number is `0218`**, not `0204`.

## 1. What exists today (checked in code 2026-12-06)

| Area | Where | What matters for this plan |
|---|---|---|
| Domains page | `apps/dashboard/app/[locale]/(main)/stores/[storeId]/website/domain/` | `domain-tab.client.tsx` shows `StoreAddressCard`, `CustomDomainCard`, then `DomainBuyGuide` (F-78: links to other registrars). Non-primary stores only get a link to the primary store's page. |
| Connect a domain | `apps/dashboard/actions/custom-domain.ts` `addCustomDomain` (l.152) | Primary store only, approved seller only, **one domain per seller** (unique `seller_custom_domains.seller_id`), then `customDomainProvider(...).attach()` and an insert. |
| Domain row | `seller_custom_domains` (0048, 0050, 0177) | `status pending/active/failed`, `provider vercel/cloudflare`, `provider_meta` (Cloudflare hostnames, `dnsHost`, `primary`). |
| Provider routing | `packages/lib/src/storefront/custom-domain-provider{,.lib}.ts` | Vercel: `A @ 76.76.21.21` + `CNAME www cname.vercel-dns.com`. Cloudflare for SaaS: CNAME to `shops.tallaby.com` (`CUSTOM_DOMAIN_CNAME_TARGET`) plus TXT records for ownership and certificates. |
| Status check | `refreshCustomDomain`; ecommerce cron `/api/cron/custom-domains` (daily 03:00) | Checks each row and marks it active. |
| Store wallet | `packages/db/src/wallet/store-wallet.ts` `postStoreWalletEntry(Once)` | One wallet **per seller**, USD since 2026-11-06, `numeric(10,2)`. Claims are unique on `(seller_id, type, reference_type, reference_id)`. Optional purchases pass `enforceNegativeLimit: true` and turn `StoreWalletLimitError` into `insufficient_balance`. |
| Purchase pattern | `billing/plan-billing.server.ts`, `ai-credits.server.ts`, `email-campaigns.server.ts`, `app-billing.server.ts` | `service_charge` + claim in one transaction, price in integer cents → `minorToAmount()`. Refund pattern: `adjustment` credit with the same claim (`store-wallet/ads.server.ts:52`). |
| Docs | `apps/marketing/content/docs/{ar,en}/start/custom-domain.md` | Says "Tallaby doesn't sell domains". Must change when this ships. |
| Plans | `packages/lib/src/plans/index.ts` | `customDomain: true` on Free and Pro. |

Nothing talks to a registrar today. No registrar env vars exist.

## 2. name.com API, what we use (docs.name.com, CORE v1)

- **Hosts:** production `https://api.name.com`, sandbox `https://api.dev.name.com` (fake $100,000 credit, separate token, username + `-test`, DNS changes don't resolve publicly). Paths start with `/core/v1`. v4 still works for now; we build on v1 only.
- **Auth:** HTTP Basic, account username + API token. Server only. `Content-Type: application/json` on every POST/PUT/PATCH, even with no body, or you get `415`. Don't URL-encode the `:` in paths like `/domains:search`.
- **Limits:** 20 requests/s and 3,000/hour **for the whole account** → `429` with `X-RateLimit-Reset`. Default purchase limit $2,500 per order (raise through reseller@name.com).
- **Money:** purchases come from the account's prepaid credit (wire, or a default card). Prices are USD; `purchasePrice` excludes VAT and `totalPaid` includes it.

| Need | Call |
|---|---|
| Search ideas | `POST /domains:search` `{keyword, tldFilter[≤50], timeout, purchaseType:"registration"}` → `purchasable, premium, purchasePrice, renewalPrice` |
| Exact names | `POST /domains:checkAvailability` `{domainNames[≤50]}`. Its price is the one to pass to the buy call. |
| Price for N years | `GET /domains/{d}:getPricing?years=N` |
| Our cost per TLD | `GET /tldpricing?tlds=...`: account price, retail and original price for each TLD, so it doubles as the supported-TLD list |
| Buy | `POST /domains` with header **`X-Idempotency-Key`** (replays kept for 1 hour, reply echoes `X-Idempotent-Replay: 1`). Body: `domain{domainName (punycode), contacts{registrant,admin,tech,billing}, privacyEnabled, autorenewEnabled, locked, nameservers}`, `years`, `purchasePrice` (must match to the cent; required for premium) → `order`, `totalPaid`, `domain{expireDate…}` |
| Errors on buy | `400` price missing or changed, invalid years · `402` not enough credit · `409` idempotency key reused for a different body · `422` pricing unavailable · `451` legal block · `429`/`503` retry later. "Already taken" has no special code, so check availability right before buying. |
| DNS | `GET/POST /domains/{d}/records`, `PUT/DELETE …/records/{id}`. Types A, AAAA, **ANAME** (works at the root), CNAME, MX, NS, SRV, TXT. Min TTL 300 s. Root host is `""` or `@`. |
| Settings | `PATCH /domains/{d}` `{autorenewEnabled, privacyEnabled, locked}` (`409` means the domain's state blocks it, `403` means expired) |
| Renew | `POST /domains/{d}:renew` `{years, purchasePrice (premium only)}`. **No idempotency key is documented.** |
| Leave us | `GET /domains/{d}:getAuthCode` plus unlock. New domains can't be transferred out for 60 days. |
| Our credit | `GET /accountinfo/balance` → `{balance}` USD |
| Find an order | `GET /orders?domainName=…&orderStatus=…`, `GET /orders/{id}` |
| Webhooks | `POST /notifications {eventName,url,active}`. Events we want: `contact.verification.status_change`, `domain.expiration`, `domain.registry.rejection`, `domain.registry.compliance_notice`, `account.credit.balance_change`, `domain.transfer_out.status_change`, `account.domain.removal`. Signed `X-NAMECOM-SIGNATURE: sha256=<hex>,timestamp,nonce`: HMAC-SHA256 of `fullUrl|sortedJsonBody`, keyed with the account's **earliest v4 token**. |

**ICANN rule:** the registrant must click a verification email within 15 days, or the domain stops resolving on day 16. name.com sends the email (white-label on request).

**Still unverified, settle before building (task F-133a):**
1. The text of the API Reseller Agreement (`name.com/policies/api-reseller-agreement`): may a normal account resell to third parties? What must our terms say?
2. Whether 2FA can stay on the account with API access (the docs contradict each other).
3. Which payment source auto-renew would use. We turn auto-renew off, so this matters only as a safety net.
4. `.eg` and `.com.eg`: almost certainly not sold. Check with `GET /tldpricing?tlds=eg`.
5. Whether webhook delivery is retried.

## 3. Decisions for the owner (recommended choice first)

1. **Who is the legal owner (registrant)?**
   - **A (recommended): the seller.** We ask for name, address, country, phone and email at checkout and save them for the next time. Tallaby is the admin, tech and billing contact. The seller owns the domain, gets the ICANN email, and can leave with an auth code. It is honest and protects us.
   - B: Tallaby owns every domain. One less form, but the seller doesn't own their brand, and Tallaby gets every legal notice and dispute.
2. **Price:** our name.com cost + a margin. **Recommended: cost + $3, rounded up to the next $0.99, with a minimum of $12.99/year for `.com`.** Renewals use the same rule on `renewalPrice`. Kept in code (`DOMAIN_PRICING` in `billing.lib.ts`), not in env.
3. **Which domains:** **recommended v1: 1 year only, no premium domains, and a fixed list of about 10 TLDs** that need no `tldRequirements` and have cheap, stable renewals: `.com .net .org .store .shop .online .co .site .xyz .me`. Leave out "first year cheap, renewal expensive" TLDs, or show the renewal price clearly.
4. **Who can buy:** **recommended: sellers who are activated (topped up at least once or Pro) and approved, primary store, with no custom domain yet.** This matches the one-domain-per-seller rule. Buying for a second store waits for F-87k (one domain per store).
5. **Balance rule:** **recommended: the wallet must hold the full price; the negative limit is not used.** The money leaves Tallaby for name.com right away, so no credit.
6. **Refunds:** if name.com refuses the order, the seller gets the money back automatically. Once the domain is registered, no refund (name.com doesn't refund us either). This goes in the terms and on the checkout screen.
7. **Leaving Tallaby:** the seller can ask for the auth code after 60 days; we unlock the domain and keep it on our account until the transfer finishes. Recommended: free.

## 4. How it works

### 4.1 Seller flow (Website › Domain, primary store)

1. **"Buy a domain"** card above the F-78 guide (the guide stays for sellers who prefer their own registrar). One search box with the store name filled in.
2. Results: the exact name plus suggestions from our TLD list, each with **year-one price and renewal price** in USD, and a checkmark on the picked one (memory rule: picked cards show a checkmark).
3. **Checkout dialog:** the domain, "1 year", the price, the wallet balance after, the owner form (saved), and a note: "We'll connect it to your store for you. Check your email for a message from name.com and confirm it within 15 days." If the balance is too low, show the shared top-up dialog (F-57e pattern) instead of the pay button.
4. **Pay** → a progress card: *Paid → Registering → Connecting → Live*. It polls the order (no websockets).
5. Done: the store's `CustomDomainCard` shows the domain as connected. A bell and an email say "Your domain is live".

### 4.2 Server flow: buying

The whole flow lives in a new module `packages/lib/src/domains/` (`namecom.server.ts` client, `domain-orders.server.ts` service, `domain-pricing.lib.ts`, `*.dto.ts`) plus a dashboard action `apps/dashboard/actions/domain-purchase.ts`. Each order is a row in `domain_orders` that moves through states:

```
quoted ─▶ charged ─▶ registering ─▶ registered ─▶ connecting ─▶ connected
             │              │                           │
             │              ├─▶ failed ─▶ refunded       └─▶ connect_failed (retried by cron, admin alert)
             │              └─▶ unknown (timeout) ─▶ reconcile cron ─▶ registered | failed
             └─▶ (insufficient balance: no row change, nothing charged)
```

`startDomainPurchase({ storeId, domain, contact })`:

1. **Checks** (same as `addCustomDomain`): `requireStore(storeId, {forWrite})` for the session seller, primary store, approved and activated seller, no `seller_custom_domains` row, no open `domain_orders` row for the seller, the domain on the TLD list, the `domain_purchase` switch on.
2. **Fresh price:** `checkAvailability([domain])`. Refuse if not `purchasable`, `premium`, or the TLD isn't allowed. Our price = `priceFor(cost)` in **integer cents**.
3. **Our credit guard:** `GET /accountinfo/balance` (cached 60 s). If credit < cost + $50 buffer, refuse with "Domain buying is paused for a moment" and ping the admin bell. The seller is never charged for an order we can't place.
4. **Claim and charge in one DB transaction:** insert the `domain_orders` row (`id uuid` = the name.com idempotency key, `status 'charged'`, `price_cents`, `cost_cents`, `contact` snapshot, `expected_purchase_price`). Then `postStoreWalletEntry({ type:'service_charge', referenceType:'domain', referenceId: order.id, amount: minorToAmount(price), currency:'USD', enforceNegativeLimit:true })`, after locking the seller's `seller_wallet` row (`FOR UPDATE`) and refusing when `balance < price` (decision 5: the negative limit is not credit for domains). `insufficient_balance` or a `StoreWalletLimitError` rolls back both, so no row and no charge.
5. **Register** (outside the transaction): set `status 'registering'`, then `POST /domains` with `X-Idempotency-Key: order.id`, `purchasePrice` = the checked price, `years:1`, `privacyEnabled:true`, `autorenewEnabled:false`, `locked:true`, contacts (seller as registrant, Tallaby's admin/tech/billing contact), no nameservers so name.com's DNS is used.
   - **2xx:** save `namecom_order_id`, `total_paid_cents` (real cost incl. VAT), `expires_at` → `registered` → go to 4.3.
   - **Definite refusal** (`400`, `402`, `409`, `422`, `451`, or availability says taken): `failed` with the reason → refund (step 6).
   - **Unclear** (timeout, network, `5xx`, `429`): `unknown`. **Never refund here.** The reconcile cron retries with the same key within the hour; after that it asks `GET /orders?domainName=` and `GET /domains/{d}`.
6. **Refund:** `postStoreWalletEntryOnce({ type:'adjustment', amount:+price, referenceType:'domain_refund', referenceId: order.id })` → `refunded`. A bell tells the seller why, in plain words ("Someone else took this name a minute ago. We put $14.99 back in your wallet.").

The action returns as soon as step 5 has an answer, or right after the charge if registration takes long; the page polls `getDomainOrder(orderId)`, which is scoped to the seller and store.

### 4.3 Server flow: connecting to the store (automatic)

`connectPurchasedDomain(order)`. Each step can be repeated safely; the cron re-runs it until it reaches `connected`.

1. `customDomainProvider(newCustomDomainProviderId()).attach(domain)` (Vercel or Cloudflare, as today).
2. Insert `seller_custom_domains` with `provider_meta.source = 'namecom'` and `provider_meta.dnsHost = 'namecom'`, through the same helper `addCustomDomain` uses. Move that helper out of the action into `custom-domains.server.ts` so both paths share it, without changing what it does.
3. **Write DNS on name.com** from `provider.routingRecords()` plus the provider's verification TXT records: list the records, then add the missing ones and update the ones that differ. **Never touch MX/TXT records we didn't make.**
   - Vercel: `A @ 76.76.21.21`, `CNAME www cname.vercel-dns.com`.
   - Cloudflare: `ANAME @ shops.tallaby.com` (name.com supports ANAME at the root), `CNAME www shops.tallaby.com`, and Cloudflare's TXT ownership and certificate records.
   - TTL 300.
4. `refreshCustomDomain()` now, then every 2 minutes for 30 minutes (a new cron, 4.5); usually live in 5–15 minutes. → `connected`, cache invalidated, bell `domain_live`.
5. If the seller later removes the domain from the store (`removeCustomDomain`), the registration stays and the DNS records stay. The "Buy a domain" card then shows "You own example.com: connect it again". An owned domain can be re-connected for free with step 1–4.

### 4.4 Renewals (we renew; name.com auto-renew is off)

- `registered_domains` keeps `expires_at`, `auto_renew` (seller's switch, default **on**), `renewal_price_cents` (refreshed from `getPricing` at 30 days).
- **Dashboard cron `/api/cron/domain-renewals`** (daily, `CRON_SECRET`):
  - **30 days before:** bell + email "renews on <date> for $X; keep $X in your wallet".
  - **14 days before**, auto-renew on: claim a renewal row `domain_orders(kind 'renew', period = expires_at)` (unique per domain and period), charge the wallet (`referenceType 'domain_renewal'`), call `:renew`. renew has no idempotency key, so **before any retry check `GET /domains/{d}` for a later `expireDate` and `GET /orders`**; never call renew twice for one period.
  - **No balance:** bell + email at 14, 7, 3 and 1 days. On the expiry day the domain lapses (name.com's grace period lets it renew through the API for 25 more days; the cron keeps trying daily while the balance is there).
  - **Auto-renew off:** reminders only; after expiry the store falls back to its Tallaby address (the custom domain check fails, so the storefront's existing fallback works).
- Webhook `domain.expiration` is only a cross-check.

### 4.5 Background jobs and webhooks

| Job | Where | Does |
|---|---|---|
| `/api/cron/domain-orders` every 2 min | dashboard | Moves `unknown` orders (same key within 1 h, then the order lookup), finishes `registered`/`connecting` orders, refreshes new domains until active, flags orders stuck over 1 h to Admin |
| `/api/cron/domain-renewals` daily | dashboard | 4.4 |
| `/api/webhooks/namecom` | dashboard | Checks the HMAC (`NAMECOM_WEBHOOK_KEY`, timestamp within 5 min, nonce once in a server-only table), then: contact verification status → bell to the seller ("confirm your email" / "confirmed"); registry rejection or compliance notice → Admin bell; credit balance change → Admin bell when below the floor; transfer-out status → update `registered_domains` |

Each job is limited to stay well under 20 requests/s and 3,000/hour. One `namecom.server.ts` client throttles every call (token bucket), reads `X-RateLimit-Reset`, and retries `429`/`503` with backoff **except** CreateDomain/renew, which follow 4.2/4.4.

## 5. Data (one additive migration, `NNNN_domain_purchases.sql`, next free number when built; `0204` today)

- **`registered_domains`** (server-only, RLS on, no policies): `id`, `seller_id` → sellers ON DELETE RESTRICT (a paid domain must not vanish with a deleted account; deleting such a seller first transfers or abandons the domain in Admin), `store_id` SET NULL, `domain` unique (lowercase, punycode), `registrar` (`'namecom'`), `registrar_order_id`, `registered_at`, `expires_at`, `auto_renew bool default true`, `renewal_price_cents int`, `locked bool`, `privacy bool`, `contact jsonb` (registrant snapshot, object CHECK), `contact_verified_at`, `status` (`active | expired | transferred_out | removed`), timestamps.
- **`domain_orders`** (server-only, RLS on, no policies): `id uuid` (= idempotency key), `seller_id`, `store_id`, `registered_domain_id` null, `kind` (`register | renew`), `domain`, `years`, `price_cents`, `cost_cents`, `total_paid_cents`, `registrar_order_id`, `status` (CHECK on the states in 4.2), `error_code`, `error_message`, `period_key` (renew: expires_at date), `attempts`, `next_attempt_at`, timestamps.
  - Partial unique index: one **open** register order per seller (`status in ('charged','registering','unknown','registered','connecting')`).
  - Unique `(registered_domain_id, period_key)` where `kind='renew'`.
- **`namecom_webhook_nonces`** (server-only): nonce primary key, `received_at`; a cron deletes rows older than 1 day.
- `platform_switches` row `domain_purchase` = **off**.
- Seller bell types (widened from the live check with the guarded DO-block of `0180`): `domain_live`, `domain_failed_refunded`, `domain_verify_email`, `domain_renewal_due`, `domain_renewed`, `domain_renewal_failed`, `domain_expired`. Admin bell types: `domain_order_stuck`, `registrar_credit_low`, `registrar_notice`.
- No change to `wallet_transactions` (`reference_type` has no CHECK). Add `domain`, `domain_refund`, `domain_renewal` to `STORE_WALLET_REFERENCE_TYPES`.
- Mirror everything in `schema.ts` and `relations.ts`. The code must treat missing tables as "domain buying not available yet". Apply on staging, then production with owner approval, before the deploy.

## 6. Security and rules

- **Tenant isolation (rule 5):** every action takes an explicit `storeId`, gets the seller from the session, and filters `domain_orders`/`registered_domains` by `seller_id` (and `store_id`). The order id from the client is only looked up together with the session seller. The price is never taken from the client: the server re-quotes it.
- **Money (rule 7):** integer cents in code, `minorToAmount` at the edge; every wallet write goes through `postStoreWalletEntry(Once)` with a unique claim; a refund only after a definite refusal or a confirmed "no order" from name.com.
- **Secrets (rule 10):** `NAMECOM_API_BASE`, `NAMECOM_USERNAME`, `NAMECOM_API_TOKEN`, `NAMECOM_WEBHOOK_KEY`, `NAMECOM_ADMIN_CONTACT_JSON` in the dashboard server env only (Coolify), documented in `.env.example` without values. Never logged. Errors are saved without the request headers.
- **Input:** domain normalised with the existing `normalizeDomain` + punycode (`node:url` `domainToASCII`), max 63 characters per label, TLD on the list. Contact zod-validated (country ISO-2, phone E.164); the email must be a real inbox the seller controls (prefill the account email).
- **Abuse:** at most 3 searches/10 s and 30/hour per seller (cached results 5 min per keyword); 1 open order per seller; 3 domains per seller per 30 days.
- **Brand and trademark:** names containing "tallaby"/"طلبي" are refused; if the API asks for trademark `claims`, v1 refuses the name ("pick another name").

## 7. Admin

Admin › Domains gets a **Bought domains** tab: orders with status, cost, price, margin, error; a **Retry connect** button; **Refund** (an `adjustment` with the claim `domain_refund:<order>`, admin-only, audited in `admin_audit_log`); our name.com credit with a low-credit warning.

## 8. Tasks (ROADMAP.md F-133)

| Task | What | Depends on |
|---|---|---|
| **F-133a** | Owner decisions (§3), read the Reseller Agreement, create the name.com account (company username, API access on, sandbox token), fund the credit, check `.eg` and the TLD list prices, decide the margin | owner |
| **F-133b** | `packages/lib/src/domains/namecom.server.ts`: typed client (v1, JSON header, throttle, errors mapped to `unavailable / price_changed / no_credit / rate_limited / maintenance / unknown`), unit tests with recorded sandbox replies | a |
| **F-133c** | The migration (§5) + `schema.ts`/`relations.ts` + switch + bell types + `notifications.lib.ts` texts (ar/en) | a |
| **F-133d** | `domain-pricing.lib.ts` (cost → price, TLD list) + `domain-orders.server.ts` state machine (4.2) + refund; integration tests with a fake client: success, refusal → refund, timeout → no refund, double-click → one charge, too little balance → nothing | b, c |
| **F-133e** | Shared connect helper moved out of `addCustomDomain` (same behaviour, its tests stay green) + `connectPurchasedDomain` (4.3) writing DNS for Vercel and Cloudflare | d |
| **F-133f** | Dashboard UI: Buy card, search, checkout dialog, progress card, owned-domain state; ar/en strings; mobile first | d |
| **F-133g** | Crons `domain-orders` and `domain-renewals` + webhook route + webhook subscription script `packages/db/scripts/namecom-subscribe.mjs` | d, e |
| **F-133h** | Admin tab (§7) | d |
| **F-133i** | Docs: rewrite `start/custom-domain.md` (ar/en), new page `start/buy-domain.md` (buying, renewal, owner email, leaving with an auth code, no refunds after registration), `docs-links.ts`; terms of service lines; update F-78's card text | f |
| **F-133j** | Sandbox E2E on staging (buy, connect on Vercel and Cloudflare, timeout replay, refund, renewal with a short-expiry test domain), then production: migration with owner approval, switch on for the owner's own store first, one real `.com` bought and live, then all sellers | all |

`pnpm lint`, `pnpm typecheck`, `pnpm test` after each task (rule 15); manual E2E recorded in `PLAN.md` §23.

## 9. Risks

| Risk | Mitigation |
|---|---|
| Charged but name.com never registered | Charge first, but refund only on a definite answer; the idempotency key and the order lookup decide unclear cases; stuck orders alert Admin within 1 h |
| Registered twice | One idempotency key per order (= row id), a partial unique index on open orders, renew guarded by the period claim and an expiry check |
| Our name.com credit runs out | Balance check before charging, a low-credit webhook and bell, a buffer; the seller is never charged for an order we can't place |
| Seller ignores the ICANN email, domain goes dark on day 16 | A bell and email on day 0, 3, 7 and 12 (from the verification webhook or `GET /contacts/unverified`), a banner on the Domain page |
| Renewal price jumps | Show the renewal price at checkout; refresh it 30 days before; leave out TLDs whose renewal price changes a lot |
| Exchange rate | None: the wallet and name.com are both USD |
| One domain per seller | v1 limit; F-87k (one domain per store) lifts it later, and `domain_orders.store_id` is already there |
| Rate limits shared by all sellers | One throttled client, cached search, cron limits per run |

## 10. Out of scope (v1)

Transfers in from other registrars, premium domains, multi-year, `.eg`, email hosting/forwarding, DNS editor for sellers (we write only our records; MX added by the seller elsewhere is kept — a small "Add a record" form can come later), buying for a non-primary store.
