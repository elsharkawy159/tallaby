# Liquid library: promotions (F-146, plan Task 6)

Mapping of the 14 tree designs in `packages/store-sections/src/designs/promotions/` to kit sections and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **14 designs → 3 new kit sections (`promo-tiles`, `promo-offer`, `promo-strip`) + 2 reused (`text-marquee`,
`products-feature`) → 13 entries, 1 dropped.**

## 0. The rule for this category

A promotion is the seller's own announcement. A preset may be published unedited, so it never states a discount, a
coupon, free shipping, a spend threshold or an end date as fact (template-copywriter §4; `OFFER_COPY`). The presets
announce something new or a collection ("New in", "Best sellers", "The new season's range"). The seller's own
figure (`value`), code (`code`) and countdown (`ends_at`) are settings, labelled as theirs and empty by default; each
part hides while empty. The countdown is the store's `countdown` element (`{% store_element 'countdown' %}`), which
hides itself once the date has passed. A product price is only ever the product's own (`promo-sticker`).

## 1. Distinct structures

| Structure | Designs |
|---|---|
| 2–4 photo tiles, each with a badge, title, line and link | promo-campaign-tiles (words on the photo), -bento (one tall + two stacked, chip and paper label), -pair (coloured cards, round photo), -twin (coloured cards, square photo) |
| One announcement with optional photo, figure, code, countdown | promo-banner-fullbleed, -countdown (photo banner), -deal (three-part panel), -coupon (ticket), -percent (big figure) |
| A slim line of short messages | promo-shipping (pill with icon and link), -ticker (coloured band, code pill, starred messages) |
| Already a kit section | promo-marquee (`text-marquee`), promo-sticker (`products-feature` `deal`) |
| A table of spend tiers | promo-tiers |

## 2. Kit sections

### 2.1 `promo-tiles` (new)

`layout` (`overlay` \| `bento` \| `cards`), `image_shape` (`round` \| `square`, cards), `heading`, `button`/`link`
(view-all). Block `tile` (max 4): `image`, `image_alt`, `badge`, `title`, `line`, `button`, `link`. A tile with no
title and no photo is skipped; none = nothing. A bento tile is one link (no button inside). Cards alternate brand /
accent colour.

### 2.2 `promo-offer` (new)

`layout` (`banner` \| `deal` \| `ticket` \| `figure`), `tone` (`page` \| `shelf`), `eyebrow`, `heading`, `line`,
`value` and `value_line` (the seller's figure or word), `code` (the seller's code), `ends_at` (datetime) and
`countdown_caption`, `button`, `link`, `image`, `image_alt`. The ticket's stub shows a tag mark without a value.
Banner headings are `h2` (the hero kit's `h1` would be wrong mid-page).

### 2.3 `promo-strip` (new)

`layout` (`pill` \| `band`), `tone` (`shelf` \| `brand` \| `accent`), `icon` (`sparkle` \| `truck` \| `tag` \| `gift`
\| `box` \| `none`), `code`, `button`/`link`. Block `message` (max 6). Empty messages skipped; nothing left (no
message, code or link) = nothing.

## 3. Mapping

| Design | Kit section | Entry id | Preset (tree copy → new copy) |
|---|---|---|---|
| promo-banner-fullbleed | promo-offer | `promo-banner-fullbleed` | banner; "End of season sale, up to 40% off" → "The new season's range", link newest |
| promo-countdown | promo-offer | `promo-countdown` | banner; "The weekend offer" → "New in store"; `ends_at` empty (no countdown until the seller sets a date), caption "Starts in" |
| promo-deal | promo-offer | `promo-deal` | deal; "Save 25%" and "30 Nov 11:59 pm" removed → "A featured product from the store", no value, no date |
| promo-coupon | promo-offer | `promo-coupon` | ticket; "20% off your first order, WELCOME20, orders over EGP 800" → "Welcome to the store", empty value (tag mark), no code |
| promo-percent | promo-offer | `promo-percent` | figure; "30% off everything" → the word "New" over the bar, "New pieces in the store" |
| promo-campaign-tiles | promo-tiles | `promo-campaign-tiles` | overlay; New collection, Best sellers (copy kept) |
| promo-bento | promo-tiles | `promo-bento` | bento; "40% / 25% / 30%" chips → "New", "Popular", none |
| promo-pair | promo-tiles | `promo-pair` | cards, round; "Bundle & save 15%", "Gifts under EGP 600" → "New in", "Gift ideas" |
| promo-twin | promo-tiles | `promo-twin` | cards, square; "Up to 30%", "Buy 2, get the third free" → "Season edit", "Best sellers" |
| promo-shipping | promo-strip | `promo-shipping` | pill, sparkle; "Order EGP 1,500 or more and delivery is on us" → "New products added to the store" (renamed "Message strip"; keywords keep shipping/delivery so a seller finds it to write their own) |
| promo-ticker | promo-strip | `promo-ticker` | band, accent; code "SAVE10" and the offers → no code, "New arrivals · Store picks · Best sellers" |
| promo-marquee | text-marquee | `promo-marquee` | shelf, spark; delivery/exchange/COD promises → "New arrivals", "Store picks", "Clear details on every product" |
| promo-sticker | products-feature | `promo-sticker` | deal, one `discounted` product: its own price, old price and `-x%`; eyebrow "Store deal". Draws nothing in a store with no product on sale |
| promo-tiers | — | — | **dropped**: every word is a discount scheme ("Spend EGP 1,000, save EGP 100"); no neutral preset exists. A seller with tiers can use `promo-offer` or a code section. |

## 4. Decisions and risks

1. **promo-countdown vs promo-banner-fullbleed**: the same kit look until the seller sets a date; the countdown entry
   differs by name, copy and caption. Showing a demo countdown would invent an end date.
2. **Accent colour**: kit tokens have none; bento chips, the cards' second colour, the figure bar and the `accent`
   strip use `--sf-accent` or a light brand tint, as `hero-split`.
3. **promo-sticker** is close to the products category's `products-deal` (same kit look); kept as the promotions
   entry the old id points to.
4. No motion beyond button and arrow hovers (reduced motion turns them off); the marquee is `text-marquee`'s own.
5. Screenshots of the new entries (390/1440, ar/en) were not taken in this task.
