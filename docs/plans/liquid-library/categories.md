# Liquid library: categories (F-146, plan Task 6)

Mapping of the 17 tree designs in `packages/store-sections/src/designs/categories/` to kit sections and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **17 designs → 2 kit sections (`collection-grid` extended and merged with `collection-rail`;
`collection-list` new) → 17 entries → 0 dropped.** The 5 seed entries (`collection-grid-3`, `-3-label-on`,
`-4`, `-4-label-on`, `collection-rail`) are retired; their looks are settings of `collection-grid` now.

Every entry lists the store's **own categories** (`categories`, a `collection_list` from a source: `all` by
default), never typed names. A section with no categories draws nothing.

## 1. Distinct structures found

| Structure | Designs |
|---|---|
| A heading, then one tile per category (photo + name), as a grid, a sideways rail or a grid that swipes on phones | classic, tiles, showcase, photo-tiles, captioned, chips, portrait-labels, circles, counts, stories, rail, bento, panels |
| A ruled list of names (with a thumbnail, a number or a count), optionally beside the first category's photo or tile | index, big-type, ruled, feature-list |

## 2. Kit sections

### 2.1 `collection-grid` (extend `sections/collection-grid.ts`; absorbs `collection-rail`)

Build-time `columns` and `label` become settings; `collectionRail()` is a thin alias returning
`collectionGrid({ layout: "rail", shape: "circle", count: 8 })`, so one composed file. Existing settings: `heading`,
`line`, `button`, `link`, `categories` (limit 12).

| id | type | options / default |
|---|---|---|
| `layout` | select | `grid` (today) \| `rail` (today's circle rail: swipes on phones, one centred row from 700px) \| `grid-rail` (swipes on phones, a grid from 700px) \| `bento` (first tile 2×2) \| `panels` (tinted panels, name and link beside the photo, widths 2/3 then 3/2) |
| `columns` | range | 2–8 across on a computer (default 3; themes pass 4). Never 3 + 1: 4 is 2 across until 1000px |
| `shape` | select | `tall` (4:5, today) \| `portrait` \| `square` \| `landscape` \| `circle` \| `ring` (circle in a hairline ring that turns brand on hover) |
| `label` | select | `below` (today) \| `on` (paper tag on the photo, Loaf) \| `fade` (white name on a dark fade) \| `row` (name at the start, count or an arrow at the end) \| `card` (photo flush on a quiet card) |
| `align` | select | `start` \| `center` (heading and names) |
| `tone` | select | `page` \| `shelf` |
| `head` | select | `top` \| `start` (title column beside the tiles from 1000px) |
| `eyebrow` | text | small line over the heading |
| `cta` | text | a small "Shop now" under each name (a button on panels); empty hides it |
| `show_count` | checkbox | the category's own `products_count` |
| `numbers` | checkbox | 01, 02… on each photo |

### 2.2 `collection-list` (new, `sections/collection-list.ts`)

| id | type | options / default |
|---|---|---|
| `style` | select | `rows` (thumbnail, name, count, arrow over a hairline) \| `index` (number, big name, arrow) \| `big` (very large name, count, round thumbnail at the end) |
| `lead` | select | `none` \| `photo` (the first category's photo beside the list, hidden on phones) \| `tile` (the first category as a big tile with a paper plate; the list shows the rest) |
| `columns` | range | 1–3 (rows), default 1 |
| `show_count` | checkbox | default true |
| `tone`, `eyebrow` | | as above |

Plus `heading`, `line`, `button`, `link`, `categories` (limit 12).

## 3. Mapping

| Design | Kit section | Entry id | Preset settings |
|---|---|---|---|
| categories-classic | collection-grid | `categories-classic` | `grid`, columns 6, `ring`, categories 6 |
| categories-tiles | collection-grid | `categories-tiles` | `grid`, columns 4, `square`, `row` (arrow), line, "All categories", categories 4 |
| categories-showcase | collection-grid | `categories-showcase` | `grid`, columns 4, `portrait`, `fade`, categories 4 |
| categories-photo-tiles | collection-grid | `categories-photo-tiles` | `grid`, columns 4, `portrait`, `fade`, `show_count`, categories 4 |
| categories-captioned | collection-grid | `categories-captioned` | `grid-rail`, columns 5, `portrait`, `row`, `show_count`, categories 5 |
| categories-chips | collection-grid | `categories-chips` | `grid-rail`, columns 4, `landscape`, `card`, `align: center`, `show_count`, categories 8 |
| categories-portrait-labels | collection-grid | `categories-portrait-labels` | `grid-rail`, columns 4, `portrait`, `align: center`, `cta` «تسوّق الآن», categories 4 |
| categories-circles | collection-grid | `categories-circles` | `rail`, `ring`, categories 6 |
| categories-counts | collection-grid | `categories-counts` | `grid`, columns 6, `circle`, `align: center`, `show_count`, no heading, categories 6 |
| categories-stories | collection-grid | `categories-stories` | `rail`, `ring`, heading «الأقسام», categories 8 |
| categories-rail | collection-grid | `categories-rail` | `grid`, columns 3, `head: start`, `portrait`, `on`, `numbers`, eyebrow «اكتشف», categories 3 |
| categories-bento | collection-grid | `categories-bento` | `bento`, columns 4, `square`, `on`, categories 5 |
| categories-panels | collection-grid | `categories-panels` | `panels`, `cta` «تسوّق الآن», no heading, categories 4 |
| categories-index | collection-list | `categories-index` | `index`, `lead: photo`, eyebrow «الفهرس», heading «كل الأقسام», no count, categories 6 |
| categories-big-type | collection-list | `categories-big-type` | `big`, `show_count`, categories 6 |
| categories-ruled | collection-list | `categories-ruled` | `rows`, columns 3, `show_count`, categories 6 |
| categories-feature-list | collection-list | `categories-feature-list` | `rows`, columns 1, `lead: tile`, `show_count`, categories 7 |

## 4. Differences from the trees (honesty)

- **No typed category names or badges.** The trees' typed names (`CATEGORY_NAMES`), the bento's «الأكثر طلبًا»
  badge and the stories' «جديد» on the first circle were not facts about the store: dropped. Panels used typed
  labels and titles; the entry shows each category's own name and photo with a "Shop now" button.
- Counts are `products_count` of the category, never typed ("12").
- Story rings: one hairline ring (brand on hover) instead of the tree's two colours.
- Portrait labels: the tree's square corners follow the theme radius here.

## 5. Theme placements and data

`collectionGrid({ columns: 4 })` (Fashion Luxe), `collectionGrid({ columns: 4, label: "on" })` (Loaf),
`collectionGrid()` (fixture) and `collectionRail()` (Pure) keep their call sites: the options set the defaults of
`columns`, `label`, `layout`, `shape` and the category count. Their look is unchanged (same classes, same CSS rules
for the defaults; the rail's rules moved from `cr__*` to `cg--rail`). A placement asks for exactly the queries it
asked for before (one `categories` query; tested with `collectCatalogQueries`).
