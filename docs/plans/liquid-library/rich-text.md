# Liquid library: rich text (F-146, plan Task 6)

Mapping of the 12 tree designs in `packages/store-sections/src/designs/rich-text/` to kit sections and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **12 designs → 3 new kit sections (`rich-text`, `text-list`, `text-marquee`) → 12 entries → 0 dropped.**

## 1. Distinct structures found

No design reads store data; every word is typed.

| Structure | Designs |
|---|---|
| A message in words (eyebrow, heading, text, signature, button) | text-centered, -brand-statement (large centred line + arrow link), -columns (heading start, paragraphs end), -lead (large opening line, hairline, two columns), -quote (accent rule, big quote, author), -statement (brand band, line start, signature + link end), -note (pinned note card), -callout (icon tile, title, line, link in one row) |
| A list of titled parts | text-policy (sticky parts list + article), -steps (numbered circles joined by a line), -terms (ruled definition rows) |
| Words that scroll | text-big-marquee |

Interactivity: the marquee only (the tree's `marquee` element). The kit draws it in plain CSS (below).

## 2. Kit sections

### 2.1 `rich-text` (new, `sections/rich-text.ts`)

| id | type | options / default |
|---|---|---|
| `layout` | select | `centered` \| `statement` \| `columns` \| `lead` \| `quote` \| `band` \| `note` \| `callout` |
| `tone` | select | `page` \| `shelf` \| `brand` |
| `align` | select | `center` \| `start` |
| `icon` | select | callout icon: `info` \| `clock` \| `bell` \| `chat` \| `heart` (unknown = info) |
| `eyebrow`, `heading` (`h2`), `text` (textarea, one `<p>` per line), `signature` | text | each hides on its own |
| `button`, `link`, `button_style` | text/url/select | `button` \| `link` (underlined, arrow that flips in RTL) |

Nothing set = nothing drawn.

### 2.2 `text-list` (new, `sections/text-list.ts`)

Block `item` (`max_blocks` 20): `title`, `text` (one paragraph per line); an item with neither is skipped, none
left = nothing drawn. Settings: `layout` (`policy` \| `steps` \| `terms`), `tone` (`page` \| `shelf`), `heading`,
`line`, `updated` (the "Last updated" line, the seller's own date, empty by default), `contents_label`.
`policy` shows the parts list (in-page anchors, sticky) from 900px when two or more parts have a title; `steps`
numbers with a CSS counter (Arabic-Indic on Arabic pages); `terms` is a `<dl>`.

### 2.3 `text-marquee` (new, `sections/text-marquee.ts`)

Block `phrase` (`text`, `max_blocks` 8). Settings: `size` (`large` \| `huge`), `tone`, `separator` (`spark` \| `dot`
\| `star` \| `none`), `speed` (10–80 s, default 36). The phrases are drawn twice (the copy `aria-hidden`) and the
track moves by half its length: a seamless loop, **pure CSS keyframes, no script**. It moves only inside
`prefers-reduced-motion: no-preference` and pauses on hover; otherwise the phrases stand still, wrapped and centred.
RTL has its own keyframes.

## 3. Mapping

| Design | Kit section | Entry id | Preset |
|---|---|---|---|
| text-centered | rich-text | `text-centered` | `centered`; «أهلًا بك في متجرنا», one line, «تسوّق الآن» → `/products` |
| text-brand-statement | rich-text | `text-brand-statement` | `statement`; eyebrow «عن متجرنا», one line about clear photos, specs and prices, link «اقرأ عن متجرنا» → `/about` |
| text-columns | rich-text | `text-columns` | `columns, align: start`; «عن متجرنا» + two paragraphs |
| text-lead | rich-text | `text-lead` | `lead, align: start`; opening line + two paragraphs |
| text-quote | rich-text | `text-quote` | `quote`; «نختار كل منتج بعناية قبل أن نعرضه.», signature «فريق المتجر» |
| text-statement | rich-text | `text-statement` | `band, tone: brand, align: start`; «شكرًا لاختيارك متجرنا.», signature, «تواصل معنا» → `/contact` |
| text-note | rich-text | `text-note` | `note`; «ملاحظة قصيرة», contact line, signature |
| text-callout | rich-text | `text-callout` | `callout, icon: chat`; «هل لديك سؤال؟», «تواصل معنا» → `/contact` |
| text-big-marquee | text-marquee | `text-big-marquee` | `large, separator: spark`; «تسوّق الجديد», «تفاصيل واضحة لكل منتج» |
| text-policy | text-list | `text-policy` | `policy`; «طريقة الطلب», 4 parts: ordering, payment, shipping cost, exchanges (contact us) |
| text-steps | text-list | `text-steps` | `steps`; «كيف تطلب», 4 order steps |
| text-terms | text-list | `text-terms` | `terms`; «معلومات الطلب»: prices, payment, shipping cost, contact |

## 4. Decisions and risks

1. **Copy** (template-copywriter §4): the trees stated facts only one store could: Ramadan opening hours, an Eid
   cut-off date, a one-day shipping delay, "orders keep running through the holiday", a 14-day return window with
   WhatsApp pickup and refund times, free exchanges, a one-year warranty, a founder's quote. Every preset now says
   only what holds for any Tallaby store (checkout shows the payment methods and any shipping cost; contact us).
   The note, callout and statement keep their shape for the seller's own notice.
2. **"Last updated"** has no default: a date is the seller's fact.
3. **Anchors.** The renderer prefixes every `id` with `c-<node id>-` but leaves `href="#…"` alone, so the policy
   list writes `#c-{{ section.id }}-tl-<n>` (a test checks each link finds its part).
4. **No JavaScript**; hover transitions and the marquee respect reduced motion.
