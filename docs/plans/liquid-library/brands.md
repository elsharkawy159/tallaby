# Liquid library: brands (F-146, plan Task 6)

Mapping of the 10 tree designs in `packages/store-sections/src/designs/brands/` to kit sections and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **10 designs → 2 new kit sections (`brands`, `brand-feature`) → 8 entries → 2 dropped.**

## 1. Distinct structures found

The Liquid objects carry **no brands** (`code/liquid-objects.ts`: only `product.vendor`; no brand list, no brand
URL), so no design can read the store's real brands. Every brand is a block the seller fills (a name or a logo).
The trees' wordmarks (`_shared.ts` `BRANDS`: VOLTA, nuro, KAYAN…) read like real brands; they become neutral
placeholders («علامة ١» / "Brand 1").

| Structure | Designs |
|---|---|
| A set of brand marks under an optional heading | brands-row (one strip on a paper card), -wall (two offset rows), -tiles (cards with a line), -cards (tall logo area, count, arrow), -ruled (hairline cells), -bubbles (round bubbles of three sizes in a wave), -az (letter chips + names grouped under letters) |
| One brand on a panel with photos of its range | brands-featured |
| A press quote with publication marks | brands-press, brands-quotes |

Interactivity: none (the A–Z chips are in-page anchors).

## 2. Kit sections

### 2.1 `brands` (new, `sections/brands.ts`)

Blocks (`max_blocks` 40): `brand` (`name` text, `logo` image_picker drawn instead of the name with the name as
`alt`, `line` text, `link` url; a link wraps the brand) and `letter` (`letter` text; only the `az` layout reads
it: it opens a group and becomes a chip that jumps to it; brands before the first letter form a group without one).
A brand with no name and no logo is skipped; none left = nothing drawn.

| id | type | options / default |
|---|---|---|
| `layout` | select | `row` \| `wall` \| `tiles` \| `cards` \| `ruled` \| `bubbles` \| `az` |
| `columns` | range | 2–8, default 6 (from 1000px; 2 on phones, 3 from 700px) |
| `logos` | select | `muted` (grey until hover) \| `color` |
| `tone` | select | `page` \| `shelf` \| `brand` |
| `align` | select | head `start` \| `center` |
| `eyebrow`, `heading`, `line`, `button`, `link` | text/textarea/url | the head and its view-all link |

### 2.2 `brand-feature` (new, `sections/brand-feature.ts`)

`tone` (`shelf` \| `brand` \| `page` with a border), `media_side` (`end` \| `start`), `name` (the `h2`), `logo`
(drawn large; the name then shrinks under it), `line`, `button`, `link`, and `items` (`product_list`, up to 3,
default newest 3): **the store's own products** stand in for the tree's three stock photos, linked to their pages.

`data-setting` on every text, logo and the button (`{{ b.id }}.name|logo|line|letter` in the loops).

## 3. Mapping

| Design | Kit section | Entry id | Preset settings (+ blocks) |
|---|---|---|---|
| brands-row | brands | `brands-row` | `layout: row, columns: 6, align: center`, heading «علامات تجارية نبيعها»; 6 brands |
| brands-wall | brands | `brands-wall` | `layout: wall, columns: 4`, same heading; 8 brands |
| brands-tiles | brands | `brands-tiles` | `layout: tiles, columns: 4, logos: color, align: start`, heading «تسوّق حسب العلامة التجارية», «كل المنتجات» → `/products`; 8 linked brands with «تسوّق المنتجات» |
| brands-cards | brands | `brands-cards` | `layout: cards, columns: 4, logos: color`, eyebrow + the tiles head; 4 linked brands with «تسوّق المنتجات» |
| brands-ruled | brands | `brands-ruled` | `layout: ruled, columns: 4, align: start`, heading; 8 linked brands |
| brands-az | brands | `brands-az` | `layout: az`, heading «كل العلامات التجارية»; letters أ/A, ب/B, ك/K, ن/N with 10 linked brands |
| brands-bubbles | brands | `brands-bubbles` | `layout: bubbles`, heading «علامات تجارية نحبها»; 7 linked brands |
| brands-featured | brand-feature | `brands-featured` | `tone: shelf`, name «اسم العلامة التجارية», line, «كل المنتجات» → `/products` |
| brands-press | — | — | **dropped**: its demo is a made-up quote from a made-up publication ("one of the stores that cares most…"), a fake fact (template-copywriter §4). A store with real press can use a testimonials quote or a code section. |
| brands-quotes | — | — | **dropped**: same reason ("one of the most trusted places to shop online"). |

## 4. Decisions and risks

1. **No store brands in Liquid.** The section cannot list the store's brands or link to a brand's products by
   itself; the seller types each brand and its link. Adding a `brands` list to the Liquid scope (like
   `collection_list`) would let a preset show real brands; out of scope here.
2. **Copy.** «ماركة»/«براند» become «العلامة التجارية» (owner word list). The cards' product counts (42, 18…) and
   the ruled grid's «موزع معتمد» ("Authorised dealer", a certification) are gone.
3. **Wall.** The tree's two still rows (second offset by half a logo) are pill cells, every other one tinted, the
   third of every four nudged inwards from 700px: the same rhythm for any number of brands.
4. **No JavaScript, no motion** beyond hover colours (reduced motion turns them off).
