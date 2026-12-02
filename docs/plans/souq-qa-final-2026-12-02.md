# Tallaby Souq — final QA (R6, F-118i), 2026-12-02

Build: `pnpm --filter ecommerce build` (exit 0) at `68b8ef7a` plus the working tree (other sessions' uncommitted edits included), `next start -p 3000` (port 3000 = the build-time root domain `localhost:3000`, so `storeUrl()` sends the handoff to a working `<subdomain>.localhost:3000` host), production DB via `apps/ecommerce/.env`, a throwaway `SOUQ_HANDOFF_SECRET` generated in the server's shell only (never written to a file). `souq_indexable` off. Browser: Playwright (Chromium). Canonical/OG origins print `http://souq.localhost:3000` (local root domain); production prints the Souq origin.

Screenshots: `C:/Users/elsha/AppData/Local/Temp/claude/195bad27fa37ee76/d1120a6b-46fa-4f1c-87ba-01f032cb867a/scratchpad/souq-shots/r6-<page>-<ar|en>-<390|1440>.png` (full page), `r6-handoff-*.png`, `r6-tallabycom-home-*.png`, `r6-storefront-*.png`, `r6-root-404-1440.png`. C7 shots for comparison: `qa-*.png` in the same folder.

## 1. Page × width × locale (C7 re-run)

Per load: status, sideways scroll (`scrollWidth` vs `clientWidth`), off-viewport elements, broken images after a scroll-through, clipped text, `<html dir/lang>`, one `<h1>`, applied stylesheets, body font, console errors, `og:image`, and every `/go` link (`target=_blank`, `rel="nofollow noopener"`).

| Page (URL) | ar 390 / 1440 | en 390 / 1440 |
|---|---|---|
| Home `/` | pass (rtl) | pass (ltr) |
| Department `/c/electronics` | pass | pass |
| Sub-category `/c/smart-watches` | pass | pass |
| Deals `/deals` | pass | pass |
| Search `/search?q=سماعة` | pass | pass |
| Search, no results `?q=zzzzqqq` | pass | pass |
| Store with banner `/s/faster` | pass | pass |
| Store without banner `/s/sherbo` | pass (decorative initial clipped on purpose, as C7) | pass |
| Store `/s/tallabya` (Tallaby's own store) | pass | pass |
| Stores index `/stores` | pass | pass |
| Product with variants `/p/yjo/graphic-print-zip-up-hoodie` | pass | pass |
| 404 product `/p/yjo/nope` | real 404, Souq not-found page, styled | pass |

48 loads: 0 sideways scroll, 0 off-viewport elements, 0 broken images, one `<h1>` each, `dir`/`lang` right, no console error except the 404 document's own "404" line. Every `/go` link (84 on home, 24 per listing, 8 on the product page) is new tab with `nofollow noopener`.

**Souq stylesheet after R1:** every Souq page loads exactly two stylesheets (fonts + the Souq-only `souq.css` bundle), no shared `globals.css`. Side-by-side with the C7 shots (home ar 390, product en 1440, category ar 1440, store ar 390, 404 ar 1440): same layout, colours, fonts, header, chips, cards, buy box, footer; differences are live data only (counts, a rotated department, rail products). No unstyled component found.

## 2. robots, canonical, hreflang, og:image, cache (curl, second pass)

| URL | Status | x-nextjs-cache | robots | canonical | hreflang | og:image |
|---|---|---|---|---|---|---|
| `/`, `/en` | 200 | HIT | noindex, follow | self | ar/en/x-default | `/og-image`, `/en/og-image` (new, R2) |
| `/c/electronics` (+ `/en`), `/c/smart-watches` | 200 | HIT | noindex, follow | self | ar/en/x-default | product share image |
| `/c/wearable-technology` | 308 → `/c/smart-watches` | HIT | — | — | — | — |
| `/deals`, `/en/deals` | 200 | HIT | noindex, follow | self | ar/en/x-default | product share image |
| `/search?q=…` | 200 | dynamic | noindex, follow | none | none | default card |
| `/s/faster`, `/s/sherbo`, `/s/tallabya`, `/en/s/faster` | 200 | HIT | noindex, follow | self | ar/en/x-default | banner/cover |
| `/stores`, `/en/stores` | 200 | HIT | noindex, follow | self | ar/en/x-default | banner |
| `/p/yjo/graphic-print-zip-up-hoodie` (+ `/en`) | 200 | HIT | noindex, follow | the store's canonical | none | product image |
| `/p/yjo/nope`, `/c/nope`, `/s/nope` | 404 | HIT | noindex | — | — | default card |
| `/go` (no params) | 303 → `/` | no-store | `X-Robots-Tag: noindex, nofollow` | — | — | — |
| Souq host `/souq/add` | 404 | no-store | noindex | — | — | — |

Every `og:image` is absolute. Loaded: `/og-image` and `/en/og-image` 200 `image/png` 1200×630 (`x-nextjs-cache: HIT`, `max-age=86400, s-maxage=604800`), a category `/api/share-image/…` 200 `image/jpeg`, a store `/_next/image?…&w=1200` 200 `image/png`, the product share image 200 `image/jpeg`. The home share card renders correctly in both languages (Arabic shaping right; see follow-up 4).

## 3. Cart handoff end to end (real browser)

Store used: `tallabya` («Tallaby», owner account `seller@tallaby.com`, Tallaby's own store; there is no store with subdomain `tallaby`). It is listed on Souq. No order was placed.

| # | From | Click | Chain | Result |
|---|---|---|---|---|
| 1 | Souq store page card `/s/tallabya`, ar 1440 | round quick-add on «كوب حراري استانلس…» (`/go?s=tallabya&p=…&q=1`, `target=_blank`, `nofollow noopener`, aria-label «أضف إلى السلة: …») | new tab → `/go` 303 → `tallabya.localhost:3000/souq/add?t=…` 303 → `/cart?ref=souq&utm_source=tallaby_souq&utm_medium=marketplace` | cart shows the item, default variant «Blue (Cat)», qty 1, 400 EGP |
| 2 | Souq product page `/p/tallabya/shnth-sfr-…`, ar 1440 | picked variant «بينك», quantity + to 2, «أضف للسلة ↗» (`…&v=61d5caaf…&q=2`) | new tab → same chain → `/cart?ref=souq&…` | cart now has the bag «Pink» ×2 (600 EGP) + the cup; subtotal 1,000 EGP |
| 3 | Same product, **en** page, 390 | «Buy now ↗» (`/en/go?…&v=a352f974…&q=1&buy=1`) | new tab → `/en/go` 303 → `/souq/add` 303 → `/en/cart/checkout?ref=souq&utm_source=tallaby_souq&utm_medium=marketplace` | checkout form with 4 items (English prefix kept because the store default is ar) |

After step 1 the store host has `guest_uid` and the F-26a first-touch cookie `tallaby_utm` = `{"source":"tallaby_souq","medium":"marketplace","landingPath":"/cart","referrerHost":"souq.localhost",…}`, so a Buy now order would carry the attribution. The cart page's `document.referrer` is the Souq origin only (never the `/souq/add?t=` URL).

**Carts written in production (store `tallabya`, `ed51e27c-dff9-4f0e-9abb-e3c4fc02d6ab`), to clean up:**
- `ffc81b7a-9b6f-481b-b1b3-554c3c8f1a1f` (guest user `43aff545-91fb-4cd6-b16b-6e45be9f4e10`, 3 items: the browser run).
- `02ef7241-1d59-4bb6-ba9d-e6932b6a2b02` (guest user `b53ae2fb-b521-4aef-8f18-5102a2d96f01`, 1 item: a curl call that spent a valid token by mistake, see §4).

Both guest users have a `users` row (no `auth.users` row). Nothing was deleted.

## 4. Forged / expired tokens (curl, no follow, no cookies)

Souq `/go`:

| Case | Response |
|---|---|
| `Sec-Fetch-Site: cross-site` | 303 → Souq product page, nothing signed |
| `Purpose: prefetch` | 204 |
| Unknown product | 303 → `/p/tallabya/nope` (the Souq 404) |
| Variant not the product's | 303 → Souq product page |
| `Sec-Fetch-Site: same-origin` | 303 → `http://tallabya.localhost:3000/souq/add?t=<token>`, `private, no-store`, `X-Robots-Tag: noindex, nofollow` |

Store `/souq/add` (store `tallabya`; a valid token taken from `/go`):

| Case | Response | Cart write |
|---|---|---|
| Body changed (q=9), original MAC | 303 → `/?ref=souq&utm_source=tallaby_souq&utm_medium=marketplace` | none |
| MAC from another key | 303 → store home + attribution | none |
| Body with past expiry, original MAC | 303 → store home + attribution | none |
| Garbage `t=abc` / no `t` | 303 → store home + attribution | none |
| Valid token on another store's host (`yjo.localhost`) | 303 → yjo home + attribution | none |
| Valid token, really expired (signed 03:30:16Z, replayed after 10 min) | 303 → store home + attribution, no `Set-Cookie` | none |
| Valid token on the Souq host / on tallaby.com | 404 | none |
| Valid token, right host (meant as the prefetch case, header left out) | 303 → `/cart?…` with `guest_uid` + `tallaby_utm` | yes: cart `02ef7241…` |

Total carts were 381 before the forged calls and 382 after (the one valid spend). The three carts created later (03:31–03:40Z) belong to other stores (`dokkan`, `decoration-amazing`): live traffic, not this test. Note: refusals go to the **store home**, not the product page — by design in R3 (the product can't be named from an untrusted token); only a valid token whose add fails goes to the store's product page (covered by `souq-cart-handoff.server.test.ts`).

## 5. tallaby.com and storefronts after R1

| Page | Stylesheets | Preload | Result |
|---|---|---|---|
| tallaby.com `/` (390, 1440) | fonts + marketing CSS | root `not-found.css` | 200, looks as before (hero, nav, chips), no console error, no sideways scroll |
| Storefront `yjo.localhost/` (390) | fonts + shared + store CSS (4) | root `not-found.css` | 200, styled as before |
| Storefront product `yjo…/ar/products/graphic-print-zip-up-hoodie` (1440) | same 4 | same | 200; only console lines are the Meta pixel's report-only CSP notes (pre-existing) |
| Root 404 `localhost/blog/zz-nope` | fonts + `not-found.css` | — | 404, styled (heading, two buttons), same as R1's after shot |

## 6. Fixes in this pass

None. Nothing found that is a small, clear Souq-only defect.

## 7. Follow-ups

1. **One-off hang of an ISR first render**: on the first server start, the very first request for `/en/s/faster` (and its cached twin `?utm_source=x`) never answered (0 bytes after 90 s) while every other URL and the dynamic `?page=2`/`?sort=` versions answered, and the DB had no running query. After a restart it rendered in 0.5 s and a full replay of the same URL list did not reproduce it. Server log: one `TimeoutNegativeWarning` (no stack). Not reproduced, so not fixed; worth watching on production (a stuck ISR key stays stuck until the instance restarts).
2. **`Referrer-Policy: no-referrer` on `/souq/add` is overridden** by the baseline `strict-origin-when-cross-origin` from `next.config.mjs` headers (the response carries the baseline value). No leak: the next hop's referrer is the Souq page, not the token URL (checked: `document.referrer` = Souq origin). If the intent is to hide Souq from the store too, add `/souq/add` and `/:locale(ar|en)/souq/add` to the `no-referrer` rule like `/d/:token` (shared config, not changed here).
3. **Tokens are replayable for 10 minutes** (R3 concern 2): confirmed — one valid token adds again on each use. Low impact (the replayer's own cart only).
4. **Arabic share card word gaps**: `/og-image` (ar) has wide gaps between some words of «تسوّق من متاجر مصرية في مكان واحد» (Satori's Arabic word spacing). Cosmetic.
5. **Quick-add from a card adds the default variant of a product with variants** (cup «Blue (Cat)») without the shopper seeing the choice; intended per R3/spec §7, owner glance.
6. Server log during the browser run: `The destination stream closed early` and `MaxListenersExceededWarning` on Gzip, from tabs closed mid-stream by the test; not seen on curl loads.
7. Still open from earlier passes (`docs/plans/souq-qa-2026-12-02.md` §6): mobile LCP and page weight, store-page category circles, dark mode, seller categorisation, Rich Results Test and production origin check, sticky header collapse, deals default sort, `ref=souq` capture.

## 8. Checks

- `pnpm --filter ecommerce build`: exit 0.
- `pnpm --filter ecommerce test`: 130 files / 1,239 passed (5 files / 30 skipped, DB).
- `pnpm --filter @workspace/lib test souq`: 9 files / 92 passed (18 skipped, DB).
- `tsc --noEmit` (ecommerce): only the 16 old `profile.chunks.tsx` errors.
- `eslint components/souq lib/souq app/[locale]/(souq) …/storefront/[subdomain]/souq`: 0 problems.
- Server on port 3000 stopped and confirmed gone (both runs).

## 9. Release readiness

**Yes, for the deploy (R7)**, with the env and migration steps in R7: every Souq page type passes at 390/1440 in both languages, the Souq-only stylesheet styles every component, robots/canonical/hreflang/og:image are right, the handoff works end to end from a card and from the product page (cart and checkout, attribution kept in the URL and the first-touch cookie), every forged, tampered, wrong-store and expired token is refused without a cart write, and tallaby.com and storefronts look and load as before. Conditions: `SOUQ_HANDOFF_SECRET` (≥ 32 chars, same value on every ecommerce deployment serving Souq and store hosts) must be set, or the buttons fall back to the store product page; clean up the two QA carts; watch follow-up 1 after the deploy. Turning `souq_indexable` on stays gated on the earlier pre-indexing list (mobile LCP/weight, Rich Results Test).
