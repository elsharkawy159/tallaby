# Tallaby Souq: design and UX proposal

Status: proposal for the owner (2026-12-01). Nothing here is built. Spec: `docs/plans/souq-marketplace.md` §6, §6.1, §6.2 (F-118).
Mock of the proposed home page: `.superpowers/sdd/souq-design-mock.html` (desktop 1440, then a 390 phone frame).

Goal: Souq should read in one glance as a big, busy, trustworthy Egyptian everything-store, in the class of noon Egypt, Amazon.eg and Jumia Egypt, while looking like Tallaby and not like any of them. It keeps the two things that make it different: it has no cart and no account, and every product belongs to an independent store.

Screenshots referenced below live in the session scratchpad `souq-shots/` (production data, taken 2026-12-01). The round black "N" button in every shot is the Next.js dev indicator, not part of the design.

---

## 0. Research notes (patterns only, nothing copied)

Jumia Egypt was fetched; noon and Amazon.eg refused the fetch (timeout, 503), so their patterns below come from how those sites are commonly laid out and should be treated as general knowledge, not a fresh audit.

| Area | Common pattern | What Souq takes from it |
|---|---|---|
| Header | Solid brand-coloured bar; wide search with a category scope; deliver-to; language; account; cart. Jumia adds "Sell on Jumia" and Help. | Solid teal bar, wide search with a department scope, language switch, "بيع على طلبي" and "كيف يعمل السوق؟" in the places account and cart usually take. No deliver-to (no per-governorate data in v1). |
| Department nav | One "All" button opening a side drawer (Amazon) or a mega menu (noon), plus a single row of top links that never wraps. Jumia: ~10 links then "Other categories". | "كل الأقسام" mega menu + one fixed-height row of top departments with "المزيد" overflow. Phones: drawer with drill-down. |
| Home | Hero carousel; category circles; deal strip with countdown; 4-photo "quad" cards per category; top-selling grid; brand/official store logo row; service promises; many category rails. | Hero with a department rail beside it, category circles, a daily deals band, quad cards, best sellers with order counts, stores row, then rails. Fewer rails, more variety. |
| Listing | Filter rail on the start side; result count; removable applied-filter chips; sort; 4–5 columns; phones get a sticky Filter/Sort bar. | Same structure, already half built; add applied chips, sticky phone bar, denser cards. |
| Card | Photo, discount badge, 2-line title, big price, struck old price, stars with count, sold count ("+100 sold"), seller, small add button. | Same elements we have data for; "يباع من <store>" is our signature line because the store matters here. |
| Product page | 3 columns on desktop: gallery, details, buy box with seller card; sticky buy bar on phones. | Same, with the buy box saying clearly that the cart opens in the store. |
| Mobile | Bottom nav (Home, Categories, Deals, Account, Cart). | Bottom nav: الرئيسية، الأقسام، العروض، المتاجر. |
| Trust | Delivery promises, returns, secure payment icons, official store badges. | Only what is true for every listed store: the order is placed in the store itself, the store handles delivery and returns. No badges we cannot back. |

---

## 1. Problems in the current design

| # | Problem | Where |
|---|---|---|
| P1 | 19 departments wrap to **three rows** on desktop; the nav eats ~110 px and looks like a tag cloud. | `home-ar-1440.png`, `category-en-1440.png`, `product-variants-ar-1440.png` |
| P2 | Header is a thin white bar with only the wordmark and a search box; half the bar is empty. No language switch, no seller link, no explanation of how buying works. It does not read as a big marketplace. | all 1440 shots |
| P3 | Department tiles: 19 bordered boxes, nearly all with the fallback bag icon (category images are mostly empty), filling a full phone screen (`home-ar-390.png`) and two rows of empty boxes on desktop. | `home-ar-1440.png`, `home-ar-390.png` |
| P4 | The home page is nine identical rails in a row (deals, "more deals", new, best, stores, then four departments). No hero, no rhythm, no hierarchy; "عروض اليوم" and "عروض أخرى" say the same thing. | `home-ar-1440.png` |
| P5 | Many cards show a **blank photo** (best sellers row, tools, pets, kitchen). Either the image key does not resolve or the fallback is a white image on a white stage. Must be fixed before any redesign. | `home-ar-1440.png` rows 4, 7, 8, 9 |
| P6 | Card: the full-width outline "أضف للسلة ↗" button is the loudest thing on every card and repeats 12 times per rail; price and button share the same teal, so nothing stands out; price shows the Latin "EGP" inside Arabic ("EGP 950"); store name is tiny grey; no order count. | every listing shot |
| P7 | Rails end in half-cut cards with no arrows on desktop; it reads as broken rather than scrollable. | `home-ar-1440.png`, `product-variants-ar-1440.png` |
| P8 | Featured stores are plain text boxes (mostly no logo), weaker than any product card. | `home-ar-1440.png`, `home-ar-390.png` |
| P9 | Bidi bug: Latin store names inside an Arabic sentence scramble ("SOVIAg Hossam.voltix"). | `category-ar-390.png` |
| P10 | Phones: filter button and sort select sit on two rows, the native `<select>` looks like a form, and nothing stays sticky while scrolling a 573-product list. | `category-ar-390.png`, `deals-ar-390.png`, `store-ar-390.png` |
| P11 | Product page: price is small, the buy area is not a box, the "sold by" card is weak, the page has large empty areas, reviews block is a bare line when empty. On phones the buttons scroll away. | `product-variants-ar-1440.png`, `product-out-ar-390.png` |
| P12 | Background `#fafaf8` against white cards with light borders: little separation, everything looks flat and the same weight. | all |
| P13 | Footer is three short columns: no trust lines, no language switch, no department links for crawling. | all |

---

## 2. Design direction

**One idea:** "a covered market of real shops". Souq is many Egyptian stores under one roof, so the store is a first-class citizen everywhere (every card says who sells it, stores get their own row and page), and the frame around them is calm, dense and organised like a big marketplace.

Where the boldness goes: **the deals band** (deep teal with an amber edge, the only dark block on the page under the header). Everything else stays quiet: white panels on a cool grey page, black prices, one red for discounts.

### 2.1 Tokens

Colour roles (light). New Souq-only tokens are scoped under a `.souq` class in `apps/ecommerce/app/[locale]/(souq)/souq.css` so the storefronts and marketing site are untouched.

| Role | Token | Hex | Use |
|---|---|---|---|
| Brand | `--souq-brand` | `#145163` (= `--primary`) | header bar, links, focus, primary buttons |
| Brand deep | `--souq-brand-deep` | `#0d3a47` | department row under the header, deals band, footer |
| Brand soft | `--souq-brand-soft` | `#e6eff1` | selected chips, hovered rows |
| Deal accent | `--souq-deal` | `#fdad28` (= `--accent`) | search button, countdown, "العروض" link, band edge |
| Price ink | `--souq-ink` | `#16202a` | prices, titles (prices are black, not teal: P6) |
| Discount | `--souq-sale` | `#c62a37` | discount badge, "وفّر" line; never for buttons |
| Rating | `--souq-star` | `#f2a100` | stars only |
| In stock | `--souq-ok` | `#1d7a4c` | "متوفر" |
| Page | `--souq-page` | `#eef1f2` | page background (cool grey so white panels separate: P12) |
| Panel | `--souq-panel` | `#ffffff` | sections, cards |
| Stage | `--souq-stage` | `#f5f7f7` | photo stage inside cards |
| Line | `--souq-line` | `#dfe4e6` | borders |
| Muted text | `--souq-muted` | `#5d6b73` | meta (contrast 5.6:1 on white) |

Dark mode: brand `#3b9bb0`, page `#0f1416`, panel `#172024`, stage `#1d282d`, ink `#eef3f5`, sale `#ff6b74`, deal unchanged. Souq ships light-first; dark follows the system like the rest of the app.

Type: keep the app's fonts (Noto Kufi Arabic for Arabic, Montserrat for Latin) so no new download. **Owner decision (optional):** body text in IBM Plex Sans Arabic for dense lists (Kufi is wide and heavy at 13 px); headings stay Kufi.

| Step | Size / line | Weight | Use |
|---|---|---|---|
| Display | 28 / 36 (phone 22 / 30) | 700 | hero title, page titles |
| H2 | 20 / 28 (phone 17 / 26) | 700 | section titles |
| Price L | 24 / 28 | 700 | product page price |
| Price M | 17 / 22 | 700 | card price |
| Body | 14 / 22 | 400 | descriptions, card titles |
| Small | 12 / 18 | 400–500 | meta, store line, counts |
| Micro | 11 / 14 | 600 | badges |

Spacing: 4 px base (4, 8, 12, 16, 24, 32, 48). Section gap 16 px desktop (panels touch the grey page like a marketplace), 12 px phone. Container 1440 max with 24 px gutters (today 1280: one more column per rail); phones 12 px gutters.

Radius by hierarchy: panels 12, cards 8, photo stage 6, chips and badges 999 (pill), buttons 8, search 10. No shadows on cards; hover lifts the border to `--souq-brand` and shows the add button. One shadow only: the open mega menu and sheets.

Density: card width 196–220 px on desktop (5–6 per row), 2 per row on phones (162 px at 390), card text block ≤ 112 px tall. Rails show 6 cards at 1440 with arrows.

Digits and currency: Arabic pages show Western digits (as today) and **"950 جنيه"**, never "EGP 950" (content-writer rule; P6). English pages "EGP 950". Change is in the Souq call to `formatPrice` or a Souq wrapper, not in `formatPrice` itself (storefronts use it).

---

## 3. Header and department navigation

### Desktop (≥ 1024)

```
┌───────────────────────────────────────────────────────────────────────────────────────┐
│ teal  سوق طلبي   [كل الأقسام ▾│ ابحث عن منتج أو متجر                     │🔍]  English  كيف يعمل السوق؟  [بيع على طلبي] │ 64px
├───────────────────────────────────────────────────────────────────────────────────────┤
│ deep  ☰ كل الأقسام │ العروض │ الإلكترونيات │ الموضة │ المنزل والمطبخ │ الجمال │ … │ المزيد ▾ │ 40px, one row, never wraps
└───────────────────────────────────────────────────────────────────────────────────────┘
 "كل الأقسام" opens:
┌──────────────────┬────────────────────────────────────────────────────────────┐
│ ‹ الإلكترونيات  573 │ أجهزة صوت        الهواتف وإكسسواراتها   ارتداء ذكي           │
│   الموضة       412 │  سماعات لاسلكية   حماية شاشة            ساعات ذكية           │
│   المنزل والمطبخ 210 │  مكبرات صوت       شواحن                  …                 │
│   الجمال        …  │ ───────────────────────────────────── [كل الإلكترونيات]       │
│   … all 19         │                     (photo of the top product, optional)     │
└──────────────────┴────────────────────────────────────────────────────────────┘
```

- **Row 2 never wraps (P1).** It shows "كل الأقسام", "العروض", then departments by listed-product count, and moves the rest into "المزيد ▾". The fit is done in CSS, not by guessing a number: the list is `flex-wrap: wrap; height: 40px; overflow: hidden`, and a tiny client component measures which items fall on line 2 and copies them into the "المزيد" menu (ResizeObserver). Without JS the row still shows the first items and "كل الأقسام" lists everything.
- **Mega menu:** department list on the start side (all 19 with counts), sub-categories of the hovered department as columns (2 levels, already built by `souqDepartments`), "كل <department>" link at the bottom. Opens on click and on hover-intent (150 ms), closes on Esc, keyboard arrows move through the list, `aria-expanded` on the trigger.
- **Search scope** (`<select>` inside the search box): "كل الأقسام" or one department. Sends `?dept=<slug>`; the search page applies it as a category scope (data exists: `souqDescendantIds`).
- **What replaces account and cart:** "English"/"العربية" switch (P2), "كيف يعمل السوق؟" (opens a short sheet: you browse here, you order in the store's own site, the store delivers; links to help), and an outlined "بيع على طلبي" button (seller sign-up, `SELL_ON_TALLABY_URL`).
- Header stays sticky; on scroll down past 200 px row 2 hides and the teal bar shrinks to 56 px.

### Phone (< 768)

```
┌──────────────────────────────┐
│ ☰  سوق طلبي          English  │ 52px teal
│ [ابحث عن منتج أو متجر     🔍] │ 44px, sticky with the bar
├──────────────────────────────┤
│ (●)  (●)  (●)  (●)  (●)  ›   │ department circles, sideways scroll (home only)
└──────────────────────────────┘
☰ opens a start-side drawer:
┌───────────────────────┐
│ كل الأقسام             ✕ │
│ العروض                 › │
│ الإلكترونيات       573 › │ → drill-down panel with its sub-categories + "كل الإلكترونيات"
│ الموضة            412 › │
│ …                      │
│ ─────────────────────  │
│ بيع على طلبي · كيف يعمل السوق؟ │
└───────────────────────┘
```

- The current sideways text row of departments is removed on phones (bottom nav "الأقسام" + drawer replace it); circles appear only on the home page.

Data: department tree with counts (have: `getSouqCategoryTree`, `totalCount`). Department icon/photo: `categories.image_url` is mostly empty (P3); see §4 for the fallback.

---

## 4. Home

### Desktop

```
┌──────────────┬──────────────────────────────────────────────┬──────────────┐
│ الأقسام        │  HERO (rotating, 3 slides)                    │ بيع على طلبي   │
│ الإلكترونيات ›│  تسوّق من متاجر مصرية في مكان واحد              │ تظهر منتجاتك… │
│ الموضة      ›│  قارن الأسعار، ثم اشترِ من المتجر نفسه.         │ [ابدأ البيع]   │
│ المنزل…     ›│  [تصفّح العروض]        [📷][📷][📷] top deals     ├──────────────┤
│ … (10 + الكل) │                                              │ عروض اليوم     │
│              │                                              │ حتى 45٪ خصم    │
└──────────────┴──────────────────────────────────────────────┴──────────────┘
┌─ deep teal band ────────────────────────────────────────────────────────────┐
│ عروض اليوم   تتجدد بعد 05:12:44        [card][card][card][card][card][card] ‹ › │
└─────────────────────────────────────────────────────────────────────────────┘
┌ تسوّق حسب القسم ─────────────────────────────────────────────────────────────┐
│ (●) (●) (●) (●) (●) (●) (●) (●) (●) (●)   ‹ ›   circles with name + count      │
└─────────────────────────────────────────────────────────────────────────────┘
┌ quad ───────┐┌ quad ───────┐┌ quad ───────┐┌ quad ───────┐   4 departments,
│ الإلكترونيات   ││ الموضة       ││ المنزل والمطبخ ││ الجمال        │   4 sub-category photos
│ [📷][📷]     ││ [📷][📷]     ││ [📷][📷]     ││ [📷][📷]     │   each with its name
│ [📷][📷]     ││ [📷][📷]     ││ [📷][📷]     ││ [📷][📷]     │
│ تسوّق الكل    ││ تسوّق الكل    ││ تسوّق الكل    ││ تسوّق الكل    │
└─────────────┘└─────────────┘└─────────────┘└─────────────┘
┌ الأكثر طلبًا هذا الشهر ───────────── [الكل][الإلكترونيات][الموضة][المنزل]  ┐
│ [card +120 طلب] ×6                                                         │
└─────────────────────────────────────────────────────────────────────────────┘
┌ متاجر على سوق طلبي ───────────────────────────────────────── عرض كل المتاجر ┐
│ [banner/logo, name, 245 منتجًا, 3 thumbs] ×4                                  │
└─────────────────────────────────────────────────────────────────────────────┘
┌ وصل حديثًا ┐  then 3 department rails (not 4), each panel with "عرض الكل"
┌ seller band (deep teal): عندك متجر على طلبي؟ … [ابدأ البيع] ┐
footer
```

Section by section:

| Section | Data | Have it? |
|---|---|---|
| Department rail (start column) | tree roots + counts | yes |
| Hero slides | v1: generated from data, no artwork: slide 1 brand line + 3 top-deal photos, slide 2 the biggest department with 3 photos, slide 3 seller pitch. | yes (listings). **Owner decision** if real campaign banners are wanted later (needs an Admin upload screen and a table: migration). |
| Side tiles | static copy + deals max discount (`max(discountPercent)` of the deals listing) | yes |
| Deals band with countdown | deals listing. **Countdown is honest only if the daily selection really changes at Cairo midnight.** Proposal: "عروض اليوم" = deals ordered by a date-seeded shuffle of the top 60 deals, so the set changes every day; countdown to 00:00 Cairo. | data yes; **owner decision** (otherwise drop the countdown and keep "عروض اليوم" without a timer). No fake timers. |
| Department circles | name, count, image. `categories.image_url` mostly empty, so the image falls back to **the photo of the most-ordered listed product in that department** (one extra column in the tree query, or one listing call per department, cached). | fallback needs a small query change, no migration |
| Quad cards | 4 departments × 4 sub-categories with a photo each (same product-photo fallback) | yes, small query |
| Best sellers | `best_selling` listing; the card shows "+120 طلب هذا الشهر" | **needs `orderCount30d` on `SouqProductCard`** (the SQL already computes it for sorting; expose it, show only when ≥ 10, rounded down to 10/50/100+) |
| Best sellers tabs | tabs re-query with the department scope (links, `?tab=` server-rendered, no client fetch) | yes |
| Stores row | `getSouqStores()` (logo, banner, count) + 3 product thumbs per store | logo/banner yes; thumbs need one listing per shown store (4 × cached) |
| New arrivals, department rails | listings | yes |
| Seller band | static copy, `SELL_ON_TALLABY_URL` | yes |

Removed: "عروض أخرى" (duplicate of the deals band, P4), the 19-box department grid (P3), the fourth department rail.

### Phone

```
┌──────────────────────────────┐
│ ☰  سوق طلبي          English  │
│ [ابحث عن منتج أو متجر     🔍] │
├──────────────────────────────┤
│ (●)(●)(●)(●)(●) ›  circles    │
│ ┌ hero card (one slide, swipe)┐│
│ │ تسوّق من متاجر مصرية…  [📷] ││
│ └────────────────────────────┘│
│ ▓ عروض اليوم  05:12:44  الكل ▓ │ deep band
│ ▓ [card][card][ca…         ▓ │ swipe, 2.3 cards visible
│ quad cards: 2 per row (2×2)   │
│ الأكثر طلبًا  [chips scroll]  │
│ [card][card]                  │ 2-col grid of 6, then "عرض المزيد"
│ [card][card]                  │
│ متاجر: [store][store] swipe   │
│ وصل حديثًا rail               │
│ seller band                   │
│ footer                        │
├──────────────────────────────┤
│ الرئيسية  الأقسام  العروض  المتاجر │ bottom nav 56px + safe area
└──────────────────────────────┘
```

---

## 5. Category, deals, search and store listings (one shared layout)

### Desktop

```
الرئيسية › الإلكترونيات
┌──────────────────────────────────────────────────────────────────────────────┐
│ الإلكترونيات                                                    573 منتجًا        │
│ منتجات من متاجر مثل ⁨Faster⁩ و⁨Hossam.voltix⁩ و⁨SOVIA⁩.                          │
│ (●)أجهزة صوت 175  (●)الهواتف 120  (●)ارتداء ذكي 113  (●)…   sub-category circles │
└──────────────────────────────────────────────────────────────────────────────┘
┌ filters (sticky, 264px) ┐ ┌ results ─────────────────────────────────────────┐
│ القسم                    │ │ [عروض فقط ✕] [4 نجوم فأكثر ✕] [Faster ✕]  مسح الكل   │
│  ‹ الإلكترونيات            │ │ 573 منتجًا                 الترتيب: [الأنسب ▾]      │
│   أجهزة صوت 175          │ │ [card][card][card][card][card]                  │
│ السعر  [من]–[إلى] [تطبيق] │ │ [card][card][card][card][card]                  │
│  أقل من 200 · 200–500 …  │ │ …                                               │
│ التقييم ★★★★ فأكثر         │ │ ‹ السابق  1 2 3 … 24  التالي ›                     │
│ العروض  ☐ عروض فقط (143) │ └──────────────────────────────────────────────────┘
│ المتجر  [ابحث في المتاجر] │
│  ☐ Faster 500 …  +المزيد │
└─────────────────────────┘
```

### Phone

```
الإلكترونيات            573 منتجًا
(●)(●)(●)(●) › sub-category circles
┌──────────────────────────────┐ sticky under the header
│ [⚙ فلترة ٢]   [⇅ الأنسب]       │ two equal buttons, each opens a bottom sheet
└──────────────────────────────┘
[عروض فقط ✕][Faster ✕] (scroll)
[card][card]
[card][card]
```

Changes:

- Sub-category chips become small circles with photos (same fallback as §4), scrollable.
- **Applied-filter chips** above the grid, each removable, plus "مسح الكل" (data: the parsed `SouqQuery`).
- Price filter gets quick ranges computed from `priceRange` (four buckets), keeping the two inputs.
- Store filter gets a search box when there are more than 8 stores, and "+المزيد".
- Sort becomes a styled menu (Radix `DropdownMenu`, links), not a native select; phones get a bottom sheet with the six options as radio rows.
- Phones: Filter and Sort sit side by side in one sticky bar (P10). The filter sheet shows the result count on its apply button ("عرض 143 منتجًا"), from `getSouqFacets`.
- Intro sentence: wrap each Latin store name in `<bdi>` (P9).
- Grid: 5 columns at 1280–1439, 6 at ≥ 1440 with the rail, 3 at 768, 2 on phones.
- Deals page: same layout, title band in the deals style, default sort "biggest discount".

Data: all available (`SouqFacets`, `SouqQuery`). Count on the apply button: one facets call (have).

---

## 6. Product card

```
┌──────────────────┐
│ −21٪          ♡? │  discount badge (red), top start
│                  │
│      [photo]     │  square stage #f5f7f7, object-contain, p-3
│                  │
│ آخر قطعتين   [+🛒]│  add button: 36px circle, bottom end (always visible on phones,
├──────────────────┤                on hover/focus on desktop)
│ سماعة أذن لاسلكية  │  title 14/20, 2 lines
│ بلوتوث 5.3 مع…    │
│ ★★★★☆ 4.7 (3)     │  stars amber, count muted
│ 950 جنيه  1,200   │  price 17 bold ink, old price struck muted
│ وفّر 250 جنيه      │  sale red, small (only on sale)
│ +120 طلب هذا الشهر │  only when ≥ 10 (needs orderCount30d)
│ يباع من Faster ›  │  store line, link to /s/<store>, 12px brand colour
└──────────────────┘
```

- The full-width outline button goes (P6). The **add button** is a small cart icon with "↗" that opens the store cart in a new tab via the signed `/souq/add` link (§7 of the spec) when the product has a default variant and no required inputs; otherwise it goes to the Souq product page. Its accessible name: "أضف إلى سلة Faster (يفتح متجر Faster)". Until §7 ships it links to the product page, as today.
- Prices black, discount red, brand teal only for the store link and focus (P6).
- "آخر قطعتين" low-stock label: **needs stock quantity on the card** (not in `SouqProductCard` today; products have `quantity` and `track_stock`). Optional, small SQL change, no migration. Out of stock keeps "غير متوفر" and a greyed photo.
- Wishlist heart: **not in v1** (no account). Shown with "?" in the sketch only to mark that it is left out on purpose.
- Fix blank photos first (P5): check the `imageKey` of the blank cards; if the key is a full URL or an object, `souqImageUrl` must pass it through; the fallback image must be a visible placeholder, not white.

Data: everything except `orderCount30d` and stock quantity is in `SouqProductCard`.

---

## 7. Product page

### Desktop (3 columns)

```
الرئيسية › الإلكترونيات › الهواتف وإكسسواراتها › حماية شاشة
┌ thumbs ┬ gallery 520 ───────┬ details ─────────────────────┬ buy box 320 (sticky) ──┐
│ [▫]    │                   │ اسكرينة خصوصية 360 ماجنتيك… │ 290 جنيه               │
│ [▫]    │      [photo]      │ ★★★★☆ 4.7 (3 تقييمات)        │ متوفر                  │
│ [▫]    │                   │ يباع من Faster ›              │ الكمية [− 1 +]          │
│        │                   │ ───────────────              │ [اشترِ الآن ↗]  (filled)│
│        │                   │ 290 جنيه   350   وفّر 60     │ [أضف للسلة ↗] (outline)│
│        │                   │ اختر النوع                    │ ⓘ تفتح سلة Faster في   │
│        │                   │ [iPhone 18 Pro][Pro Max]     │   نافذة جديدة، وتكمل    │
│        │                   │ أهم المواصفات (5 bullets)     │   الطلب في المتجر.      │
│        │                   │                              │ ┌ sold by ───────────┐ │
│        │                   │                              │ │[logo] Faster        │ │
│        │                   │                              │ │245 منتجًا ★4.6      │ │
│        │                   │                              │ │[زيارة المتجر]        │ │
│        │                   │                              │ └────────────────────┘ │
│        │                   │                              │ التوصيل والاسترجاع من   │
│        │                   │                              │ المتجر ›                │
└────────┴───────────────────┴──────────────────────────────┴────────────────────────┘
[الوصف] [المواصفات] [التقييمات (3)]   tabs as anchors on one page (all content in HTML)
المزيد من Faster  rail
منتجات مشابهة  rail
```

### Phone

```
breadcrumb (scroll)
[photo, swipe, dots]
title · ★ 4.7 (3)
290 جنيه  350  وفّر 60
variant chips · quantity
sold-by card
accordion: الوصف / المواصفات / التقييمات / التوصيل والاسترجاع
rails
┌──────────────────────────────┐ sticky bottom bar (replaces bottom nav on this page)
│ 290 جنيه  [أضف للسلة↗][اشترِ الآن↗] │
└──────────────────────────────┘
```

Data:

- Price, variants, stock, gallery, description, specs, reviews: have (the page already renders them).
- Store rating "★4.6": **new query** (average of approved reviews over the store's listed products; no migration). Optional.
- Store product count, logo: have (`SouqStore`).
- Delivery and returns: the store's own policies. `stores.policies` was dropped in `0065`; check where store policy pages live now before showing a summary. v1: a link "التوصيل والاسترجاع من المتجر" to the store's policy page, no summary text. **No delivery dates** (out of scope v1).

---

## 8. Store page

```
Desktop
┌──────────────────────────────────────────────────────────────────────────┐
│ [banner 1440×200, cover, dark gradient at the bottom]                     │
│  [logo 88]  Faster                                [زيارة المتجر ↗]         │
│             245 منتجًا · ★ 4.6 · على طلبي منذ 2026                          │
└──────────────────────────────────────────────────────────────────────────┘
[ابحث في Faster                🔍]   chips of its categories with counts
filters rail + grid (same as §5)

Phone: banner 390×120, logo overlapping the bottom edge, name, count, full-width
"زيارة المتجر ↗"; then the sticky Filter/Sort bar and the grid.
```

- In-store search: the listing already accepts `q` + store scope (have).
- "على طلبي منذ": `stores.created_at` (have in DB, not in `SouqStore`: small change). Rating: same new query as §7.
- No banner: a deep-teal block with the store's initial, not an empty box.
- New **stores index** `/stores` ("المتاجر", bottom nav): grid of store cards with search and sort by product count. Data: `getSouqStores()` (have). New route + sitemap entry.

---

## 9. Search

```
Desktop dropdown under the search box while typing (≥ 2 letters, 200 ms debounce):
┌─────────────────────────────────────────┐
│ 🔍 سماعة لاسلكية                          │ products text suggestions (top 5 names)
│ 🔍 سماعة بلوتوث                           │
│ الأقسام: أجهزة صوت ›  سماعات ›             │
│ المتاجر: [logo] Faster ›                   │
└─────────────────────────────────────────┘
```

- Results page: same listing layout; "نتائج «سماعة» في الإلكترونيات" when scoped; zero results show the department circles and "الأكثر طلبًا" instead of an empty page.
- Suggestions need a **new route handler** (`/api/souq/suggest?q=`), cached per query for 5 minutes, rate-limited, returning names only from the Souq catalog (no hidden products). No migration (uses the existing search SQL with a small limit). Optional; v1 can ship without the dropdown.

---

## 10. Mobile patterns

- Bottom nav on every Souq page except the product page (which has the buy bar): الرئيسية، الأقسام (opens the drawer), العروض، المتاجر. 56 px + `env(safe-area-inset-bottom)`, labels always visible, active item in brand colour.
- Sticky header = teal bar + search (96 px); collapses the bar to the search only on scroll down.
- Rails: snap scrolling, 2.3 cards visible so the cut is obviously "more to swipe".
- Sheets (filters, sort, "كيف يعمل السوق؟") from the bottom, 85 % height, focus trapped, close on swipe down and Esc.
- Tap targets ≥ 44 px. No hover-only content.

---

## 11. Footer

```
┌ deep teal ───────────────────────────────────────────────────────────────────┐
│ ✓ تطلب من متجر التاجر مباشرة   ✓ التاجر يوصل طلبك   ✓ الاسترجاع حسب سياسة المتجر  │ trust row
├──────────────────────────────────────────────────────────────────────────────┤
│ سوق طلبي                  الأقسام            تسوّق             طلبي              │
│ سوق طلبي يجمع منتجات     الإلكترونيات       العروض            بيع على طلبي       │
│ متاجر طلبي في مكان واحد.  الموضة            المتاجر            المساعدة           │
│                          … top 8           وصل حديثًا         الشروط · الخصوصية  │
│ [English]                                                    سياسة الاسترداد   │
├──────────────────────────────────────────────────────────────────────────────┤
│ © 2026 طلبي                                                                   │
└──────────────────────────────────────────────────────────────────────────────┘
```

Every trust line is true for every listed store (the order is placed in the store; the store delivers; returns follow the store's policy). No payment icons (payment methods differ per store), no "official store" badges.

---

## 12. Copy (Arabic first; content-writer rules)

| Key (proposed) | Arabic | English |
|---|---|---|
| header.allDepartments | كل الأقسام | All departments |
| header.more | المزيد | More |
| header.howItWorks | كيف يعمل السوق؟ | How Souq works |
| header.sell | بيع على طلبي | Sell on Tallaby |
| howItWorks.body | تتصفح هنا منتجات متاجر كثيرة. عند الشراء تفتح سلة المتجر في نافذة جديدة، وتكمل طلبك في المتجر نفسه، والمتجر يوصله لك. | Browse products from many stores here. When you buy, the store's cart opens in a new tab, you finish the order in that store, and the store delivers it. |
| home.heroTitle | تسوّق من متاجر مصرية في مكان واحد | Shop Egyptian stores in one place |
| home.heroLine | قارن الأسعار، ثم اشترِ من المتجر نفسه. | Compare prices, then buy from the store itself. |
| home.heroCta | تصفّح العروض | Browse deals |
| home.dealsBand | عروض اليوم | Today's deals |
| home.dealsRefresh | تتجدد بعد {time} | New deals in {time} |
| home.bestSellers | الأكثر طلبًا هذا الشهر | Most ordered this month |
| home.stores | متاجر على سوق طلبي | Stores on Tallaby Souq |
| home.sellerTitle | عندك متجر على طلبي؟ | Have a Tallaby store? |
| home.sellerBody | تظهر منتجات متجرك هنا دون رسوم إضافية. | Your products show up here at no extra cost. |
| home.sellerCta | ابدأ البيع | Start selling |
| card.orders | {count}+ طلب هذا الشهر | {count}+ orders this month |
| card.save | وفّر {amount} | Save {amount} |
| card.soldBy | يباع من {store} | Sold by {store} |
| card.addAria | أضف إلى سلة {store} (يفتح المتجر) | Add to {store} cart (opens the store) |
| product.opensStore | تفتح سلة {store} في نافذة جديدة، وتكمل الطلب في المتجر. | {store}'s cart opens in a new tab, where you finish the order. |
| filters.showResults | عرض {count} منتج (plural forms) | Show {count} products |
| nav.home / categories / deals / stores | الرئيسية / الأقسام / العروض / المتاجر | Home / Categories / Deals / Stores |
| footer.trust1–3 | تطلب من متجر التاجر مباشرة / التاجر يوصل طلبك / الاسترجاع حسب سياسة المتجر | You order from the seller's store / The seller delivers / Returns follow the store's policy |

"دون رسوم إضافية" is true under D2 (the per-order fee is unchanged, Souq adds nothing). Plural keys get all Arabic forms. Remove `home.deals` ("عروض أخرى").

---

## 13. Decisions needed

| # | Question | Default if no answer |
|---|---|---|
| O1 | Daily deals selection with a countdown to Cairo midnight (§4)? | Keep "عروض اليوم" without a timer. |
| O2 | Hero from data now; real campaign banners later need an Admin upload screen and a table (**migration**). | Data-built hero only. |
| O3 | Body font IBM Plex Sans Arabic for Souq? | Keep Noto Kufi Arabic. |
| O4 | Show "+N طلب هذا الشهر" on cards (public order counts per product)? Some sellers may not want volumes shown. | Show only at ≥ 10, rounded down. |
| O5 | Low-stock label "آخر قطعتين" on Souq cards? | Off. |
| O6 | Stores index `/stores` and bottom nav "المتاجر". | Build it. |

No task below needs a migration unless O2 is approved.

---

## 14. Implementation tasks (in order, one subagent each)

All tasks: rules 3, 5, 8, 13, 14, 15, 21; Arabic and English strings in `apps/ecommerce/messages/ar.json` / `en.json` under `souq`; `pnpm --filter ecommerce lint typecheck test`; screenshot the touched pages at 390 and 1440 in ar and en.

1. **Fix blank card photos (P5).** Find why some `imageKey`s render blank; fix `souqImageUrl` (full URLs, object entries) and make the fallback a visible placeholder. Files: `apps/ecommerce/lib/souq/souq-links.lib.ts`, `packages/lib/src/souq/souq-catalog.server.ts` (image key extraction), tests. Must go first.
2. **Souq tokens and price format.** Add `souq.css` with the §2.1 tokens under `.souq` (light + dark), apply the class in the Souq layout, page background grey, panels white; Souq price wrapper printing "950 جنيه" / "EGP 950". Files: `app/[locale]/(souq)/souq-site/layout.tsx`, new `app/[locale]/(souq)/souq.css`, new `lib/souq/souq-price.lib.ts` (+test), `components/souq/*` that print prices. No change to `formatPrice` or `globals.css`.
3. **Header.** Teal bar, search with department scope, language switch, "كيف يعمل السوق؟" sheet, "بيع على طلبي"; search page reads `dept`. Files: `components/souq/souq-header.tsx`, `souq-search-form.tsx`, `souq-search-input.client.tsx`, new `souq-how-it-works.client.tsx`, new `souq-locale-switch.tsx`, `souq-site/search/page.tsx`, `packages/lib/src/souq/souq-query.lib.ts` (+test).
4. **Department row and mega menu (P1).** One-row nav with measured "المزيد" overflow, "كل الأقسام" mega menu (list + columns), keyboard support. Files: `components/souq/souq-department-bar.tsx` (split: `souq-department-row.client.tsx`, `souq-mega-menu.client.tsx`), `lib/souq/souq-departments.lib.ts`, tests.
5. **Phone drawer and bottom nav.** Start-side drawer with drill-down, bottom nav, safe area, hide the old phone text row. Files: new `components/souq/souq-drawer.client.tsx`, `souq-bottom-nav.tsx`, layout.
6. **Product card v2 (P6).** New layout, small add button (links to the product page until spec §7 ships), store line, save line, `<bdi>` for Latin names. Files: `components/souq/souq-product-card.tsx` (+test), `souq-rail.tsx` (arrows, snap, P7), `souq-product-grid.tsx`.
7. **Card data: order count (+ optional stock).** Expose `orderCount30d` (and, if O5, `stockLeft`) on `SouqProductCard` from the existing SQL, bump the cache key name. Files: `packages/lib/src/souq/souq-sql.server.ts`, `souq-catalog.server.ts`, tests. Depends on O4/O5.
8. **Category images fallback.** Department and sub-category image = `image_url` or the photo of the most-ordered listed product in it. Files: `souq-sql.server.ts`, `souq-catalog.server.ts` (`getSouqCategoryTree`), `souq.types.ts`, tests.
9. **Home v2.** Hero with department rail and side tiles, deals band (timer only if O1), circles, quad cards, best sellers with tabs, stores row with thumbs, new arrivals, 3 department rails, seller band; remove "عروض أخرى" and the tile grid. Files: `souq-site/page.tsx` split into `components/souq/home/*` (hero, deals-band, circles, quad-card, stores-row, seller-band). Depends on 2, 6, 8.
10. **Listing v2 (P9, P10).** Sub-category circles, applied-filter chips, quick price ranges, store search in the filter, styled sort menu, sticky phone Filter/Sort bar with count on apply, `<bdi>` in intros. Files: `components/souq/souq-listing.tsx`, `souq-filter-form.tsx`, `souq-filters-sheet.client.tsx`, `souq-sort.client.tsx`, `souq-category-chips.tsx`, new `souq-applied-filters.tsx`, pages `c/`, `deals/`, `search/`, `s/`.
11. **Product page v2 (P11).** 3-column layout with sticky buy box, sold-by card, tabs/anchors, phone sticky buy bar, store policy link. Files: `souq-site/p/[subdomain]/[slug]/page.tsx`, `souq-product-buy.client.tsx` (+test), `souq-sold-by.tsx`, `souq-product-gallery.client.tsx`.
12. **Store page v2 + stores index (O6).** Banner header, in-store search, "on Tallaby since", no-banner fallback; new `/stores` route, sitemap entry. Files: `souq-site/s/[subdomain]/page.tsx`, new `souq-site/stores/page.tsx`, `packages/lib/src/souq/souq-catalog.server.ts` (`createdAt` on `SouqStore`), Souq sitemap.
13. **Store rating (optional).** Average approved review rating per store for the product page and store page. Files: `souq-sql.server.ts`, `souq-catalog.server.ts`, tests.
14. **Footer v2.** Trust row, department and shopping links, language switch. Files: `components/souq/souq-footer.tsx`.
15. **Search suggestions (optional).** `/api/souq/suggest` route (cached, rate-limited) and the dropdown. Files: new route under the Souq app routes, `souq-search-input.client.tsx`, `packages/lib/src/souq/souq-search.lib.ts`.
16. **QA pass.** 360/390/768/1280/1440/1920, ar + en, keyboard only, reduced motion, dark mode; log in `PLAN.md` §23 and `ROADMAP.md` §7.
