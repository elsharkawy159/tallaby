---
title: Security and limits
description: Why there is no JavaScript, which HTML stays and which is removed, and every size, time and count limit of a section.
order: 18
group: Reference
updated: 2026-12-03
sources:
  - packages/store-sections/src/code/sanitize-code.ts
  - packages/store-sections/src/code/blocked.ts
  - packages/store-sections/src/code/liquid.server.ts
  - packages/store-sections/src/code/code-node.ts
  - packages/store-sections/src/config/schema.ts
  - packages/store-sections/src/config/validate.ts
---

A Tallaby code section takes HTML, Liquid and CSS. It never takes JavaScript, from the seller or from anyone who writes code for them. A shopper's account, cart and checkout are on the same site, so a script in a section could reach them.

Tracking codes have their own place in the App Center, so don't put them in a section.

## Two checks

1. **When you save.** The editor refuses things that can't work, and shows the line.
2. **When the page is drawn.** The store cleans the finished HTML again. This one always runs, whatever wrote the code.

## Refused when you save

- `<script>`, `{% javascript %}`, attributes such as `onclick`, and `javascript:` links.
- `<form>`, `<iframe>`, `<object>`, `<embed>`, `<style>`, `<link>`, `<meta>` and `<base>`.
- Liquid tags and filters that aren't in these docs, and a schema with mistakes.

These are refused in comments too.

## HTML you can use

| Group | Tags |
| --- | --- |
| Layout | `div`, `section`, `article`, `header`, `footer`, `aside`, `nav`, `main` |
| Text | `h1` to `h6`, `p`, `span`, `a`, `strong`, `em`, `b`, `i`, `u`, `s`, `small`, `mark`, `sup`, `sub`, `abbr`, `cite`, `code`, `pre`, `q`, `blockquote`, `time`, `br`, `hr` |
| Lists and tables | `ul`, `ol`, `li`, `dl`, `dt`, `dd`, `table`, `thead`, `tbody`, `tfoot`, `tr`, `th`, `td`, `caption` |
| Photos and drawings | `figure`, `figcaption`, `picture`, `source`, `img`, and `svg` with `g`, `path`, `circle`, `ellipse`, `rect`, `line`, `polyline`, `polygon`, `defs`, `linearGradient`, `radialGradient`, `stop`, `title` |
| Press and open | `button`, `details`, `summary` |

Any other tag is removed. `input`, `select`, `textarea`, `dialog`, `template` and `noscript` go with everything inside them.

## Attributes and links

- `class`, `id`, `title`, `dir`, `lang`, `role`, `style`, `inert`, `aria-…` and your own `data-…` stay.
- `data-node-…`, `data-section-…`, `data-editor-…`, `data-sf-…` and `data-hs-…` belong to the store and are removed, except the marks in [converted sections](/code/actions).
- A link can be `http`, `https`, `mailto:`, `tel:`, a path or `#part`. Anything else loses its address.
- A photo has to be `https` or a path. Photos written inside the code (`data:`) are removed.
- A link with `target="_blank"` gets `rel="noopener noreferrer"`.
- A button never sends a form. It works through [actions](/code/actions).

## Where code is drawn

On the store's pages, the product page and the cards of the products page. Never on cart, checkout, orders, account or sign-in pages, which show a simple header and footer.

## Limits of one section

| What | Limit |
| --- | --- |
| Template | 64 KB |
| Stylesheet | 32 KB |
| The whole section file | 100 KB, or the editor can't check and preview it |
| Custom CSS of one element in Drag & Drop | 8 KB |
| Settings | 40 in a section, 20 in a block type |
| Block types | 10 |
| Blocks | 50, or `max_blocks` |
| Presets | 5 |
| Items in a list setting | 24 |
| Store elements | 20 |
| Picked products | 48 |
| Time to draw | 50 milliseconds |
| Items in a loop, a range or a list | 1,000 |
| Finished HTML | 128 KB, 4,000 tags and 128 levels of nesting |
| Memory while drawing | About a million characters and list items |

Over a drawing limit, the store shows nothing in the section's place and the rest of the page works. The editors say which limit it was.

## Limits of a page and a store

| What | Limit |
| --- | --- |
| Sections on a page | 80 |
| Code on a page, with the header and footer | 400 KB |
| Pages | 50 |
| One file in the Code Editor | 512 KB |
| Saved blocks | 100, up to 200 KB each |
| One pasted page in UI Blocks | 512 KB, 20 sections and 5,000 elements |
| Pages converted in UI Blocks | 10 a minute |

## How fresh the data is

A drawn section is kept for up to a minute, and drawn again as soon as its data or code changes. The cart count, the wishlist and store elements are never kept, so a shopper never sees someone else's.
