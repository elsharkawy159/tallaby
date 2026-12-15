# Liquid library: cart (F-146, plan Task 6)

Mapping of the 4 tree designs in `packages/store-sections/src/designs/cart/` to kit sections and library entries. Read
with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and `templates/kit/README.md`.

Counts: **4 designs → 1 new kit section (`cart`) → 2 entries → 2 dropped.**

## 1. What the store exposes

The storefront's cart and checkout pages are the host's, not website pages, and code never runs on checkout
(`CLAUDE.md` rule 9). Liquid has no cart object (only `routes.cart_url` and the host's cart count mark
`data-tl-cart-count`), and there is no cart store element. So these are page sections that read only the store's own
products (`product_list`) and categories (`collection_list`); adding goes through the existing code action
`data-tl-action="add-to-cart"` (`productAction`, the same as every product card).

## 2. Kit section `cart` (new, `sections/cart.ts`)

| id | type | options / default |
|---|---|---|
| `layout` | select | `extras` \| `empty` |
| `tone` | select | `page` \| `shelf` |
| `eyebrow`, `heading`, `line` | text | the head |
| `button`, `link` | text/url | "View all" in the head (extras), the shop button (empty); `/products` |
| `items` | product_list | extras; best sellers, 4 |
| `categories` | collection_list | empty: chips |
| `add`, `choose`, `actions` | text/select | the card's action, as on product cards |

`extras`: small cards (photo shown whole, name, price, add or choose), one per row on phones, two from 640 px, four
columns from 1100 px; no products draws nothing. `empty`: a bag mark in a circle, the head, the shop button and the
category chips; with none of them it draws nothing.

## 3. Entries (`library/entries/cart.ts`)

| Design id | Entry id / result | Preset |
|---|---|---|
| cart-extras | cart-extras | "Goes well with it", best sellers, 4 |
| cart-empty | cart-empty | "Your cart is empty", "Start shopping", top categories, 6 |
| cart-free-delivery | dropped | a typed free-delivery threshold (a promise not every store makes) with a bar that can't know the cart total |
| cart-coupon | dropped | a typed discount, code and expiry: an offer (no offers in the library) |

## 4. Not matched

There is no "related to the cart" product source a page section can use (the cart isn't readable), so extras start
from best sellers. Card pictures: not shot in this task.
