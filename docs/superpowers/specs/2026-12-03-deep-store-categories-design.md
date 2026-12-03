# Deep store categories (F-124) — design and plan

Owner, 2026-12-03: "improve the categories and subcategories on Products › Categories, make it more advanced, extend and scale so a seller can add more children to a child of a category; take Amazon and BigCommerce as reference." Approved: **option A** (one category per product, as today) and step 1 below.

## Why

Categories stop at two levels (0171, F-95). Dragging only reorders; moving a category means opening its edit window. On production (2026-12-03) 197 stores have categories, 6 use sub-categories, the biggest has 20, and about 10% of products have no category. So sorting must get easier, not only deeper.

## Goals (step 1)

1. Up to **5 levels**. A category covers everything inside it wherever it is a scope: storefront page and counts, discounts, size charts, arrange products, API price changes, agent search, feeds.
2. The Categories page is a **tree**: open/close, "+ Add inside" on every row, drag to reorder **and** into another category, search that shows the full path. Every drag has a keyboard and dialog way too ("Inside" in Edit).
3. **Add many at once:** paste a list, one per line, indented for levels.
4. **Products without a category:** a counter at the top; pick products and move them together.
5. **Safer delete:** choose where its products and the categories inside it go.
6. Store website: full path on category and product pages, each level opens the next.
7. **1,000 categories** per store (brands stay at 300).

Not now (step 2): hiding a category, description and SEO per category, `/category/<slug>` links, an all-levels menu, automatic categories. Not planned: several categories per product.

## Approaches

- **A. Adjacency list with a deeper guard (chosen).** Keep `parent_id`; 0201 replaces only the trigger function. No data change, and code without it keeps working.
- B. A path or closure table: faster branch reads, but a second source of truth to keep right, for lists of at most 1,000 rows.
- C. Several categories per product: a join table through products, discounts, import, feeds and API. Owner chose not to.

## Decisions

- **Migration 0201** (0199 and 0200 left to two branches in progress): function body only, strictly looser. Safe before or after the deploy. Without it, anything past two levels answers `invalidParent`.
- **Shared rules:** `@workspace/lib/store-sites/category-tree` (pure) and `/category-tree/server` (`categoryBranchIds`, `loadCategoryChains`). No other file walks the tree itself.
- `parentKey`/`childKeys` of a store category group are its **direct** parent and children; counts, products and photo roll up through every level.
- **Money:** a category discount now also reaches products 3–5 levels down. Two-level stores get the same prices as before. Nothing else in pricing changes.
- **Size chart:** the nearest category with a chart wins, then the next one up.
- **Delete** of a category with products or categories inside asks two things. Products: no category (default), or another category. Categories inside: move up one level (default), or into another category. One transaction; it never deletes a product or a category inside. Moving up one level replaces "they become main categories".
- **Drag:** dropping between rows reorders; the horizontal position picks the level (RTL-aware). A drop that breaks a rule (inside itself, more than 5 levels) is not offered.
- **Paste a list:** two spaces, a tab or a dash per level; at most 200 lines at once; a name already there at that place is reused, not doubled; a preview shows the result before saving; all or nothing.

## Tasks

1. **Base** (done in the first commit): 0201, tree helpers, `shapeStoreCategoryGroups`, tests.
2. **Everything that uses a category scope:** discounts, size charts, arrange products, API prices, agent products (search, get, list), product feed, storefront (filter, chips, tiles, breadcrumb, circles, SEO), builder category lists and pickers, dashboard labels; public developer docs.
3. **Categories page:** tree, add inside, drag into, add many, no-category products, delete choices, 1,000 limit; product form labels and pickers; public docs page, both languages.
4. **Wrap-up:** review, checks, `ROADMAP.md` (F-124, §5, §6, §7), `CLAUDE.md` migration note.

## Review focus

- A moved branch whose own height pushes it past level 5.
- Two tabs: a stale tree saved over a newer one must be refused, not half applied.
- A name already used in the place a category lands (drag, delete, paste): a clear message, nothing changed.
- A category from another store or seller sent as parent, target or product target: refused.
- Arabic (RTL) and 360 px screens with five levels of indent.
