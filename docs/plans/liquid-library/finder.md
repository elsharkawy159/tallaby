# Liquid library: product finder (F-146, plan Task 6)

Mapping of the 11 tree designs in `packages/store-sections/src/designs/finder/` to kit sections and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **11 designs → 2 new kit sections (`finder`, `compare`) + `blog-posts` → 10 entries → 1 dropped.**

## 1. Distinct structures found

The designs are interactive in the Claude Design pack (pressed filters, sliders, quiz steps); the trees were
already still versions whose choices were links. No code action filters, and there is no script (rule 9), so
every answer is a link. The store's products page understands `?sort=newest|price-low|price-high|rating|popularity`
and `?category=`, not a price range.

| Structure | Designs |
|---|---|
| Questions whose answers are links (+ optional products) | finder-use, -quiz, -sentence, -this-or-that, -features, -budget |
| Products side by side with rows of facts | finder-matrix, -versus, -pick |
| Blog posts as guides | finder-guides |
| Price-range tiles | finder-price-bands |

## 2. Kit sections

### 2.1 `finder` (new, `sections/finder.ts`)

Blocks `question` (`title`) and `answer` (`title`, `line`, `link`, `icon` from 10, `image`, `image_alt`). A
`question` starts a group; answers before any question belong to the heading. An answer needs a title (its link
defaults to `/products`). `items` (product_list, optional) shows the store's products under or beside the
answers. No answer = nothing drawn.

| id | type | options / default |
|---|---|---|
| `layout` | select | `buttons` \| `quiz` \| `sentences` \| `pair` \| `rows` \| `panel` |
| `tone`, `align` | select | |
| `eyebrow`, `heading`, `line`, `or_label`, `items_heading` | text | |
| `items` | product_list | none |

### 2.2 `compare` (new, `sections/compare.ts`)

`items` (2–4 products; `pick` needs 1). Block `row`: `kind` = `price` | `rating` | `brand` | `category` |
`stock` (the products' own data) | `custom` (`v1`…`v4`, typed by the seller per product), `label`. A row with
nothing for any product is left out (a store with no brands or ratings shows no empty row). Layouts `table`
(scrolls sideways inside itself on a phone), `versus` (first two, `vs_label`), `pick` (first product on a brand
tile with `pick_label` and its rows ticked, the others small). Each product has its own add-to-cart.

## 3. Mapping

| Design | Kit section | Entry id | Preset |
|---|---|---|---|
| finder-use | finder | `finder-use` | `buttons`: New in / Lowest price / Top rated / Most popular (sorted shop links), best sellers under |
| finder-quiz | finder | `finder-quiz` | `quiz`: «ماذا تبحث عنه اليوم؟» with 4 lettered answers |
| finder-sentence | finder | `finder-sentence` | `sentences`: «أريد الأقل سعرًا أولًا»… each a sorted link (no typed product type or budget) |
| finder-this-or-that | finder | `finder-this-or-that` | `pair`: New in or Most popular, photo slots 0 and 1 |
| finder-features | finder | `finder-features` | `rows` beside best sellers |
| finder-budget | finder | `finder-budget` | `panel`: lowest / highest price first, products sorted `price-asc` |
| finder-matrix | compare | `finder-matrix` | `table`, best sellers 3, rows price/rating/brand/category/stock |
| finder-versus | compare | `finder-versus` | `versus`, best sellers 2, same rows |
| finder-pick | compare | `finder-pick` | `pick`, featured 3, rows price/rating/brand; no "best value"/"premium" labels |
| finder-guides | blog-posts | `finder-guides` | `lead`, newest 4 posts, «قبل أن تشتري» |
| finder-price-bands | — | — | **dropped**: tiles «أقل من ٦٠٠» / «٦٠٠ – ١٬٥٠٠» could only open the whole shop (no price filter on store sites), so the middle tile would lie. |

## 4. Decisions and risks

1. **Honest demo copy**: the trees' earbuds, battery hours, IPX ratings and "under EGP 1,000" are gone; presets
   link to real sorts true for any store. The seller points answers at their categories.
2. **No typed specs**: comparison presets read product data only; `custom` rows are the seller's.
3. **No JS**: the quiz shows all questions at once; nothing pretends to filter.
4. Card pictures not shot in this task.
