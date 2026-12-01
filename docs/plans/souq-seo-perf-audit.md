# Tallaby Souq: SEO and performance audit (2026-12-01)

Read-only audit of `souq.tallaby.com` as of `9ebd4722` plus the working tree. No repo file was changed. Scope: spec `docs/plans/souq-marketplace.md` (D3, D10, D11, §6, §6.1, §6.2, §9, §10), the Souq routes, components and libs, and a production build measured locally.

## (a) Measured numbers

**Method.** `pnpm --filter ecommerce build` (exit 0), then `next start -p 4123`, requests to `souq.localhost:4123` against the production DB (read-only page loads only), Lighthouse 12 (headless Chrome, default mobile and `--preset=desktop`), curl for status codes and headers, and a small link crawler from `/`. The server was stopped afterwards. Local loopback, so TTFB is optimistic. Image and network costs are real, because images load from production Supabase Storage.

**Build route table** (the rendering mode of each Souq route):

| Route | Mode |
|---|---|
| `/` (`/ar/souq-site`, `/en/souq-site`) | SSG/ISR, revalidate 5 min (`Cache-Control: s-maxage=300`, `x-nextjs-cache: HIT`) |
| `/c/[slug]`, `/deals`, `/s/[subdomain]`, `/search` | Dynamic (they read `searchParams`) |
| `/p/[subdomain]/[slug]` | Dynamic (no `generateStaticParams`, though it never reads a request API) |

Dynamic pages answer `Cache-Control: private, no-cache, no-store`, so there is no CDN cache and no back/forward cache.

**Lighthouse** (Performance / Accessibility / Best practices / SEO; SEO is low only because of the deliberate noindex):

| Page | Perf | A11y | SEO | FCP | LCP | TBT | CLS | Page weight |
|---|---|---|---|---|---|---|---|---|
| Home, mobile | **56** | 96 | 63 | 2.1 s | **6.9 s** | 795 ms | 0.003 | **33.7 MB** |
| Home, desktop | 80 | 96 | 63 | 0.5 s | 3.8 s | 18 ms | 0.032 | 37.9 MB |
| Category `/c/electronics`, mobile | 68 | 95 | 54 | 2.3 s | **24.8 s** | 227 ms | 0 | 10.4 MB |
| Category, desktop | 83 | 96 | 54 | 0.5 s | 3.1 s | 0 | 0 | 11.4 MB |
| Product `/p/yjo/…`, mobile | 70 | 100 | 66 | 2.3 s | 10.3 s | 193 ms | 0 | 3.3 MB |
| Product, desktop | 96 | 100 | 66 | 0.5 s | 1.4 s | 0 | 0.001 | 3.3 MB |

On every page the LCP element is a raw Supabase product photo, and on home and category it is `loading="lazy"` (audit `lcp-lazy-loaded` fails).

**Bytes per page:**

- **Images.** The first 24 card photos on home weigh **28.7 MB**, about 1.2 MB each (the largest is 3.2 MB). They are shown at about 160–200 px. Home loads 60 images (32.6 MB) and category loads 21 (9.3 MB). They are original Storage objects: no `next/image`, no resize, no WebP or AVIF.
- **JavaScript.** 21 scripts, **1.24 MB raw / 381 KB gzip** on home (Lighthouse transfer: 522–653 KB including gtag). Unused JavaScript is about 200 KB on listings and 325 KB on the product page.
- **CSS.** One render-blocking stylesheet is 418 KB raw / 60 KB gzip (shared Tailwind). Lighthouse estimates 760 ms of render-blocking on mobile.
- **HTML.** Home is 722 KB raw / 99 KB gzip, of which **382 KB is the RSC payload**. Most of that payload is the full `messages/ar.json` (202 KB, 57 namespaces) that `BaseMessagesProvider` sends, although the Souq client components need only a few `souq.*` keys. Category HTML is 386 KB and product HTML is 300 KB.
- **DOM.** 1,931 elements on home and 667 on category. Mobile main-thread work on home is 6.3 s, mostly image decode, paint and layout.
- **Prefetch.** `next/link` viewport prefetch fires 36 RSC requests on home, 25 on category and 16 on product. Each one hits a dynamic route on the server.

**Server timings (TTFB).** Cold → warm: category 456 → 34 ms, product 1,328 → 27 ms, store 167 → 25 ms, deals about 28 ms, home 13 ms (static). The `unstable_cache` layer (`souq:catalog`, 300 s) does its job once it is warm.

**Status codes and duplicate URLs** (all of these responses carry `X-Robots-Tag: noindex, nofollow`):

| Request | Result |
|---|---|
| `/c/does-not-exist`, `/s/nope`, `/p/nope/nope` | **404** (a real status, good) |
| `/robots.txt`, `/sitemap.xml` | **404** (the global not-found page) |
| `/ar/deals` | 308 → `/deals` |
| `/c/electronics/` | 308 → `/c/electronics` |
| `/C/electronics` | 404 |
| `/c/electronics?utm_source=x` | 200, same content, **no canonical** |
| `/c/electronics?page=2` | 200 |
| `/deals?page=999` | **200** with an empty grid (soft 404; noindex today) |

**Crawl from `/`** (only `<a href>` links to `/c/` and `/s/` followed):

- **217 categories** reached at depth 1: 18, depth 2: 75, depth 3: 117, depth 4: 7.
- **42 of 45 stores** reached at depth 1: 23, depth 2: 7, depth 3: 9, depth 4: 3. Three stores are reachable only through `?page=` links.
- **Zero links to `/en/…`** on any page, and no hreflang tags.

**Head tags** in the server HTML:

- Titles exist everywhere.
- A meta description exists on home and product only. Category, deals and search have none (Lighthouse `meta-description` fails on category). Store pages have one only when the store has a description.
- No `og:*` or `twitter:*` tags anywhere.
- No canonical except on the product page.
- No JSON-LD anywhere.
- `metadataBase` is the tallaby.com origin (root layout).

## (b) Findings, ranked

### Critical

**C1. Product photos are full-size originals: about 1.2 MB each, 28–38 MB per home view, LCP 7–25 s on mobile.**
- Evidence:
  - `components/souq/souq-product-card.tsx:18-23`: a plain `<img>` of `getPublicUrl(...)`.
  - `souq-product-gallery.client.tsx:18`, `souq-rail.tsx`, and `app/[locale]/(souq)/souq-site/page.tsx:126` (category tiles).
- Why it matters:
  - It is the largest cause of every Core Web Vitals failure measured.
  - It is also a cost risk. `docs/egress-audit.md` records Supabase egress at 5 GB a month on the Free plan, which is about 150 Souq home views. The store product cards avoid this by going through `next/image`, with `minimumCacheTTL` set to 30 days in `next.config.mjs`.
- Fix:
  - Use `next/image` (or a shared `SouqImage` wrapper) for cards, rails, tiles, logos and the gallery.
  - Give it `sizes` that match the grid: `(min-width:1024px) 20vw, (min-width:640px) 33vw, 50vw` for the grid, and `160px`/`192px` for rails.
  - Use `quality` around 70 and `formats: ['image/avif','image/webp']` in `next.config.mjs` (`images.formats`).
  - Logos and banners come from "many hosts". Add their storage hosts to `remotePatterns`, or fall back to `<img>` only when the host is not allowed.
  - Do not route these through Supabase `render/image`, which is billed per origin image (egress audit §9).

**C2. The LCP image is lazy-loaded and has no priority on listings.**
- Evidence: `loading="lazy"` on every card (`souq-product-card.tsx:21`). The first visible cards of the deals strip (home) and the grid (category, store, deals) are the LCP. The product gallery's main `<img>` is not lazy, but it has no `fetchPriority="high"` and no preload.
- Fix:
  - Add a `priority` (or `eager`) prop to `SouqProductCardView` and pass it to the first 2 cards (phone) or 4 cards (desktop) of the first rail and grid. With `next/image`, use `preload`/`priority` and `fetchPriority="high"`.
  - Set `priority` on the gallery's first photo.

**C3. Turning indexing on needs code, not only the switch.**
- Evidence:
  - Every Souq page hard-codes `robots: { index: false, follow: false }`: `page.tsx:25`, `c/[slug]/page.tsx:31`, `deals/page.tsx:14`, `s/[subdomain]/page.tsx:29`, `search/page.tsx:17`, `p/[subdomain]/[slug]/page.tsx:61`.
  - The proxy adds `X-Robots-Tag: noindex, nofollow` to every response: `lib/souq-routing.ts:21,38`.
  - `souqShouldIndex` (`lib/souq/souq-page.lib.ts:75`) is never called.
- Why it matters: if F-118g only drops the header, every page stays noindex through its meta tag. If it drops the meta too, filter, sort and thin pages become indexable.
- Fix (one helper, `souqRobots({ indexable, page })`, used by every `generateMetadata`):
  - Read `souq_indexable` (cached).
  - Home, deals, store and the clean category URL get `index, follow` when the switch is on and `souqShouldIndex` passes (thin = fewer than 6 products).
  - Filtered, sorted and search pages get `noindex, follow`.
  - Product pages get `noindex, follow` (see (c)).
  - The proxy header follows the same switch, or is dropped in favour of the meta tags. Never send `nofollow` once the switch is on.

**C4. No self-canonical on home, category, deals or store pages, and `metadataBase` points at tallaby.com.**
- Evidence: the root layout sets `metadataBase: new URL(BASE_URL)` (`app/[locale]/layout.tsx:36-38`, the tallaby.com origin). No Souq page except the product page sets `alternates.canonical`.
- Why it matters: `?utm_*`, `?page=1`, any unknown parameter and every filter order all return 200 with the same content, and nothing marks the clean URL as canonical. If someone later adds a *relative* canonical, Next resolves it against `https://www.tallaby.com`, which points every Souq page at a tallaby.com URL that does not exist.
- Fix:
  - In `app/[locale]/(souq)/souq-site/layout.tsx`, export `generateMetadata` with `metadataBase: new URL(souqOrigin())`.
  - Give every page an absolute canonical built from `souqOrigin()` + `souqHref(locale, cleanPath)`. The canonical of a filtered or sorted page is the clean URL. The canonical of page 2 and later is itself (see H3).

### High

**H1. No robots.txt or sitemap on the Souq host.**
- Evidence: `routeSouqRequest` rewrites `/robots.txt` to `/ar/souq-site/robots.txt`, which does not exist, so the request returns 404 (measured). The marketplace `app/robots.ts` is never reached for this host, which is correct, since it would point at tallaby.com's sitemap.
- Fix:
  - Add route handlers `app/[locale]/(souq)/souq-site/robots.txt/route.ts` and `sitemap.xml/route.ts`. The proxy rewrite already lands there, the same pattern as the store's `storefront/[subdomain]/robots.txt`.
  - robots.txt: reuse `crawlRules()` (it already blocks training crawlers), add `Disallow: /search`, `/en/search`, `/*?*sort=` and the filter parameters (`store=`, `min=`, `max=`, `rating=`, `sale=`, `stock=`, `q=`), and set `Sitemap: https://souq.tallaby.com/sitemap.xml`.
  - **Do not disallow `page=`.** Paged listings are how crawlers reach stores 43–45 and products past page 1.
  - Sitemap: home, `/deals`, every clean category URL that is not thin (§6.1), and every store page, in both locales with `xhtml:link` alternates. Product pages are left out. Use `lastmod` from the newest listed product. Cache it with `revalidate = 3600`, like `app/sitemap.xml/route.ts`.
  - While `souq_indexable` is off, robots.txt may stay `Allow: /` (crawlers must be able to fetch pages to see the noindex). Do not use `Disallow: /`.

**H2. No hreflang, and the English pages are orphaned.**
- Evidence: no `alternates.languages` on any page, and no link to `/en` anywhere (crawl: 0 `/en/` links). There is no language switch in `souq-header.tsx` or `souq-footer.tsx`.
- Fix:
  - On every indexable page, set `alternates.languages = { ar: <unprefixed>, en: /en/…, 'x-default': <ar> }` with absolute Souq URLs. Reuse `buildLocalizedUrl`/`buildAlternates` from `lib/store-seo` where it fits.
  - Add an "English / العربية" link in the header or footer pointing at the same page in the other locale.

**H3. Pagination rule: noindex on page 2 and later works against discovery.**
- Evidence: spec §6 says filters, sort and page > 1 are noindex. `isIndexableSouqQuery` treats `page > 1` as non-indexable (`packages/lib/src/souq/souq-query.lib.ts:94-96`).
- Why it matters: Google's e-commerce pagination guidance is to give each page its own canonical and not to canonicalize to page 1. Pages that stay noindex for a long time are eventually crawled like nofollow, so products and stores that appear only on deep pages lose their link path.
- Fix (owner decision, a small change to §6):
  - Make `?page=N` (N > 1, no other parameters) `index, follow` with a self-canonical and a title suffix « — صفحة N » / " — page N".
  - If the owner keeps noindex, at least make it `noindex, follow`.
  - Return 404 (or 308 to the last page) when `page > pageCount`. Today `/deals?page=999` returns 200 empty.

**H4. Store pages get no followed link to their product pages, so the backlink promise is only half kept.**
- Evidence:
  - The only Souq links to a store's product URL are the two buy buttons, `rel="nofollow noopener"` (`souq-product-buy.client.tsx:133-149`).
  - "Visit store" on the product page goes to the *Souq* store page (`souq-sold-by.tsx:17,43-48`).
  - The Souq store page's «زيارة المتجر» (`s/[subdomain]/page.tsx:82-87`) is the only followed link to a store, and it goes to the store home.
- Fix:
  - On the Souq product page, add a plain followed text link to the store's product URL, for example «شوف المنتج على متجر X» / "View on X". Leave it without UTM parameters (the store's canonical already handles them; the Referer `souq.tallaby.com` is sent under `strict-origin-when-cross-origin`).
  - Keep `nofollow` on the buy and handoff links. Once F-118e lands they are `/souq/add?t=` token URLs, which must be `nofollow` and `noindex` anyway.
  - On the Souq store page, also link the store's own category pages if they exist.
  - Make the product page `noindex, follow` (C3) so these links are crawled.

**H5. A collapsed category serves a duplicate of its only child.**
- Evidence: `souqCategoryLinkTarget` (`packages/lib/src/souq/souq-categories.lib.ts:53-59`) skips a parent that has no direct products and exactly one child, but `findSouqCategory` still serves `/c/<parent>` with the same roll-up listing. Breadcrumbs link the parent slug directly (`c/[slug]/page.tsx:54`, `p/…/page.tsx:98`).
- Fix: in `c/[slug]/page.tsx`, when `souqCategoryLinkTarget(node).id !== node.id`, `permanentRedirect` to the target, or give the target as canonical, and leave it out of the sitemap. Let breadcrumbs link to `souqCategoryLinkTarget(n).slug`.

**H6. Over 200 KB of unused client messages and 1.24 MB of JavaScript on every Souq page.**
- Evidence: the layout wraps everything in `BaseMessagesProvider` (`souq-site/layout.tsx:21`; `components/layout/base-messages-provider.tsx`), which serialises all of `messages/<locale>.json` (202 KB in Arabic) into the RSC payload. The department bar is a client component built on Radix `NavigationMenu` (`souq-department-bar.tsx:1`).
- Fix:
  - Send only `pickMessages(messages, ['souq'])`, plus whatever the shared UI needs, as the root layout and tallaby.com already do (`i18n/client-messages.lib.ts`).
  - Consider a CSS-only (`:hover`/`:focus-within`, `<details>`) desktop mega menu, so the bar becomes a server component and the Radix chunk is dropped.
  - Lighthouse expects this to cut about 200 KB of unused JavaScript and about 150–250 KB of HTML per page.

**H7. Missing on-page SEO: meta descriptions, Open Graph, structured data.**
- Evidence:
  - Category, deals and search have no `description` (`c/[slug]/page.tsx:29-35`, `deals/page.tsx:12-15`).
  - No `openGraph` or `twitter` on any page.
  - No JSON-LD, although §9 calls for it.
- Fix:
  - Category description from the intro template, e.g. «تسوّق {N}+ منتج في {name} من متاجر مصرية مثل {A} و{B}. اطلب من المتجر مباشرة والدفع عند الاستلام.» (only claim cash on delivery if it is true for those stores; otherwise drop it).
  - `openGraph` with `siteName: 'سوق طلبي'`, `locale: ar_EG/en_US`, and an image (a Souq share card; the category tile or store banner through `/api/share-image`).
  - JSON-LD:
    - `WebSite` with a `SearchAction` (`/search?q={search_term_string}`) and `Organization` on home.
    - `BreadcrumbList` on category, store and product (the breadcrumb data already exists).
    - `ItemList` of the Souq product page URLs on category and store pages. Use `ListItem.url` only, with no `Product`/`Offer` (§9).
    - On store pages, a light `Store`/`Organization` with `name`, `logo`, `url` (the store's own URL) and `sameAs`. Leave out `aggregateRating` unless it is the store's own visible rating, to stay clear of Google's self-serving review rules.

### Medium

**M1. Titles and copy do not match how Egyptians search.**
- Today the category title is «الإلكترونيات — 573 منتج من متاجر مصرية | سوق طلبي», deals is «العروض | سوق طلبي», and the home title has no «مصر» or «اونلاين».
- Egyptian queries take the form «اسعار X في مصر», «X اونلاين», «عروض X», «ارخص/افضل X» (`docs/seo-research/keywords/suggest-ar.txt`). Jumia's pattern is «متجر للالكترونيات | 14236 + منتج | أفضل الأسعار - جوميا مصر».
- Suggested titles (route them through the `content-writer` skill):
  - Category: «{name} في مصر: أسعار وعروض من {N}+ منتج | سوق طلبي».
  - Deals: «عروض وخصومات اليوم في مصر | سوق طلبي».
  - Home: «سوق طلبي: تسوّق اونلاين من متاجر مصرية».
  - Store: «{store}: منتجات وأسعار | سوق طلبي».
- Round the count (e.g. «570+») so the title doesn't change every day.
- Jumia places 150–180 words of copy and an FAQ *below* the grid. A short below-grid block on department pages (templated, no AI) would add depth without pushing products down.

**M2. Category, store and product pages render on every request with `no-store`.**
- Evidence: the build table above. `searchParams` forces dynamic rendering, and the product page has no `generateStaticParams`.
- Fix:
  - Product page: `export function generateStaticParams(){ return [] }` with `export const revalidate = 300` (ISR at runtime; the page reads no request API). This removes the 1.3 s cold render for repeat visitors and enables CDN caching and bfcache.
  - Category and store: let the proxy rewrite requests with **no query string** to a static twin route (e.g. `/c/[slug]` vs `/c/[slug]/q`) that is ISR, and send only filtered or sorted requests to the dynamic one. That way crawlers and most landings get cached HTML.

**M3. The product canonical can disagree with the store's own canonical.**
- Evidence: `storeProductUrl` (`lib/souq/souq-links.lib.ts:34-41`) builds `/<locale>/products/<slug>` from the Souq page's locale alone. The store's canonical (`storeAlternates`, `lib/store-seo/store-seo.lib.ts:112-128`) drops locales the store doesn't support and uses each language's strict slug (`storeProductPaths` in the store product page).
- Why it matters: for an Arabic-only store, `/en/p/...` on Souq canonicals to `/en/products/...`, which in turn canonicalizes to the Arabic URL, a canonical chain.
- Fix: compute the Souq canonical with the same helper (`storeAlternates(store, locale, paths).canonical`), or always use the store's x-default URL.

**M4. Prefetch storm.** Each listing card has three `next/link` (name, store, button), and viewport prefetch fires 16–36 RSC requests per page load, each against a dynamic route.
- Fix: `prefetch={false}` on card buttons and store links (keep it on the name link), or for all card links on phones.

**M5. Accessibility and Lighthouse polish.**
- Muted intro text fails contrast on category (`color-contrast`).
- Card titles are `<h3>` under the page `<h1>` with no `<h2>` on category grids (`heading-order`).
- The store-name link in cards is 16 px tall (`target-size`).
- Fix: darker muted token for the intro, an sr-only `<h2>` for the results, and `min-h-6` (24 px) on the store link.

**M6. Store discovery depends on listings.** Three of 45 stores are reachable only through pagination, and home shows only 8 featured stores.
- Fix: add a `/stores` directory page (indexable, A–Z or by category, linked from header or footer and in the sitemap). It also gives «متاجر اونلاين في مصر» queries a landing page.

### Low

**L1. Mega-menu sub-categories are missing from the server HTML.** Radix `NavigationMenuContent` renders only when open. Sub-categories are still reachable through chips (depth 2–3, measured), so this is low. The fix comes with the CSS-only menu in H6.

**L2. Card images have `alt=""`.** That is acceptable, since the name is the link text and Souq product pages are noindex. Give the gallery's thumbnails the name too.

**L3. Wrong manifest and analytics on Souq.**
- `/manifest.webmanifest` on the Souq host serves the tallaby.com marketplace manifest (`app/manifest.ts`).
- GA4 (`gtag`) loads on Souq from the root layout (about 200 ms of main thread on mobile). Decide whether Souq should have its own GA stream and consent banner behaviour.

**L4. Category slugs.** Slugs are single, ASCII and English in both locales (matching noon's `/egypt-ar/electronics/` and Jumia's `/ar/electronics/`). Keep them. Uppercase variants 404, which is fine. Unknown parameters are dropped by `parseSouqQuery`, so the canonical (C4) covers them.

**L5. Status codes are good.** Unknown categories, stores and products return a real 404 (measured), the `souk.` alias returns 308, and `/ar/` and trailing-slash variants return 308. Keep it that way: `notFound()` runs before any Suspense boundary, so the status is set before streaming. Adding a `loading.tsx` to the Souq segment would turn these into soft 404s (200).

## (c) Product pages: noindex together with a cross-domain canonical

**What the code does today.** The product page sends `robots: noindex, nofollow` plus `canonical` = the store's product URL (`p/[subdomain]/[slug]/page.tsx:61-70`). The buy links are `nofollow`.

**What Google says:**

- Google's canonicalization doc: *"We don't recommend using noindex to prevent selection of a canonical page within a single site … rel=canonical link annotations are the preferred solution."* That advice is about choosing among same-site duplicates, where you want the signals merged.
  Source: https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
- For **syndicated copies on another site**, Google's troubleshooting doc says: *"The canonical link element is not recommended for those who want to avoid duplication by syndication partners … The most effective solution is for partners to block indexing of your content."*
  Source: https://developers.google.com/search/docs/crawling-indexing/canonicalization-troubleshooting
- John Mueller, October 2024: use noindex if *"you really don't want this content to be shown at all in Search"*, use rel=canonical if you want everything combined, and *"you can also do both"*. In both-tags cases Google has historically preferred the canonical.
  Sources: https://www.seroundtable.com/google-on-when-to-use-noindex-or-canonical-38146.html and https://searchenginejournal.com/google-dont-mix-noindex-relcanonical/262607
- Mueller has also said it is *not defined* whether signals pass from a noindexed page through its canonical.
  Source: https://www.seroundtable.com/no-indexed-canonical-google-signals-33486.html

**Recommendation.** Souq product pages are syndicated copies on another host (and on another registrable domain whenever the store has a custom domain), and the owner wants them never to outrank the store (D3, D11).

1. **Keep `noindex`.** It is the only signal that *guarantees* Souq never competes with the store, and it is Google's recommended tool for syndication.
2. **Keep the canonical, but only if it is the exact same URL the store page declares as its own canonical.** Fix M3 first. Keeping both tags is allowed (Mueller 2024). It does no harm, it tells Google where the original lives, and other engines (Bing, Yandex) use it. Do not count on it to pass ranking signals. If keeping the two URLs identical turns out to be hard, drop the canonical rather than send a canonical chain.
3. **Change `nofollow` to `follow`** (`noindex, follow`). Links on the page must be crawled for it to help anything.
4. **Send link equity through followed links, not through the canonical:**
   - Followed links from indexable Souq pages: the store page's «زيارة المتجر» to the store home already exists.
   - A new plain followed link on each Souq product page to the store's product URL (H4).
   - Optionally, links from Souq store pages to the store's category URLs.
   - The buy and handoff links stay `nofollow`, and the token URLs are also `noindex`.
5. Leave Souq product pages out of the sitemap, and keep the product photos and descriptions only on the store's page in structured data (no `Product`/`Offer` on Souq, as §9 says).

## (d) What must be true before `souq_indexable` goes on

1. **C1 and C2 fixed.** Mobile LCP under 2.5 s on home, category, store and product (re-run Lighthouse), and page weight under about 2 MB.
2. **C3:** one `souqRobots()` decision. The switch turns on index and follow for home, deals, store, clean category (≥ 6 products) and page N if H3 is accepted; `noindex, follow` everywhere else; never `nofollow`. The proxy header obeys the same switch.
3. **C4 and H2:** an absolute Souq `metadataBase`, a self-canonical on every indexable URL (parameters stripped), and `ar` / `en` / `x-default` hreflang. A language link is visible.
4. **H1:** a Souq `robots.txt` (sitemap line; search, sort and filter disallowed; paging allowed) and `sitemap.xml` (home, deals, stores, non-thin categories; ar and en alternates). Check both with curl on the Souq host.
5. **H5:** collapsed categories redirect or canonicalize to their target. Thin categories are noindex and left out of the sitemap.
6. **H7:** a meta description and OG image on home, category, deals and store; `WebSite` + `SearchAction`, `BreadcrumbList` and `ItemList` JSON-LD that pass the Rich Results Test.
7. **Product pages** (section (c)): `noindex, follow`, the canonical equals the store's own canonical, and a followed "View on store" link exists. F-118e handoff links are `nofollow`, and the `/souq/add` route is `noindex`/`no-store`.
8. **Soft 404s:** a page past the end returns 404 or redirects. Unknown category, store or product pages stay real 404s (L5).
9. **Search Console:** add a Domain property for `tallaby.com` (it covers `souq.` and every store subdomain) or a URL-prefix property for `https://souq.tallaby.com`, submit the sitemap, and spot-check `site:souq.tallaby.com` after a week for any product URL indexed by mistake.
10. **Accessibility:** M5 fixed (contrast, heading order, target size).

## Competitor patterns (for reference)

**Jumia Egypt** (fetched `/ar/electronics/`):

- Title: «متجر للالكترونيات | 14236 + منتج | أفضل الأسعار - جوميا مصر».
- H1: one word.
- 150–180 words of SEO copy plus an FAQ *below* the grid.
- Brand filters live in the path (`/ar/electronics/samsung/`); other filters and sort use the query string.
- Pagination is `?page=N`, numbered.

**noon Egypt:** `/egypt-ar/<slug>/` and `/egypt-en/<slug>/`, locale and country in the path. A direct fetch timed out, so this comes from search results only.

**amazon.eg:** returned 503 to the fetcher.

**What Souq should copy:**

- Count plus «أفضل الأسعار» / «مصر» in titles.
- Copy below the grid.
- Numbered `?page=` links that stay crawlable.

**What it already matches:** short ASCII category slugs.
