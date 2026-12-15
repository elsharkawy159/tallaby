# Liquid library: video (F-146, plan Task 6)

Mapping of the 10 tree designs in `packages/store-sections/src/designs/video/` to kit sections and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **10 designs → 2 new kit sections → 10 entries → 0 dropped.**

Players are the renderer's own store elements (`{% store_element 'video' %}` and `'video_playlist'`,
`code/store-elements.ts`): YouTube, Vimeo, TikTok, Instagram, Facebook or a video file (`video_url` with every
provider). As the tree's video element, a player with no link draws nothing on the storefront and its still with
"add a link" in the editor; a section whose videos all lack a link draws nothing publicly
(`request.design_mode` shows it in the editor).

## 1. Distinct structures found

| Structure | Designs |
|---|---|
| One video with words: over it, beside it, or with a chapter list | video-wide, -cinema, -shop (stack); -split, -film, -vertical (side); -chapters |
| Several videos | video-grid (16:9 with titles), video-reels (9:16 row), video-playlist (one player and a list) |

## 2. Kit sections

### 2.1 `video-feature` (new, `sections/video-feature.ts`)

| id | type | options / default |
|---|---|---|
| `layout` | select | `stack` (heading row over the player) \| `side` (copy beside the player from 900px) \| `chapters` (heading over the player and a ruled chapter list beside it) |
| `media_side` | select | `start` \| `end` (side, chapters) |
| `ratio` | select | `wide` (16:9) \| `landscape` (4:3) \| `portrait` (4:5) \| `story` (9:16, at most 360px wide) |
| `tone`, `frame` | select | `page` \| `shelf` \| `dark` \| `brand`; `bleed` (the band) \| `panel` (a rounded panel in the page width) |
| `align`, `button_style` | select | heading `start` \| `center`; `solid` \| `pill` |
| `eyebrow`, `heading`, `line`, `button`, `link` | text/url | the copy |
| `video`, `poster`, `video_title`, `autoplay` | video_url/image/text/checkbox | the player (a poster set is the still) |
| `show_products`, `items`, `add`, `choose`, `sold`, `actions` | | rows of real store products under the video (price only from the product) |

Blocks: `point` (`text`, a tick line in `side`) and `chapter` (`time`, `title`; drawn in `chapters`), max 12.

### 2.2 `video-gallery` (new, `sections/video-gallery.ts`)

| id | type | options / default |
|---|---|---|
| `layout` | select | `grid` (16:9 with titles) \| `reels` (9:16 with captions; a sideways row on phones while `rail_phone`) \| `playlist` (the `video_playlist` element) |
| `columns` | range | 2–6, default 3 (tablet at most 3) |
| `list` | select | playlist list `end` \| `start` \| `below` |
| `rail_phone` | checkbox | reels swipe on phones (default on) |
| `tone`, `align` | select | `page` \| `shelf` \| `dark`; `start` \| `center` |
| `eyebrow`, `heading`, `line`, `button`, `link` | text/url | the heading row and its link |

Block `video` (max 12): `url`, `title`, `duration`, `poster` (the playlist element's field names).

## 3. Mapping

| Design | Kit section | Entry id | Preset |
|---|---|---|---|
| video-wide | video-feature | `video-wide` | `stack`, `wide`, heading + "Shop now" |
| video-cinema | video-feature | `video-cinema` | `stack`, `wide`, `dark` band, eyebrow + heading |
| video-shop | video-feature | `video-shop` | `stack`, `wide`, products on (`featured` 4) |
| video-split | video-feature | `video-split` | `side`, video `end`, `portrait`, eyebrow + heading + line + 3 points + "Order now" |
| video-film | video-feature | `video-film` | `side`, video `end`, `landscape`, `brand` `panel`, `pill` button to `/about` |
| video-vertical | video-feature | `video-vertical` | `side`, video `start`, `story`, 3 points, `pill` "Order now" |
| video-chapters | video-feature | `video-chapters` | `chapters`, `wide`, 5 chapters |
| video-grid | video-gallery | `video-grid` | `grid`, 3 cols, 3 videos with titles |
| video-reels | video-gallery | `video-reels` | `reels`, 5 cols, 5 videos with captions |
| video-playlist | video-gallery | `video-playlist` | `playlist`, list `end`, 4 videos |

Posters are photo slots (`stock:photo:n`), as the trees'.

## 4. Copy changes (template-copywriter)

- Claims about the product or the store the seller may not make are gone: «بدون أدوات»، «في أقل من دقيقة»،
  «يناسب كل الأحجام» (split points), «كيف نجهّز كل طلب قبل شحنه» (film), «بعد شهر استخدام» and «العيوب»
  (chapters), «٣٠ ثانية» (cinema), «آراء العملاء» as a reel caption.
- Typed links to `youtube.com` / `tiktok.com` are gone (they pointed nowhere of the store's); the heading link
  starts empty. Typed playlist lengths («٢:١٠») are gone; `duration` starts empty.

## 5. Not matched

1. **Chapters do not seek.** A chapter row can't move the player to its time without script (rule 9; no code
   action for it). The list shows the times; `start` on the element stays available for one fixed start.
2. **The tree's highlighted "current" chapter** (an arbitrary third row) is not drawn.
3. **Card pictures.** The storefront (public) draws no player without a link, so the shots script draws these
   entries empty until it runs them in design mode or with a sample link (left to the shots pass).
