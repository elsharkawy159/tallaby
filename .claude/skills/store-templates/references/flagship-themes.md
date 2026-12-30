# Flagship themes

The way every new theme is made since 2026-12-26 (owner: "less themes but premium, better than many themes but poor", "it's okay to make themes unique and customized using Liquid"; ROADMAP F-179). It replaces the skeleton of `testThemeHome` (hero, categories, library grid, newsletter) for these themes only. Learn the plumbing from `templates/shoala/`, and the level from `bakkal`, `khizana`, `sikka` and `raff`.

## Why the older themes looked weak

Compared by eye on 2026-12-26: our 103 themes, 8 EasyOrders demos, the best-selling Shopify themes.

| What was wrong | What to do instead |
|---|---|
| One skeleton for all: the test asked for the same nine sections in the same order | Each theme draws its own sections. Only the hero is first and the newsletter last |
| White page, one accent colour on buttons | A **colour world**: the page, bands, cards, header and footer all belong to the trade |
| Stock scenes used as product photos, the same photo three times | Packshots on white, cut-outs, one photo per product |
| Small type, big empty gaps | Headings of 60–160 px on a computer, 36–70 px on a phone; no band without a picture, a product or a pattern |
| "Clear details on every page" filler (promises, steps) | Cut it. Every section shows products, categories or one strong picture |
| "Use template" kept the hero and plain grids and dropped the design | Every signature section **lists the store's own records**, so it survives |

## The concept comes first

Fill the brief (`docs/themes/briefs/_template.md`) and pass the identity gate (`docs/themes/identity-gate.md`) before any code. Its heart is these six lines. If a line fits another theme too, it is not done.

1. **Place.** The real thing the page is: a menu board, a supermarket aisle, a pharmacy counter, a cake window, a race pit. Not a mood ("modern", "elegant").
2. **Colour world.** Five colours from that place. The page colour is rarely white. State the contrast of each text pair (4.5:1; 3:1 for headings).
3. **Letters.** A heading face with a voice (Lalezar, Marhey, Changa, El Messiri, Amiri, Rubik, Zain, Noto Kufi…) over a calm body. No pair used by another flagship theme.
4. **Device.** One drawn pattern that belongs to the trade and returns three or four times: checkerboard paper, price-tag notches, scallops, lane lines, pill shapes.
5. **Hero.** What the shopper sees in one second: usually one huge cut-out product, its name in very large type and one button. Each theme has another architecture.
6. **Signature.** One section nobody else has, made of the store's products or categories (menu board, aisle shelves, cake stands).

## The home

- 6 to 8 sections. Hero first, newsletter last. In between: at least **three** sections with products and **one** with categories, and at least two bands with a strong colour.
- No two product sections with the same card. Three kinds of card per theme is normal: a big one, a row or list one, and one mixed with a photo.
- Something moves by itself or with scroll once or twice (a name line, a turning dish), never more. Reduced motion stops it.
- Every section draws nothing when its list is empty, and looks right with 1, 2, 3 or 20 records, with no photo, and with long names.
- Buttons add to the cart: a `+` or a full button on every product card. Tap targets are 44 px or more.
- Phone first. On a phone: product rails show 1.5 to 2 cards, grids are 2 across, the hero product and its button are on the first screen.

## Code

```
templates/<key>/
  index.ts      tokens, home order, binds (defineTheme). The header comment holds the six concept lines, shortened
  sections.ts   the theme's own sections: functions returning KitSection
  demo.ts       demo store, copy (CONTENT), OWN copy and pictures of the bespoke settings
```

- Shared plumbing is `templates/_flagship.ts`: `flagshipParts`, `flagshipDemo`, `PAGE_BINDS`, `ORDER_QUESTIONS`, `productsSetting`, `categoriesSetting`, `BUY_SETTINGS`, `buy`, `price`, `photo`, `picture`, `markedBrand`, `marqueeCss`, `edge`, `CUTOUT`, `RAIL`, `PAD`, `GUTTER`. Never add a layout there: a shared layout is how themes became alike.
- Header and footer: `headerBand()` and `footerBand()` (`kit/sections`), set by `tone`, `shape`, `logo_place`, `edge`, `nav`, `cats`. Pick a set no other flagship theme uses; draw your own when the place needs it. An emblem drawn beside the store's name goes on `.hb .hb__brand--mark::before`, with the markup through `markedBrand()`: a store with its own logo must not show it.
- Class prefixes are two letters and unique inside the theme. Logical properties only (`inline-size`, `inset-inline-start`), no `width:`, `left:`, `text-transform`, `letter-spacing`. Every `<img>` has `sizes`. No `@container`, `:has()` (the store drops the whole rule) or script. A section is at most 64 KB, its CSS 32 KB.
- Colours come from tokens: `--sf-brand` (primary), `--sf-brand-ink`, `--sf-ink`, `--sf-paper`, `--sf-shelf` (secondary), `--sf-sun` (accent), `--sf-muted`. A seller who changes a colour changes the theme.
- The section whose list follows the seller's journey is placed as `products` and has `items` and `link`. Others keep their own list.
- Text in markup must be a setting, or `tr(ar, en)` for a label that is true for every store.
- **Cut-outs:** `mix-blend-mode: multiply` (`CUTOUT`) makes a white packshot sit on any **light** colour. The card needs `isolation: isolate` and its own background. On dark colours, and on **any saturated colour when the product's own colour matters** (makeup, clothes, shoes, food), give the photo a white or near-white plate: multiply turned pink lipstick orange and black shoes olive.
- Watch `scroll-snap` rails: `li` needs a fixed `flex-basis`, the rail needs `scroll-padding-inline`.

## Pictures

Made with Codex (`scripts/flagship-art.mjs`, one at a time, about a minute each; it waits and goes on by itself when the limit is reached). They land in `.editions-inbox/18-flagship/<key>/`.

| Kind | How | Used for |
|---|---|---|
| `sheet` | 2x2 packshots on white in one picture, sliced into four | Products (4 a minute) |
| `cut` | One subject on a transparent background | Hero, side panels, bands |
| `scene` | A room or a table, with free space | Only when the place needs it |

- Reuse first: the inbox holds checked photos for about 50 niches that no live theme uses.
- Look at every picture before using it: no text, logo, person or hand; the product is what its name says; one light and one angle per set.
- A theme needs 14 to 20 products, 3 or more per category, 5 or 6 categories, 2 to 4 cut-outs.

## Copy

`template-copywriter` rules hold. Also: headings are 2 to 4 words and about the product ("برجر يملأ يدك"), never about the page. No eyebrow over every heading.

## Checks

```
node .claude/skills/store-templates/scripts/flagship-preview.mjs <key> [home,about]   # draws the pages, shoots 390 and 1440 px in ar and en
npx vitest run src/templates/flagship.test.ts                                        # from packages/store-sections
```

Before a theme is done, a second pair of eyes checks it (`niche-template-qa`, in both languages). What it found most in the first 25: the hero shows one product and sells another; Arabic tails and dots hidden under a cut-out (Arabic needs less overlap than English); a big English word cut on a phone; the same products twice in a row of sections; words that promise ("today", "cooked to order") or that only Egyptians say.

Then **look at the pictures** at reading size, both languages, and answer: would a seller of this trade choose it over a paid theme? Is any band empty or grey? Do two sections look the same? Is every photo right for its name? Fix until yes.

## Release

A flagship theme stays outside `CODE_TEMPLATES` until its pictures are on `library-media/editions/<key>/` (the owner uploads: `scripts/flagship-upload.mjs`, never overwriting). Then: its niche row points to it, the weak theme it replaces leaves the gallery (stores that use it keep their copy), card shots, changelog.
