# Tallaby Souq: release readiness — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Controller reviews each task (CLAUDE.md rule 21).

**Owner, 2026-12-02:** "make everything ready, just on deploy, and take the final deployment approval." Everything below is built, reviewed and committed on `main`; nothing is pushed, deployed or applied to production until the owner approves the deploy checklist (R7).

**Spec:** `docs/plans/souq-marketplace.md`; audit `docs/plans/souq-seo-perf-audit.md`; QA `docs/plans/souq-qa-2026-12-02.md`.

## Rulings (the owner delegated these; recorded so they can be reversed)
- Phone speed: build a Souq-only stylesheet; fix the shared `radix-ui` whole-package import in `packages/ui` (same behaviour, smaller bundle for every app); **Google Analytics off on Souq** (Souq has no consent banner; stores and tallaby.com unchanged). Cost if wrong: GA can be re-enabled later with a banner.
- Home share image: generated in code with `next/og` (brand teal, «سوق طلبي» wordmark, tagline), no external design file.
- Page 2+ of listings stays indexable (B1), so every store stays reachable.
- Migration numbering: `0193` (reserve souq/souk, written), `0195` (Souq exclusions, new). Both additive; staging then production with owner approval, before the code that needs them — the code tolerates `0195`'s absence.

## Tasks
- **R1 Speed.** Souq-only CSS (scoped, generated from the Souq sources, no change to other apps' CSS); `packages/ui` direction component imports only `@radix-ui/react-direction` (or the subpath the package exposes); GA4 not rendered on the Souq host. Measure Lighthouse mobile before/after on home, category, product, `/stores`; target home transfer ≤ 2 MB and LCP as low as it goes.
- **R2 Share image.** `opengraph-image` for Souq home (and default for pages without a product/store image), ar and en, 1200×630, via `next/og` with the Arabic font; wired into B3's metadata.
- **R3 Cart handoff (F-118e).** Spec §7: HMAC-signed short-lived token (server secret env, never `NEXT_PUBLIC_`), `/souq/add` GET route on store hosts (subdomain + custom domain), store-from-host check, product-belongs-to-store check, reuse `addToCart` logic, 303 to `/cart` or checkout (Buy now), fallback to the product page with a message, `ref=souq` + UTM captured, `noindex`, no cache, per-IP rate limit; Souq buy buttons and card add buttons point at it (variant + quantity). Tests: forged, expired, wrong store, other seller's product, out of stock, needs customer input, offline store. New env var documented for deploy.
- **R4 Seller control (F-118f) + migration 0195.** `souq_product_exclusions` (seller_id, store_id, product_id, hidden_by `seller|admin`, created_at; unique (store_id, product_id); RLS on, no policies) and `souq_store_exclusions` (store_id PK, reason, hidden_by admin, created_at; RLS on, no policies); idempotent SQL; schema.ts/relations.ts mirrored. Dashboard Store settings › Tallaby Souq page: explanation, eligibility state, product list with per-product switch, search, select-all, bulk on/off; server actions take explicit `storeId`, check ownership (rule 5), revalidate `souq:catalog`. Catalog SQL reads both tables when present (missing table = nothing hidden).
- **R5 Admin (F-118h).** Admin: hide/unhide a product or a whole store from Souq (writes `hidden_by = 'admin'`; the seller can't undo an admin hide); dashboard orders and reports show "From Tallaby Souq" for orders whose metadata carries `utm_source=tallaby_souq` (read-only, no order-source enum change).
- **R6 QA.** Re-run the C7 pass on changed pages, the handoff end-to-end on a store subdomain locally (a real add-to-cart on a test store only if one exists; otherwise the route's tests plus a dry walk to the redirect), full test suites.
- **R7 Deploy checklist (owner approval).** Ordered: env vars, apply `0193` and `0195` on staging, verify, production with approval, push and deploy, DNS/Coolify host for `souq.tallaby.com` (and `souk`), smoke tests, then the owner decides when to insert the `souq_indexable` row and add Search Console.
