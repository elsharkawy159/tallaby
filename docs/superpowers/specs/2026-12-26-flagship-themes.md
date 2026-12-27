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

## 6. The second line (six themes, approved 2026-12-27)

Trades that had no theme, and three niches still on a stock-photo theme (F-179f, F-179g). The three trades with no niche share one new industry at the release: `business`, «معدات ومستلزمات مهنية» / "Business & trade supplies" (none of the 18 fits them). Until then they are `newNiche` entries.

| Key | Trade (niche) | Place it is built on | Replaces |
|---|---|---|---|
| `haql` | Farm supplies (new `farm-supplies`) | A ploughed field, watered by a drip line | none |
| `minaa` | Machinery, tools and safety (new `machinery-safety`) | A container port with a crane | none |
| `fundoq` | Restaurant, café and hotel supplies, packaging (new `hotel-restaurant-supplies`) | A 1960s hotel: key rack, trolley, corridor | none |
| `dabdoub` | Kids' wear (`kidswear`) | A paper-doll sheet with a teddy bear | `fashion-warm` |
| `mashrabiya` | Modest wear (`modest-wear`) | A room behind a carved lattice window | `sitara` |
| `souf` | Crochet and embroidery (`crochet-embroidery`) | A granny-square blanket | `tawla` |

The briefs below are starting points: the builder may change a section that looks weak, never the place or the colour world. Pictures: `.editions-inbox/18-flagship/<key>/`.

### `haql` «حقل», a field

- **Colour:** clay `#f0dac8` (page), baked clay `#e2b998` (shelf), wet soil `#7a3414` (primary) and `#26130b` (ink), sprout `#b9e04d` (accent, under ink text); muted `#5b3827`, border `#d3ab8b`. Soil brown fills whole bands. No sand-and-palm-green look: that is `nakhla`.
- **Type:** Mada 900 over Cairo.
- **Device:** furrows (parallel curved lines), and the thin black drip pipe with its emitters.
- **Hero:** the loaded wheelbarrow (`cut-hero`) rolls along a furrow and has left its track across the band; the heading is as wide as the page above it.
- **Home:** hero; categories hanging as drops from one drip pipe; **the field (signature):** soil seen from above, curved rows, a product planted at each step with its price on a wooden stake; long tools standing stuck in the ground line; seeds and seedlings in the cells of a plug tray; hives and poultry in a wide row beside `scene-field`; newsletter.

### `minaa` «ميناء», a port

- **Colour:** sea fog `#e2e9e8` (page), wet steel `#bfd3d6` (shelf), container teal `#0c5c6b` (primary), night sea `#0d1f27` (ink), crane orange `#ff9b45` (accent, under ink text); muted `#3b525b`, border `#a7bfc3`. Rust, ochre and navy containers are section settings. No hazard stripes (that is `taaqa`) and no shelves with tags (that is `bakkal`).
- **Type:** Noto Kufi Arabic 900 over Almarai, like lettering painted on a container.
- **Device:** corrugated steel (vertical ribs in CSS) with corner castings and door bars.
- **Hero:** a crane lowers the generator (`cut-hero`) by its straps through the heading, which is painted across a long container.
- **Home:** hero; categories as container doors; **the yard (signature):** containers stacked in uneven columns, one per product, each painted another colour with its doors open on a white inside; safety gear as mandatory-sign discs; the forklift (`cut-forklift`) with one featured product on its forks and a list beside it; machines on wooden pallets; newsletter on `scene-yard`.

### `fundoq` «فندق», a hotel

- **Colour:** periwinkle walls `#c5c9f5` (shelf) and `#eeedfb` (page), bellboy burgundy `#7d1836` (primary), `#22122c` (ink), brass `#f0c35a` (accent, under ink text); muted `#52466b`, border `#b3b7e6`. Lilac with lime or aubergine is `rashfa`; keep this one blue, wine and brass.
- **Type:** Markazi Text 700 over Readex Pro; Playfair Display heads the English store.
- **Device:** the key with its tassel fob (names and prices), and the corridor carpet's geometric pattern.
- **Hero:** symmetrical lobby: the loaded brass trolley (`cut-hero`) in the middle of a carpet runner that comes toward the shopper, the heading split over and under it.
- **Home:** hero; categories as the round buttons of a brass lift panel (not doors: that is `aleef`); **the key rack (signature):** a wooden wall of pigeonholes, a product in each and its price on the fob that hangs under it; a cloche (`cut-cloche`) that lifts off the featured product; tableware laid as a place setting; packaging stacked on a counter; linen on a folded-towel rail; newsletter at the reception desk (`scene-lobby`).

### `dabdoub` «دبدوب», a teddy bear

- **Colour:** lagoon `#b3ebe1` (shelf) with a stronger `#3fcfc0` as section setting, paper `#fbf8ef` (page), grape `#6a2c91` (primary), `#1f1438` (ink), melon `#ff9a5a` (accent, under ink text); muted `#54496e`, border `#cfe3d8`. Not teal, mint and coral on ice: that is `balsam`.
- **Type:** Lemonada 700 over Rubik.
- **Device:** white paper tabs at the shoulders of every garment, and the dashed cutting line with small scissors (`cut-scissors`).
- **Hero:** the bear (`cut-hero`) lies in the middle of the sheet with clothes round it, each with its tabs and cutting line.
- **Home:** hero; categories as cut-out paper shapes; **the dressing game (signature):** two rails one above the other, tops over trousers, that snap to the same column, so a swipe makes an outfit (no script); dresses and sets on a sheet of punched paper; the bear in its raincoat (`cut-rain-bear`) beside outerwear; shoes and socks as small stickers in a row; newsletter in `scene-room`.
- Clothes keep a white plate: no multiply on lagoon.

### `mashrabiya` «مشربية», a carved lattice window

- **Colour:** lime wash `#f4ede2` (page), its shade `#dccdb9` (shelf), walnut `#55302b` (primary, and the wood), `#241512` (ink), late light `#f7c79a` (accent, under ink text); muted `#5d4a42`, border `#cbb99f`. Calm: the clothes and scarves bring the colour.
- **Type:** Noto Naskh Arabic 700 over Mada; Cormorant Garamond heads the English store.
- **Device:** the lattice (turned beads, one repeating SVG or CSS tile) and the shadow it throws on walls, words and cards.
- **Hero:** a tall lattice screen with one shutter open on the caramel abaya (`cut-hero`); its shadow falls across the heading on the lit wall.
- **Home:** hero; categories as arched openings; abayas and dresses in tall quiet portraits of different heights; **the shades (signature):** the scarves hang as folds side by side, one band per product, and the one pointed at opens wider to show its photo, name and price; a set laid out as a full outfit with its scarf; prayer clothes on `scene-light`; newsletter over `scene-scarves`.
- Decent wording only: nothing about bodies, no religious claims.

### `souf` «صوف», wool

- **Colour:** oatmeal `#f6eadb` (page), raw wool `#e8d9b8` (shelf), avocado `#575c0e` (primary), dark brown wool `#2a1b18` (ink, and the border of every square), persimmon `#ff8d52` (accent, under ink text); muted `#5f4a40`, border `#d6c39c`. Mustard, teal and cream wool are section settings.
- **Type:** Baloo Bhaijaan 2 at 800 over Almarai.
- **Device:** the crochet stitch: rows of small V stitches as borders, and the granny square's rounds. No braid (`jadila`), no cord down the page (`khallat`).
- **Hero:** the giraffe (`cut-hero`) sits on the blanket's edge; its strand writes a loop under the heading.
- **Home:** hero; categories as granny squares whose centre is the photo; **the blanket (signature):** a patchwork of squares in four sizes, each a product framed by two or three rounds of stitches; bags and clothes on wooden pegs; wool balls and tools in a basket list; hoops on the wall for embroidery; newsletter beside `scene-armchair`.
