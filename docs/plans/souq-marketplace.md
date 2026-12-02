# Tallaby Souq (`souq.tallaby.com`) — F-118

Status: **implementation started** (2026-11-30). The first task reserves the Souq hostnames.
Rules that apply: 3 (keep existing behaviour), 4 (business model, production migrations), 5 (tenant isolation), 6 (migrations), 8 (caching), 13 (i18n), 14 (file split), 15 (checks), 19 and 21.

## 1. Goal

A full marketplace, like Amazon or noon, of every eligible Tallaby store (about 2,949 product rows today): a home page, category pages, filters, sorting, search, product pages and store pages, all on Souq. Tallaby Souq has **no cart and no checkout of its own**. Only when the shopper presses **Buy now** or **Add to cart** does Souq open **the store's cart in a new tab** with the product already in it, and the order is placed through the store's own cart and checkout, as today. Sellers get free traffic and backlinks; Tallaby gets a buyer-facing brand and a stronger reason to sign up.

## 2. Owner decisions (2026-11-29)

| # | Decision |
|---|---|
| D1 | The old marketplace cart and checkout may go. Souq orders go through the store's cart and checkout. |
| D2 | The fee stays the Free plan's $0.03 per order (no commission, no change to money logic). |
| D3 | Souq product pages set their canonical to the store's product page. |
| D4 | Every published store of a seller whose wallet was ever topped up (any approved top-up, a manual $1 one included) is listed, always. There is no store opt-out. |
| D5 | Host: `souq.tallaby.com`, brand «سوق طلبي» / Tallaby Souq. |
| D6 | Egypt only for now: stores in Egypt that price in EGP. |
| D7 | Souq is a full marketplace (categories, filters, listings, product pages). The shopper leaves Souq only on Buy now or Add to cart, which open the store's cart in a new tab. |
| D8 | The seller chooses, per product, whether it is listed on Souq, from the store's settings. Products are listed by default. |
| D9 (2026-12-01) | "Topped up" in D4 means **activated** as the code already defines it (`order-lock.lib.ts`). A store is listed only while it is active (published, not offline); its active products are listed. This closes §13. |
| D10 (2026-12-01) | Souq shows only categories that have listed products. Navigation follows the platform category tree by rule (§6.1), with no hand-kept Souq menu. |
| D11 (2026-12-01) | Confirmed: product search traffic goes to the seller's own store. Souq product pages are noindex with the canonical on the store's product page (D3). |

## 3. What the code has today (checked 2026-11-29)

- The old marketplace browse pages are gone from `apps/ecommerce`: `(shop)/(main)` keeps only `cookies`, `orders`, `payment`, `profile`, `returns`, `shipping`, and the marketplace host serves the marketing pages (`(marketing)/(site)`). Souq is a new build, with no old product URLs to redirect.
- `isMarketplaceHost` (`packages/lib/src/storefront/`) treats `tallaby.com`, `www.tallaby.com` and localhost as the marketplace. Any other `*.tallaby.com` host is resolved as a storefront, so `souq.tallaby.com` shows "store not found" today.
- `souq` is **not reserved**: not in `RESERVED_SUBDOMAINS` (`packages/lib/src/storefront/index.ts`) and not in `is_reserved_subdomain()` (last set by `0154`). Production check, read-only, 2026-11-29: no seller, store or `seller_subdomain_redirects` row uses it. F-118a reserves it first.
- "Activated" (`packages/lib/src/billing/order-lock.lib.ts`) means one approved top-up, or a store wallet balance that was ever above zero (a gift or an admin credit), or active Pro. D4 asks for "ever topped up"; F-118b checks whether an admin manual credit is stored as a top-up row and, if "activated" matches D4, reuses it, otherwise adds a narrow "has an approved top-up" check.
- Products carry a Tallaby platform `categoryId`, so Souq browses by the platform taxonomy. Seller brands are per store (`seller_product_brands`), so v1 filters by store, not by brand.
- After the catalog split (0163) a product shown in N stores is N rows; `product_store_split` maps the copies.
- Store product pages already render a canonical (`(shop)/storefront/[subdomain]/products/[slug]/page.tsx`).
- The store cart: `addToCart` in `apps/ecommerce/actions/cart.ts` (`ensureCart` makes a cart for the signed-in or guest user of that host). It already checks stock, variants, minimum quantity and customer requirements (F-91). Its session cookies belong to the store host, so Souq can never write the store cart itself.
- UTM parameters are kept in `orders.metadata` (F-26a).

## 4. Who and what is listed

A product appears on Souq only when **all** of these hold:

1. Store: `site_status = 'published'`, not offline (same rule as `isStorefrontOffline`), in Egypt, priced in EGP.
2. Seller: activated (D4, D9), the same check the order lock uses.
3. Product: `status = 'active'`, `deleted_at IS NULL`, of that store, at least one image, a platform category.
4. The seller has not turned "List on Tallaby Souq" off for the product (D8), and Admin has not hidden it (F-118h).

Copies of one product across a seller's stores are shown once: the copy from the seller's oldest eligible store. Out-of-stock products stay listed with an "Out of stock" label, rank last, and cannot be added to cart.

## 5. Where it runs

In `apps/ecommerce`, as a new host branch in `proxy.ts`: `souq.tallaby.com` is checked **before** storefront resolution and rewrites to internal `/[locale]/souq/*` routes, which return 404 on every other host (the same pattern as `/storefront/*`). Same database, cache, images and deploy; no new app. The `*.tallaby.com` wildcard DNS and certificate already cover the host; check the Coolify storefront catch-all before launch.

## 6. Pages

Arabic is the default with no prefix, English under `/en` (rule 13), with hreflang. Mobile first.

| URL | Page | Indexed | Canonical |
|---|---|---|---|
| `/` | Home: category tiles, deals, new arrivals, best sellers, featured stores | yes | self |
| `/c/<category-slug>` | Category: sub-categories, filters, sort, product grid with paging | yes | the clean URL (filters and sort are noindex; page 2 and later are indexed with their own canonical, F-118g) |
| `/deals` | Products on sale, biggest discount first | yes | self |
| `/s/<store-subdomain>` | Store on Souq: logo, rating, products with the same filters, "Visit store" | yes | self |
| `/p/<store-subdomain>/<product-slug>` | Product: gallery, price and sale price, variant picker, quantity, stock, the store's reviews, delivery and returns info, "Sold by <store>", Buy now and Add to cart, related products and more from the store | **no** | the store's product URL on its primary host (custom domain when active) |
| `/search?q=` | Search results with the same filters | noindex | — |

**Filters (v1):** category and sub-category, price range, store, rating (4+ / 3+), on sale, in stock. **Sort:** best match, newest, price low to high, price high to low, best selling (order count in the last 30 days), top rated.

**Product cards:** photo, name, price and old price, discount badge, rating, store name, an "Add to cart" button.

Filters on variant options (colour, size) are left for later: option names differ from store to store.

### 6.1 Categories (D10)

Production, 2026-12-01 (read-only): the physical tree has 5 levels (19 departments, 140, 253, 119, 10), about 230 categories hold products directly, and products sit at every level, 50 directly on departments. The digital branch has 1 product. So Souq never copies the tree as is:

- **Departments:** the level-0 categories with listed products are the main menu and the home tiles.
- **Roll-up:** a category page lists its own products and every descendant's (one recursive query, cached with the listing). A category is shown when it or any descendant has a listed product.
- **Collapse:** a category with no direct products and exactly one shown child links straight to that child; the breadcrumb still shows the full path.
- **Thin pages:** a category page with fewer than 6 listed products is `noindex` and left out of the sitemap until it grows.
- **Counts** are of Souq-listed products, computed by Souq's own query, never `categories.product_count` (that counts every active product, listed or not).
- Digital products follow the same rules (my call: the store checkout already handles them, and the branch hides itself while empty).

### 6.2 Design

Mobile first, Arabic RTL first, in the Tallaby brand with the «سوق طلبي» wordmark. Dense and calm like a big marketplace: white surfaces, one accent colour for prices and buttons, photos on a light square stage so mixed seller photos look uniform.

```
┌──────────────────────────────────────────┐
│ سوق طلبي   [ ابحث عن منتج أو متجر…  🔍 ]  │  header, sticky; search on its own row on phones
│ موضة · إلكترونيات · البيت · جمال · …  ›   │  department bar, scrolls sideways; desktop: mega menu, 2 levels
├──────────────────────────────────────────┤
│ Home: deals strip → department tiles →    │
│ rails: عروض · وصل حديثًا · الأكثر مبيعًا ·  │
│ متاجر مميزة → one rail per top department │
├──────────────────────────────────────────┤
│ Category: breadcrumb · title + count      │
│ sub-category chips (rolled-up, non-empty) │
│ [فلترة] [ترتيب: الأنسب ▾]  (phone: sheet)   │
│ ┌────┐┌────┐  grid: 2 cols phone,         │
│ │ 📷 ││ 📷 │  4–5 desktop with a filter    │
│ └────┘└────┘  sidebar; numbered pages      │
└──────────────────────────────────────────┘
Card: photo · name (2 lines) · price, old price, −% badge · ★ rating · store name · أضف للسلة ↗
Product: gallery · price · variants · quantity · stock · "يباع من <store>" card with rating and "زيارة المتجر" · Buy now / Add to cart · reviews · more from this store · similar products
Store: banner, logo, rating, product count, its category chips, grid, "زيارة المتجر"
Footer: about Souq, "بيع على طلبي" (seller sign-up link), help, policies
```

- Paging is numbered links (crawlable), not infinite scroll.
- Add to cart and Buy now show a small "opens the store" hint (↗) so the new tab is not a surprise.
- Category and store pages get a short templated intro (name, product count, top stores) in ar and en, no AI, so they are not bare grids.
- Titles: `<Category> — <N> منتج من متاجر مصرية | سوق طلبي`; store pages: `<Store> على سوق طلبي`.

## 7. Buy now and Add to cart: the handoff to the store

1. On Souq the shopper picks the variant and quantity. The card's "Add to cart" uses the default variant; a product with required choices (variants with no default, customer requirements, bundles that need a choice) opens its Souq product page instead.
2. Souq builds a link to a new route on the store host, `/souq/add?t=<token>` (works on the subdomain and on a custom domain), and opens it in a **new tab**. The token is signed on the server (HMAC with a server secret) and holds store id, product id, variant id, quantity, `buyNow` and an expiry of a few minutes, so a crawler, a prefetch or a forged link cannot fill someone's cart. It is a GET because the store's session cookies are only sent on a top-level navigation (a cross-site POST would drop them and lose the shopper's existing cart).
3. The route checks the token, checks that the store is the one of the request host and that the product belongs to it (rule 5, never trusting the ids), then calls the same `addToCart` logic the store page uses. It marks the visit `ref=souq` with the UTM capture.
4. It then redirects (303) to the store's `/cart`, or to checkout for Buy now. If the item can't be added (out of stock, needs customer input, minimum quantity, store offline) it redirects to the store's product page with a short message instead.
5. `noindex`, no caching, and a per-IP rate limit on the route.

Souq keeps no cart. The shopper's Souq tab stays open for more browsing; a product from another store opens that store's cart in its own tab.

Attribution: `ref=souq` and `utm_source=tallaby_souq` reach `orders.metadata`, so the order shows it came from Souq. Order source, fee ($0.03), stock and payment flows do not change.

## 8. Seller control: "List on Tallaby Souq" (D8)

- A new **Store settings › Tallaby Souq** page in the dashboard: a short explanation ("Your store is listed on Tallaby Souq for free; buyers order from your own store"), the eligibility state (for example "Top up your wallet once to be listed"), and the store's products with a switch each, search, select-all and bulk on/off. New products are listed by default.
- Data: a new server-only table `souq_product_exclusions` (seller id, store id, product id, created at; one row per hidden product; RLS on, no policies), migration `0195` (`0194` went to WhatsApp). A separate table rather than a `products` column, so the deploy does not depend on the migration (Drizzle selects every `products` column) and the code can treat a missing table as "nothing hidden".
- The server action takes an explicit `storeId`, checks that the store belongs to the session's seller, and only touches that store's products (rule 5).
- Saving revalidates the Souq tags.

## 9. SEO

- Canonical as in §6 (D3). Souq ranks with home, category, deals and store pages; the store gets the product rankings and the backlinks.
- Links from Souq to store pages are normal followed links. The add-to-cart links are `rel="nofollow"`.
- `souq.tallaby.com/sitemap.xml`: home, categories, deals, store pages. Product pages are left out (they canonicalize away).
- `robots.txt`: allow all, disallow `/search` and filter parameters.
- Structured data: `BreadcrumbList` everywhere, `ItemList` on category and store pages. No `Product` offers on Souq product pages (the store page carries them).
- A platform switch `souq_indexable` (off at launch) sends `noindex` on every page until QA passes; then the owner turns it on and adds the Search Console property.

## 10. Data, search and caching

- One server-side listing query over §4, with filter and sort pushed into SQL and offset paging (fine at this size). Indexes only if `EXPLAIN` on production data needs them.
- Search: Postgres full text on the Arabic and English names and descriptions, plus `pg_trgm` for typos. 2,949 rows need no outside search service.
- Filter counts (how many products per category, store, price band) come from one grouped query per listing.
- Best selling: order count per product over 30 days, from a cached query (refreshed every hour), never in the request path.
- Cache with `@workspace/cache`: listings span sellers, so they get a short TTL plus a `souq` tag; product, store, top-up and exclusion changes revalidate it next to their existing seller-scoped tags. Only public fields are cached; carts are never cached (rule 8).
- Public read only: no cost price, no exact stock counts beyond "in stock / only N left" as the store shows it, no seller contact data beyond what the store website already shows.

## 11. Out of scope for v1

A Souq cart, checkout, wishlist or compare across stores; a store-level opt-out (D4); filters on variant options; cross-store brand pages; stores outside Egypt or not in EGP; delivery estimates per governorate on listings; sponsored listings (later, through the existing ad packages); a Souq app or PWA.

## 12. Tasks

| Task | What | Migration | Deps |
|---|---|---|---|
| F-118a | Reserve `souq` (and `souk`): `RESERVED_SUBDOMAINS` plus migration `0193` (guarded like `0154`: aborts if any seller, store or redirect uses it). Ship first. | `0193`, owner approval for production | — |
| F-118b | Eligibility (D4 check), listing, filters, sort, filter counts, search, best selling and dedupe queries in `packages/lib/src/souq/`, with tests (unit, plus DB tests when `TEST_DATABASE_URL` is set). Reads `souq_product_exclusions` and treats a missing table as empty. | — | F-118a |
| F-118c | `proxy.ts` host branch and internal `/souq` routes; 404 on other hosts; tests in `platform-site-routing.test.ts`. | — | F-118a |
| F-118d | Souq pages: header with search, home, category, deals, store, product, search; filters and sort; ar and en; `souq_indexable` off. | `platform_switches` row | F-118b, F-118c |
| F-118e | Handoff: signed token, `/souq/add` route on store hosts, `addToCart` reuse, redirect to cart or checkout, fallback to the product page, `ref=souq` attribution, rate limit; tests for forged, expired, wrong-store and out-of-stock tokens. | — | F-118d |
| F-118f | Store settings › Tallaby Souq page and `souq_product_exclusions`. | `0195`, owner approval for production | F-118b |
| F-118g | SEO: canonicals, hreflang, sitemap, robots, structured data. | — | F-118d |
| F-118h | Admin: hide a product or store from Souq; "From Tallaby Souq" as an order source on dashboard orders and reports. | maybe additive | F-118e |
| F-118i | QA on phones and desktop in ar and en, owner check, turn `souq_indexable` on, Search Console. | — | all |

Migrations go to staging first, then production with owner approval, before the code that needs them.

## 13. Still to confirm

- Nothing open. (Resolved 2026-12-01: D4 uses the existing "activated" rule, D9.)

## 14. Progress log

- 2026-12-01: F-118c host routing: souq.tallaby.com routed by the storefront proxy to the `(souq)/souq-site` placeholder (noindex), souk.tallaby.com redirects (308); `/souq-site` is 404 on every other host.
- 2026-12-01: F-118b part 1: pure libs in `packages/lib/src/souq/` (query parsing, Arabic search terms, category tree) with tests, exported as `@workspace/lib/souq`; no DB or server imports.
- 2026-12-01: F-118b part 2: catalog queries in `packages/lib/src/souq/` (`souq-sql.server.ts` SQL builders, `souq-catalog.server.ts` cached reads under `souq:catalog`, exported as `@workspace/lib/souq/server`): eligibility (activated seller in SQL, same rule as `loadActivationFacts` + `isProActive`; also `sellers.status = 'approved'` like store host resolution), dedupe by `product_store_split`, price with expired sales dropped, stock, Arabic-normalized search, filters, sorts (in stock first), facets, category tree, stores with their custom domain in the same query. `souq_product_exclusions` is read only once 0195 exists (`to_regclass`). Production, read-only: 50 eligible stores, 45 with listed products, 1,498 listed products (after dedupe) in 163 categories; EXPLAIN ANALYZE of the default listing (relevance, page 1) 53.7 ms execution + 7.9 ms planning; one category scope (122 products) 19.9 ms + 8.1 ms. No index needed.
- 2026-12-01: F-118d task 1: Souq shell in `apps/ecommerce`: pure links lib (`lib/souq/souq-links.lib.ts`, `souq-departments.lib.ts`, tested), sticky header with GET search, department bar (sideways scroll on phones, two-level hover panel on md+), footer (sell on Tallaby, help, policies) and `souq.header|search|footer.*` messages in ar/en; the layout renders them around the pages (still noindex).
- 2026-12-01: F-118d task 2: listing building blocks in `apps/ecommerce/components/souq/` (product card with 2-line clamp, grid, rail, GET filter form shared by the desktop sidebar and the phone sheet, sort select, crawlable pagination with prev/next, category chips, breadcrumb, empty state) plus `lib/souq/souq-paging.lib.ts`; filters and sort only change the URL and reset `page`; `souq.card|listing|filters|sort.*` messages in ar/en.
- 2026-12-01: F-118d task 3: Souq pages: home (deals strip, department tiles, deals / new / best-selling rails, featured stores, one rail per top 4 departments; empty rails hidden), category `/c/<slug>` (breadcrumb, templated title and intro naming up to 3 top stores, sub-category chips, filters, sort, grid, pages; unknown or empty category 404), `/deals` (on-sale filter hidden), `/search` (prompt with departments when `q` is empty; departments again when nothing matches), store `/s/<subdomain>` (banner, logo, intro, "زيارة المتجر" to the store in its own default language, its categories as chips linking to the category filtered by the store; not on Souq 404) and a Souq `not-found`; all noindex. `SouqStore.defaultLocale` added (`souqStoresSql` selects `stores.default_locale`; store cache keys bumped to v2). Pure `lib/souq/souq-page.lib.ts` (titles, intros with Unicode isolates around seller names, `souqShouldIndex`, store category chips). Checked on the dev server against production data (read-only): 445 deals, 573 products in Electronics, 574 in the store Faster.
- 2026-12-01: F-118d task 4: Souq product page `/p/<subdomain>/<slug>`: `getSouqProductRef` (`souqProductRefSql` over `souq_ranked`, the page locale's slug first, then the other's; cached `souq:product-ref:v1`, 300 s) resolves the listed product, else 404; the page reads the store's own `getProductBySlug` and checks it is the same product, then passes only a public view (`lib/souq/souq-product.lib.ts`: price with expired sales dropped, per-variant stock read as the store does, min/max quantity, photos, bullet points, rating counts; no seller id) to the gallery, buy box (variant chips, quantity from the minimum, stock line, Buy now / Add to cart to the store's product page in a new tab, `rel="nofollow noopener"`, disabled when out of stock), "Sold by" card, description, details, rating summary and the "more from this store" and "similar products" rails. Metadata: `<product> | سوق طلبي`, noindex, canonical = the store's product URL (D3), no Product structured data. Checked on the dev server against production (read-only): a variant product (Faster) and an out-of-stock one (Emy Tools), ar and en, 390 and 1440 px; canonical tag in the server HTML points at the store.
- 2026-12-01: F-118 A1 (photos): every Souq image goes through `next/image` via `components/souq/souq-image.client.tsx` (fill in fixed aspect boxes, `sizes` per slot from `lib/souq/souq-image.lib.ts`, WebP q75, cached 30 days; hosts outside `remotePatterns` load as-is) for cards, rails, grid, gallery and thumbs, store logos/banners, sold-by logo and department tiles; the first 4 cards of the page's first rail or grid, the gallery's first photo and the store banner/logo are `loading="eager"` + `fetchPriority="high"`, the rest lazy. Blank cards (design P5): the stores in the blank rows had valid photos (checked in Storage); they were 1.2 MB lazy originals not yet loaded when the full-page shot was taken. The real bad data is 121 products of `artisanalscent` whose image list an import split on "." (`"https://artisanalscent"`, `"jpg"`, …); `souqImageSrc` now rejects such values (no dotted host or path, no extension, other schemes) and shows a grey placeholder with an icon instead of a broken or white image; `souqImageUrl` and the `/png product.png` fallback are gone from Souq. Lighthouse mobile (local `next start`, prod DB, warm optimizer) before → after: home 33.7 MB → 2.27 MB (images 32.6 MB/60 → 1.24 MB/60), LCP 6.9 → 6.5 s, CLS 0.003 → 0.003; category `/c/electronics` 10.4 → 1.34 MB, LCP 24.8 → 6.9 s, CLS 0 → 0; product 3.3 → 1.18 MB, LCP 10.3 → 6.7 s, CLS 0 → 0. `lcp-lazy-loaded` passes everywhere; LCP is now render delay (CSS/JS, A2). Left: one store logo on a non-allowed host (faster-eg.com, 407 KB PNG) loads unoptimized; `images.formats` stays WebP-only (app-wide setting).
- 2026-12-01: F-118 A2 (payload and rendering): the Souq layout sends only the `souq` strings to the browser (`SOUQ_CLIENT_NAMESPACES`, ~3 KB) instead of all of ar.json via `BaseMessagesProvider` (the client-messages test now covers `(souq)` and skips `import type`); the clean category, store and deals URLs are ISR twins under `souq-site/cached/` (revalidate 300, `generateStaticParams` = []), chosen in `lib/souq-routing.ts` when `parseSouqQuery` of the query is the default (so `utm_*`, `fbclid`, `page=1` stay cached), filtered/sorted/paged URLs keep the dynamic routes, search stays dynamic, and public `/cached/...` is a 404; the product page is ISR (300 s); the department bar is a CSS-only server component (Radix NavigationMenu dropped, sub-categories now in the HTML, panel links not prefetched); `(shop)/globals.css` dropped from Souq (its phone 16px-input rule kept in `souq-site/souq.css` under `.souq`); `lib/product-translations.ts` imports `@workspace/tiptap/content` instead of the barrel, so the product page (and the storefront pages that read translations) no longer ship the tiptap editor (−126 KB transfer). Measured (Lighthouse 12.8.2 mobile, local `next start`, production DB, A1 → A2): HTML gzip home 109 → 70 KB, category 105 → 39 KB, product 78 → 33 KB; JS transfer product 665 → 531 KB, listings ~535 KB (≈180 KB is GA, ≈100 KB the root layout's `radix-ui` umbrella chunk); LCP home 6.5 → 6.2 s, category 6.9 → 6.6 s, product 6.7 → 5.7 s; `Cache-Control: s-maxage=300` + `x-nextjs-cache: HIT` on home, clean category/store/deals and product, `no-store` only on filtered and search. LCP stays render-delay bound: the 419 KB shared Tailwind CSS (a Souq-only build measures 49 KB / 8 KB gzip) and the root-layout JS are the next levers.
- 2026-12-01: F-118g B1 (indexing plumbing): platform switch `souq_indexable` (missing row = off, no migration; added to `PLATFORM_SWITCHES`); one robots decision in `apps/ecommerce/lib/souq/souq-seo.lib.ts` (`souqRobots`, via `souqShouldIndex`): every Souq page is `noindex, follow` while the switch is off; with it on, home and clean category/store/deals listings (not thin; page 2 and later included, with their own canonical, so every store and product stays reachable; per the F-118 plan, audit H3, which changes §6's "page > 1 noindex") are `index, follow`, filtered/sorted/search, product pages and 404s stay `noindex, follow`. The proxy's hard-coded `X-Robots-Tag: noindex, nofollow` is gone (meta only). The Souq layout sets `metadataBase` to `souqOrigin()`; home and listings get an absolute self-canonical that drops `utm_*`, `fbclid`, `gclid`, `page=1`, filters and sort (a filtered view canonicalizes to the clean URL), plus `ar` / `en` / `x-default` hreflang; a visible language link in the header (`souq.header.language|languageLabel`) keeps the path and Souq's own query. A collapsed category (no direct products, one shown child) answers 308 to its link target (query kept), breadcrumbs link targets, and a listing page past its last page is a 404. Checked on `next start` against production (read-only): `/c/wearable-technology` → 308 `/c/smart-watches`, `/c/electronics?page=999` → 404, every page `noindex, follow`, `/c/electronics?page=2` self-canonical with `?page=2` in all alternates.
- 2026-12-01: F-118g B2 (crawl files): `souq.tallaby.com/robots.txt` (route `souq-site/robots.txt`, `crawlRules` plus `Disallow` for `/search`, `/en/search` and each filter/sort parameter as `?x=` and `&x=`; `page=` stays crawlable; `Sitemap:` and `Host:` lines; served the same while `souq_indexable` is off) and `souq.tallaby.com/sitemap.xml` (route `souq-site/sitemap-index`, revalidate 3600 over the 300 s catalog cache: home, deals when there are any, every non-thin category that is its own link target (no collapsed duplicates), every store with a listed product, ar and en with `xhtml:link` alternates; `lastmod` on home and deals from the newest listed product; no product pages; no `/sitemap.xsl` line, which only tallaby.com and store hosts serve). `lib/souq-routing.ts` rewrites only `/robots.txt` and `/sitemap.xml` there; `/en/robots.txt`, `/en/sitemap.xml` and `/sitemap-index` are 404s; tallaby.com and store hosts keep their own files (tested). Checked on `next start` (production DB, read-only): robots 200 text/plain, sitemap 200 with 264 URLs (home, deals, 84 categories, 46 stores, × 2 locales).
- 2026-12-01: F-118g B3 (on-page SEO and structured data): titles in the way shoppers in Egypt search (audit M1; count rounded down, left out under 10, « - صفحة N» / " - page N" on page 2+): category «{name} في مصر: أسعار وعروض من 570+ منتج | سوق طلبي», store «{store}: منتجات وأسعار | سوق طلبي», deals «عروض وخصومات اليوم في مصر | سوق طلبي», home «سوق طلبي: تسوّق أونلاين من متاجر مصرية»; «أفضل الأسعار» left out (a claim nobody checks; content-writer rules), and no cash-on-delivery claim. Meta descriptions on home, category (rounded count + 2 top stores), deals, search, store (its own description, else a template with its categories) and product (flattened, ≤ 160 chars) from `lib/souq/souq-meta.lib.ts`. Open Graph + Twitter on every Souq page (`siteName` سوق طلبي / Tallaby Souq, `ar_EG`/`en_US`; the layout sets Souq defaults so tallaby.com's share card never shows): product photos through `/api/share-image` on the Souq host (1200×630 JPEG), store banner/logo and category photos through `/_next/image` at 1200 px, else the first card's photo; home has no image (Souq has no share image yet). JSON-LD (`lib/souq/souq-jsonld.lib.ts`, rendered by `components/seo/json-ld.tsx`, `<` escaped): `WebSite` + `SearchAction` (`/search?q={search_term_string}`) and `Organization` on home, `BreadcrumbList` on category, store and product, `ItemList` of the visible cards' Souq product URLs on category, store and deals; never `Product`/`Offer`. A templated text below the grid on a category's first page (name, rounded count, 3 top stores, 5 sub-categories; no AI).
- 2026-12-01: F-118g B4 (equity to the stores): the Souq product page canonical is now exactly the store product page's own canonical for that product and language (`lib/souq/souq-canonical.server.ts`: the same storefront record and per-language strict-slug rule, then `storeAlternates`), so an Arabic-only store's `/en/p/...` names its Arabic URL instead of a `/en/products/...` that redirects (no canonical chain; no canonical at all if the store record can't be read); robots stays `noindex, follow`. A plain followed «عرض في المتجر ↗» / "View in store ↗" link (new tab, `rel="noopener"`) under "Sold by"; the store page's "زيارة المتجر" stays a followed link; buy buttons keep `nofollow noopener`; the card's store name already links the Souq store page. Every link to a store host carries `ref=souq&utm_source=tallaby_souq&utm_medium=marketplace` (`souqStoreLink`, `lib/souq/souq-store-link.lib.ts`); the store's F-26a first-touch capture keeps `utm_source`/`utm_medium` (and the Souq referrer host) onto `orders.metadata.utm`, not `ref` (for the F-118e handoff route). Checked on `next start` (production DB, read-only): Souq canonical equals the store page's on Yjo (bilingual), velvetandsilk (Arabic only: `/en/p/...` → the Arabic URL) and izooz (English default) in both languages.
- 2026-12-02: F-118d C1 (design proposal §14 tasks 2, 6, 7): Souq tokens (§2.1, light + `.dark`) scoped under `.souq` in `souq-site/souq.css` with a cool grey page and white `.souq-panel` sections (rails, home sections, the filter sidebar, the product page blocks); no change to `packages/ui` globals.css or storefront styles. Souq price format `lib/souq/souq-price.lib.ts` + `components/souq/souq-price.tsx`: «950 جنيه» in Arabic, "EGP 950" in English, Western digits (`formatPrice` unchanged), used by the card and the product buy box. Product card v2 (§6): black price, red discount badge, struck old price, «وفّر …», 2-line name, rating, «يباع من <bdi>store</bdi>» linking the Souq store page, a 36 px round add button (still the Souq product page until F-118e; hidden when out of stock, which greys the photo); the full-width outline button is gone. Rails are white panels with scroll-snap and RTL-aware arrows from `md` (`souq-rail-track.client.tsx`, P7), 156/192/196 px cards. Order count: `souqListingSql` always joins the 30-day sales CTE and returns `order_count_30d` (sales still order only relevance and best-selling); `SouqProductCard.orderCount30d`; cache name `souq:listing:v2`. The card shows "+N طلب هذا الشهر" only from 10, rounded down on the 1-2-5 scale (`souqOrderCountFloor`: 10, 20, 50, 100 …; owner O4); no stock-left field (O5). Home: the tinted deals box and `space-y-10` gave way to panels 12/16 px apart (the rest of home v2 is C3).
- 2026-12-02: F-118d C2 (design proposal §14 tasks 3, 4, 5, 14): teal header (wordmark, search with a department scope select that sends `?dept=<slug>` only when a department is picked, B1's language link, «كيف يعمل السوق؟» as a native `<dialog>` (bottom sheet on phones, centred from md, Esc/close work without script), «بيع على طلبي»); `SouqQuery.dept` in `parseSouqQuery`/`souqQueryToSearchParams` (slug-shaped, ≤ 100 chars, else null; a disallowed robots parameter; not part of the listing cache key, the scope is); the search page scopes to the department's subtree (`lib/souq/souq-search-scope.lib.ts`), drops an unknown slug, and sends a scope without words to the department page (307); deep-teal department row (md+) that never wraps (wrapped list in a 40 px box, overflow measured by offsetTop + ResizeObserver into «المزيد (N)»), «العروض», and the «كل الأقسام» mega menu (department list with counts + sub-category columns of the active one, all links server-rendered and not prefetched; click, 150 ms hover intent, ArrowDown/Up/Home/End, ArrowLeft (RTL)/ArrowRight (LTR) into the columns, Esc returns focus to the trigger); phones: ☰ start-side drawer (native modal dialog, one-level drill-down, list rendered on first open since the mega menu already carries every link) and a bottom nav الرئيسية · الأقسام (opens the drawer) · العروض · المتاجر (`/stores`, built in C6) with safe-area padding and an in-flow spacer, hidden on the product page; the old phone department text row is gone; footer v2 (trust row, about + language link, top 8 departments, shopping links, Tallaby links, © year). Souq containers are now 1440 px (24 px gutters, 12 on phones) on the header, footer and page mains. Home and category stay ISR (`x-nextjs-cache: HIT` with `next start`). HTML cost of the navigation: home 71 → 90 KB gzip, category 39 → 57 KB (A2 figures; mega-menu links in HTML and RSC). Not done: the scroll-collapse of the sticky header (§3/§10). Report `.superpowers/sdd/souq-c2-report.md`.
- 2026-12-02: F-118d C3 (design proposal §14 tasks 8, 9): **category images**: a category with no `image_url` shows the photo of the first product added to its subtree (owner rule: oldest `created_at` among listed, deduped products with a usable photo), from one query for the whole tree (`souqCategoryStatsSql`, cache `souq:category-stats:v1` replaces `souq:category-counts:v1`; the subtree pick is in `buildSouqCategoryTree`; `SouqCategoryNode.image` = key + bucket). Production check (read-only): all 164 shown categories get a photo (0 have their own image). **Home v2** (`components/souq/home/*`): hero row (department list with counts · hero built from data with the three biggest discounts on the first deals page, owner O2 · deals and seller tiles), the deep teal «عروض اليوم» band with an amber edge and no timer (O1), department circles, quad cards (4 sub-category photos, filled with the department's products), «الأكثر طلبًا هذا الشهر» with department tabs (all panels server-rendered, a small client island switches them, so the page stays one cached render), stores row (cover, logo, count, 3 product thumbs, «عرض كل المتاجر» → `/stores`, C6), new arrivals, 3 department rails, seller band; phones put the circles first. «عروض أخرى», the text-tile grid and the fourth department rail are gone. Only the hero's first photo is eager. `next start`: `/` and `/en` `x-nextjs-cache: HIT`; Lighthouse mobile home LCP 6.0–6.3 s (C2 build 5.5–6.0 s; the LCP is the hero heading, all render delay), transfer 2,370–2,383 KiB (C2 2,259 KiB), HTML 100 KB gzip (C2 90 KB). Report: `.superpowers/sdd/souq-c3-report.md`.
- 2026-12-02: F-118d C4 (design proposal §14 task 10, listing v2): category, deals, search and store listings share one layout. Sub-category chips are now small round photos (C3's category image, lazy, `SOUQ_IMAGE_SIZES.subCircle`); the category header, intro and circles sit in one white panel. Above the grid: a result header («587 منتجًا في <bdi>الإلكترونيات</bdi>» on categories, the count elsewhere) with a styled sort menu (desktop; links, closes on Esc/outside/Tab/click), then the applied-filter chips (`lib/souq/souq-filters.lib.ts` `souqAppliedFilters`: one per store, one for price, rating, sale, stock; each removes only itself, keeps search/scope/sort and goes back to page 1; «مسح الكل» keeps search, scope and sort). Filters: quick price ranges from the facets' price range (`souqQuickPriceRanges`: up to 4 log-scale buckets at 1/2/2.5/5×10ⁿ, none for a narrow range; plain links, a second click clears), a store search box and «عرض N متاجر أخرى» when there are more than 8 stores (small client island; hidden rows stay in the GET form, checked stores always shown, the search box has no `name`). Phones: a sticky Filter / Sort bar under the header («فلترة (2)», the current sort), each a native `<dialog>` bottom sheet (the Radix sheet is gone: `souq-filters-sheet.client.tsx` removed); the filter sheet's button reads «عرض 587 منتجًا» until a field changes, then «عرض النتائج»; the sort sheet lists the six orders as radio-style plain links. Every filter change is still a plain URL navigation; filtered views stay `noindex, follow`, clean category/deals/store URLs stay ISR (`x-nextjs-cache: HIT`). Empty states: filtered → «لا توجد منتجات بهذه الفلاتر» + clear; search with no match → departments as circles + «الأكثر طلبًا هذا الشهر» rail (the home page's cached best-sellers read). Grid 2/3/4/5 and 6 columns from 1440. Deals title in the deals band style. Bidi (P9): templated sentences keep their FSI/PDI isolates in the strings, and `SouqBidiText` renders each isolated name as `<bdi>` (category and store intros, SEO text, search titles); the screenshot's «SOVIAg» was the Arabic «و» glued to a Latin name, so `souqArabicAnd` now writes «و SOVIA» (space) before a Latin name and «ونور» before an Arabic one (intros, SEO text, descriptions). Product names on cards get `dir="auto"`. Lighthouse mobile `/c/electronics` (3 runs): LCP 5.7–6.4 s (A2 6.6–6.7 s), transfer 1,207 KiB (A2 1,240), JS 537 KiB (536), document 60 KiB (A2 39; C2 nav + sheets); CLS 0. Report: `.superpowers/sdd/souq-c4-report.md`.
