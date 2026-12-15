# Liquid library: loyalty (F-146, plan Task 6)

Mapping of the 2 tree designs in `packages/store-sections/src/designs/loyalty/` to a kit section and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **2 designs → 1 new kit section (`rewards`) → 2 entries → 0 dropped.** (The tree library had already left
out points, tiers, referrals, rewards catalogue, balances, gift cards and streaks: Tallaby runs no such programme.)

## 1. Distinct structures found

| Structure | Designs |
|---|---|
| A large decorative card beside text and an action | rewards-gift (round brand card, occasion chips, shop button), rewards-birthday (calendar page, a store form) |

Interactivity: none. No data: the section reads no customer, points or balance object.

## 2. Kit section `rewards` (new, `sections/rewards.ts`)

| id | type | options / default |
|---|---|---|
| (paragraph) | — | «اكتب هنا ما تقدّمه فعلًا فقط. لا يوجد نظام نقاط أو بطاقات هدايا في المتجر.» |
| `layout` | select | `gift` (round card) \| `birthday` (calendar page) |
| `tone` | select | `shelf` \| `page` (framed) \| `brand` |
| `card_label`, `card_big`, `card_line` | text | labelled «مثال، عدّله»; no card text = no card |
| `eyebrow`, `heading`, `line` | text | labelled «اكتب ما تقدّمه فعلًا» |
| `button`, `link` | text/url | `/products` |
| `form` | form | replaces the button |

Block `link` (label, url; max 6): occasion chips the seller points at real categories. Nothing to say (no heading,
line, button, chip or form) = nothing drawn. Settings 12, file ≈ 13 KB, CSS ≈ 6 KB.

## 3. Mapping

| Design | Kit section | Entry id | Preset |
|---|---|---|---|
| rewards-gift | rewards | `rewards-gift` | `layout: gift, tone: shelf`; card «أفكار / هدايا / لكل مناسبة»; heading «ابحث عن هدية لمن تحب»; button «تصفّح المنتجات» → `/products`; **no chips** |
| rewards-birthday | rewards | `rewards-birthday` | `layout: birthday, tone: shelf`; card «يوم / ١٤ / مارس» (decorative); heading «عيد ميلادك قريب؟»; line «أرسل لنا تاريخ ميلادك لنرسل إليك تهنئة.»; button «أرسل تاريخ ميلادك» → `/contact`; no form preset (the seller picks one with a birthday field) |

## 4. Decisions and risks

1. **Honesty**: the tree's «هدية منّا» (a gift from us) and the birthday gift were promises; the gift card now names
   gift ideas, and the birthday line promises only a greeting. Labels say every text is an example to edit.
2. **Chips dropped from the preset**: the tree's four occasions all led to `/products`, so they looked like filters
   that weren't; the blocks stay for real category links.
3. **Card pictures** not shot in this task.
