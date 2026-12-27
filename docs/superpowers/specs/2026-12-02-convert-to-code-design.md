# Convert to code: every library section as Liquid (F-121)

Owner, 2026-12-02: "can you convert all of our sections to be liquid? use subagents".

**Goal.** `treeToCode` (`packages/store-sections/src/code/from-tree/`) converts every library section into a readable Liquid file that looks and works the same. Today 140 of 328.

**New sellers.** Since 2026-12-02 (owner) a template is applied as Liquid for sellers who sign up after the `liquid_templates` switch is turned on (`packages/lib/src/store-sites/liquid-template.lib.ts`). The photo hero, the paginated home grid, the header, the footer and the product page stay Drag & Drop. Nothing changes `DESIGNS`, `CODE_TEMPLATES` or a stored section (CLAUDE.md rules 12 and 17).

## Rules for all of it

1. **Exact or refused.** A section that would lose something gives a blocker, never a worse copy. Proof: `scripts/compare-code.mjs` (looks) and `from-tree.test.tsx` (texts, links, photos).
2. **No seller JavaScript** (rule 9). Behaviour comes from our own runtimes through checked attributes, or from store elements (below). `sanitize-code.ts` stays the only boundary; every new tag or attribute is an allowlist entry with a checked value and has cases in `xss-corpus.test.ts` and `sanitize-code.test.ts`.
3. **One store's data** (rule 5). Liquid reads only what the host loaded for the request's store, in the page's one up-front load (`nodeCodeCatalogQueries` / `collectCatalogQueries`). Rendering never starts a query. Caps stay.
4. **Additive.** Code sections sellers already have keep rendering the same; `LIQUID_API_VERSION` stays 1.
5. The converter stays pure and browser-safe (`import/boundaries.test.ts`).

## Three ways to keep behaviour

| What | How | Files |
|---|---|---|
| Store records (products, categories, posts) | Liquid loops over a list setting that can hold a **source** (newest, best sellers, a category…), not only picked ids | `from-tree/lists.ts` |
| Page parts (header, footer, contact, accordions, social) | HTML with the store's own data from `shop`, `menu`, `routes` | `from-tree/parts.ts` |
| Parts that need our components (video, forms, countdown, search, language switch…) | A **store element**: a Liquid tag with a fixed list of types and checked arguments, drawn by the renderer's own component in that place | `from-tree/interactive.ts` |

## Store elements (`code/store-elements.ts`)

```liquid
{% store_element 'form', form: section.settings.form, layout: 'inline', class: 'join__form' %}
{% store_element 'video', url: section.settings.video, title: section.settings.video_title, poster: section.settings.cover, autoplay: false %}
{% store_element 'video_playlist', videos: section.blocks, list: 'end' %}
{% store_element 'countdown', ends_at: section.settings.ends_at, caption: section.settings.countdown_text %}
```

- `STORE_ELEMENTS` is the fixed list: types and checked arguments (`text`, `boolean`, `number`, `choice`, `url`, `image`, `id`, `blocks`). Every type also takes `class` (on the element's own root) and `reveal`. An empty argument is left out. A wrong type, a wrong argument name or a wrong literal is a save-time issue (`element_unknown`, `element_arg`); a wrong value from a setting counts as empty. At most 20 per code node.
- The element is drawn by `renderElementTree` with the page's `RenderContext`, so forms, videos and the rest keep their rules. To add a type, see the top of `store-elements.ts`.
- New setting types for them: `form` (a form of this store; the storefront loads it with the page's others, `collectFormIds`; null in Liquid when the store doesn't show it) and `datetime`. `video_url` takes more sites in `accept` (`tiktok`, `instagram`, `facebook`, `file`); without `accept` it is YouTube and Vimeo, as before.

**How it is drawn.** The tag prints a placeholder: `t` + 128 random bits made for this render + the element's number. The type and arguments stay on the server in a list. `cleanCodeOutput` cleans the whole output first, then reads the cleaned HTML (never the source) into a small tree and puts each element where its placeholder is:

- HTML can't make, change or copy an element: nothing about it is in the HTML, and each placeholder must be there exactly once, as text. In an attribute, printed twice, cut or removed, no element of the node is drawn, and the output is cleaned again without the placeholders.
- An element can't be inside `p`, `a`, `button`, `summary`, headings, tables or `svg`, and the HTML must nest the way a browser keeps it: React draws the boxes around an element, so the visitor's page and React's must agree. The editor says what to move (`element_place`, `element_markup`, `element_once`).
- A node without store elements takes the old path and gives the same bytes.
- The 60 s cache holds the cleaned HTML and the arguments. The elements are drawn on every request, so nothing of a visitor is cached.
- Elements are drawn only where code is: never on cart, checkout, account or sign-in pages.
- The editor's three previews get the same tree from the host and draw it with their own context (`drawn-code.client.tsx`): a form or a video is still, as on the Drag & Drop canvas.

## Parts that move (`from-tree/interactive.ts`)

Sliders, before and after photos, photo dots, marquees, counting numbers and steps beside a photo are HTML that the store's own runtimes move. The cleaner keeps the runtimes' marks by exact name and value (`CODE_MARKS`, `data-tl-slide`); the rest of `data-sf-*` and `data-hs-*` stays reserved. `tabindex="0"` is kept only on the comparison handle, and `tabindex="-1"` only on a link with `aria-hidden="true"` (a product's photo beside its name; 2026-12-27). `MOTION_CSS_CODE` plays the slides' photo and text motion, with the store's animation setting.

Checks: `scripts/compare-code.mjs` (looks, with the store's motion CSS) and `scripts/compare-code.behaviour.mjs` (the same clicks, drags and keys on both pages).

Not the same after converting: a slider's frame follows the section's Width as it was at that moment; changing the Width later doesn't move it.
