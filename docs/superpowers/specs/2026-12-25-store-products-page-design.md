# Store products page with filters (F-154)

Approved by the owner 2026-12-25 (approach A). Plan: `docs/superpowers/plans/2026-12-25-store-products-page.md`.

## Why

Shoppers in stores with many products find what they want faster, and every theme's `/products` page looks as finished as its home page. Today the page has search, sort, category chips and a brand filter reachable only from a link.

## Goals

- One `/products` page for every theme, drawn from the store's design system (`--sf-*` tokens, fonts, radius, dark pages) and the theme's own product card.
- Filters: category, price, colour, size, brand, rating, on sale, in stock, each choice with a count.
- Layouts: `side` (column), `top` (bar), `off`; the theme picks the default, the seller can change it.
- Works in Arabic (column on the right) and English, on phones, with the keyboard, and before JavaScript loads.

## Non-goals

- An editable `/products` page in the website editor (approach B; can follow under F-148f).
- Filters by custom fields or by options other than colour and size.
- The classic storefront home (stores without a builder site), tallaby.com and Tallaby Souq.

## Must not happen

- A filter that shows products of another store, hidden, draft or trashed products.
- A count that differs from the number of products listed.
- Filtered pages indexed by Google, or changed addresses for category and brand pages.
- A slower first page for stores that don't use filters.

## Approaches

- **A. One shared page, styled by each theme (picked).** Every theme and existing store gets it at once. Sellers choose a layout, not sections.
- **B. An editable page kind per store.** Full freedom, but needs a migration, a backfill of every store's site, and new sections. Much bigger; possible later.

## What the shopper sees

```
Home / Dresses
Dresses   48 products          [Search] [Sort v] [card size]
+ Filters ----+  (Red x) (Under 500 x)  Clear all
| Category    |  [card] [card] [card]
| Price       |  [card] [card] [card]
| Colour, Size|
| Brand       |        1 2 3 >
| Sale, Stock |
+-------------+
```

- **Desktop (from 1024 px), side:** a 264 px column at the start, sticky, scrolling by itself when taller than the screen; three cards per row.
- **Top:** one row of drop-downs over a four-card grid.
- **Phone and tablet, side and top alike:** a "Filters (2)" button opens a bottom sheet with a sticky "Show 48 products" button. Picks in the sheet apply on that button.
- **Desktop picks apply at once**, without jumping to the top; the grid dims while loading.
- **Applied filters** show as removable chips with "Clear all". No results: the empty state offers "Clear filters".
- **Card size:** a two-state button (bigger or smaller cards), remembered on the device.

## Rules

- **Useful filters only.** A group is hidden when it can't narrow the list: under 2 colours, sizes or brands; no product on sale, or all; none out of stock; no rating of 3 or more; a price range under 2x. A store with fewer than 8 products shows no filters.
- **Within a group choices add up (OR); between groups they narrow (AND).** Counts in a group ignore that group's own picks.
- **Colour and size match one variant:** Red + L needs a red L variant. With "In stock", that same variant must have stock.
- **Colour names merge** when they are the same known colour ("أحمر", "Red"); otherwise ignoring case and extra spaces. Sizes merge ignoring case; letters order XS to 5XL, numbers ascending, the rest alphabetical.
- **Price** is the product's selling price, as sorting uses today.
- **Address:** `min`, `max`, `color`, `size`, `brand` (these three repeat), `rating` (3 or 4), `sale=1`, `stock=1`, next to today's `category`, `view`, `search`, `sort`, `page`. Unknown values are ignored. Changing a filter returns to page 1. Back works.
- **Google:** any new filter, or more than one brand, makes the page `noindex` with the unfiltered page as its address. One brand alone stays as today.
- **Main categories** still open on their sub-categories; a filter in the address lists their products.
- **Seller setting:** `stores.settings.shopFilters` = `auto` (default) | `side` | `top` | `off`, in Store settings > General. No migration.

## Builder's calls

- Filters run on one cached, compact list of the store's products; counts are computed in code. No new tables.
- Stores past 5,000 shown products get no filters for now (logged), never wrong ones.
- `auto` is `top` for the simple women's boutique themes `jouri`, `siyyan`, `khuzama`, else `side`.
- **Card size, not grid/list:** themes own their cards, and most can't become a wide row.
- **Theme card on Liquid themes:** the page reuses the home page's Liquid products grid; a Liquid store without one gets the kit's card in the store's tokens.
