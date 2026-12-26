# Flagship themes: fewer, premium, one per trade

- **Feature:** ROADMAP.md F-179.
- **Owner's words (2026-12-26):** "Less themes but premium better than many themes but poor." "Not a must to use our pre-built sections on the themes, it's okay to make themes unique and not duplicated themes and customized using Liquid." "Make themes for all niches: restaurants, food, beverage, health and wellness, pharmacies, cafe, bakeries, groceries, markets, etc." "We need every seller to find their amazing trendy theme."
- **References:** themes.shopify.com (top and new themes) and eight EasyOrders demos (elite-supplements, easyfood-bite, vantage-pets, nature-handmade, phoenix-cosmetics, nature-kids, pure-furniture, hype-dark), shot full page at 1360 and 390 px on 2026-12-26. Reference only: no copy, picture or layout is taken from them, and neither is named to sellers.
- **How to build one:** `.claude/skills/store-templates/references/flagship-themes.md`. This file holds the decisions and the plan.

## 1. What the comparison showed

| | EasyOrders demos | Shopify's best | Ours, before |
|---|---|---|---|
| Colour | The page takes the trade's colour (peach, sand, black) | A colour system with 3 to 5 schemes | White page, accent on buttons |
| Products on the home | 20 to 40, in 4 to 7 sections | 8 to 20, in 3 or 4 kinds of card | 11, in two alike grids and a row |
| Pictures | Big, often with faces | Art-directed, large | 46 themes with stock scenes used as products |
| Layout | The same five blocks in each demo | One architecture per theme | One skeleton for all 103 themes |
| Phone | 2 across, buttons on every card, a bottom bar | The same, plus sticky buying | Good base, but sparse and small |

EasyOrders wins on density and appetite, Shopify's best on art direction. Ours were clean and forgettable. Three causes were in our own rules, not in the designers' work: the test that asked every theme for the same nine sections, "Use template" that dropped a theme's design, and photos that were generated and never uploaded (about 700 files for 35 niches wait in `.editions-inbox`).

## 2. Decisions

- **D-1 Own sections.** A flagship theme draws its own body sections in Liquid (5 or 6 of them) and shares only plumbing (`templates/_flagship.ts`), the band header and footer, the newsletter and the content pages. This widens `CLAUDE.md` rule 17's "changed by settings, never by forking" for these themes, as the owner asked. They are still Liquid sections with settings: no coded sections, no trees, no script.
- **D-2 The design survives.** Signature sections list the store's own products or categories, so `templateEssentials` keeps them.
- **D-3 Another test.** `flagship.test.ts` checks quality and difference (own colours, letters, hero) instead of one section order.
- **D-4 Replace, don't add.** Each flagship names the weak theme it replaces (`FLAGSHIP_THEMES`). At its release the old one leaves the gallery. Stores that use it keep their copy (rule 17: a code change never alters a store).
- **D-5 Built, not released.** None is in `CODE_TEMPLATES` before its pictures are uploaded, which needs the production key: the owner's step.
- **D-6 No people** in pictures, as before. Animals are allowed for the pet shop.

## 3. The line

| Key | Trade (niche) | Place it is built on | Replaces |
|---|---|---|---|
| `shoala` | Restaurants, fast food | Diner counter: menu board, checkerboard paper | `sizzle` |
| `rashfa` | Juices and cold drinks (new) | Juice fridge: a colour per flavour | none |
| `mazag` | Café and coffee | Cobalt-tiled coffee bar, order ticket | `bunn` |
| `bakkal` | Grocery, supermarket | Aisle shelves with shelf-edge price tags | `souq` |
| `balsam` | Pharmacy and care | Pharmacy counter, capsule shapes | `ward` |
| `taaqa` | Supplements | Gym rack: huge letters, plates | `nada` |
| `sukkar` | Cakes and chocolate | Cake window: stands, scallops | `roast` |
| `sharbat` | Oriental sweets | Round copper trays, star pattern | `halawa` |
| `nakhla` | Dates and nuts | Open sacks and bins at a market | `grocery-luxe` |
| `aleef` | Pet shop | One door per animal | `grocery-warm` |
| `farfasha` | Toys | Building blocks, a toy train | `farha` |
| `sikka` | Car accessories | Night road with a product at each stop | `garage` |
| `dukkan` | General store, market (new) | Department store directory | none |
| `misk` | Perfume | Dark boutique, one lamp | `perfumes-bold` |
| `shabaka` | Mobiles and electronics | Drafting sheet, measured devices | `techhub` |
| `khizana` | Dresses, women's fashion | Open wardrobe, dresses on a rail | `fashion-luxe` |
| `zirr` | Menswear | Tailor's table, pile of shirts | `zay` |
| `hayta` | T-shirts, hoodies | Posters on a street wall | `streetwear` |
| `nabda` | Sneakers | Wall of shoe boxes | `sports-bold` |
| `lamaa` | Jewelry | Velvet tray, cut gems | `zahra` |
| `hamra` | Makeup | Open palette, smears | `beauty-bold` |
| `ghurfa` | Furniture | Painted rooms, floor plan | `furniture-luxe` |
| `raff` | Books and stationery | Bookshop table | `hekaya` |
| `ghafwa` | Baby essentials | Night sky over a cot | `bambino` |
| `halaba` | Sports and gym | Pitch and line-up | `core` |
| `safra` | Travel bags | Airport: departures board, baggage belt | `safar` |
| `khallat` | Kitchen and home appliances | 1950s kitchen counter, dials, one long cord | `beity` |
| `hadiyya` | Handmade gifts, candles | Wrapping table: papers and ribbons | `gifts-warm` |
| `mukhayyam` | Camping | Desert camp at dusk, trail map | `basecamp` |
| `motor` | Motorcycles | Garage pegboard with painted outlines | `moto` |
| `kurrasa` | School supplies | Exercise book, blackboard, pencil case | `kids-bold` |
| `jadila` | Hair care | Oil workshop along one long braid | `botanica` |

All 32 were built on 2026-12-26. `packages/store-sections/src/templates/flagship.ts` is the list the code reads.

Bakery (`loaf`), flowers (`yasmin`), skincare (`pure`, `ghasool`), gold, watches and the fashion alternates have good pictures and their own character, so they stay.

## 4. Release (owner)

1. Upload: `node .claude/skills/store-templates/scripts/flagship-upload.mjs` (never overwrites).
2. A follow-up change adds the themes to `CODE_TEMPLATES`, their niche rows and new niches, retires what they replace, shoots the cards and writes the docs and the changelog.

## 5. Next, after the release

- Weak themes with no flagship yet: `shasha` (small appliances), `gifts-luxe`, `fokhar` (handmade), `doodle` (stationery), `koora`, `stride`, `darraga`, `yoga` (sports), `garagy`, `tyre`, `zeina`, `kahraba` (auto), `beauty-luxe` (medical), `sabaha`, `kids-warm` (pets). Either a flagship each, or fewer themes that serve two close niches (the owner decides).
- Heading weights: Zain and Tajawal load only up to 700 on the storefront.
- Before the release: open the seven newest in the real storefront app with motion on, and any flagship in the website editor.
- `motor`: its hero sells a chrome headlight and silencer while the bike has copper ones (four packshots wait for Codex: `copper-headlight`, `copper-silencer`, `chain-kit-copper`, `bike-tyre`).
