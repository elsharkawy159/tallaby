# Liquid library: products (F-146, plan Task 6 pilot)

Mapping of the 20 tree designs in `packages/store-sections/src/designs/products/` to kit sections and library
entries. Build brief for the implementer of Task 6 (products). Read with the spec
(`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2), `templates/kit/README.md`,
`kit/snippets/product-parts.ts` and `kit/snippets/product-card.ts`.

Counts: **20 designs → 3 kit sections (1 extended and merged with `products-rail`, 2 new) → 20 entries → 0 dropped.**

## 1. Distinct structures found

Every design is a heading plus a bound `productList` (no typed products). They differ in:

| Structure | Designs |
|---|---|
| Heading + one list of cards (grid, or a row that swipes on phones), optional link chips | products-classic, -grid, -rail, -centered-row, -carousel, -boxed, -minimal, -shelf, -tabbed, -tabs-grid, -category-tabs, -category-carousel |
| One product large + (optionally) a few small | products-feature (featured + 2×2 newest), products-bento (1st best seller in a tile + 4), products-deal (1 discounted product, countdown) |
| A text/photo panel beside the products (cards or slim rows) | products-panel-rail (brand panel + 3 cards), products-spotlight (collection photo on a fade + 3 cards), products-campaign (campaign photo + ruled rows), products-list (title column + 2 columns of rows), products-rows (2 columns of ruled rows, no panel) |

Sources used: `newest`, `best-sellers`, `featured`, `discounted`, `all`, `category` (`categoryIndex: 1`). All exist in
`code/list-source.ts` (`PRODUCT_LIST_SOURCES`, `category_index` 1–8, limit ≤ 24). Category lists: products-category-tabs
(first 3 categories as tab links) and products-category-carousel (the category's name and link as the heading).
"Tabs" in every design are **links** (the trees say so), so no tabs behaviour is needed. Interactivity: countdown
(deal), wishlist heart (category-carousel, spotlight, boxed), phone swipe rows (CSS, as today's kit rail).

Card looks in the trees: `productCard` (white bordered, solid button), `premiumCard` (borderless, slim button),
`plainCard` (portrait), `centeredCard` (flat, centred), boxed (bordered on a band + rating), minimal (soft square
frame, centred). They fold into the kit's card styles plus one new style (`centered`).

## 2. Kit sections

All three share the card snippet (`snippets/product-card.ts`) and `productCardSettings` (`add`, `choose`, `sold`,
`actions`), so "Switch look" keeps the seller's labels. **The card style becomes a runtime setting**: the card
CSS ships all styles (`productCardCss` returns BASE + every style; ≈ 5 KB) and the markup uses
`pc--{{ s.card_style }}`.

Card snippet additions (all optional, all hide cleanly):

| id | type | options / default |
|---|---|---|
| `card_style` | select | `plain` \| `framed` \| `overlay` \| `shelf` \| `centered` (new: flat, centred name and price, photo on a soft square, button under) (default `plain`) |
| `photo_ratio` | select | `stage` (site product stage, today) \| `square` \| `portrait` (default `stage`) |
| `show_rating` | checkbox | stars + `review_count` when `product.rating` (default false) |
| `show_sale` | checkbox | `-{{ product.discount_percent }}%` chip on the photo (default true) |
| `wishlist` | checkbox | heart button `data-tl-action="wishlist" data-tl-product` on the photo (default false) |

### 2.1 `products-grid` (extend `sections/products-grid.ts`; absorbs `products-rail`)

Build-time `cardStyle` → `card_style`; the separate `products-rail` kit file goes (`productsRail()` becomes a thin
alias returning `productsGrid()`, so one file; a theme that placed it passes `layout: "rail"`). Today only
`productsGrid({ cardStyle })` is used by themes (Hareer, Pure, Loaf): move the option to the setting in their `home.ts`.

| id | type | options / default |
|---|---|---|
| `layout` | select | `grid` \| `rail` (sideways on every screen, today's rail) \| `grid-rail` (grid from 768px, swipe on phones) (default `grid`) |
| `columns` | range | 2–6, default 4 (desktop; tablet `min(columns, 3)`, phone 2; written as `style="--cols: {{ s.columns }}"`) |
| `align` | select | heading `start` \| `center` |
| `tone` | select | `page` \| `shelf` (band on `--sf-shelf`) |
| `eyebrow` | text | small line over the heading |
| `all_position` | select | `head` ("View all" at the heading's end, today) \| `foot` (outlined button under the list) |
| `links` | select | `none` \| `blocks` (the `link` blocks) \| `categories` (the `categories` list as links) |
| `links_style` | select | `pills` (first one filled) \| `underline` (first bold over a bar) \| `chips` (outlined) |
| `categories` | collection_list | `{ source: "top", limit: 3 }`, limit 8: tab links, or the heading when `title_from: category` |
| `title_from` | select | `text` (`heading`) \| `category` (first record of `categories`: its title as `h2`, its url as "View all") |

Existing: `heading`, `line`, `button`, `link`, `items` (product_list, limit 24 max), card settings. Blocks: `link`
(`label` text, `url` url), `max_blocks` 6. Code actions: `add-to-cart`, `wishlist`. Settings total ≈ 26.

### 2.2 `products-feature` (new, `sections/products-feature.ts`)

| id | type | options / default |
|---|---|---|
| `layout` | select | `feature` (big product start, 2×2 end) \| `bento` (big product in a shelf tile spanning 2 columns, 4 tiles) \| `deal` (one product only: photo, name, rating, price + old price + `-x%`, countdown, full-width button, on a paper card over `--sf-shelf`) |
| `eyebrow`, `heading`, `line` | text | section heading (deal: `eyebrow` is the badge) |
| `kicker` | text | small line over the big product's name («اختيار الأسبوع») |
| `featured` | product_list | `{ source: "featured", limit: 1 }`, limit 1 |
| `items` | product_list | `{ source: "newest", limit: 4 }`, limit 4 (ignored by `deal`) |
| `ends_at` | datetime | deal end (`store_element 'countdown'`); empty → no countdown (as the tree) |
| `countdown_caption` | text | «ينتهي العرض خلال» / "Ends in" |
| `tone` | select | `page` \| `shelf` |

Plus card settings. Empty `featured` → the small list shows alone (feature) / nothing at all (deal). Code actions:
`add-to-cart`, `wishlist`; store element `countdown`. Settings total ≈ 20.

### 2.3 `products-showcase` (new, `sections/products-showcase.ts`)

| id | type | options / default |
|---|---|---|
| `panel` | select | `plain` (title column, page colour) \| `shelf` \| `brand` (`--sf-brand`/`--sf-brand-ink`) \| `photo` (image with dark scrim ≥ `SCRIM_MIN_ALPHA`, white copy) \| `none` |
| `panel_side` | select | `start` \| `end` |
| `panel_width` | select | `quarter` (1/4) \| `third` (1/3) \| `half` \| `wide` (3/5) |
| `list_style` | select | `cards` \| `rows` (72px photo, name, price, cart; hairline between rows) |
| `columns` | range | 1–4 (cards: across; rows: number of row columns), default 3 |
| `image`, `image_alt` | image_picker/text | `photo` panel; hidden otherwise |
| `eyebrow`, `heading`, `line`, `button`, `link` | text/url | panel copy (heading `h2`) |
| `row_title` | text | small line over the list («من المجموعة») |
| `items` | product_list | `{ source: "newest", limit: 3 }`, limit 12 |
| `rail_phone` | checkbox | cards swipe on phones (default false) |

Plus card settings. Phones: panel first, then the list. Code actions: `add-to-cart`, `wishlist`. Settings ≈ 22.

## 3. Mapping

Entry ids keep the design ids. Copy (eyebrow/heading/line) comes from the design's `L()` texts unless §4 flags it.

| Design | Kit section | Entry id | Preset settings |
|---|---|---|---|
| products-classic | products-grid | `products-classic` | `layout: grid-rail, columns: 4, card_style: framed, photo_ratio: stage`, eyebrow + heading, `all_position: head`, items `newest` 8 |
| products-grid | products-grid | `products-grid` | `layout: grid, columns: 4, card_style: plain, photo_ratio: square`, heading + line, items `newest` 8 |
| products-rail | products-grid | `products-rail` | `layout: grid-rail, tone: shelf, card_style: plain, photo_ratio: portrait`, eyebrow, items `best-sellers` 8 |
| products-centered-row | products-grid | `products-centered-row` | `layout: grid, columns: 6, align: center, card_style: centered`, eyebrow + line, items `best-sellers` 6 |
| products-carousel | products-grid | `products-carousel` | `layout: grid-rail, columns: 4, card_style: plain, photo_ratio: portrait`, items `best-sellers` 4 |
| products-boxed | products-grid | `products-boxed` | `layout: grid-rail, tone: shelf, card_style: framed, show_rating: true, wishlist: true`, items `best-sellers` 8 |
| products-minimal | products-grid | `products-minimal` | `layout: grid, columns: 5, align: center, card_style: centered, links: blocks, links_style: underline, all_position: foot`, 3× `link` (newest/best/top-rated sorts), items `best-sellers` 10 |
| products-shelf | products-grid | `products-shelf` | `layout: grid, columns: 3, align: center, card_style: framed, photo_ratio: portrait, links: blocks, links_style: pills, all_position: foot`, eyebrow, 3× `link`, items `newest` 6 |
| products-tabbed | products-grid | `products-tabbed` | `layout: grid, columns: 4, card_style: framed, links: blocks, links_style: chips`, 3× `link`, items `newest` 8 |
| products-tabs-grid | products-grid | `products-tabs-grid` | `layout: grid, columns: 4, align: center, card_style: plain, links: blocks, links_style: chips, all_position: foot`, 3× `link`, items `newest` 8 |
| products-category-tabs | products-grid | `products-category-tabs` | `layout: grid, columns: 5, align: center, card_style: centered, links: categories, links_style: underline`, `categories` `top` 3, items `newest` 10 |
| products-category-carousel | products-grid | `products-category-carousel` | `layout: rail, card_style: plain, photo_ratio: square, wishlist: true, title_from: category`, `categories` `{ all, limit 1 }`, items `{ category, category_index: 1, limit 8 }` |
| products-feature | products-feature | `products-feature` | `layout: feature`, heading, `kicker`, featured `featured` 1, items `newest` 4, `card_style: plain` |
| products-bento | products-feature | `products-bento` | `layout: bento`, heading, featured `{ best-sellers, 1 }`, items `{ best-sellers, 4, offset: 1 }` |
| products-deal | products-feature | `products-deal` | `layout: deal, tone: shelf, show_rating: true`, eyebrow «عرض اليوم», featured `{ discounted, 1 }`, `ends_at` empty |
| products-panel-rail | products-showcase | `products-panel-rail` | `panel: brand, panel_side: start, panel_width: quarter, list_style: cards, columns: 3, card_style: framed`, items `featured` 3 (copy: §4 risk 3) |
| products-spotlight | products-showcase | `products-spotlight` | `panel: photo, panel_width: third, list_style: cards, columns: 3, rail_phone: true, wishlist: true, photo_ratio: portrait`, `row_title`, image slot 2, items `newest` 3 |
| products-campaign | products-showcase | `products-campaign` | `panel: photo, panel_width: wide, list_style: rows, columns: 1`, image slot 3, items `best-sellers` 4 |
| products-list | products-showcase | `products-list` | `panel: plain, panel_width: third, list_style: rows, columns: 2`, eyebrow + heading + line, items `newest` 10 |
| products-rows | products-showcase | `products-rows` | `panel: none, list_style: rows, columns: 2`, heading over the list, items `all` 8 |

Dropped: none. Near-duplicates the owner may want to merge after seeing the pilot: products-carousel ≈
products-rail without its band; products-tabbed ≈ products-tabs-grid (chips at the end vs centred).

## 4. Risks

1. **Category carousel needs two settings in step.** A `collection_list` from a source has **no products**
   (`code/render-code.server.tsx:255`, "Their own products aren't loaded"), so the heading (category name and link)
   and the products are two settings: `categories { offset: n-1, limit 1 }` and `items { source: category,
   category_index: n }`. A seller who changes one gets a mismatched heading. Options: (a) accept and document; (b)
   add a `category_place` handling in the inspector that writes both; (c) renderer work: let a `collection` picked
   by place load its products (cost: one query). Recommend (a) for the pilot, (c) later.
2. **Card style becomes runtime.** Changes the composed file of every theme using `productsGrid({ cardStyle })`
   (Hareer, Pure, Loaf); their tests and `entries of one kit share one file` must pass. The card's CSS grows by
   the three unused styles (≈ 3–4 KB); check the 32 KB cap with `BASE_CSS`.
3. **Fake facts / prices in copy.** products-panel-rail's heading «هدايا تحت ١٠٠٠ جنيه» names a price and a
   currency the store may not use: replace with neutral copy (template-copywriter). products-deal's tree shows
   placeholder "4.8" and "EGP 250" only as bound placeholders; in Liquid read `product.rating`, `price`,
   `compare_at_price`, `discount_percent` (all exposed in `LiquidProduct`).
4. **Deal source.** `discounted` must return a product with `compare_at_price`; an empty store or no sale draws
   nothing at all (keep the tree's rule). Add the empty-store render test.
5. **Rail arrows.** The tree's category carousel has desktop arrows (`rail: true`). The kit rail has none (CSS
   scroll only). Optional: `data-rail-wrap`/`data-rail`/`data-rail-step` (carousel runtime) work in code but, like
   the carousel, are not documented in `code-actions.ts`; add them with the hero's carousel contract task if wanted.
6. **Second photo on hover** (premium card, motion v2) is not in the kit card; `product.images[1]` exists, so it
   can be added later as CSS-only; not needed for parity of layout.
7. **Limits.** `products-grid` ≈ 26 settings + 1 block type; lists ≤ 24 (`MAX_LIST_LIMIT`); fine.
