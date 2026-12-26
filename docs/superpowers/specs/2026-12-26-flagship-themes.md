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
| `nakhla` | Dates and nuts | Open sacks sold by weight | `grocery-luxe` |
| `aleef` | Pet shop | One door per animal | `grocery-warm` |
| `farfasha` | Toys | Building blocks | `farha` |
| `sikka` | Car accessories | Night road, lane lines | `garage` |
| `dukkan` | General store, market | Department store directory | none (new) |
| `misk` | Perfume | Dark boutique, light through glass | `perfumes-bold` |
| `shabaka` | Mobiles and electronics | Spec sheet, device grid | `techhub` |

Bakery (`loaf`), flowers (`yasmin`), skincare (`pure`, `ghasool`), jewelry, watches and the fashion alternates have good pictures and their own character, so they stay.

## 4. Release (owner)

1. Upload: `node .claude/skills/store-templates/scripts/flagship-upload.mjs` (never overwrites).
2. A follow-up change adds the themes to `CODE_TEMPLATES`, their niche rows and new niches, retires what they replace, shoots the cards and writes the docs and the changelog.
