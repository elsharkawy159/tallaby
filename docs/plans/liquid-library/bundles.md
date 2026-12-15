# Liquid library: bundles (F-146, plan Task 6)

Mapping of the 11 tree designs in `packages/store-sections/src/designs/bundles/` to kit sections and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **11 designs → 2 new kit sections (`bundle`, `bundle-sets`) → 9 entries → 2 dropped.**

## 1. Distinct structures found

The trees showed products from product lists but typed every bundle price, "instead of" sum and saving
(`_shared.ts`: `١٬٢٧٠ ج.م`, `وفّر ٢٢٠ ج.م`, `خصم ١٥٪`). Tallaby has real bundles (`products.is_bundle`, ROADMAP
F-07f): a bundle is a product with its own price and old price. Liquid exposes `price`, `compare_at_price`,
`on_sale` (`code/liquid-objects.ts`), so a saving can be worked out, never typed.

| Structure | Designs |
|---|---|
| One set of pieces and a card that sells it | bundle-plus, -together, -box, -poster, -price-drop |
| Several sets, each its own pieces | bundle-list, -rail, -tabs, -builder |
| Quantity tiers of one product | bundle-quantity |
| Photo link tiles | bundle-gifts |

## 2. Kit sections

### 2.1 `bundle` (new, `sections/bundle.ts`)

`items` (product_list, ≤ 4 pieces) and `bundle` (one `product`: the seller's bundle product). With a bundle
product the card shows its name, price, old price, the saving (`compare_at_price − price`, money) and one
`data-tl-action="add-to-cart"` for it. Without one the card shows the pieces' total (sum of their own prices,
labelled "The pieces add up to") and each piece gets its own add-to-cart (choose-options when it has options).
No piece = nothing drawn.

| id | type | options / default |
|---|---|---|
| `layout` | select | `plus` \| `together` \| `box` \| `poster` \| `band` |
| `tone` | select | `page` / `shelf` |
| `eyebrow`, `heading`, `line` | text | |
| `items`, `bundle` | product_list / product | newest 3 / none |
| `bundle_label`, `save_label`, `button` | text | the bundle card |
| `total_label`, `total_note` | text | the card with no bundle product |
| `add`, `choose`, `sold` | text | piece buttons |
| `link_text`, `link` | text / url | the band's button with no bundle product |

### 2.2 `bundle-sets` (new, `sections/bundle-sets.ts`)

Block `set` (≤ 8): `title`, `line`, `items` (≤ 4), `bundle` (product), `link`. A set's price is its bundle
product's, else its pieces' total; its count is how many pieces it shows. Layouts `rows` | `cards` | `tabs`
(chips are `#` links to each set's pane, every pane drawn: no script) | `groups` (numbered groups, each piece
with its own add-to-cart, beside a card the seller writes).

## 3. Mapping

| Design | Kit section | Entry id | Preset |
|---|---|---|---|
| bundle-plus | bundle | `bundle-plus` | `plus`, newest 3, «اشترها معًا» |
| bundle-poster | bundle | `bundle-poster` | `poster`, newest 3 |
| bundle-box | bundle | `bundle-box` | `box`, newest 4, «ماذا في العلبة؟» |
| bundle-price-drop | bundle | `bundle-price-drop` | `band`; the big figure is the bundle product's price (old → new) or the pieces' total |
| bundle-together | bundle | `bundle-together` | `together`, each piece with its own button |
| bundle-list | bundle-sets | `bundle-list` | `rows`, 3 sets (Starter, Gift, Full) on newest/best-sellers |
| bundle-rail | bundle-sets | `bundle-rail` | `cards`, same sets |
| bundle-tabs | bundle-sets | `bundle-tabs` | `tabs`, 2 sets |
| bundle-builder | bundle-sets | `bundle-builder` | `groups`, 3 groups of 2 pieces; card text says how it works, no discount |
| bundle-quantity | — | — | **dropped**: three typed tier savings («وفّر ١٠٪», «١٨٪») and "most picked"; a card can't set the cart quantity. Real quantity offers (F-07) show on the product page, Liquid doesn't expose them. |
| bundle-gifts | — | — | **dropped**: four photo link tiles ("for him / for her"); the categories and promotions entries already draw link tiles. |

## 4. Decisions and risks

1. **No typed money.** The markup holds no figure, `%` or currency (tested). The kit's "saving" is
   `compare_at_price − price` of the seller's bundle product, shown only while it is on sale.
2. **No "add the set" without a bundle product**: there is no multi-add action, so each piece is added on its own.
3. A preset can't pick the bundle product (ids are per store); the seller picks it. Until then the card shows the
   pieces' total, which is true.
4. Card pictures not shot in this task.
