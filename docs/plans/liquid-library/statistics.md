# Liquid library: statistics (F-146, plan Task 6)

Mapping of the 10 tree designs in `packages/store-sections/src/designs/statistics/` to kit sections and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **10 designs → 1 new kit section (`stats`) → 7 entries → 3 dropped as entries (their layouts stay).**

## 1. Distinct structures found

Every figure is typed text (`_shared.ts` `FIGURES`: value, label); nothing reads store data.

| Structure | Designs |
|---|---|
| A set of figures (value over label) | stats-classic (brand tiles), -big-numbers (soft panel, heading as first cell, rules), -strip (one bordered strip), -band (brand band on one line, count-up), -ruled (heading at the start, 2×2 hairline grid), -photo (photo beside heading + 2×2) |
| Figures on an axis | stats-milestones (years on a timeline, last in brand) |
| Bars | stats-progress (label, %, bar), stats-rating (overall rating + 5 star bars) |
| One sentence with highlighted numbers | stats-sentence |

Interactivity: stats-band counts up (`motion: { countUp: true }`).

## 2. Kit section `stats` (new, `sections/stats.ts`)

Block `stat` (`max_blocks` 8): `value` (text, label «الرقم (رقم متجرك الحقيقي)» / "Figure (your store's real
number)"), `label` (text), `percent` (range 0–100, step 5, default 50; `bars` only, capped at 100). A stat with no
value and no label is skipped; none left = nothing drawn.

| id | type | options / default |
|---|---|---|
| `layout` | select | `tiles` \| `panel` \| `strip` \| `band` \| `split` \| `photo` \| `timeline` \| `bars` \| `sentence` |
| `columns` | range | 2–4, default 4 (tiles, strip, panel, timeline on large screens) |
| `tone` | select | `page` \| `shelf` \| `brand` (`band` is always brand) |
| `align` | select | `start` \| `center` |
| `count_up` | checkbox | the renderer's own count-up marks (`data-sf-count`, `data-sf-count-live`; `code/code-actions.ts` `CODE_MARKS`): final text in the HTML, a hidden copy holds the width, the runtime skips reduced motion and values with no number |
| `eyebrow`, `heading`, `line` | text/textarea | the head |
| `sentence_end` | text | the closing words of `sentence` (each stat gives its label, then its value highlighted) |
| `image`, `image_alt` | image_picker/text | `photo` only; without a photo it draws as `split` |

Settings 11, file ≈ 20 KB. `data-setting` on every text and the photo (`{{ b.id }}.value`/`.label` in the loop).

## 3. Mapping

| Design | Kit section | Entry id | Preset settings (+ blocks) |
|---|---|---|---|
| stats-classic | stats | `stats-classic` | `layout: tiles, columns: 4`; 4 figures |
| stats-big-numbers | stats | `stats-big-numbers` | `layout: panel`, heading; 4 figures |
| stats-photo | stats | `stats-photo` | `layout: photo`, eyebrow, heading, `image: stock:photo:0`; 4 figures |
| stats-strip | stats | `stats-strip` | `layout: strip`; 4 figures |
| stats-ruled | stats | `stats-ruled` | `layout: split`, eyebrow, heading; 4 figures |
| stats-band | stats | `stats-band` | `layout: band, tone: brand, align: center, count_up: true`; 4 figures |
| stats-sentence | stats | `stats-sentence` | `layout: sentence, align: center, sentence_end`; 2 figures as sentence pieces |
| stats-rating | — | — | **dropped**: a typed overall rating, review count and fixed star shares are fake facts; the testimonials entries (`testimonials-rating`, `-summary`) work them out from the reviews shown |
| stats-progress | — | — | **dropped as an entry** (layout `bars` stays): every demo percentage was a service claim (on-time delivery, reorders, reply time) |
| stats-milestones | — | — | **dropped as an entry** (layout `timeline` stays): its demo is the store's history (years, "25,000 orders"), facts a template can't state |

## 4. Honesty (template-copywriter §4)

The tree figures were claims («+٢٥ ألف طلب تم توصيله»، «٢٧ محافظة»، «٤٫٨ متوسط التقييم»، «١٤ يومًا للاسترجاع»). The demo
figures are now plain facts of any online store, so an unedited store says nothing false:
«٢٤/٧ تسوّق من الموقع في أي وقت»، «٣ خطوات لإتمام الطلب»، «١ سلة واحدة لكل ما تختاره»، «١٠٠٪ أسعار واضحة على كل منتج»;
headings «التسوّق عندنا»، «تسوّق بسهولة»، «طلب سهل وواضح». The photo is a product slot (the tree used a person). The
setting label asks for the store's real number. Open for the owner: these demo figures are deliberately modest;
if the owner prefers visibly generic placeholders, only `entries/statistics.ts` changes.
