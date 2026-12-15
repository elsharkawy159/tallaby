# Liquid library: hero (F-146, plan Task 6 pilot)

Mapping of the 18 tree designs in `packages/store-sections/src/designs/hero/` to kit sections and library
entries. Build brief for the implementer of Task 6 (hero). Read with the spec
(`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and `templates/kit/README.md`.

Counts: **18 designs → 5 kit sections (3 extended, 2 new) → 18 entries → 0 dropped.**

## 1. Distinct structures found

| Structure | Designs |
|---|---|
| Copy beside one photo (two columns; photo first on phones) | hero-split, hero-halves, hero-classic, hero-product |
| Copy over one full-width photo / video / plain panel | hero-fullbleed, hero-video, hero-banner (+ countdown strip), hero-search (no photo, search field) |
| Slides, one at a time (`carousel` element) | hero-carousel, hero-carousel-images, hero-carousel-panel, hero-thumbs |
| Type-led: giant headline is the picture | hero-inline (capsule photos inside the headline + chips), hero-poster (brand colour, wide photo + sticker, giant headline) |
| Several tiles / a product on stage | hero-ticket (campaign + 2 side campaigns), hero-collage (text + 3 captioned photos), hero-bento (message, photo, featured product, note tile), hero-big-word (giant faint word behind the featured product, buy row) |

Data bindings: only hero-bento and hero-big-word read store data (`productList source: featured, limit 1`).
Interactivity: carousel (4 designs), background video (hero-video), countdown (hero-banner), live search
(hero-search). Motion-only effects (parallax, `fade-exit`, word reveal) have no code-section equivalent (§4).

## 2. Kit sections

Shared rules for all five: every part hides when its setting is empty (`HERO_FLAGS` pattern); the heading is the
`h1` (slides: first slide only); logical CSS; no uppercase/letter-spacing under `[dir="rtl"]`; `prefers-reduced-motion`.
New shared settings go in `snippets/hero-parts.ts` (`heroSettings` gains `eyebrow`, `button2`, `link2`), so all
heroes read the same ids and "Switch look" keeps copy across entries of one section.

Common setting additions (to `heroSettings`): `eyebrow` (text), `button2` (text), `link2` (url),
`button2_style` (select `quiet` underlined link | `outline`; default `quiet`).

### 2.1 `hero-split` (extend `sections/hero-split.ts`)

Build-time `mediaSide` becomes runtime `media_side`; `heroSplit({ mediaSide })` stays as an API that returns the
same file and sets the default (the theme call sites `templates/kit/__fixtures__`, Hareer, Pure pass it as a
setting value instead). One file for every entry.

| id | type | options / default |
|---|---|---|
| `media_side` | select | `start` \| `end` (default `end`) |
| `frame` | select | `bleed` edge to edge, square corners (today) \| `panel` rounded panel inside the page width (default `bleed`) |
| `tone` | select | `shelf` (`--sf-shelf`) \| `brand` (`--sf-brand` / `--sf-brand-ink`) \| `page` (default `page` = today) |
| `image_shape` | select | `fill` (photo fills its half, today) \| `arch` (radius 999, white 8px border, max 360px) \| `stage` (rounded photo on a tinted stage with padding) (default `fill`) |
| `accent_shape` | checkbox | decorative circle behind the photo corner (default false) |
| `tag_kicker`, `tag_title`, `tag_line` | text | the tag hanging over the photo corner (hero-product); hidden when `tag_title` empty |
| `eyebrow_style` | select | `text` small line \| `badge` pill (default `text`) |

Blocks: `highlight` (settings `value` text, `label` text), `max_blocks` 4, drawn as tiles under the line
(hero-product). Code actions: none. Settings total ≈ 22.

### 2.2 `hero-full` (extend `sections/hero-full.ts`)

| id | type | options / default |
|---|---|---|
| `media` | select | `image` \| `video` (default `image`) |
| `video` | video_url | `accept: ["file"]`; poster = `image`. Empty → the poster alone (as the tree) |
| `align` | select | `start` (bottom start, today) \| `center` (centred, lower part) |
| `height` | select | `screen` (today: ≥480 / 86svh) \| `banner` (21:9, ≥680 desktop, tall crop on phones = `HERO_FRAME`) \| `auto` (padding only; used with no photo) |
| `frame` | select | `bleed` (today) \| `panel` (rounded panel inside page width) |
| `tone` | select | colour with no photo: `dark` (today, #14110d) \| `shelf` (dark text, no scrim) |
| `search` | checkbox | draw `{% store_element 'search', placeholder: s.search_placeholder %}` under the heading |
| `search_placeholder` | text | default «اكتب اسم المنتج» / "Type a product name" |
| `strip_ends` | datetime | countdown strip under the photo; strip hidden when empty **and** `strip_title` empty |
| `strip_title`, `strip_line`, `strip_button`, `strip_link`, `strip_caption` | text/url | strip copy (hero-banner) |

The scrim keeps `SCRIM_MIN_ALPHA` (contrast test stays); no scrim range setting (a seller could break contrast).
Code actions/elements: `store_element 'video'` (`background: true, muted: true, loop: true, autoplay: true`),
`store_element 'countdown'`, `store_element 'search'`. Settings total ≈ 29.

### 2.3 `hero-slideshow` (new, `sections/hero-slideshow.ts`)

One `slide` block per slide; the carousel markup is the converter's contract
(`code/from-tree/interactive.ts` `drawCarousel`, runtime `render/carousel-runtime.client.tsx`): root
`data-carousel data-interval data-autoplay`, `:scope > [data-carousel-track]`, `data-carousel-dot`,
`data-carousel-go`, `data-carousel-play`, `data-tl-slide` parts. Put it in a new shared snippet
`snippets/slides-parts.ts` (markup + CSS), reused later by testimonials/promotions.

| id | type | options / default |
|---|---|---|
| `style` | select | `overlay` (copy bottom-start on dark fade) \| `panel` (copy on start side over a light `shelf-start` fade; phones: photo then copy on `--sf-shelf`) \| `image` (photo only; copy settings ignored, slide link wraps the photo) |
| `height` | select | `screen` (`HERO_FRAME`) \| `banner` (21:9 / 16:9 tablet / portrait phone) |
| `controls` | select | `bar` (dots + pause + arrows at the foot) \| `sides` (arrows at the edges, dots centred under) |
| `autoplay` | checkbox | default true |
| `interval` | range | 3–10 s, step 1, default 6 (`CAROUSEL_INTERVAL`) |
| `numbers` | checkbox | "01 / 03" in `--sf-brand` before the eyebrow (default false) |
| `button_shape` | select | `default` \| `pill` (min 52px, radius 999) |
| `uppercase_en` | checkbox | uppercase headline in LTR only (`[dir="ltr"] .hs__title`) |

Blocks: `slide` — `image` (image_picker), `image_tall` (image_picker), `image_alt`, `eyebrow`, `heading`,
`line` (textarea), `button`, `link`, `button2`, `link2` (10 settings); `max_blocks` 6. First slide heading is
`h1`, the rest `h2`. Code actions: carousel attributes (see §4 risk 1). Settings total 8.

### 2.4 `hero-editorial` (extend `sections/hero-editorial.ts`)

Build-time `media: "below" | "beside"` becomes runtime `layout`; `heroEditorial({ media })` keeps working as a
default. One file, CSS for all layouts (both are small).

| id | type | options / default |
|---|---|---|
| `layout` | select | `below` (today) \| `beside` (today's option) \| `inline` (headline in 3 parts with 2 capsule photos between) \| `poster` (meta line, wide photo with round sticker, giant headline + pitch beside) |
| `meta` | text | the small line at the top end (inline, poster) |
| `heading_mid`, `heading_end` | text | headline parts after capsule 1 and 2 (`inline`); `heading_end` in `--sf-brand` |
| `image_2` | image_picker | second capsule (`inline`) |
| `tone` | select | `page` \| `brand` (whole section on `--sf-brand`, text `--sf-brand-ink`) |
| `sticker_top`, `sticker_big`, `sticker_bottom` | text | round sticker on the photo edge (`poster`); hidden when `sticker_big` empty |

Blocks: `chip` (`label` text, `link` url), `max_blocks` 6: quick links under the pitch (`inline`). Code actions:
none. Settings total ≈ 19.

### 2.5 `hero-mosaic` (new, `sections/hero-mosaic.ts`)

Several photos or the featured product with the message.

| id | type | options / default |
|---|---|---|
| `layout` | select | `ticket` (big photo + paper ticket bottom-start + side tiles) \| `collage` (copy column + 3 captioned photos, offset) \| `bento` (message tile, tall photo, product tile, note tile) \| `word` (giant faint word behind the product photo, hairline, name + price + cart) |
| `eyebrow`, `heading`, `line`, `button`, `link` | text/url | message (heading = `h1`; in `word` the product title is the `h1` and `heading` is unused) |
| `image`, `image_alt` | image_picker/text | main photo (ticket, collage first, bento) |
| `numbered` | checkbox | "01/02/03" before captions and on the ticket (default true for ticket/collage) |
| `word` | text | the faint word (`word`), `aria-hidden="true"` |
| `product` | product_list | `{ source: "featured", limit: 1 }`, limit 1 (bento tile, `word`) — hides its tile/section part when empty |
| `add`, `choose`, `sold` | text | buy row labels (reuse `productCardSettings` ids) |
| `note_value`, `note_line` | text | bento's brand tile (see §4 risk 4 on the fake "4.8") |

Blocks: `tile` (`image`, `image_alt`, `caption`, `link`), `max_blocks` 3: ticket side campaigns (2), collage
photos (2 more). Code actions: `data-tl-action="add-to-cart"` + `data-tl-product` on the buy button (as
`productCard`). Settings total ≈ 17.

## 3. Mapping

Entry ids keep the design ids (they pass `^[a-z][a-z0-9-]{1,47}$`; the AI, docs and "switch design" keep their
names). Photo slots: design `t.photo(n)` → the entry's `image`/block `image` slot `n`.

| Design | Kit section | Entry id | Preset settings (+ blocks) |
|---|---|---|---|
| hero-split | hero-split | `hero-split` | `media_side: end, frame: bleed, tone: shelf, image_shape: fill, eyebrow_style: text`, eyebrow + button2 quiet (`/about`); slot 0 |
| hero-halves | hero-split | `hero-halves` | `frame: panel, tone: brand, media_side: end, image_shape: fill`, `eyebrow_style: badge`, button2 `outline`; slot 1 |
| hero-classic | hero-split | `hero-classic` | `frame: panel, tone: shelf, image_shape: arch, accent_shape: true, eyebrow_style: badge`, button2 `outline`; slot 0 |
| hero-product | hero-split | `hero-product` | `frame: panel, tone: page, image_shape: stage, eyebrow_style: badge`, `tag_*` set; blocks 3× `highlight`; slot 3; stars dropped (§4) |
| hero-fullbleed | hero-full | `hero-fullbleed` | `media: image, align: start, height: banner, frame: bleed`, eyebrow, button2 `quiet`; slot 0 |
| hero-video | hero-full | `hero-video` | `media: video, video: "", align: center, height: banner`; poster slot 0 |
| hero-banner | hero-full | `hero-banner` | `media: image, align: start, height: banner`, button2 `outline`, `strip_title/line/button/link/caption` set, `strip_ends` empty; slot 0 |
| hero-search | hero-full | `hero-search` | no image, `frame: panel, tone: shelf, align: center, height: auto, search: true`; no button |
| hero-carousel | hero-slideshow | `hero-carousel` | `style: overlay, height: screen, controls: bar, interval: 6`; 3× `slide` (eyebrow/heading/line/button), slots 0–2 |
| hero-carousel-images | hero-slideshow | `hero-carousel-images` | `style: image, height: banner, interval: 5`; 3× `slide` (image + alt only), slots 0–2 |
| hero-carousel-panel | hero-slideshow | `hero-carousel-panel` | `style: panel, height: banner, controls: sides, interval: 5`; 3× `slide` with button2 |
| hero-thumbs | hero-slideshow | `hero-thumbs` | `style: overlay, height: banner, numbers: true, button_shape: pill, uppercase_en: true, interval: 6`; 3× `slide` |
| hero-inline | hero-editorial | `hero-inline` | `layout: inline`, `meta`, `heading`/`heading_mid`/`heading_end`, slots 0,1 → `image`,`image_2`; 4× `chip` |
| hero-poster | hero-editorial | `hero-poster` | `layout: poster, tone: brand`, `meta`, `sticker_*`; slot 2 |
| hero-ticket | hero-mosaic | `hero-ticket` | `layout: ticket, numbered: true`; slot 0; 2× `tile` (slots 1, 2, captions, `/products`) |
| hero-collage | hero-mosaic | `hero-collage` | `layout: collage, numbered: true`; slot 0 portrait; 2× `tile` (slots 1 square, 2 landscape) |
| hero-bento | hero-mosaic | `hero-bento` | `layout: bento`, `product` featured; `note_value`/`note_line` (non-numeric copy, §4); slot 0 |
| hero-big-word | hero-mosaic | `hero-big-word` | `layout: word`, `word` «جديد»/"NEW", `product` featured; `add` «اطلبها»/"Order now" |

Dropped: none. Near-duplicate to watch in review: hero-fullbleed vs hero-banner without its strip (kept: the
strip is the point of hero-banner).

## 4. Risks

1. **Carousel is not a listed code action.** Slides work in code sections only through the converter's
   attribute contract (`data-carousel*` survive the cleaner because they are not in `RESERVED_DATA`,
   `code/sanitize-code.ts:112`; the runtime scans the whole document). Before writing `hero-slideshow`: add the
   `data-carousel*` names (and their allowed values) to `code/code-actions.ts` as a documented contract with a
   sanitizer test and a runtime test on a code section, so a later cleaner change can't silently break the
   library. Small renderer task, do it first.
2. **Build-time options become settings.** `heroSplit({ mediaSide })` and `heroEditorial({ media })` change the
   composed file of every theme that uses them (fashion-luxe/Hareer, Pure, Loaf, the fixture): their snapshots
   and `testLiquidTemplate` runs change. Keep the function signatures, map the option to the setting's value
   in the theme's `home.ts`, re-run each theme test, and re-shoot cards only if the look changes (it must not).
   Existing stores keep their copies (rule 17), so no store changes.
3. **Motion lost.** hero-fullbleed's `parallax`, the `fade-exit` scroll effect and word-by-word eyebrow reveal
   have no code-section equivalent (`CODE_MARKS` has no motion marks besides slides/steps/count). Accept (the
   section shell's own animation setting still applies) or add a `data-sf-parallax` mark as a later renderer task.
4. **Fake facts.** hero-bento's "4.8 customer rating" and hero-product's 5 stars + "Customer reviews" are not
   store data (`LiquidShop` has no rating). Do not carry them: bento's note tile gets neutral,
   non-numeric copy that promises nothing (template-copywriter decides the words); drop the stars row from
   hero-product. Template-copywriter pass on all entries.
5. **No accent token.** hero-classic's circle, hero-poster's sticker and hero-product's tag use the tree's
   `accent` colour; kit tokens have no `--sf-accent` (only brand, brand-ink, ink, paper, muted, line, shelf).
   Use `var(--sf-accent, var(--sf-shelf))` and decide with the owner whether the kit theme tokens gain `--sf-accent`.
6. **Background video source.** `video_url` must accept a file for `background: true`; the tree had an empty url
   and a poster. Check `store_element 'video'` with `background: true` renders the poster when `url` is blank
   (the store-elements test at `code/store-elements.test.tsx:79` shows an empty url draws **nothing**), so the
   kit markup must draw the poster `<img>` itself when `s.video == blank`.
7. **Search element in preview.** `store_element 'search'` must render in the editor preview and with an empty
   store; add it to the render tests (empty store, ar/en).
8. **Limits.** All five fit (max ≈ 29 settings, 6 blocks, ≤ 2 block types). `hero-full` CSS (video, panel,
   strip, search) is the largest: keep it under 32 KB with `BASE_CSS` included; measure in the test.
