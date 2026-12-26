# Landing themes (one-product pages)

A **landing theme** is a whole template whose home page sells **one hero product**, top to bottom, like a brand's single-product site. **New landing themes are kit themes (ROADMAP F-163, 2026-12-26):** `defineTheme` with the shared sections `landing-hero`, `landing-buy`, `landing-reviews` and `landing-closing` (`kit/sections`), and the kit's own `image-rows`, `features`, `faq`, `text-marquee`, `rich-text` and `newsletter` between them; a theme picks layouts, tones, order, tokens and copy, and never forks a section. Copy a digital one (`templates/manhaj/`, built with `_digital-landing.ts`), not `khodra/`, which stays as the hand-written first one.

It is a template like any other (header, footer, home, about, contact, FAQ, product page), written in **Liquid** like `yasmin`, `noura`, `dafa` and `mihna` (ROADMAP F-130/F-131), and built by the same pipeline: photos and first build by Codex, review by Claude.

Owner decisions (2026-12-05, ROADMAP F-132):

- **A separate kind.** A niche may have **one store theme and one landing theme**. The landing theme does not take the niche's row in `NICHE_TEMPLATES` (one template per niche still holds for store themes); their category is `landing` (`LANDING_CATEGORY`), not an industry, and each has one row in `LANDING_TEMPLATES` (`templates/editions/landing-templates.ts`), one landing theme per niche. Every gallery shows them under a **Landing pages** tab, last.
- **Sample proof is allowed.** A landing page may show sample reviews, a star line, numbers and badges, so the seller sees where their own proof goes. This overrides the "no fake facts" bar **for landing themes only**, with the limits below.
- We will make many of these. Every one follows this file; change the file, not one theme, when a rule turns out wrong.

## 1. The home page, in order

At most **11 sections** on the home, header and footer not counted. Names are roles; each theme draws them in its own way.

| # | Section | Must | Notes |
|---|---|---|---|
| 1 | **Hero** | yes | The product photo and one promise line (h1), a short sub-line, the buy button (`buy-now` on the featured product, or a link to the buy panel), and up to 3 short ticks. A sample star line may sit above the h1. |
| 2 | Trait strip | no | 4–8 short traits as pills; may loop sideways (the one motion allowed besides the hero; stops under `prefers-reduced-motion`). |
| 3 | Problem | no | One big sentence on the problem the product solves; plain, no statistics unless the seller supplies a source. |
| 4 | **Benefits** | yes | 3 numbered cards, each a photo, a short h3 and one line. |
| 5 | What's inside / how it works | no | Ingredients, materials or steps, as a grid of photos with one line each. This is the trade's own section. |
| 6 | **Buy panel** | yes | The featured product from the store (`product_list`, source `featured`, limit 1): photo, title, price and its own compare-at price, `buy-now` and `add-to-cart`, or "Choose options" to the product page when it has options. A row of 3 short reassurances under the button. |
| 7 | Comparison | no | The product against the kinds of things a buyer uses instead (never a named brand), as a table of ticks and short words. Must stay readable at 360 px (stack or scroll inside its own box, never the page). |
| 8 | Reviews | no | Sample reviews (see §3). |
| 9 | **FAQ** | yes | 5–8 questions, `<details>` or the `toggle` action. |
| 10 | Closing call | yes | A big stacked headline and one button back to the buy panel or `buy-now`. |
| 11 | Newsletter | no | The library tree (`newsletter-*`), because forms bind in trees only. |

Rules for the order:

- Hero first, buy panel by the middle of the page, closing call last (before the newsletter).
- Every button on the page does one of three things: `buy-now`, `add-to-cart`, or a link to `#buy` (the buy panel's id) or the product page. No other destinations above the FAQ.
- A theme passes `testLiquidTemplate(THEME, { landing: true, homeEssentials: ["hero", "buy"] })` (`templates/_liquid.test-lib.ts`): on a landing home it expects one `add-to-cart` and two `buy-now` (hero and buy panel), and no category names. Need another exception? Add it behind `landing` in the same change and log it; never weaken the store-theme checks.
- Labels say what a field is ("Card 1 title"), never repeat its default text; colours come from the theme tokens (`--sf-ink`, `--sf-paper`, `--sf-shelf`, `--sf-sun` for buy buttons in `khodra`, `--sf-brand` in the kit's landing sections, `--sf-max-width`), so the seller's colours apply. Reference build: `templates/khodra/`.
- About, contact and FAQ pages: same as the store themes (short, true for any store).

## 2. The demo store

- **One hero product** (featured), and 3–6 others that make sense next to it: other flavours, sizes or refills, and one or two accessories. Two categories at most. No bundles (the bundle feature exists, but a template never offers one).
- Prices are real-looking whole numbers in EGP; a compare-at price only where it is the product's own old price. No coupon, "% off", "Save", "limited time" or countdown copy (`templates/no-discounts.ts` still applies).
- Products have `rating: null` in the demo catalogue (sample stars live in the sections, not on products).

## 3. Sample proof (owner, 2026-12-05)

Allowed in landing themes: sample reviews (first name and initial, one city, 1–3 sentences), a sample star line ("4.8 · 1,200 reviews"), sample numbers (units sold, years), sample badges ("Lab tested", "Vegan").

Limits:

- **Every proof value is a section setting** whose label ends with "(sample)" / «(مثال)» in both languages, so the seller sees it in the editor and replaces it. Nothing of it is hard-coded in the Liquid.
- A section whose only content is proof (reviews, badges) has a `show` checkbox setting; the seller can hide it in one click.
- Never a real person, brand, shop, publication, celebrity, certification body, government body or logo ("FDA", "SGS", "ISO", "Halal certified by …", "As seen on …"). Badges are plain words with our own icons.
- **No health or medical claims**, ever: nothing about treating, curing, preventing, detoxing, weight loss, immunity, blood sugar, hormones or a disease, and no "clinically proven". Say what the product is and how it is used ("ready in 30 seconds", "mix with cold water", "no added sugar" only if the demo recipe says so).
- No invented statistics about the public ("90% of people…").
- The docs page for themes (docs.tallaby.com, design section) says, when the first landing theme is released, that sample reviews and numbers must be replaced or hidden before the store goes live.

## 4. Design

Everything in `design-system.md` and the "Quality bar" of `SKILL.md` holds, plus:

- **Mobile first:** most visitors come from an ad on a phone. At 390 px the hero shows the product photo, the h1 and the buy button without scrolling.
- **A fixed buy bar on phones** is allowed: a slim bar at the bottom with the price and `buy-now`, drawn by the buy panel's section with `position: sticky` inside its own section, or left to the store's own "fixed buy button" setting on the product page (F-128b). Never cover the footer links.
- One brand colour carries every buy button; nothing else on the page uses it as a fill.
- Big, bold type is the point: the h1 and the closing headline may go to 7–9 vw on desktop, never past one line per word on 360 px phones.
- Product photos: packshots on white, the same frame everywhere (`productStage`). Scenes: the product in a setting, no people, faces, hands or body parts, no logos, no lettering on packs (plain coloured packs, no brand words).
- Motion: the hero's one moment and the trait strip only.
- RTL: every section checked in Arabic; tables and ticks mirror. Two traps: a "·" between Arabic digits reads as the digit ٠ (write "★ ٤٫٨ من ٥ (٣٢٠ متعلّمًا)"), and "1080 × 1920" turns round in Arabic text unless it is isolated (`\u2066…\u2069`, or `direction: ltr; unicode-bidi: isolate`).

## 5. Liquid how-to

- One file per section under `templates/<key>/`, a shared `styles.ts`, `index.ts` that places them with `liquidSection` and `placeLiquid` (copy `dafa/` or `mihna/`).
- Product data: `product_list` settings only (`{ "source": "featured", "limit": 1 }` for the hero and buy panel). Buttons: `data-tl-action="buy-now" | "add-to-cart"` with `data-tl-product="{{ item.id }}"`; accordions: `<details>` or `data-tl-action="toggle"`. No `<script>`, no `on*` (CLAUDE.md rule 9).
- Every string a setting with `{"ar": …, "en": …}` defaults; Arabic first.
- Header, footer, newsletter, contact form and product page stay library trees (forms bind in trees only).

## 6. Checklist for a new landing theme

1. ROADMAP: a task under F-132 (or a later feature) with the niche and the product.
2. Photos: prompts in `docs/systems/editions-photos.md`, "Wave 15: landing themes"; Codex generates them into `.editions-inbox/15-landing/<key>/`; check each by eye (no people, no lettering, packs plain). They upload to `library-media/editions/landing/<key>/`; the code reads them with `editionPhoto("landing/<key>", slug)`, never from a niche's own folder.
3. Build the theme (`testLiquidTemplate(THEME, { released: false })` until release); preview with `node scripts/liquid-template-preview.mjs <key> <folder outside the repo>` at 390, 768, 1280 and 1920 px in both languages: no sideways scroll, one h1, 44 px targets, proof settings labelled "(sample)".
4. Claude reviews against this file (the sample-proof limits first), then commits.
5. Release (owner's say): upload the photos (no upsert) to `editions/landing/<key>/`; add the theme to `LIBRARY_TEMPLATES` (`catalog.ts`), a `LANDING_TEMPLATES` row and a card style; drop `released: false`; shoot the cards with `template-shots.mjs --keys <key>` (it reads the landing list), copy them to `apps/marketing/public/template-previews/` and run `apps/marketing/scripts/theme-share-images.mjs <key>`; name it in docs.tallaby.com "Choose a theme" (ar and en). Reference release: `khodra` (F-132c).
