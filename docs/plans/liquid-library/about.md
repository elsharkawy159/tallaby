# Liquid library: about (F-146, plan Task 6)

Mapping of the 10 tree designs in `packages/store-sections/src/designs/about/` (ids `team-*`) to kit sections and
library entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **10 designs → 1 new kit section (`about`) → 5 entries → 5 dropped.**

## 1. Distinct structures found

| Structure | Designs |
|---|---|
| Story: big line, photo, paragraphs | team-story |
| Numbered ruled rows | team-values |
| Cards with a letter tile | team-grid |
| Brand panel with a quote | team-founder |
| Caption tile and photo mosaic | team-scenes |
| Invented facts | team-timeline (years), team-numbers (figures), team-press (outlets, quote), team-careers (jobs, email), team-branches (branches, addresses, hours) |

## 2. Kit section `about` (new, `sections/about.ts`)

No people: a card shows the first letter of what the seller types (a task or role), never a portrait; the note is
signed with `signature` or, when empty, the store's own name (`shop.name`).

| id | type | options / default |
|---|---|---|
| `layout` | select | `story` \| `values` \| `cards` \| `quote` \| `scenes` |
| `eyebrow`, `heading` | text | the head |
| `text` | textarea | story and scenes: one paragraph per line |
| `quote`, `signature` | textarea/text | quote layout |
| `button`, `link` | text/url | one link |
| `image`, `image_alt` | image_picker/text | story and scenes photo |

Blocks: `item` (`title`, `text`: values rows and cards), `photo` (`image`, `alt`: scenes). Each layout draws only
when its own content is there; otherwise nothing. The composed file stays under 40 KB. The `about-page` section is unchanged.

## 3. Entries (`library/entries/about.ts`)

| Design id | Entry id / result | Preset |
|---|---|---|
| team-story | team-story | story, photo slot `stock:photo:2`; the tree's "— Mona, founder" signature removed |
| team-values | team-values | values: Chosen, Clear, Close |
| team-grid | team-grid | cards named after the work behind a store (chosen products, packing orders, customer care, clear details), renamed "Behind every order"; the tree's invented names removed |
| team-founder | team-founder | quote signed with the store name, renamed "A note from the store" (no invented founder) |
| team-scenes | team-scenes | scenes, photo slots 4–7 (`stock:photo`, no people) |
| team-timeline | dropped | invented years and milestones |
| team-numbers | dropped | invented figures (customers, governorates, rating); the statistics category covers typed figures |
| team-press | dropped | invented outlets and a pull-quote |
| team-careers | dropped | invented job openings and a jobs email |
| team-branches | dropped | invented branches, addresses and hours |
