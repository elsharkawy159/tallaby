# Store Products Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every store's `/products` page filters, counts and a theme-matched layout.

**Architecture:** A cached, compact index of the store's shown products feeds pure functions that match filters and count choices. The matched ids go to the existing `getProducts`, which keeps sorting, paging and card data. The UI is a GET form with links, upgraded in the browser.

**Tech Stack:** Next.js 16.5.1 (read `node_modules/next/dist/docs/` first), Drizzle, `@workspace/cache`, next-intl, Tailwind, vitest.

**Spec:** `docs/superpowers/specs/2026-12-25-store-products-page-design.md`

## Global Constraints

- Work on `main` in the main worktree; commit by path; never push. Other sessions have uncommitted edits in `store-site.tsx`, `storefront-shell.tsx`, the template preview `page.tsx`, dashboard `messages/*.json` and `packages/store-sections`. Commit only your own hunks and never discard theirs.
- No migration. The store id comes from the request host, never from the client.
- Colours, radius and fonts only from `--sf-*` tokens; logical CSS properties only; touch targets of 44 px on phones; `motion-reduce` respected.
- Every string in both `ar.json` and `en.json`; copy follows the `content-writer` skill.
- Filter params: `min max color size brand rating sale stock`. Thresholds: 8 products, 2 choices, 2x price range, 5,000 products.
- After each task: `pnpm --filter ecommerce lint`, `typecheck`, `test` (and the same for any other package touched).

## Review Focus

1. Red exists only in S and Large only in blue: `color=red&size=l` lists nothing and the count agrees (Task 1).
2. A bundle whose items are sold out is not "in stock", though its own stock isn't tracked (Task 2).
3. `min=900&max=100`, `min=abc`, `color=<200 characters>` or 50 repeated colours: swapped, ignored or capped, never an error (Task 1).
4. A search together with filters: counts and results cover the search's products only (Task 3).
5. An old `?brand=<id>` link keeps its title, address and indexing (Task 3).

## Files

All under `apps/ecommerce/` unless noted. `SF` = `app/[locale]/(shop)/storefront/[subdomain]`.

- `lib/store-site/shop-filters.lib.ts`: query, matching, facets (pure)
- `lib/store-site/shop-index.server.ts`: the cached product index
- `SF/_components/shop-filters.tsx`, `shop-filters.client.tsx`, `shop-applied-filters.tsx`, `shop-card-size.client.tsx`: UI
- `packages/lib/src/stores/shop-filters.ts`: the seller setting
- `packages/store-sections/src/elements/data.ts`: the catalog card

---

### Task 1: Filter logic (F-154a)

**Files:** Create `lib/store-site/shop-filters.lib.ts` and `shop-filters.lib.test.ts`. Modify `lib/variant-colors.ts` (export `resolveHexFromName`).

**Interfaces, produces:**

```ts
export type ShopFilters = { min: number | null; max: number | null; colors: string[]; sizes: string[]; brands: string[]; rating: 3 | 4 | null; sale: boolean; stock: boolean };
export type ShopIndexVariant = { colors: string[]; sizes: string[]; inStock: boolean };
export type ShopIndexRow = { id: string; price: number | null; onSale: boolean; rating: number | null; inStock: boolean; brandId: string | null; sellerCategoryId: string | null; categoryId: string | null; variants: ShopIndexVariant[] };
export type ShopIndex = { rows: ShopIndexRow[]; colors: Record<string, { label: string; hex: string | null }>; sizes: Record<string, { label: string }> };
export type ShopChoice = { key: string; label: string; count: number; hex?: string | null };
export type ShopFacets = { colors: ShopChoice[]; sizes: ShopChoice[]; brands: { key: string; count: number }[]; price: { min: number; max: number } | null; rating3: number; rating4: number; sale: number; stock: number };
export const NO_SHOP_FILTERS: ShopFilters;
export function parseShopFilters(params: Record<string, string | string[] | undefined>): ShopFilters;
export function shopFilterParams(filters: ShopFilters): [string, string][];
export function shopFilterCount(filters: ShopFilters): number;
export function colorKey(name: string): string;
export function sizeKey(name: string): string;
export function inStoreCategory(row: ShopIndexRow, category: StoreCategoryFilter): boolean;
export function matchShopRows(rows: ShopIndexRow[], filters: ShopFilters): ShopIndexRow[];
export function shopFacets(index: ShopIndex, rows: ShopIndexRow[], filters: ShopFilters): ShopFacets;
```

`rows` are already narrowed to the category and search. A picked choice stays listed at count 0. An empty facet list, or `price: null`, means "hide the group".

- [ ] **Step 1: Write the failing tests**

```ts
expect(colorKey("أحمر")).toBe(colorKey(" RED "));
expect(colorKey("Dusty  Rose")).toBe(colorKey("dusty rose"));
expect(parseShopFilters({ min: "900", max: "100" })).toMatchObject({ min: 100, max: 900 });
expect(parseShopFilters({ min: "abc", rating: "5", sale: "yes" })).toEqual(NO_SHOP_FILTERS);
expect(parseShopFilters({ color: Array(50).fill(0).map((_, i) => `c${i}`) }).colors).toHaveLength(20);
expect(parseShopFilters({ color: "x".repeat(200) }).colors).toEqual([]);
// one variant must carry both picks
const row = { ...base, variants: [{ colors: ["red"], sizes: ["s"], inStock: true }, { colors: ["blue"], sizes: ["l"], inStock: true }] };
expect(matchShopRows([row], { ...NO_SHOP_FILTERS, colors: ["red"], sizes: ["l"] })).toEqual([]);
// a group's counts ignore its own picks; every count equals the list it opens
const facets = shopFacets(index, index.rows, { ...NO_SHOP_FILTERS, colors: ["red"] });
expect(facets.colors.find((c) => c.key === "blue")!.count).toBe(matchShopRows(index.rows, { ...NO_SHOP_FILTERS, colors: ["blue"] }).length);
expect(sizes.map((s) => s.key)).toEqual(["xs", "s", "m", "xl", "2xl", "38", "40", "one size"]);
```

Also one test per hide rule in the spec, `inStoreCategory` for a seller category with children, an unlinked product and a Tallaby root, and `parseShopFilters(shopFilterParams(f))` returning `f`.

- [ ] **Step 2:** `pnpm --filter ecommerce exec vitest run lib/store-site/shop-filters.lib.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** `inStoreCategory` mirrors the `storeCategory` SQL in `product-list.server.ts`. Values over 60 characters are dropped. A picked brand must be a uuid.
- [ ] **Step 4:** Run again. Expected: PASS.
- [ ] **Step 5: Commit** `feat(storefront): filter logic for the products page (F-154a)`.

### Task 2: The store's product index (F-154b)

**Files:** Create `lib/store-site/shop-index.server.ts` and `shop-index.server.test.ts`.

**Interfaces:** consumes Task 1 types. Produces `buildShopIndex(rows: ShopIndexSource[], locale: string): ShopIndex` (pure; `ShopIndexSource` is the selected DB row) and `getShopIndex(sellerId: string, storeId: string, locale: string): Promise<ShopIndex | null>` (null past 5,000 products or on a failed read, logged).

- [ ] **Step 1: Write the failing tests** for `buildShopIndex`: Arabic and English variants of one colour share a key, with the label in the page's language; `optionMeta[i].kind` wins over the option's type name; unlimited stock is in stock; a product with variants is in stock when any variant is; a bundle with sold-out items is not in stock; `onSale` agrees with the card (`parsePriceJson`: list above final).
- [ ] **Step 2:** Run the file. Expected: FAIL.
- [ ] **Step 3: Implement.** Conditions are those of `readProducts` for a store: `status = 'active'`, `hideFromListings = false`, the seller, `productShownInStore({ storeId, catalogSplit })`. Select only the needed columns. Cache with `createCachedQuery`, name `storefront:shop-index:v1`, `cacheProfiles.listing`, tags `storefrontCatalogTags(sellerId, storeId)`, key including `catalogSplit` and `locale`. Bundles go through `applyBundleAvailability`. Share size and colour type names with `product-feed.lib.ts` and `variant-colors.ts` instead of copying them.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5: Commit** `feat(storefront): cached product index for filters (F-154b)`.

### Task 3: Filtered results, links and SEO (F-154c)

**Files:** Modify `lib/products/product-list.server.ts`, `components/store-page/store-products.tsx`, `lib/store-site/category-landing.lib.ts`, `lib/store-seo/store-seo.lib.ts`, `SF/products/page.tsx`, `SF/_components/storefront-catalog.tsx`, plus their tests.

**Interfaces, produces:**

- `StoreQuery.filters?: ShopFilters`; `storeQueryHref` writes them through `shopFilterParams`. With exactly one brand, the brand stays in `query.brand` as today.
- `searchStoreProductIds(sellerId, storeId, search, locale): Promise<string[]>`, using the same condition as `readProducts` (extract it, don't copy it).
- `loadShopListing(input): Promise<{ ids: string[] | null; facets: ShopFacets | null; total: number }>` in `shop-index.server.ts`; `ids: null` means "no filter: list as today".
- `ProductFilters.uncached?: boolean`: `getProducts` reads directly, as it does for a store search.

- [ ] **Step 1: Write the failing tests**

```ts
expect(storeCatalogSeo({ category: "k", filters: { ...NO_SHOP_FILTERS, sale: true } })).toEqual({ path: "/products?category=k", noindex: true });
expect(storeCatalogSeo({ brand: "b1" })).toEqual({ path: "/products?brand=b1", noindex: false });
expect(storeQueryHref("/products", { category: "k", filters: { ...NO_SHOP_FILTERS, colors: ["red", "blue"] }, page: 1 })).toBe("/products?category=k&color=red&color=blue");
expect(listsAllOfMainCategory(categories, { category: "main", page: 1, filters: { ...NO_SHOP_FILTERS, stock: true } }, undefined)).toBe(true);
```

Also `loadShopListing` with mocked reads: search plus a filter intersects both; no filter returns `ids: null`; a null index gives `facets: null`.

- [ ] **Step 2:** Run the changed test files. Expected: FAIL.
- [ ] **Step 3: Implement.** Filtered lists call `getProducts({ productIds: ids, sortBy, limit, offset, uncached: true })`, keeping `storeCategory` so "Featured" keeps the seller's order. An unfiltered page keeps its cached read. Brands are checked with `pickStoreBrand`.
- [ ] **Step 4:** Run the full ecommerce tests. Expected: PASS, existing SEO and category tests unchanged.
- [ ] **Step 5: Commit** `feat(storefront): filtered product lists and links (F-154c)`.

### Task 4: The theme's own card on every theme (F-154d)

**Files:** Modify `packages/store-sections/src/elements/data.ts` (and `data.test.tsx`), `packages/store-sections/src/render/index.ts`, `SF/_components/store-site.tsx`, `SF/products/page.tsx`.

**Interfaces, produces:** `productCatalogSection(pages, opts?: { columns?: 3 | 4 }): SectionInstance | null` (default 4, output unchanged), and `liquidCatalogSection(pages, opts: { columns: 3 | 4 }): SectionInstance | null` in a new `src/templates/kit/catalog-section.ts`.

- [ ] **Step 1: Write the failing tests:** for `pure`, `liquidCatalogSection` returns its home products grid with `card_style: "shelf"`, `layout: "grid"`, the asked columns, no heading, link or quick links; a Liquid site without a kit grid gets the kit's `plain` grid; a tree site returns null; rendering through `renderCodeNode` with 24 rows draws 24 cards in order; for every `CODE_TEMPLATES` entry one of the two functions returns a section.
- [ ] **Step 2:** `pnpm --filter @workspace/store-sections exec vitest run src/templates/kit/catalog-section.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Find the first home code node that is a kit products grid by its schema (`items` of type `product_list` and `card_style`), copy it, override those settings, and pass the page's rows under the key its `items` source reads (`productSourceKey`). Use the Liquid section first when the home page's first product list is Liquid and code sections are on; else `productCatalogSection`; else today's default card.
- [ ] **Step 4:** Run the package tests. Expected: PASS, snapshots unchanged.
- [ ] **Step 5: Commit** `feat(storefront): Liquid themes keep their own card on /products (F-154d)`.

### Task 5: The seller setting and theme default (F-154e)

**Files:** Create `packages/lib/src/stores/shop-filters.ts` and its test; in the dashboard settings folder, `shop-filters.dto.ts`, `shop-filters.server.ts`, `shop-filters.client.tsx`. Modify `packages/lib/src/stores/server.ts`, `packages/lib/package.json` (export), settings `page.tsx`, `store-general.client.tsx`, `apps/ecommerce/lib/storefront.server.ts`, dashboard messages.

**Interfaces, produces:**

```ts
export type ShopFiltersSetting = "auto" | "side" | "top" | "off";
export function parseShopFiltersSetting(settings: unknown): ShopFiltersSetting; // anything else: "auto"
export function shopFiltersLayout(setting: ShopFiltersSetting, templateKey: string | null): "side" | "top" | "off";
export async function setStoreShopFilters(sellerId: string, actorId: string, storeId: string, value: ShopFiltersSetting);
```

`Storefront` gains `shopFilters: ShopFiltersSetting` and `templateKey: string | null` (the latest `template_installs` row not undone).

- [ ] **Step 1: Write the failing tests:** `shopFiltersLayout("auto", "jouri")` is `"top"`, `("auto", "pure")` and `("auto", null)` are `"side"`, `("off", "jouri")` is `"off"`; `parseShopFiltersSetting({ shopFilters: "x" })` is `"auto"`; the action refuses another seller's store and a read-only store, and keeps other settings keys.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement** like `saveStorePriceRounding` (`requireStoreOrStaff(storeId, "store.settings", { forWrite: true })`, rate limit, `setStorePriceRounding`, `invalidateStorefront`). The card has four choices with a checkmark on the picked one: Theme default, Side column, Top bar, Off.
- [ ] **Step 4:** Run lib, dashboard and ecommerce tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(settings): products page filters layout (F-154e)`.

### Task 6: The page (F-154f)

**Files:** Create the four UI files and `shop-filters.test.tsx`. Modify `storefront-catalog.tsx`, `SF/products/page.tsx`, ecommerce messages. Load `frontend-design:frontend-design` first.

**Interfaces, consumes:** `ShopFacets`, `loadShopListing`, `shopFiltersLayout`, `liquidCatalogSection`. **Produces:** `ShopFiltersPanel({ query, facets, categories, brands, basePath, locale, layout, total })`.

- [ ] **Step 1: Write the failing tests** (`renderToStaticMarkup`): the form is `method="get"`, keeps `category`, `view`, `search` and `sort` as hidden fields and never `page`; empty groups are absent; each colour shows its name as text, not only a dot; layout `off` or `facets: null` renders today's page; applied chips link to the query without that one filter.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement** to the spec's layout. On desktop the client part submits on change (price on blur or Enter) with `router.push(href, { scroll: false })` in a transition. The phone sheet submits only on its button. In `side`, the column's category list replaces the circles and chips from 1024 px; phones keep them. Card size sets `data-cards="big"` on the grid wrapper, stored in `localStorage` (`tl-card-size`), and changes desktop columns by one and phones between 2 and 1.
- [ ] **Step 4:** Run tests, lint, typecheck. Expected: PASS.
- [ ] **Step 5: Browser check** with `pnpm --filter ecommerce dev` at 390, 768, 1280 and 1440 px, in Arabic and English, on `tallaby-classic`, `pure`, `jouri` and one dark theme: picks, back button, sheet, keyboard, no sideways scroll, contrast. Record it in `PLAN.md` §23.
- [ ] **Step 6: Commit** `feat(storefront): products page with filters (F-154f)`.

### Task 7: Theme preview, docs and records (F-154g)

**Files:** Modify the template preview `page.tsx`; docs `products/products-page.md` (new, ar and en), `docs-links.ts`, the docs bundle, `ROADMAP.md`, `PLAN.md`.

- [ ] **Step 1:** Write a failing test for `demoShopIndex(demo, locale): ShopIndex` in `lib/store-site/demo-shop-index.lib.ts`: it covers every demo product and its category.
- [ ] **Step 2:** Implement it, and draw the preview's catalog with `ShopFiltersPanel` and the theme's default layout, replacing `CatalogHead`. Preview links stay inside the preview.
- [ ] **Step 3:** Check the preview at 390 and 1280 px on the four themes of Task 6.
- [ ] **Step 4:** Write the docs pages, run `pnpm --filter @workspace/lib docs:bundle`, and run the lib and marketing tests. Expected: PASS.
- [ ] **Step 5:** Write the changelog entry with the `changelog-entry` skill, published on the day it goes live. Template card shots don't change (they show the home page).
- [ ] **Step 6:** Update the `ROADMAP.md` status, checklist and log. Commit `docs: products page filters (F-154g)`.
