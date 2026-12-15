# Liquid library: gallery (F-146, plan Task 6)

Mapping of the 12 tree designs in `packages/store-sections/src/designs/gallery/` to kit sections and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **12 designs → 3 new kit sections → 12 entries → 0 dropped.**

## 1. Distinct structures found

| Structure | Designs |
|---|---|
| Photos the seller places (one `photo` block each) in a grid, with a heading and a follow link | gallery-feed, -captioned, -social-strip, -polaroids, -prints, -strip, -side, -bento, -mosaic |
| One big photo at a time with a row of thumbnails | gallery-slider |
| One photo with markers, beside the store's products as rows | gallery-shoppable, gallery-shop-look |

The grid designs differ only in arrangement (plain grid, a strip with a pill over it, copy beside the grid, a
bento with a brand tile, a wide photo with a caption card), photo shape, gaps, corners and frame (instant prints,
staggered). Follow links: the trees typed `https://www.instagram.com/`; the kit reads the store's own social link
(`shop.social`, picked by `network`) unless the seller types `link`.

## 2. Kit sections

### 2.1 `gallery-grid` (new, `sections/gallery-grid.ts`)

| id | type | options / default |
|---|---|---|
| `layout` | select | `grid` \| `strip` (no heading row; the handle on a pill over the middle) \| `side` (copy beside the grid from 900px) \| `bento` (first photo 2×2, four small, a brand tile; 5 photos max) \| `mosaic` (first photo wide, the copy on a soft card beside it, then the rest) |
| `columns`, `columns_phone` | range | 2–6 (default 4); 1–3 (default 2) |
| `ratio` | select | `square` \| `portrait` \| `landscape` |
| `gap` | select | `none` \| `tight` \| `normal` \| `roomy` |
| `corners` | select | `square` \| `soft` \| `round` |
| `frame` | select | `plain` \| `print` (white instant-print frame, shadow) |
| `stagger` | checkbox | every other photo set lower from 700px |
| `tone`, `align` | select | `page` \| `shelf`; heading `start` \| `center` |
| `eyebrow`, `heading`, `line` | text/textarea | the heading |
| `handle` | text | the account name, shown with the network's icon (empty by default: no fake `@yourstore`) |
| `network` | select | `instagram` \| `tiktok` \| `facebook` \| `none`: which store social link the follow button and photos use |
| `button`, `link` | text/url | the follow button; `link` overrides the store's social link |

Block `photo` (max 12): `image`, `image_alt`, `caption`, `line`, `link` (empty: the follow link). A photo with
no image is skipped; no photos draws nothing.

### 2.2 `gallery-slider` (new, `sections/gallery-slider.ts`)

Slides through the carousel contract (`CODE_CAROUSEL_ATTRS`): the thumbnails are the `data-carousel-dot` buttons
(the runtime finds dots anywhere in the root), so the tree's still "thumbnail row" now switches the photo. Settings:
`eyebrow`, `heading`, `line`, `align`, `ratio` (`wide` (4:5 on phones) \| `landscape` \| `portrait`), `nav`
(`thumbs` \| `dots`), `autoplay` (off; a pause button when on), `interval`. Block `photo`: `image`, `image_alt`,
`caption`, `link`.

### 2.3 `gallery-shop-look` (new, `sections/gallery-shop-look.ts`)

| id | type | options / default |
|---|---|---|
| `pins` | select | `products` (each `spot` is a hotspot: `data-sf-hotspot="product"`, the renderer's photo-tools runtime opens a card with the product's photo, name, price and the cart action) \| `numbers` (numbered markers; the rows carry the same numbers) \| `none` |
| `list` | select | `rows` (ruled) \| `boxed` (bordered rows) \| `none` |
| `photo_side`, `ratio`, `tone` | select | `start`/`end`; `portrait`/`square`; `page`/`shelf` |
| `eyebrow`, `heading`, `line`, `button`, `link` | text/url | the copy |
| `image`, `image_alt` | image_picker/text | the photo; no photo draws nothing |
| `items` | product_list | the rows (`newest` 3, max 6) |
| `add`, `choose`, `sold`, `actions` | | the cart action, as the product cards |

Block `spot` (max 6): `x`, `y` (0–100, from the photo's left and top; the photo does not mirror), `product`
(a real product setting; empty = the n-th product of `items`). Prices are only ever the product's own.

## 3. Mapping

| Design | Kit section | Entry id | Preset |
|---|---|---|---|
| gallery-feed | gallery-grid | `gallery-feed` | `grid`, 4 cols (2 on phones), square, `tight`, Instagram, heading + "Follow" button, 8 photos |
| gallery-mosaic | gallery-grid | `gallery-mosaic` | `mosaic`, square, `roomy`, `round`, eyebrow + heading + line + "Shop the collection" (`/products`), 4 photos |
| gallery-polaroids | gallery-grid | `gallery-polaroids` | `grid`, 5 cols, `print`, `stagger`, `shelf`, heading, 5 photos |
| gallery-strip | gallery-grid | `gallery-strip` | `strip`, 6 cols (3 on phones), portrait, `none` gap, `round`, Instagram pill, no heading |
| gallery-captioned | gallery-grid | `gallery-captioned` | `grid`, 3 cols, portrait, `roomy`, `round`, 6 photos with captions, each to `/products` |
| gallery-slider | gallery-slider | `gallery-slider` | `thumbs`, `wide`, 6 photos |
| gallery-prints | gallery-grid | `gallery-prints` | `grid`, 5 cols, `print`, `stagger`, `shelf`, centred heading, 5 photos |
| gallery-bento | gallery-grid | `gallery-bento` | `bento`, `round`, Instagram, the brand tile: heading, line, "Follow" |
| gallery-side | gallery-grid | `gallery-side` | `side`, 3 cols (3 on phones), square, eyebrow + heading + line + "Follow us", 6 photos |
| gallery-social-strip | gallery-grid | `gallery-social-strip` | `grid`, 6 cols (3 on phones), `tight`, `square` corners, centred, "Follow us", 6 photos |
| gallery-shoppable | gallery-shop-look | `gallery-shoppable` | `pins: numbers`, `list: boxed`, items `featured` 3, 3 spots |
| gallery-shop-look | gallery-shop-look | `gallery-shop-look` | `pins: products`, `list: rows`, items `newest` 3, 3 spots, "Shop all" |

## 4. Copy changes (template-copywriter)

- Typed handles and names (`@yourstore`, «مريم», «@منى») are gone: `handle` and `caption` start empty; the strip's
  pill falls back to the network's name ("Instagram") from the store's own link.
- Photos are stock slots, so no heading calls them "our customers' photos" (polaroids, prints, social strip now say
  "snapshots from the store", "from our Instagram"). The polaroids' WhatsApp button is gone (a service the store may
  not offer).
- Counts the trees typed ("Six looks", «٣ منتجات») are gone; captioned-grid captions are neutral («عن قرب»، «التفاصيل»).
- Fashion words («إطلالة») only where the design is about one photo of several pieces (shop the look).

## 5. Not matched

1. **Lightbox.** No design had one, and there is no code action for it; photos link instead.
2. **Polaroid tilt.** The trees kept the prints level (no rotation style); the kit keeps them level too.
3. **Numbered pins and picked products.** In `numbers` mode a pin is a number only; if the seller picks another
   product for a spot, the rows still list `items` (documented in the setting label).
4. **Thumbnail row without the runtime.** The thumbnails show only once the carousel runtime marks the root ready
   (as the hero slideshow's bar); before it, the photos swipe.
