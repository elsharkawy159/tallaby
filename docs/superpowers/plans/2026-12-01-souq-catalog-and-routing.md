# Tallaby Souq: catalog queries and host routing (F-118b, F-118c) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Serve `souq.tallaby.com` from `apps/ecommerce` (placeholder page, noindex) and build the server-side catalog layer every Souq page will read: who is listed, the listing with filters, sort, search, counts and the category tree.

**Architecture:** A new host branch at the top of `apps/ecommerce/proxy.ts` rewrites Souq requests to internal `/[locale]/souq-site/*` routes (404 on every other host), like the storefront branch. The catalog lives in `packages/lib/src/souq/`: pure, unit-tested libs (query parsing, Arabic search normalization, category tree) and one server module whose SQL encodes eligibility (plan §4), dedupe, filters and sort, cached with `@workspace/cache`.

**Tech Stack:** Next.js 16.3 (`proxy.ts`), next-intl, Drizzle on Postgres (Supabase), vitest, `@workspace/cache`.

**Spec:** `docs/plans/souq-marketplace.md` (§4, §5, §6, §6.1, §10; decisions D1–D11).

## Global Constraints

- Read `CLAUDE.md`, and `apps/ecommerce/AGENTS.md` plus `node_modules/next/dist/docs/` before Next.js code. `proxy.ts` replaces `middleware.ts`.
- Rule 3: no change to storefront, tallaby.com, `account.`/`preview.` host behaviour. Their existing tests must pass unchanged.
- Rule 5: Souq reads only public fields; never cost price, exact stock beyond in stock / not, seller contact or wallet amounts. The activation check returns a boolean in SQL; no balance leaves the database.
- Rule 8: cache only through `createCachedQuery`; tags from `packages/cache/src/tags.ts`. Never cache carts, orders or wallets. Souq listings span sellers (spec §10): TTL 300 s plus the `souq:catalog` tag.
- Rule 13: every UI string in both `apps/ecommerce/messages/ar.json` and `en.json`; Arabic default with no prefix, English under `/en`.
- Rule 14: file split `*.lib.ts` (pure), `*.server.ts` (DB), `*.types.ts`.
- Rule 16: `ROADMAP.md` has someone else's uncommitted edits. Do not stage or commit it. Log progress in `docs/plans/souq-marketplace.md` §14 (create the section) instead; the ROADMAP checklist is updated later.
- No migration in this plan. No new Postgres extension (`pg_trgm` is not installed on production; search uses normalized `LIKE`, see Task 2).
- Commit each task on `main`; never push.
- Checks per task: `pnpm --filter @workspace/lib test`, `pnpm --filter ecommerce test` (whichever the task touches), `pnpm typecheck`, `pnpm lint`.

## Review Focus

1. A product copied into two stores of one seller (catalog split, `product_store_split`) appears once; if the oldest store is unpublished, the copy from the next eligible store appears. Test in Task 3.
2. Activation parity: a seller with an active Pro plan and no top-up is listed; a Pro plan past both `plan_expires_at` and `plan_grace_until` with no top-up is not; a seller whose USD balance was once above zero is listed. Test in Task 3.
3. Junk query strings (`page=-1`, `page=99999`, `min=abc`, `min=500&max=100`, `sort=drop`, `rating=5`, 30 `store=` values) never throw and clamp to sane values. Test in Task 2.
4. Search input with Arabic letter variants (أ/إ/آ/ا, ة/ه, ى/ي, tashkeel, tatweel) matches the same products, and `%`, `_` and `\` match literally. Tests in Task 2 (normalizer, escaper) and Task 3 (SQL).
5. Host spoofing and casing: `SOUQ.tallaby.com:443` routes to Souq; `/souq-site/...` on tallaby.com, `account.`, `preview.` or a store host never renders Souq; `souk.tallaby.com/x?y=1` 308s to `https://souq.tallaby.com/x?y=1`. Tests in Task 1.

---

### Task 1: Souq host routing (F-118c)

**Files:**
- Modify: `packages/lib/src/storefront/platform-hosts.lib.ts` (+ its test `platform-hosts.lib.test.ts`)
- Create: `apps/ecommerce/lib/souq-routing.ts`, `apps/ecommerce/lib/souq-routing.test.ts`
- Modify: `apps/ecommerce/proxy.ts`
- Create: `apps/ecommerce/app/[locale]/(souq)/souq-site/layout.tsx`, `apps/ecommerce/app/[locale]/(souq)/souq-site/page.tsx`
- Modify: `apps/ecommerce/messages/ar.json`, `apps/ecommerce/messages/en.json` (namespace `souq`)

**Interfaces:**
- Produces (lib): `SOUQ_SUBDOMAIN = "souq"`, `SOUQ_ALIAS_SUBDOMAIN = "souk"`, `souqOrigin(): string` (no trailing slash, `http` on a local root like `accountOrigin`), `isSouqHost(host: string | null | undefined): boolean`, `isSouqAliasHost(host: string | null | undefined): boolean`.
- Produces (app): `SOUQ_SEGMENT = "souq-site"`, `SOUQ_ROBOTS = "noindex, nofollow"`, `isInternalSouqPath(pathname: string): boolean`, `routeSouqRequest(request: NextRequest): NextResponse`.

- [ ] **Step 1: Write failing tests**

`platform-hosts.lib.test.ts`: `isSouqHost("souq.tallaby.com")`, `isSouqHost("SOUQ.tallaby.com:443")` true; `isSouqHost("souq.evil.com")`, `isSouqHost("tallaby.com")`, `isSouqHost(null)` false; `isSouqAliasHost("souk.tallaby.com")` true; `souqOrigin()` equals `https://souq.tallaby.com` with the production root (mirror how the existing `accountOrigin` test sets the env).

`souq-routing.test.ts`, in the style of `platform-site-routing.test.ts` (same mocks, calls the real `proxy`):
- `souq.tallaby.com` `/` → rewrite to `/ar/souq-site`; `/c/fashion?sort=newest` → rewrite `/ar/souq-site/c/fashion?sort=newest`; `/en/c/fashion` → rewrite `/en/souq-site/c/fashion`.
- `/ar/c/fashion` → 308 to `/c/fashion` (Arabic has no prefix).
- Every Souq response has `X-Robots-Tag: noindex, nofollow` and no storefront CSP header.
- `souk.tallaby.com/x?y=1` → 308 `https://souq.tallaby.com/x?y=1`.
- `tallaby.com/souq-site`, `tallaby.com/en/souq-site/c/x` → 404.
- A store host (`ward.tallaby.com/souq-site`) does not rewrite to `/…/souq-site` (it stays under `/storefront/ward/…`).
- `storeHostForSubdomain` is never called for a Souq request.

- [ ] **Step 2: Run and see them fail**

Run: `pnpm --filter @workspace/lib test platform-hosts` and `pnpm --filter ecommerce test souq-routing`
Expected: FAIL (`isSouqHost` not exported; Souq host returns "store not found" rewrite).

- [ ] **Step 3: Implement the host helpers** in `platform-hosts.lib.ts`, reusing `isPlatformSubdomainHost` and `platformOrigin`. Update the file's header comment to name the third and fourth reserved hosts.

- [ ] **Step 4: Implement `souq-routing.ts`**

`isInternalSouqPath` matches `^/(?:(?:en|ar)/)?souq-site(?:/|$)` from `routing.locales` (same construction as `isInternalStorefrontPath`). `routeSouqRequest`: `/ar` or `/ar/...` → 308 to the path without `/ar` (keep the query); `/en` or `/en/...` → rewrite to `/en/souq-site<rest>`; anything else → rewrite to `/ar/souq-site<path>`. Build the rewrite URL fresh (as `routeStorefrontRequest` does), set `X-Robots-Tag: SOUQ_ROBOTS`. No `updateSession` (Souq has no sign-in, so pages stay cacheable). `/robots.txt` and `/sitemap.xml` fall through to the same rewrite for now (404 inside the group); F-118g replaces this and the hard-coded noindex with the `souq_indexable` switch.

- [ ] **Step 5: Wire `proxy.ts`**

At the very top of `proxy()`, before `platformSiteOf`: alias host → `NextResponse.redirect(`${souqOrigin()}${pathname}${search}`, 308)`; Souq host → `return routeSouqRequest(request)`. In `routeRequest`'s platform branch, 404 `isInternalSouqPath(pathname)` next to the `isInternalStorefrontPath` check. Nothing else in the proxy changes.

- [ ] **Step 6: Placeholder route**

`layout.tsx`: a bare layout for the group (no marketing or shop chrome, no session). `page.tsx`: a centered «سوق طلبي» / "Tallaby Souq" wordmark and one line from `souq.comingSoon`; `generateMetadata` returns `robots: { index: false, follow: false }`. Strings: `souq.brand` («سوق طلبي» / "Tallaby Souq"), `souq.comingSoon` («قريبًا: كل متاجر طلبي في مكان واحد» / "Coming soon: every Tallaby store in one place").

- [ ] **Step 7: Run tests and checks**

Run: `pnpm --filter @workspace/lib test platform-hosts`, `pnpm --filter ecommerce test` (whole suite: the existing routing tests must stay green), `pnpm typecheck`, `pnpm lint`.
Expected: all PASS. Then `pnpm --filter ecommerce dev` and open `http://souq.localhost:3000` and `/en`: the placeholder shows in both languages; `http://localhost:3000/souq-site` is 404.

- [ ] **Step 8: Commit**

```bash
git add packages/lib/src/storefront/platform-hosts.lib.ts packages/lib/src/storefront/platform-hosts.lib.test.ts apps/ecommerce/lib/souq-routing.ts apps/ecommerce/lib/souq-routing.test.ts apps/ecommerce/proxy.ts "apps/ecommerce/app/[locale]/(souq)" apps/ecommerce/messages/ar.json apps/ecommerce/messages/en.json docs/plans/souq-marketplace.md
git commit -m "feat(souq): serve souq.tallaby.com from the storefront app (F-118c)"
```
(Check `git diff --cached` first: `ar.json`/`en.json` may hold other people's edits; stage only if the diff is yours, else tell the reviewer.)

---

### Task 2: Pure Souq libs: query, search, category tree (F-118b, part 1)

**Files:**
- Create: `packages/lib/src/souq/souq.types.ts`
- Create: `packages/lib/src/souq/souq-query.lib.ts` + `souq-query.lib.test.ts`
- Create: `packages/lib/src/souq/souq-search.lib.ts` + `souq-search.lib.test.ts`
- Create: `packages/lib/src/souq/souq-categories.lib.ts` + `souq-categories.lib.test.ts`
- Create: `packages/lib/src/souq/index.ts` (re-exports the three libs and types; no server code)
- Modify: `packages/lib/package.json` exports: `"./souq"` → `src/souq/index.ts`, `"./souq/server"` → `src/souq/souq-catalog.server.ts` (file arrives in Task 3)

**Interfaces (Produces):**

```ts
// souq.types.ts
export type SouqSort = "relevance" | "newest" | "price_asc" | "price_desc" | "best_selling" | "top_rated";
export type SouqQuery = {
  q: string | null;            // trimmed, ≤ 64 chars, null when empty
  stores: string[];            // store subdomains, lowercased, ≤ 10, deduped
  priceMin: number | null;     // whole EGP ≥ 0
  priceMax: number | null;     // swapped with priceMin when smaller
  minRating: 3 | 4 | null;
  onSale: boolean;
  inStock: boolean;
  sort: SouqSort;              // default "relevance"
  page: number;                // 1 … SOUQ_MAX_PAGE
};
export type SouqTaxonomyRow = { id: string; parentId: string | null; slug: string; name: string | null; nameAr: string | null; imageUrl: string | null };
export type SouqCategoryNode = SouqTaxonomyRow & { directCount: number; totalCount: number; children: SouqCategoryNode[] };
```

```ts
// souq-query.lib.ts
export const SOUQ_MAX_PAGE = 100;
export function parseSouqQuery(params: URLSearchParams | Record<string, string | string[] | undefined>): SouqQuery;
export function souqQueryToSearchParams(query: SouqQuery): URLSearchParams; // omits defaults; keys in order q, store…, min, max, rating, sale, stock, sort, page
export function isIndexableSouqQuery(query: SouqQuery): boolean;          // true only for the default query
// URL keys: q, store (repeatable), min, max, rating (3|4), sale=1, stock=1, sort, page
```

```ts
// souq-search.lib.ts
export function normalizeArabicSearch(text: string): string; // lowercase; strip U+064B–U+065F, U+0670, U+0640; أ إ آ ٱ → ا; ة → ه; ى → ي; collapse whitespace; trim
export function souqSearchTerms(q: string | null): string[]; // normalized, split on spaces, drop terms < 2 chars, dedupe, first 6
export function escapeLikePattern(term: string): string;     // \ → \\, % → \%, _ → \_
```

```ts
// souq-categories.lib.ts
export const SOUQ_THIN_CATEGORY_MIN = 6;
export function buildSouqCategoryTree(rows: SouqTaxonomyRow[], directCounts: ReadonlyMap<string, number>): SouqCategoryNode[];
export function souqCategoryLinkTarget(node: SouqCategoryNode): SouqCategoryNode;
export function souqDescendantIds(node: SouqCategoryNode): string[];
export function findSouqCategory(roots: SouqCategoryNode[], slug: string): { node: SouqCategoryNode; path: SouqCategoryNode[] } | null;
export function isThinSouqCategory(node: SouqCategoryNode): boolean;
```

- [ ] **Step 1: Write failing tests**

`souq-query.lib.test.ts`:
- `parseSouqQuery(new URLSearchParams(""))` equals `{ q: null, stores: [], priceMin: null, priceMax: null, minRating: null, onSale: false, inStock: false, sort: "relevance", page: 1 }`.
- `page=-1` → 1; `page=99999` → 100; `page=2.7` → 2; `min=abc` → null; `min=500&max=100` → `priceMin 100, priceMax 500`; `sort=drop` → `"relevance"`; `rating=5` → null; `rating=4` → 4; `sale=1` → true, `sale=yes` → false.
- 30 `store=` values including `Ward`, `ward`, `bad name!` → `["ward", …]`, length ≤ 10, invalid subdomains dropped.
- `q` of 200 chars → 64 chars; `q="  "` → null.
- Round trip: `parseSouqQuery(souqQueryToSearchParams(x))` deep-equals `x` for a fully filled query; default query → empty params.
- `isIndexableSouqQuery(default)` true; with `page: 2`, `sort: "newest"`, `q: "x"` or `onSale: true` → false.

`souq-search.lib.test.ts`:
- `normalizeArabicSearch("أحذية")`, `("إحذية")`, `("احذيه")` → all `"احذيه"`; `("مَكْتَبَة")` → `"مكتبه"`; `("هـــدية")` → `"هديه"`; `("مستشفى")` → `"مستشفي"`; `(" Nike  AIR ")` → `"nike air"`.
- `souqSearchTerms("a تيشيرت تيشيرت قطن")` → `["تيشيرت", "قطن"]`; 10 words → 6 terms; `null` → `[]`.
- `escapeLikePattern("50%_off\\")` → `"50\\%\\_off\\\\"`.

`souq-categories.lib.test.ts` (fixture tree: Fashion → Women → Dresses; Fashion → Men (empty); Home → Kitchen; Toys (empty); a row whose parent id is missing; a two-row cycle):
- Only categories whose subtree has products are returned; Toys and Men are gone.
- `totalCount` of Fashion = its direct count + Women's + Dresses'.
- Children sorted by `totalCount` desc, then `nameAr`.
- `souqCategoryLinkTarget(Fashion)` with no direct products and one shown child → Dresses (follows Women too); with direct products → Fashion itself.
- `souqDescendantIds(Fashion)` contains Fashion, Women, Dresses.
- `findSouqCategory(roots, "dresses")` returns the node and path `[Fashion, Women, Dresses]`; an unknown slug → null.
- A row with a missing parent becomes a root; the cycle rows don't loop forever (they are dropped or become roots, never duplicated).
- `isThinSouqCategory` true at `totalCount` 5, false at 6.

- [ ] **Step 2: Run and see them fail**

Run: `pnpm --filter @workspace/lib test souq`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement the three libs** to the signatures above. Use zod or plain parsing in `parseSouqQuery` (zod is already a dependency); a `store` value is kept when `validateSubdomain(normalizeSubdomain(value))` from `packages/lib/src/storefront/index.ts` returns null (reuse them, don't copy a regex). Note the lib file must stay free of server imports, since `souq` (non-server) is imported by pages.

- [ ] **Step 4: Run tests and checks**

Run: `pnpm --filter @workspace/lib test souq`, `pnpm typecheck`, `pnpm lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/lib/src/souq packages/lib/package.json docs/plans/souq-marketplace.md
git commit -m "feat(souq): query parsing, Arabic search terms and category tree (F-118b)"
```

---

### Task 3: Souq catalog server queries (F-118b, part 2)

**Files:**
- Create: `packages/lib/src/souq/souq-sql.server.ts` (SQL fragments)
- Create: `packages/lib/src/souq/souq-catalog.server.ts` (public reads, cached)
- Create: `packages/lib/src/souq/souq-catalog.integration.test.ts` (skipped without `TEST_DATABASE_URL`, same pattern as `storefront/store-resolution.integration.test.ts`)
- Create: `packages/lib/src/souq/souq-sql.server.test.ts` (unit: renders SQL with Drizzle's dialect and checks key clauses, no DB)
- Modify: `packages/cache/src/tags.ts` (add `souqTags`)

**Interfaces:**
- Consumes: Task 2's types and libs (`souqSearchTerms`, `escapeLikePattern`, `buildSouqCategoryTree`).
- Produces:

```ts
// packages/cache/src/tags.ts
export const souqTags = { catalog: () => "souq:catalog" } as const;

// souq-catalog.server.ts
export const SOUQ_PAGE_SIZE = 24;
export type SouqScope = { categoryIds?: string[]; storeId?: string; dealsOnly?: boolean };
export type SouqProductCard = {
  id: string; storeId: string; storeName: string; storeSubdomain: string;
  slug: string; name: string;            // page locale, falling back to the other locale
  imageKey: string | null;               // first entry of products.images (string or {url})
  price: number; listPrice: number | null; discountPercent: number | null;
  rating: number | null; reviewCount: number; inStock: boolean; createdAt: string;
};
export type SouqListing = { items: SouqProductCard[]; total: number; page: number; pageCount: number };
export type SouqFacets = {
  categories: { id: string; count: number }[];
  stores: { subdomain: string; name: string; count: number }[];
  priceRange: { min: number; max: number } | null;
  onSaleCount: number; inStockCount: number; rating4Count: number; rating3Count: number;
};
export type SouqStore = { id: string; name: string; subdomain: string; logoUrl: string | null; bannerUrl: string | null; description: string | null; customDomain: string | null; productCount: number };

export function getSouqListing(query: SouqQuery, scope: SouqScope, locale: "ar" | "en"): Promise<SouqListing>;
export function getSouqFacets(query: SouqQuery, scope: SouqScope): Promise<SouqFacets>;
export function getSouqCategoryTree(): Promise<SouqCategoryNode[]>;
export function getSouqStores(): Promise<SouqStore[]>;
export function getSouqStoreBySubdomain(subdomain: string): Promise<SouqStore | null>;
```

**Rules the SQL encodes (from the spec; these are the decisions):**

- **Eligible store** (spec §4.1, D9): `stores.deleted_at IS NULL`, `stores.status = 'active'`, `stores.site_status = 'published'`, `COALESCE(stores.settings->>'currency', 'EGP') = 'EGP'`, and the seller is activated. An activated seller's stores are never billing-offline (`order-lock.lib.ts`), so no grace-window check is needed.
- **Activated seller**, `souqActivatedSellerSql(sellerId: AnyColumn): SQL` in `souq-sql.server.ts`, mirroring `loadActivationFacts` (`billing/order-lock.server.ts`) and `isProActive` (`billing/billing.lib.ts`) exactly: a `seller_wallet_top_ups` row with `status = 'succeeded'`; OR a `wallet_transactions` row with `type = 'top_up'`; OR `seller_wallet.balance > 0`; OR a `wallet_transactions` row with `currency = 'USD'` and `balance_after > 0`; OR `sellers.plan = 'pro'` and (`plan_expires_at` and `plan_grace_until` both null, or `GREATEST` of the non-null ones `> now()`). A comment on both sides names the other, so a change to one updates the other. `usd_live` is true on production since 2026-11-06, so the Souq query does not read it.
- **Listed product** (§4.3–4.4): `products.status = 'active'`, `deleted_at IS NULL`, `store_id` = the eligible store, `jsonb_typeof(images) = 'array' AND jsonb_array_length(images) > 0`, `category_id` set. Exclusions: `NOT EXISTS (… souq_product_exclusions …)` added **only** when `to_regclass('public.souq_product_exclusions')` is not null, read through `souqExclusionsReady(): Promise<boolean>` (cached 600 s, tag `souq:catalog`). Until migration 0195 exists, nothing is hidden.
- **Dedupe** (§4): group key `COALESCE(split.old_id, products.id)` from `product_store_split` (`entity = 'product'`, `new_id = products.id`); keep one row per group with `DISTINCT ON`, ordered by `stores.created_at ASC, products.id`.
- **Price**: `final` = first numeric of `price->>'final'`, `->>'current'`, `->>'base'`, else 0; `list` = `price->>'list'` when greater than `final`, else null. When `price->>'discountEndsAt'` is a past timestamp, the product is not on sale: `final := list`, `list := null` (my call: Souq must never show an expired sale). `discountPercent` = `round((list - final) / list * 100)` when `list` is not null.
- **In stock**: `track_stock = false` OR (no variants and `quantity > 0`) OR any `product_variants.stock > 0`. Out-of-stock rows stay listed and sort last under every sort (§4).
- **Search** (Task 2 terms): every term must match (`AND`) `souq_norm(title_ar || ' ' || title_en || ' ' || store name) LIKE '%term%' ESCAPE '\'`, where `souq_norm` is a SQL expression (`translate(lower(…), 'أإآٱةى', 'ااااهي')` plus `regexp_replace` stripping tashkeel and tatweel) built by `souqNormalizedSql(expr: SQL): SQL` and kept in step with `normalizeArabicSearch`. Titles come from `product_translations` (`locale = 'ar'` / `'en'`).
- **Filters**: `scope.categoryIds` (the caller passes `souqDescendantIds`), `scope.storeId`, `scope.dealsOnly` (= on sale), `query.stores` (subdomains), price range on `final`, `minRating` on `average_rating`, `onSale`, `inStock`.
- **Sort** (always in-stock first): `relevance` = sales in the last 30 days desc, then `average_rating` desc nulls last, then `created_at` desc; `newest` = `created_at` desc; `price_asc`/`price_desc` on `final`; `best_selling` = 30-day sales desc then newest; `top_rated` = `average_rating` desc nulls last, `review_count` desc. Every sort ends with `products.id` so pages are stable. 30-day sales: `count(DISTINCT order_items.order_id)` joined to `orders` with `orders.created_at > now() - interval '30 days'`, `orders.is_test = false`, `orders.status NOT IN ('cancelled', 'payment_processing')`, restricted to the listed ids (my call: aggregate inside the cached query; the volume is small; revisit if `EXPLAIN` on production says otherwise).
- **Facets**: computed over scope + `q` only, ignoring the store, price, rating, sale and stock filters, so a shopper can always widen a filter (my call).
- **Store page data**: `customDomain` is the active `seller_custom_domains` row's domain when there is one (the same lookup the storefront uses for canonicals; reuse it).
- **Caching**: every exported read goes through `createCachedQuery` with `ttl: 300`, `tags: [souqTags.catalog()]` (plus `categoryTags.taxonomy()` on the tree's taxonomy read), keys from the full `SouqQuery` + scope + locale. Return only the public fields above.

- [ ] **Step 1: Write failing tests**

`souq-sql.server.test.ts` (no DB; render with `PgDialect().sqlToQuery`):
- `souqActivatedSellerSql` output contains `seller_wallet_top_ups`, `'succeeded'`, `'top_up'`, `balance_after`, `plan_grace_until`.
- The listing SQL for a query with `q: "50%"` passes `%50\%%` as a bound parameter (never inlined) and contains `ESCAPE`.
- The listing SQL with `souqExclusionsReady` false does not mention `souq_product_exclusions`.

`souq-catalog.integration.test.ts` (skipped without `TEST_DATABASE_URL`; seeds rows in a transaction and rolls back; mock `createCachedQuery` to call through):
- Seller A (succeeded top-up, published EGP store, active product with image) → listed.
- Seller B: no top-up, never positive → not listed. Seller C: active Pro, no top-up → listed. Seller D: Pro expired and grace over → not listed. Seller E: no top-up, one USD `wallet_transactions` row with `balance_after > 0` → listed.
- Store with `settings.currency = 'USD'` → not listed; `site_status = 'unpublished'` → not listed.
- Product in Trash, `status = 'draft'`, or `images = '[]'` → not listed.
- Catalog split: product P1 (store S1, older) and copy P2 (store S2) in `product_store_split` → one card, from S1; with S1 unpublished → one card, from S2.
- Out-of-stock product appears last under `price_asc` even when cheapest.
- Search `"احذيه"` finds a product titled «أحذية رياضية»; `"%"` finds only a title containing `%`.
- Expired `discountEndsAt` → `listPrice` null, not in `dealsOnly`.
- `getSouqCategoryTree()` contains the listed product's category path and not an empty category.
- Parity: for sellers A–E, `souqActivatedSellerSql` agrees with `isActivatedByMoney` OR `isProActive` from `billing/`.

- [ ] **Step 2: Run and see them fail**

Run: `pnpm --filter @workspace/lib test souq` (with `TEST_DATABASE_URL` set to a staging copy for the integration file, if available)
Expected: FAIL (module not found).

- [ ] **Step 3: Add `souqTags`** to `packages/cache/src/tags.ts` with a one-line comment pointing at spec §10 (why this tag has no seller id).

- [ ] **Step 4: Implement `souq-sql.server.ts`**: `souqActivatedSellerSql`, `souqNormalizedSql`, `souqPriceSql` (returns `{ final: SQL; list: SQL }`), `souqInStockSql`, `souqListedProductsCte(opts: { exclusions: boolean })`.

- [ ] **Step 5: Implement `souq-catalog.server.ts`** to the interfaces and rules above. `getSouqCategoryTree` = direct counts per `category_id` over the listed set + taxonomy rows (`categories`), fed to `buildSouqCategoryTree`.

- [ ] **Step 6: Run tests and checks**

Run: `pnpm --filter @workspace/lib test souq`, `pnpm --filter @workspace/cache test`, `pnpm typecheck`, `pnpm lint`
Expected: PASS (integration file skipped when no `TEST_DATABASE_URL`; say so in the report).

- [ ] **Step 7: Measure on production data (read-only)**

Run the listing SQL for the default query and for a category scope with `EXPLAIN (ANALYZE, BUFFERS)` against production through the Supabase MCP `execute_sql` (read-only `SELECT` only). Record the timings and the listed product and store counts in `docs/plans/souq-marketplace.md` §14. Above 200 ms: report it; do not add indexes in this task (an index is a migration).

- [ ] **Step 8: Commit**

```bash
git add packages/lib/src/souq packages/cache/src/tags.ts docs/plans/souq-marketplace.md
git commit -m "feat(souq): catalog eligibility, listing, facets and category tree queries (F-118b)"
```

---

## Out of this plan (next plans)

Pages and design (F-118d), handoff (F-118e), seller page and migration 0195 (F-118f), SEO files and the `souq_indexable` switch (F-118g), Admin hide and order source (F-118h), revalidating `souq:catalog` from product, store, top-up and exclusion writes (with F-118d, when there is a page to refresh), QA (F-118i). Migration 0193 still needs staging, then production with owner approval, before Souq goes public.
