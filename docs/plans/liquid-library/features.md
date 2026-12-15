# Liquid library: features (F-146, plan Task 6)

Mapping of the 12 tree designs in `packages/store-sections/src/designs/features/` to kit sections and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **12 designs → 1 new kit section (`features`) → 11 entries → 1 dropped.** The seed entries `promises` and
`steps` (kits `promises`, `steps`) move unchanged from `entries/seed.ts` to `entries/features.ts`: 13 entries in the
category.

## 1. Distinct structures found

No design reads store data; every point is typed text (`_shared.ts` `PROMISES`: icon, title, line).

| Structure | Designs |
|---|---|
| A list of points (a mark, a title, a line) under an optional heading | features-classic (ruled row, icon beside), -icon-cards (tinted centred cards), -columns (open centred columns, brand icon), -ruled (hairline cells, big 01 numbers), -side-title (sticky heading column, 2×2 with rules and icon tiles), -ticker (one line of titles on a coloured band), -trust-band (shelf band, round icons), -bento (brand tile with heading + button among the tiles), -steps (numbered circles, last one highlighted) |
| Points around or beside a photo | features-orbit (round product photo between two columns of numbered points), -checklist (photo beside a heading, a ticked list and a button) |
| A comparison table (us vs others) | features-compare |

Interactivity: none.

## 2. Kit sections

### 2.1 `features` (new, `sections/features.ts`)

Block `feature` (`max_blocks` 8): `icon` (select, 15 icons, default `check`; an unknown value draws the tick), `title`
(text), `line` (textarea). A point with no title and no line is skipped; none left = nothing drawn.

| id | type | options / default |
|---|---|---|
| `layout` | select | `row` \| `cards` \| `columns` \| `ruled` \| `side` \| `band` \| `bento` \| `steps` \| `orbit` \| `photo` |
| `columns` | range | 2–4, default 4 (large screens; phones 2, or 1 for columns/side/steps) |
| `marker` | select | `icon` \| `number` (CSS counter, `arabic-indic` on Arabic pages; `decimal-leading-zero` in `ruled`) \| `check` \| `none` |
| `icon_style` | select | `plain` \| `circle` \| `square` |
| `tone` | select | `page` \| `shelf` \| `brand` |
| `align` | select | `start` \| `center` |
| `rules` | checkbox | hairlines above and below the points (classic) |
| `highlight_last` | checkbox | last number filled with the brand colour (steps) |
| `eyebrow`, `heading`, `line` | text/textarea | the head (in `bento` it sits in the brand tile) |
| `button`, `link` | text/url | under the points (in the tile for `bento`) |
| `image`, `image_alt` | image_picker/text | `orbit` (a round photo, its own list item between the two halves) and `photo` |

`orbit` needs a photo and 2+ points, `photo` a photo; without them both draw a plain list. Settings 15, one loop
of the blocks (the orbit split is CSS grid over `ft__item--a`/`--b`, `--ft-half` inline), file ≈ 36 KB, CSS < 24 KB.
`data-setting` on every text, the button and the photo (`{{ b.id }}.title`/`.line` in the loop).

## 3. Mapping

| Design | Kit section | Entry id | Preset settings (+ blocks) |
|---|---|---|---|
| features-classic | features | `features-classic` | `layout: row, rules: true, marker: icon, icon_style: plain`; 4 points |
| features-icon-cards | features | `features-icon-cards` | `layout: cards, align: center`, eyebrow + heading; 4 points |
| features-columns | features | `features-columns` | `layout: columns, columns: 3, align: center, icon_style: circle`, eyebrow, heading, line; 3 points |
| features-ruled | features | `features-ruled` | `layout: ruled, marker: number`; 4 points |
| features-side-title | features | `features-side-title` | `layout: side, icon_style: square`, heading, line; 4 points |
| features-ticker | features | `features-ticker` | `layout: band, tone: brand, align: center`; 4 points, titles only |
| features-trust-band | features | `features-trust-band` | `layout: row, tone: shelf, icon_style: circle`; 4 points |
| features-bento | features | `features-bento` | `layout: bento, columns: 3, icon_style: circle`, eyebrow, heading, button «من نحن» (`/about`); 3 points |
| features-steps | features | `features-steps` | `layout: steps, columns: 3, marker: number, align: center, highlight_last: true`, heading; 3 order steps |
| features-orbit | features | `features-orbit` | `layout: orbit, marker: number, align: center`, heading, `image: stock:photo:4`; 4 product points |
| features-checklist | features | `features-checklist` | `layout: photo, marker: check`, eyebrow, heading, line, button «كل المنتجات», `image: stock:photo:5`; 4 titles |
| features-compare | — | — | **dropped**: its demo claims what "other shops" don't do (no photos, no specs, hard contact): a claim about competitors a template can't make (template-copywriter §4). A seller who wants it can write a code section. |
| (seed) | promises | `promises` | unchanged, moved from `seed.ts` |
| (seed) | steps | `steps` | unchanged, moved from `seed.ts` |

## 4. Decisions and risks

1. **`promises` and `steps` not extended.** Their schemas are numbered settings (`title_1`…`line_4`) bound by the
   themes' `promisesBinds`/`stepsBinds`; turning them into blocks would change every theme's output. The new
   `features` section (blocks) holds the library looks; the two seed entries stay as they are.
2. **Copy** (template-copywriter): the tree's points were partly service terms (cash on delivery, returns, shipping
   time); every look now uses four store points true for any store: clear details, clear prices, ordering from a
   phone, contact. The orbit points are mild product points the seller rewrites; the order steps drop "we confirm
   your order with you" (a service). The checklist photo was a person (`t.person`); it is a product photo slot now.
3. **Ticker**: the tree's band was the accent colour; the kit has no `--sf-accent`, so it is the brand band with
   brand ink. Its lines are hidden (titles only, as the tree).
4. **No JavaScript, no motion** beyond the button hover (reduced motion turns it off).
