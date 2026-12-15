# Liquid library: image-text (F-146, plan Task 6)

Mapping of the 17 tree designs in `packages/store-sections/src/designs/image-text/` to kit sections and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **17 designs → `story` extended + 2 new kit sections (`image-rows`, `photo-detail`) + 3 reused (`features`,
`gallery-shop-look`, `rich-text`) → 17 entries, none dropped.** The seed entries `story-media-start` and
`story-media-end` move from `entries/seed.ts` to `entries/image-text.ts` (their `kit` is now `story`; the kit ids
`story-media-start`/`story-media-end` are gone): 19 entries in the category. Their card pictures in
`apps/dashboard/public/liquid-library/` were deleted (re-shoot with `liquid-library-shots.mjs`).

## 1. Distinct structures

| Structure | Designs |
|---|---|
| One photo and the words (eyebrow, heading, text, button) | about-classic, -fullbleed, -split-story, -list (+ ticked points), -circle (round photo in a ring), -inset (brand panel, photo rising), -two-tone (brand half + photo half), -overlap (card over a wide photo), -wide (heading, wide photo, caption under it), seed story |
| Several items, each a photo, a title and a line | about-rows (alternating rows, numbers), -stories (three columns, "Step n"), image-text-steps (steps beside a sticky photo) |
| One photo with an interaction | about-before-after (drag handle), -product-anatomy (note dots) |
| Already a kit section | about-values (`features` cards), about-shop-look (`gallery-shop-look`), about-panel (`rich-text` columns, text only) |

Interactivity uses the renderer's existing marks only (`code/code-actions.ts` `CODE_MARKS`): `data-sf-steps`,
`data-sf-step-item`, `data-sf-steps-media`, `data-sf-step-media`, `data-sf-step-own`, `data-sf-scroll="progress"`
(steps); `data-sf-ba*` (comparison); `data-sf-hotspot="text"`, `-dot`, `-pop`, `data-hs-static` (notes). No script.

## 2. Kit sections

### 2.1 `story` (extended, `sections/story.ts`)

The build-time `mediaSide` option is now the default of the runtime `media_side` select, so `story({ mediaSide })`
in the themes (fashion-luxe story and banner, loaf, pure, the fixture) keeps working; with the defaults below the
themes draw exactly as before (same markup, the old CSS rules kept; only unused classes added on the root).

| id | type | options / default |
|---|---|---|
| `text_2` | textarea | second paragraph, empty |
| `media_side` | select | `start` \| `end` (default from the option, `start`) |
| `layout` | select | `split` (default) \| `circle` \| `overlap` \| `wide` \| `inset` \| `two-tone` |
| `ratio` | select | `portrait` (default, 4:5 as before) \| `square` \| `landscape` |
| `tone` | select | `page` \| `shelf` \| `brand` |
| `button_style` | select | `solid` (default) \| `outline` \| `link` (underlined, arrow) |
| block `point` | text | ticked list under the text, max 6 |

### 2.2 `image-rows` (new)

Settings: `layout` (`rows` \| `columns` \| `steps`), `marker` (`number` \| `step` \| `none`), `first_side`, `ratio`,
`tone` (`page` \| `shelf`), `eyebrow`, `heading`, `line`. Block `item` (max 6): `image`, `image_alt`, `title`, `text`.
Empty items skipped; none left = nothing drawn. `steps` sets `data-sf-steps` only with 2+ items.

### 2.3 `photo-detail` (new)

Settings: `layout` (`compare` \| `notes`), `ratio` (`wide` \| `square`), `tone`, head (eyebrow, heading, line),
`image` (After / the notes' photo), `image_before`, alts, `fade_before`, `label_before`/`label_after`, `start` (range
0–100), `button`, `link`. Block `note` (max 8): `x`, `y` (range), `title`, `text`. No photo = nothing; compare with
one photo draws the photo alone.

## 3. Mapping

| Design | Kit section | Entry id | Preset |
|---|---|---|---|
| about-classic | story | `about-classic` | split, landscape, two paragraphs, `stock:photo:2` |
| about-fullbleed | story | `about-fullbleed` | split, square |
| about-split-story | story | `about-split-story` | split, portrait, two paragraphs |
| about-list | story | `about-list` | split, link button, 3 points, `stock:photo:5` |
| about-circle | story | `about-circle` | circle, outline button, `stock:photo:0` |
| about-inset | story | `about-inset` | inset, photo at the end, `stock:photo:7` |
| about-two-tone | story | `about-two-tone` | two-tone, photo at the end, link `/products` |
| about-overlap | story | `about-overlap` | overlap, `stock:photo:4` |
| about-wide | story | `about-wide` | wide, no eyebrow, `stock:photo:6` |
| (seed) | story | `story-media-start` / `story-media-end` | `media_side` only, kit copy |
| about-rows | image-rows | `about-rows` | rows, numbers, 3 items (photos 4–6) |
| about-stories | image-rows | `about-stories` | columns, "Step n", head, 3 items (photos 1–3) |
| image-text-steps | image-rows | `image-text-steps` | steps, numbers, square, head, 3 items |
| about-before-after | photo-detail | `about-before-after` | compare, one photo twice with the grey wash (as the tree), button `/products` |
| about-product-anatomy | photo-detail | `about-product-anatomy` | notes, 4 notes |
| about-values | features | `about-values` | cards, 3 columns, square icons, shelf, centred |
| about-shop-look | gallery-shop-look | `about-shop-look` | numbers, boxed rows, featured × 3, button |
| about-panel | rich-text | `about-panel` | columns, brand tone, two paragraphs |

## 4. Decisions and risks

1. **Copy** (template-copywriter): no founder story ("We started with one question", "Why we started"), no "team"
   (about-circle had a people photo and "Meet the team"), no "made to last", "fair price" or the pull quote
   "If we would not use it, we will not sell it". Every line is about choosing products and showing their details.
   People photos (`t.person`) are product photo slots.
2. **About-panel** is a full-width brand band (rich-text `columns`), not a rounded panel inside the page width.
3. **Inset**: the photo overlaps the panel's side and rises 72px above it on wide screens (the tree set the photo
   inside the panel); on phones the photo sits above the panel, as the tree.
4. **Steps**: the sticky column and the step dimming come from the renderer's global motion CSS
   (`stepRules(".code-node.code-node ")`), so the section's own CSS never sets their display.
5. **Accent**: kit tokens have no accent colour; the circle ring uses `--sf-accent` or a light brand tint, as `hero-split`.
6. Screenshots of the new entries (390/1440, ar/en) were not taken in this task.
