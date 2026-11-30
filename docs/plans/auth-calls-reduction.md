# Cut Supabase Auth calls (owner request, 2026-11-30)

Status: **planned**, not started. Owner approved planning on 2026-11-30 after the
production outage below.

## 1. Why

On 2026-11-30 the Supabase database machine froze twice (about 00:35–00:55 UTC,
then 01:39–02:02 UTC) and every dashboard page kept loading. Findings:

- The project ran on the **Nano** compute: 426 MB of memory. Seven minutes after
  a clean restart it had 146 MB free and 585 MB of its 1 GB swap in use. When
  swap filled, the machine stopped answering (no Postgres error, the log just
  stopped). The owner upgraded to **Small** (1.8 GB) the same night; after it,
  1.1 GB was free and swap unused.
- That one machine runs Postgres, Auth, Storage, Realtime and PostgREST. The
  largest load on it is **Auth**: `GET /auth/v1/user` from our servers was about
  95% of all Supabase API traffic (59,035 calls in 6 hours).
- Auth traffic follows product adding. Normal hours: 1,000–2,000 calls an
  hour. On 2026-11-29 21:00 – 2026-11-30 01:00 UTC two sellers added 36–69
  products an hour and Auth calls rose to 4,000–16,000 an hour.
- The project still signs sessions with the legacy shared secret
  (`/auth/v1/.well-known/jwks.json` returns `{"keys":[]}`), so even the
  dashboard proxy's `getClaims()` goes to the Auth server.
- Restarting all five apps at once (a change under `packages/` rebuilds every
  image) adds a reconnect spike on top.

Fetching product links (Add by link) ran on our own dashboard server, not on
Supabase; it froze the dashboard server and was turned off the same night
(`PRODUCT_URL_IMPORT_ENABLED`).

## 2. Where the Auth calls come from

| App | Per request today |
|---|---|
| dashboard | proxy `getClaims()` (a network call while the key is symmetric) + render `getUser()` through `lib/auth/session.server.ts` (React `cache()`, once per request). Every server action is its own request, so it pays both again. |
| ecommerce (storefronts) | proxy `supabase/middleware.ts` `getUser()` on every page + render `getAuthUser()` (`lib/auth/current-user.ts`) + about 10 direct calls in `profile.server.ts`. |
| marketing, admin, shipping | proxy/middleware `getUser()` on every matched request. |

Saving one product from the bulk screen runs about 5 server actions
(`createProduct`, `ensureTaxonomyItem`, `setProductSellerTaxonomy`,
`saveProductSocialProof`, `setProductPublished`), so about 10 Auth calls. That
does not explain all of the 150–400 calls per product seen; step 1 measures the
rest before we guess.

## 3. Steps

**Step 0 (owner, in Supabase, no code).** Auth › JWT Keys: migrate to
asymmetric signing keys (create the ECC P-256 key as standby, then rotate it in).
Existing sessions keep working because the legacy secret stays as a
"previously used" key. **Never revoke the legacy secret**: the anon and
service-role keys are signed with it. After this, `getClaims()` checks a session
locally against the cached JWKS with no Auth call. The dashboard proxy gains this
on the same day without a deploy.

**Step 1 (measure, tiny).** Give each app's Supabase server client a
`global.headers["x-client-info"] = "tallaby-<app>"` so Supabase's edge logs show
which app makes each call (today they all come from one server address). Run a
bulk save of 10 products on staging and count the calls per product.

**Step 2 (dashboard).** `getAuthResult()` in `lib/auth/session.server.ts` reads
the identity from `getClaims()` (verified signature and expiry), still once per
request. `getUser()` stays only where a revoked session must be refused at once:
password, email and account changes, sign-up completion, wallet top-ups and
payouts, OAuth consent. `requireSeller()` keeps every ownership check
(rule 5); only the source of the user id changes.

**Step 3 (storefronts and the other apps).** The proxies in ecommerce,
marketing, admin and shipping move from `getUser()` to `getClaims()`. It still
refreshes an expiring session (through `getSession()`), which is what the
"do not remove getUser" comment protects. `getAuthUser()` in ecommerce and the
repeated calls in `profile.server.ts` share one per-request result.

**Step 4 (fields audit).** Claims carry `sub`, `email`, `phone`, `role`,
`app_metadata`, `user_metadata`, `aal`, `session_id` and `is_anonymous`. They do
not carry `identities`, `created_at`, `last_sign_in_at` or `email_confirmed_at`.
List every caller that reads a field claims don't have, and keep `getUser()`
there or read the field from our `users` table.

**Step 5 (the bulk save).** With the numbers from step 1, cut the per-product
round trips. For example, one server action that creates the product with its
taxonomy, social proof and status in one request.

**Step 6 (deploys).** Stagger the five image workflows' Coolify redeploys (for
example, dashboard first, others a minute apart), and set a memory limit on each
Coolify app so one app can't starve the others.

## 4. Rules that apply

Rule 3 (keep behaviour: nobody is signed out, no new redirects), rule 5 (tenant
checks unchanged, never trust client ids), rule 10 (no secrets in logs; the JWKS
is public), rule 15 (lint, typecheck, test after each step), rule 21 (one brief
and one reviewed commit per step, no push until the owner says so).

## 5. Done when

- `/auth/v1/user` calls per hour drop by at least 80% at the same traffic
  (measured from Supabase edge logs, logged in `PLAN.md` §23).
- Signing in, signing out, session refresh, the dashboard proxy redirects, the
  storefront account pages and checkout work as before (manual checks in
  `PLAN.md` §23).
- Rollback is a revert of the code steps; step 0 is undone by rotating back to
  the legacy secret.
