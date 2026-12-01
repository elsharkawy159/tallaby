# Tallaby Souq: pages and design (F-118d) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every Souq page a shopper sees (home, category, deals, search, store, product) in Arabic and English, on top of the catalog layer from F-118b, still noindex.

**Architecture:** Pages live under `apps/ecommerce/app/[locale]/(souq)/souq-site/` (reached only through `lib/souq-routing.ts`). They are server components that read `@workspace/lib/souq/server` and render Souq-only components in `apps/ecommerce/components/souq/`. Shoppers' filters live in the URL (`parseSouqQuery` / `souqQueryToSearchParams`); the only client components are the filter sheet, sort select, variant picker and quantity. Buy now / Add to cart link to the store's product page until F-118e swaps them for the signed handoff.

**Tech Stack:** Next.js 16.3 App Router (server components, `generateMetadata`), next-intl, Tailwind, `@workspace/ui` (shadcn), vitest.

**Spec:** `docs/plans/souq-marketplace.md` (§6, §6.1, §6.2 design sketch, §7 step 1, §9, D3, D10, D11). Earlier plan: `docs/superpowers/plans/2026-12-01-souq-catalog-and-routing.md` (its interfaces are the inputs here).

## Global Constraints

- Read `CLAUDE.md`, `apps/ecommerce/AGENTS.md` and `node_modules/next/dist/docs/` before Next.js code.
- Design per spec §6.2: mobile first, Arabic RTL first, white surfaces, the brand `--primary` (`#145163`) as the one accent for prices and buttons, product photos on a light square stage (`aspect-square`, `object-contain`, light grey background). Use `@workspace/ui` components (button, sheet, select, breadcrumb, pagination, badge, skeleton); no new UI library.
- Every string in both `apps/ecommerce/messages/ar.json` and `en.json` under `souq.*`. Arabic copy: plain Egyptian-friendly Modern Standard, the brand is «سوق طلبي»; never the word "Shopify"; "Drag & Drop" rule does not apply here. Load the `content-writer` skill for copy.
- Links between Souq pages are public paths (`/c/<slug>`, `/en/c/<slug>`), never `/souq-site/...`.
- Every Souq page's metadata: `robots: { index: false, follow: false }` for now (F-118g turns indexing on with the switch). Product pages also set `alternates.canonical` to the store's product URL (D3) now.
- Public fields only (rule 5): never pass `sellerId` to a client component or into HTML.
- No migration. Do not touch the store's own pages or components; reuse store components only where they need no store context (read them first; if one needs the store provider or cart actions, write a Souq version instead).
- Rule 16: `ROADMAP.md` has others' edits; don't stage it. Another session commits in this worktree: stage by explicit path and commit in the same command, and check `git diff --cached --stat` first.
- Checks per task: `pnpm --filter ecommerce test`, `pnpm --filter @workspace/lib test souq`, `pnpm --filter ecommerce typecheck` (16 errors in `profile.chunks.tsx` are older and not yours; no new ones), `pnpm --filter ecommerce lint`.
- Log each task in `docs/plans/souq-marketplace.md` §14.

## Review Focus

1. A category slug that exists in the taxonomy but has no listed products (or an unknown slug, or a store subdomain that isn't eligible) → 404, not an empty page. Tests in Tasks 3 and 4.
2. A product of a store that is not eligible, excluded, in Trash or a non-kept split copy, reached by a guessed `/p/<store>/<slug>` → 404. Test in Task 4.
3. `?page=` past the last page → the last page's links still render and the grid shows an empty-state message, not a crash. Test in Task 2 (pagination lib) and Task 3.
4. A product with no English title viewed under `/en` shows the Arabic title (and the reverse). Covered by the catalog's fallback; Task 2's card test pins it.
5. Very long product and store names and missing images don't break the grid (2-line clamp, fallback image). Task 2 card test.

---

### Task 1: Souq shell, links and messages

**Files:**
- Create: `apps/ecommerce/lib/souq/souq-links.lib.ts` + `souq-links.lib.test.ts`
- Create: `apps/ecommerce/components/souq/souq-header.tsx`, `souq-department-bar.tsx`, `souq-footer.tsx`, `souq-search-form.tsx`
- Modify: `apps/ecommerce/app/[locale]/(souq)/souq-site/layout.tsx` (header, department bar, footer, `<html dir>` comes from the root layout; check it)
- Modify: `apps/ecommerce/messages/ar.json`, `en.json` (`souq.*`)

**Interfaces (Produces):**

```ts
// souq-links.lib.ts (pure, client-safe)
export type SouqLocale = "ar" | "en";
export function souqHref(locale: SouqLocale, path: string, params?: URLSearchParams): string; // "/c/x" | "/en/c/x", "?..." only when params non-empty; path "/" → "/" or "/en"
export function souqCategoryHref(locale: SouqLocale, slug: string): string;            // /c/<slug>
export function souqStoreHref(locale: SouqLocale, subdomain: string): string;          // /s/<subdomain>
export function souqProductHref(locale: SouqLocale, subdomain: string, slug: string): string; // /p/<subdomain>/<slug>, slug URI-encoded
export function storeProductUrl(store: { subdomain: string; customDomain: string | null; defaultLocale: string }, slug: string, locale: SouqLocale): string;
// = storeUrl(subdomain, customDomain) + storeLocalePath(locale, `/products/${encodeURIComponent(slug)}`, defaultLocale) (from @workspace/lib/storefront)
export function souqImageUrl(imageKey: string | null): string; // the same public URL + fallback the store cards use (resolvePrimaryImage in apps/ecommerce/lib/utils.ts)
export const SELL_ON_TALLABY_URL: string; // the dashboard sign-up URL the marketing site already uses (find its constant; don't hard-code a new one)
```

- [ ] **Step 1: Write failing tests** (`souq-links.lib.test.ts`): `souqHref("ar","/c/x")` → `/c/x`; `souqHref("en","/c/x")` → `/en/c/x`; `souqHref("en","/")` → `/en`; `souqHref("ar","/")` → `/`; with `new URLSearchParams("sort=newest")` → `/c/x?sort=newest`; with empty params → no `?`. `souqProductHref("ar","ward","فستان-أحمر")` encodes the slug. `storeProductUrl({subdomain:"ward",customDomain:null,defaultLocale:"ar"},"x","ar")` → `https://ward.tallaby.com/products/x` with the production root; with `customDomain:"ward.com"` → `https://ward.com/products/x`; `locale "en"` on an Arabic-default store → `…/en/products/x`. `souqImageUrl(null)` returns the fallback.
- [ ] **Step 2: Run and see them fail.** `pnpm --filter ecommerce test souq-links` → FAIL (module missing).
- [ ] **Step 3: Implement `souq-links.lib.ts`.**
- [ ] **Step 4: Shell components.** Header (sticky): wordmark «سوق طلبي» linking home, search form (`GET` to `/search` or `/en/search`, input `name="q"`, max 64 chars), on phones the search on its own row. Department bar: `getSouqCategoryTree()` roots as links to `souqCategoryLinkTarget(root)`, horizontal scroll on phones; on `md+` each department opens a hover/focus panel (navigation-menu) listing its children (2 levels), each linked through `souqCategoryLinkTarget`. Footer: about Souq line, "بيع على طلبي" → `SELL_ON_TALLABY_URL`, link to tallaby.com help and policies pages (existing marketing URLs). Layout renders header, bar, `{children}`, footer. Names in the page locale with fallback (`nameAr` ↔ `name`).
- [ ] **Step 5: Messages** for every string above (`souq.header.*`, `souq.footer.*`, `souq.search.placeholder`).
- [ ] **Step 6: Run checks** (Global Constraints list). Expected: PASS, no new typecheck errors.
- [ ] **Step 7: Commit** `feat(souq): header, department menu, footer and links (F-118d)`.

---

### Task 2: Listing building blocks

**Files:**
- Create in `apps/ecommerce/components/souq/`: `souq-product-card.tsx`, `souq-product-grid.tsx`, `souq-rail.tsx` (titled horizontal row with "see all"), `souq-filters.tsx` (server: desktop sidebar), `souq-filters-sheet.client.tsx` (phone bottom sheet), `souq-sort.client.tsx`, `souq-pagination.tsx`, `souq-category-chips.tsx`, `souq-breadcrumb.tsx`, `souq-empty.tsx`
- Create: `apps/ecommerce/lib/souq/souq-paging.lib.ts` + test
- Create: `apps/ecommerce/components/souq/souq-product-card.test.tsx`
- Modify: messages (`souq.listing.*`, `souq.filters.*`, `souq.sort.*`)

**Interfaces:**
- Consumes: `SouqProductCard`, `SouqListing`, `SouqFacets`, `SouqQuery`, `SouqCategoryNode` (`@workspace/lib/souq`, `@workspace/lib/souq/server` types), Task 1 links.
- Produces:

```ts
// souq-paging.lib.ts
export function souqPageLinks(current: number, pageCount: number): (number | "gap")[]; // e.g. (5, 12) → [1,"gap",4,5,6,"gap",12]; (1,1) → [1]; pageCount 0 → []; current clamped to pageCount
// components (props)
SouqProductCardView: { card: SouqProductCard; locale: SouqLocale }
SouqProductGrid: { cards: SouqProductCard[]; locale: SouqLocale }
SouqRail: { title: string; href: string | null; cards: SouqProductCard[]; locale: SouqLocale }
SouqFilters / SouqFiltersSheet: { query: SouqQuery; facets: SouqFacets; basePath: string; locale: SouqLocale; hideStoreFilter?: boolean }
SouqSort: { query: SouqQuery; basePath: string; locale: SouqLocale }
SouqPagination: { query: SouqQuery; pageCount: number; basePath: string; locale: SouqLocale }
SouqCategoryChips: { nodes: SouqCategoryNode[]; locale: SouqLocale }
SouqBreadcrumb: { items: { label: string; href: string | null }[] }
```

Card per §6.2: square photo stage, name 2-line clamp, price (`formatPrice` from `@workspace/lib/utils/formatPrice`, EGP label as stores show it) and struck-through `listPrice`, `−N%` badge when `discountPercent`, rating stars + `reviewCount` when `rating`, store name (link to `souqStoreHref`), "Out of stock" label when `!inStock`, whole card links to `souqProductHref`. A small button "أضف للسلة ↗" links to the Souq product page for now (F-118e changes its target). Filters change the URL only: links/forms built with `souqQueryToSearchParams`, every change resets `page`. Pagination renders `<a>` links (crawlable), `rel="prev"/"next"`.

- [ ] **Step 1: Write failing tests.** `souq-paging.lib.test.ts`: the cases in the interface comment plus `(12, 12)` → `[1,"gap",11,12]`, `(99, 3)` → `[1,2,3]`. `souq-product-card.test.tsx` (React Testing Library, as other component tests in the app do): a card with `discountPercent 20` shows "−20%" and the list price; `rating null` shows no stars; `inStock false` shows the out-of-stock label; a 300-character name renders (clamped by class); `imageKey null` uses the fallback image src; the link href is `/p/ward/<slug>` in `ar` and `/en/p/ward/<slug>` in `en`.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement** the lib and components.
- [ ] **Step 4: Run checks.** Expected PASS.
- [ ] **Step 5: Commit** `feat(souq): product card, filters, sort and paging (F-118d)`.

---

### Task 3: Home, category, deals, search and store pages

**Files:**
- Modify: `apps/ecommerce/app/[locale]/(souq)/souq-site/page.tsx` (replace the placeholder)
- Create: `…/souq-site/c/[slug]/page.tsx`, `…/souq-site/deals/page.tsx`, `…/souq-site/search/page.tsx`, `…/souq-site/s/[subdomain]/page.tsx`, `…/souq-site/not-found.tsx`
- Create: `apps/ecommerce/lib/souq/souq-page.lib.ts` + test (titles, intro text, robots decision)
- Modify: messages (`souq.home.*`, `souq.category.*`, `souq.deals.*`, `souq.searchPage.*`, `souq.store.*`, `souq.notFound.*`)

**Interfaces:**

```ts
// souq-page.lib.ts (pure)
export function souqCategoryTitle(name: string, count: number, locale: SouqLocale): string; // ar: "<name> — <count> منتج من متاجر مصرية | سوق طلبي"; en: "<name> — <count> products from Egyptian stores | Tallaby Souq"
export function souqStoreTitle(storeName: string, locale: SouqLocale): string;              // "<store> على سوق طلبي" / "<store> on Tallaby Souq"
export function souqCategoryIntro(input: { name: string; count: number; topStores: string[] }, locale: SouqLocale): string; // one sentence naming up to 3 stores
export function souqStoreIntro(input: { storeName: string; count: number; topCategories: string[] }, locale: SouqLocale): string;
export function souqShouldIndex(input: { query: SouqQuery; thin: boolean }): boolean; // isIndexableSouqQuery(query) && !thin (F-118g uses it together with the switch)
```

Page rules (spec §6, §6.1, §6.2):
- **Home** `/`: deals strip (first 12 of `dealsOnly`), department tiles (roots with `imageUrl`, else a neutral tile with the name), rails: deals, new arrivals (`newest`), best sellers (`best_selling`), featured stores (`getSouqStores()` first 8: logo, name, product count → `/s/<sub>`), then one rail per top 4 departments (`categoryIds = souqDescendantIds(root)`, `relevance`). A rail with no cards is not rendered.
- **Category** `/c/[slug]`: `findSouqCategory(tree, slug)`; null → `notFound()`. Breadcrumb from `path`; title + count; intro (`souqCategoryIntro`, top stores from facets); sub-category chips (`node.children`, linked via `souqCategoryLinkTarget`); filters + sort + grid + pagination for `scope.categoryIds = souqDescendantIds(node)`.
- **Deals** `/deals`: `dealsOnly`, sort default `relevance`; the "on sale" filter hidden.
- **Search** `/search?q=`: same grid with `q`; empty `q` → a prompt with department links; zero results → `souq-empty` with department links.
- **Store** `/s/[subdomain]`: `getSouqStoreBySubdomain`; null → `notFound()`. Banner, logo, name, product count, "زيارة المتجر" → `storeUrl(subdomain, customDomain)` (followed link), the store's category chips (from facets with `scope.storeId`), filters without the store filter, grid. Needs `defaultLocale` for later links: add it to `SouqStore` in `packages/lib/src/souq/souq-catalog.server.ts` and `souqStoresSql` (one column; update their tests).
- Every page: `generateMetadata` with the titles above, `robots: { index: false, follow: false }`. Data reads in parallel (`Promise.all`), no read in a loop.

- [ ] **Step 1: Write failing tests** for `souq-page.lib.ts`: both locales of each title and intro (exact strings above; intro with 0, 1 and 4 stores names at most 3); `souqShouldIndex` false for `page: 2`, for `thin: true`, true for the default query and `thin: false`.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement** `souq-page.lib.ts`, the `defaultLocale` addition, then the five pages and `not-found.tsx`.
- [ ] **Step 4: Run checks.** Expected PASS. Then run `pnpm --filter ecommerce dev` and open `http://souq.localhost:3000/`, a category, `/deals`, `/search?q=…`, a store, plus `/c/no-such-slug` (404), each in `ar` and `/en`, at 390 px and 1440 px (Playwright MCP screenshots into the scratchpad). Note in the report which data source the dev server used and how many products showed.
- [ ] **Step 5: Commit** `feat(souq): home, category, deals, search and store pages (F-118d)`.

---

### Task 4: Product page

**Files:**
- Create: `…/souq-site/p/[subdomain]/[slug]/page.tsx`
- Create in `apps/ecommerce/components/souq/`: `souq-product-gallery.client.tsx`, `souq-product-buy.client.tsx` (variant picker, quantity, stock line, Buy now / Add to cart), `souq-sold-by.tsx`
- Modify: `packages/lib/src/souq/souq-catalog.server.ts` + `souq-sql.server.ts` (+ tests): add `getSouqProductRef`
- Modify: messages (`souq.product.*`)

**Interfaces:**

```ts
// packages/lib/src/souq/souq-catalog.server.ts — server only, never sent to the client
export type SouqProductRef = {
  productId: string; storeId: string; sellerId: string;
  store: SouqStore;            // includes defaultLocale (Task 3)
  categoryId: string;
};
export function getSouqProductRef(subdomain: string, slug: string, locale: "ar" | "en"): Promise<SouqProductRef | null>;
// The product must be in the listed, deduped set (souqListedProductsCte) of that eligible store, matched by its slug in `locale` or, failing that, the other locale. Cached like the other reads (ttl 300, souq:catalog).
```

Page rules: `getSouqProductRef` null → `notFound()`. Product data from the store's existing `getProductBySlug(ref.sellerId, ref.storeId, slug, locale)` (`apps/ecommerce/actions/products.ts`); read `components/product-page/product-page.types.ts` and pass only public fields down. Layout per §6.2: gallery; title; price/list/discount; variant picker; quantity (min = `minOrderQuantity`); stock line ("in stock" / "only N left" as the store shows it / "out of stock"); `SouqSoldBy` (logo, store name, link to `/s/<sub>`, "زيارة المتجر"); Buy now and Add to cart, both linking to `storeProductUrl(store, slug, locale)` in a new tab (`target="_blank" rel="nofollow noopener"`) with the ↗ hint, disabled when out of stock (F-118e replaces the href with the handoff); description and bullet points; the store's rating summary; rails "more from this store" (`scope.storeId`, excluding this product) and "similar products" (same category). Metadata: title `<product> | سوق طلبي`, `robots: { index: false, follow: false }`, `alternates.canonical = storeProductUrl(store, slug, locale)`. No `Product` structured data (spec §9).

- [ ] **Step 1: Write failing tests.** `souq-sql.server.test.ts`: the product-ref SQL binds subdomain and slug as parameters and contains `souq_ranked`. Integration test (skipped without `TEST_DATABASE_URL`): a listed product resolves; a non-kept split copy, an excluded-store product and a Trash product resolve to null; an English slug under `ar` falls back. Component test for `souq-product-buy.client.tsx`: out of stock → both buttons disabled; links have `target="_blank"` and `rel` containing `nofollow`.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement** `getSouqProductRef`, the components and the page.
- [ ] **Step 4: Run checks** and the same dev-server screenshots for two products (one with variants, one out of stock) in `ar` and `en`, 390 and 1440 px; confirm the canonical tag in the HTML points at the store.
- [ ] **Step 5: Commit** `feat(souq): product page with canonical to the store (F-118d)`.

---

## Rulings recorded with this plan

- Cache freshness: Souq reads use TTL 300 s only; product, store and top-up writes do not purge `souq:catalog` (a purge on every seller's every write would empty the shared cache constantly, and 5 minutes of lag is acceptable for a listing). F-118f's exclusion switch purges it, since the seller expects to see that at once.
- Buy buttons link to the store's product page in a new tab until F-118e; the card button goes to the Souq product page.
