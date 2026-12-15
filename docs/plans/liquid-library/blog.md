# Liquid library: blog (F-146, plan Task 6)

Mapping of the 10 tree designs in `packages/store-sections/src/designs/blog/` to kit sections and library entries.
Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **10 designs → 1 new kit section (`blog-posts`) → 9 entries → 1 dropped.** No seed entry belonged here.

## 1. Distinct structures found

Every design repeats the store's published posts (`t.postList`, newest first); the only typed copy is the heading,
the "all articles" link and the read button.

| Structure | Designs |
|---|---|
| A grid of post cards (cover, date, title, excerpt) | blog-classic, -tabbed (+ topic chips) |
| Tall covers with the title on a plate | blog-tiles (plate inside the photo), -rail (plate overlapping the cover's edge) |
| Ruled rows, no covers (date, title, arrow) | blog-index, -dated |
| The newest post large, the next ones beside it | blog-lead (rows with a thumbnail), -bento (two tiles and a brand tile) |
| The newest post alone | blog-feature (tinted panel, read button), -headline (huge title, slim cover) |

Interactivity: none.

## 2. Kit section `blog-posts` (new, `sections/blog-posts.ts`)

Posts come from an `article_list` setting (`posts`, limit 8, default `{ source: "newest", limit: 3 }`): the same
records a Drag & Drop post list shows, loaded for the store only. No post = nothing drawn (a heading never stands
alone). A post with no cover gets a tinted frame with its first letter, never an empty `<img>`. Each post is one link:
its title, stretched over the card (`::after`), focus shown on the card (`:focus-within`; `:has()` is removed by the
CSS scoper).

| id | type | options / default |
|---|---|---|
| `posts` | article_list | newest, 1–8 |
| `layout` | select | `cards` \| `tiles` \| `rail` \| `list` \| `lead` \| `bento` \| `feature` \| `headline` |
| `columns` | range | 2–4, default 3 (cards, tiles, rail on large screens) |
| `tone` | select | `page` \| `shelf` |
| `align` | select | `start` \| `center` (the heading) |
| `show_date`, `show_excerpt` | checkbox | on |
| `eyebrow`, `heading`, `line` | text/textarea | the head (in `feature` the eyebrow is the panel's badge) |
| `button`, `link` | text/url | "all articles" beside the heading (`/blog`); in `bento` it is the brand tile's button |
| `read` | text | read button of `feature` / `headline` |
| `panel_heading` | text | the brand tile of `bento` |

Block `link` (label, url; max 6): topic links over the posts (a `/blog?tag=` page, a category). Settings 14, file
≈ 25 KB, CSS ≈ 11 KB. `data-setting` on every text (`{{ b.id }}.label` in the loop).

## 3. Mapping

| Design | Kit section | Entry id | Preset settings |
|---|---|---|---|
| blog-classic | blog-posts | `blog-classic` | `layout: cards`, 3 posts, heading «من المدونة» |
| blog-lead | blog-posts | `blog-lead` | `layout: lead`, 4 posts, heading «أحدث المقالات» |
| blog-index | blog-posts | `blog-index` | `layout: list`, 6 posts, no excerpt, heading «اقرأ معنا» |
| blog-tiles | blog-posts | `blog-tiles` | `layout: tiles, columns: 4`, 4 posts, heading «قصص ومقالات» |
| blog-feature | blog-posts | `blog-feature` | `layout: feature`, 1 post, badge «من المدونة», read «اقرأ المقال», no all-link |
| blog-dated | blog-posts | `blog-dated` | `layout: list, tone: shelf`, 5 posts, no excerpt, eyebrow «المدونة», heading «أحدث المقالات» |
| blog-bento | blog-posts | `blog-bento` | `layout: bento`, 3 posts, no excerpt, eyebrow, heading «اقرأ قبل أن تشتري», panel «مقالات وأدلة للتسوق» |
| blog-rail | blog-posts | `blog-rail` | `layout: rail, columns: 4`, 4 posts, heading «من المدونة» |
| blog-headline | blog-posts | `blog-headline` | `layout: headline`, 1 post, read «اقرأ المقال», no all-link |
| blog-tabbed | — | — | **dropped**: its topic chips («مراجعات»، «نصائح»، «أخبار») looked like filters but all led to `/blog`; a preset can't know the store's tags. The chips stay as `link` blocks the seller points at real tag pages. |

## 4. Decisions and risks

1. **index and dated** are both ruled lists; they stay two entries (different head, count and tone), one layout.
2. **Copy**: «مقال الأسبوع» (feature badge) claimed a weekly post; it is «من المدونة» now. «حكايات» became «قصص ومقالات».
3. **Motion**: cover zoom and arrow nudge on hover only; reduced motion turns both off.
4. **Card pictures** not shot in this task (lead's instruction).
