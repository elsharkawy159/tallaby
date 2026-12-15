# Liquid library: testimonials (F-146, plan Task 6 pilot)

Mapping of the 14 tree designs in `packages/store-sections/src/designs/testimonials/` to kit sections and
library entries. Build brief for the implementer of Task 6 (testimonials). Read with the spec
(`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and `templates/kit/README.md`.

Counts: **14 designs → 2 kit sections (both new) → 14 entries → 0 dropped.**

## 1. Distinct structures found

No design reads store data: every review is typed text (`_shared.ts` `REVIEWS`: initial, name, city, rating,
text), and there is no reviews object for code (`code/liquid-objects.ts` has `product.rating` and
`review_count` only, no review texts). So every review is a **block** written by the seller.

| Structure | Designs |
|---|---|
| A grid of review cards (+ heading, optional button) | testimonials-classic (3 on a band), -ruled (hairline-ruled row), -wall (3 uneven columns, alternating tint, button), -photos (photo on top + rating chip + "bought" line), -products (product chip on top), -carousel (band, average in the heading, product row at the foot), -photo-cards (brand band, 2 wide cards: product photo with the name strip + quote + product name and price), -videos (9:16 clips, name and product under) |
| Cards plus a rating summary (average, count, bars) | testimonials-rating (score card with bars + 2 cards + link), -summary (title, average, bars, button + 2-column cards), -bento (brand tile with the average + 1 big and 2 small quote tiles) |
| One quote large and centred | testimonials-spotlight (quote icon, stars, author, a row of other reviewers' initials), -quote (eyebrow, soft quote mark, stars, name and city, narrow) |
| Chat bubbles (customer and store reply) | testimonials-chat |

Interactivity: videos only (`t.video`, 4 players). The trees have no slider (the "carousel" designs are grids).

## 2. Kit sections

### 2.1 `testimonials` (new, `sections/testimonials.ts`)

One section for every layout above except chat. Block `review`:

| id | type | notes |
|---|---|---|
| `quote` | textarea | the review; card hides when quote, image and video are all empty |
| `name` | text | the initial is `name | slice: 0` (no separate setting) |
| `place` | text | city |
| `rating` | range | 1–5, step 1, default 5 |
| `image`, `image_alt` | image_picker / text | `media: photo` / `photo-side` (product shots, never people) |
| `video` | video_url | `media: video`; `store_element 'video'` with `poster: image` |
| `product` | product | picked product: its photo, title, price and url (real price) |
| `product_title` | text | fallback name when no product is picked (presets can't pick store products) |
| `link` | url | product row / chip link when no product is picked |

Section settings:

| id | type | options / default |
|---|---|---|
| `layout` | select | `grid` \| `ruled` (hairline cells, no card) \| `wall` (3 columns, middle column offset, alternate cards tinted) \| `quote` (first review large and centred) \| `bento` (summary tile + first review spanning 2 columns + 2 tiles) |
| `columns` | range | 1–4, default 3 (tablet `min(columns,2)`, phone 1) |
| `card` | select | `paper` (page colour, radius) \| `bordered` (hairline border) \| `tinted` (`--sf-shelf`) |
| `media` | select | `none` \| `photo` (photo on top, rating chip on it) \| `photo-side` (photo beside the quote, name on a dark strip) \| `product-chip` (product thumb + name at the top) \| `product-row` (hairline + "Reviewed" product row at the foot) \| `video` (9:16 player) |
| `summary` | select | `none` \| `inline` (average + stars under the heading) \| `column` (start column: average, count, 5 bars, button) \| `tile` (brand tile, `bento`) |
| `tone` | select | `page` \| `shelf` \| `brand` (heading on `--sf-brand-ink`, cards stay paper) |
| `align` | select | heading `start` \| `center` |
| `eyebrow`, `heading`, `line` | text | heading (`h2`; in `quote` layout the quote is the `h2` and `heading` is the eyebrow-sized label) |
| `button`, `link` | text/url | under the cards (`all_position`-like: in `summary: column` it sits under the bars) |
| `show_stars` | checkbox | default true |
| `show_initials` | checkbox | round initial beside the name (default true) |
| `verified_text` | text | small line under the name ("Verified buyer"); default **empty** (§4 risk 2) |
| `quote_icon` | checkbox | big quote mark (`quote` layout) |
| `others` | select | `quote` layout only: `hide` \| `initials` (the other reviews as a row of initials) |
| `count_text` | text | summary count line with a `[count]` token, e.g. «من [count] تقييمات» / "from [count] reviews" (`| replace: "[count]", n`) |

The summary is **computed in Liquid from the blocks** (sum of `rating` / number of reviews, rounded to one
decimal; bars = count per star / total, as `width: N%`), exactly as testimonials-summary does today, so it is never a
made-up number. `max_blocks` 12, 1 block type. Code actions/elements: `store_element 'video'` (≤ 12, under
`MAX_STORE_ELEMENTS` 20). Settings total ≈ 19.

### 2.2 `testimonials-chat` (new, `sections/testimonials-chat.ts`)

A different structure (two-sided bubbles, store replies), kept separate so `testimonials` stays readable.

| id | type | options / default |
|---|---|---|
| `eyebrow`, `heading`, `line` | text | the start column (eyebrow with the dot label) |
| `panel_side` | select | chat column `end` \| `start` |
| `tone` | select | chat panel `shelf` \| `page` |

Block `message`: `from` (select `customer` \| `store`), `name` (text, customer only), `text` (textarea), `time`
(text). `max_blocks` 12. Store bubbles on the end side in `--sf-brand`/`--sf-brand-ink`. Code actions: none.
Settings 5.

## 3. Mapping

Entry ids keep the design ids. Each entry gets its review blocks from `REVIEWS` (same slices as the tree).

| Design | Kit section | Entry id | Preset settings (+ blocks) |
|---|---|---|---|
| testimonials-classic | testimonials | `testimonials-classic` | `layout: grid, columns: 3, card: paper, tone: shelf, media: none, summary: none`; 3× `review` (REVIEWS 0–2) |
| testimonials-ruled | testimonials | `testimonials-ruled` | `layout: ruled, columns: 3, media: none`, eyebrow; 3× `review` |
| testimonials-wall | testimonials | `testimonials-wall` | `layout: wall, columns: 3, card: paper, align: center`, button «كل الآراء» (link `/products`); 6× `review` |
| testimonials-photos | testimonials | `testimonials-photos` | `layout: grid, columns: 4, card: paper, media: photo`; 4× `review` with `image` slots 2–5 |
| testimonials-products | testimonials | `testimonials-products` | `layout: grid, columns: 4, card: bordered, media: product-chip`, eyebrow, button «كل المنتجات»; 4× `review` with `product_title`, `image` slots 0–3, `link: /products` |
| testimonials-carousel | testimonials | `testimonials-carousel` | `layout: grid, columns: 4, card: paper, tone: shelf, align: center, media: product-row, summary: inline`; 4× `review` with `product_title`, image slots 0–3 |
| testimonials-photo-cards | testimonials | `testimonials-photo-cards` | `layout: grid, columns: 2, card: paper, tone: brand, align: center, media: photo-side`; 4× `review` with `product_title`, image slots 1–4 (no typed price, §4) |
| testimonials-videos | testimonials | `testimonials-videos` | `layout: grid, columns: 4, media: video, show_stars: false, show_initials: false`, eyebrow; 4× `review` (`name`, `product_title`, `video` empty, poster `image` slots 4–7, no quote) |
| testimonials-rating | testimonials | `testimonials-rating` | `layout: grid, columns: 1, summary: column, card: paper`, eyebrow badge, `count_text`, button «كل التقييمات» as a text link; 2× `review` |
| testimonials-summary | testimonials | `testimonials-summary` | `layout: grid, columns: 2, card: bordered, summary: column`, heading, button «تسوّق الأكثر مبيعًا»; 4× `review` |
| testimonials-bento | testimonials | `testimonials-bento` | `layout: bento, summary: tile, card: tinted, show_initials: true`; 3× `review` |
| testimonials-spotlight | testimonials | `testimonials-spotlight` | `layout: quote, tone: shelf, quote_icon: true, others: initials`; 5× `review` (the first is the spotlight quote) |
| testimonials-quote | testimonials | `testimonials-quote` | `layout: quote, tone: page, quote_icon: true, others: hide, show_initials: false`, eyebrow «آراء العملاء»; 1× `review` |
| testimonials-chat | testimonials-chat | `testimonials-chat` | `panel_side: end, tone: shelf`, eyebrow «من الواتساب», heading; 4× `message` as the tree: customer (REVIEWS 0), store reply, customer (REVIEWS 1), customer (REVIEWS 3), with their times |

Dropped: none. testimonials-spotlight and testimonials-quote are close (both one big quote) but differ in band,
initials row and weight; kept as two entries of one section, so they cost nothing.

## 4. Risks

1. **No review data.** Liquid exposes no store reviews, so every entry is seller-written, as the trees are. A
   "real reviews" variant (`product.rating` is all there is) needs a renderer/data task (e.g. an
   `review_list` setting); out of scope for the pilot. The empty-store render is therefore the preset blocks.
2. **Fake facts in the tree copy** (template-copywriter: no fake facts, no promises):
   - testimonials-bento "Average of 12,400 reviews", testimonials-rating "4.8 from 2,312 reviews" with fixed
     78/15/4/2/1 % bars, testimonials-carousel "4.8": replace with the **computed** average and count from the
     blocks (testimonials-summary already does this).
   - "Verified buyer" / «مشتري مؤكد» / «اشترى من المتجر» on seller-typed quotes is a claim the store can't
     prove: `verified_text` defaults to empty; the seller may turn it on.
   - testimonials-carousel's line «تقييمات حقيقية من طلبات تم تسليمها» and testimonials-photo-cards' typed prices
     («٦٥٠ ج.م») are claims/fake prices: drop the line, and show a price only from a picked `product`.
   - Default names and cities («مريم أ.»، القاهرة) are demo reviewers presented as customers: keep only if the
     owner accepts them as clearly replaceable demo copy (the trees ship them today); flag in the review.
3. **Product per review.** A preset can't pick a store's product ids, so `product` is empty in every entry and the
   card falls back to `product_title` + `image` + `link`. Check the inspector's `product` picker works inside
   blocks (`code/code-props.ts` `codeNodeRefs` reads block settings).
4. **Video in a loop.** `store_element 'video'` inside `{% for block in section.blocks %}` must accept
   `block.settings.video`; an empty url draws nothing (`code/store-elements.test.tsx:79`), so the kit draws the
   poster `<img>` itself when the url is blank, as for the hero video. 12 blocks ≤ `MAX_STORE_ELEMENTS` (20).
5. **Arithmetic in Liquid.** Average and bars need `plus`, `divided_by` (float: divide by `count | times: 1.0`),
   `round: 1`, and Arabic digits in the Arabic page (check the `format_number` filter used by
   `code/from-tree/lists.ts`). Test: 0 blocks (no summary drawn), 1 block, mixed ratings, ar and en.
6. **No accent token.** The wall's alternating accent cards, rating bars and star colour use the tree's `accent`;
   the kit has no `--sf-accent` (see hero report risk 5). Use `var(--sf-accent, var(--sf-brand))` for stars/bars
   and `--sf-shelf` for the tinted cards until the owner decides.
7. **Limits.** `testimonials`: ≈ 19 settings, 1 block type with 10 settings (≤ 20), `max_blocks` 12; fits.
