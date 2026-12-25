# Template photos: the source (ChatGPT)

ROADMAP F-90. **This file is the single source of every photo our store templates show** (owner, 2026-11-12): product packshots, heroes, category tiles, banners, story and about photos, and each template's own extra slots. Every photo is generated from a prompt here and checked by eye; no new Pexels or other stock photos go into a template. The Pexels photos templates still show are listed under "Live templates" with their replacements, and are swapped as the images arrive. A template that needs a photo not listed here gets its prompt added here first.

How photos are checked, uploaded and wired into a pack: [`.claude/skills/store-templates/references/photos.md`](../../.claude/skills/store-templates/references/photos.md).

**Make only the essential set first (owner, 2026-11-15).** Every niche below lists just the photos its template needs to look ready (see "The essential set"). Everything else, the premium kit, second angles and extra products, is under each niche's **Later (optional)** line and in "Later (optional)" at the end of this file. Nothing was deleted; it waits.

Generate them in **one ChatGPT chat per niche and kind**: paste the master prompt once, then send the short prompts one at a time.

## Start here

Work one niche at a time. For each niche, use **two ChatGPT chats**:

1. **Chat 1, product photos:** paste the **Master prompt** (below), plus the **Clothing line** if the niche says "Clothing line applies", plus the niche's own "Add:" line. Then send the niche's numbered products one at a time (only the ones above its "Later" line).
2. **Chat 2, scenes:** paste the **Scene master prompt** (under "Scene photos") and the niche's palette line. Send its 8 scenes one at a time.
3. Save every image in the niche's **"Save to"** folder under its bold name (see "Where the files go").

To work on every niche at once, paste the whole of [`editions-chat-1-products.md`](editions-chat-1-products.md) into one chat and [`editions-chat-2-scenes.md`](editions-chat-2-scenes.md) into another.

What to make next (2026-11-15; wave 1's six niches and 11 live templates are done):

1. **Live templates still on Pexels**: only watches' three tiles (`scene-tile-2` … `scene-tile-4`, to make again as full-bleed 3:4 photos) and dresses' `scene-tile-1` (to make again with a plain foot). Every other live template shows its generated photos (2026-11-15).
2. **Later waves**, an industry at a time: Wave 2 (beauty) onward, 20 to 24 photos per niche.
3. **Global images** (13, one chat) whenever there is a free hour: no template reads them yet.
4. **Optional:** modest-wear, silver-jewelry, wearables; then wave 14 (new niches, once each has a template); then everything under "Later (optional)".

When a niche's essential photos are in its folder, tell me its name ("skincare is ready").

---

## The essential set (from the code)

**Essential per niche: 8 scenes (hero wide, hero tall, one tile per category, banner, story) + 12 products (three per category). 16 products when the niche's template shows a row of four per category; 13 for perfumes.** So 20 images per niche, 24 for the ten category-row templates, 21 for perfumes. The product placeholder is shared by every store (see "Global images"), so a niche needs none of its own. Live templates need only the photos they draw.

Why, in the code (`packages/store-sections/src/templates/editions/`):

- A pack must supply `hero.wide`, `hero.tall`, `tiles`, `banner` and `story`; only `about`, `look` and `custom` are optional (`types.ts:85-95`). There is one tile per category (`validate.ts:290`).
- No photo may appear twice in a pack, products included (`validate.ts:277-284`), so one image cannot fill two slots: all 8 scenes are needed even where the template doesn't draw one of them.
- A pack has 4 to 8 categories, 12 to 24 products and at least 3 per category (`validate.ts:35`). Our niches use 4 categories, so 12 is the floor.
- Every product list on the home page must be full (`validate.ts:183-189`). The largest such list on any template shows 10 (`furniture-luxe`, `wasla`, `kholkhal`, `sports-luxe`; checked over every template's built home page on 2026-11-15), so 12 fill every one.
- Category rows show four across on desktop (`designs/products/products-category-carousel.ts:39-40`) and every template that uses `categoryRows` makes a row for each of the 4 categories (`templates/_category-rows.ts:24-26`). With 3 products a row shows a gap, so those templates need 4 per category: `beauty-bold`, `beauty-luxe`, `furniture-luxe`, `gifts-luxe`, `gifts-warm`, `grocery-luxe`, `grocery-warm`, `kids-bold`, `kids-luxe`, `kids-warm` (and `fashion-warm`, `electronics-luxe`, already done). `perfumes-bold` has one row, of the first category, limit 4 (`templates/perfumes-bold/index.ts:211-214`).
- A demo product has one photo (`media.ts:14`: `editionPhoto(niche, slug)`); the product page shows that one photo, so second angles are optional.
- Where the store has no product photo, the product page draws an icon (`elements/product-elements.tsx:153`); no code reads the global placeholders yet.

Not essential, so moved to "Later (optional)": the 9-image premium kit (no pack field reads `scene-hero-2`, `scene-cta-*`, `scene-offer`, `scene-season-ramadan`, `scene-about-2`, `scene-newsletter` or `scene-og` unless a template declares a custom slot for it), second angles (`<slug>-2`), the fourth product of each category where no row needs it, and live-template scenes marked _(not drawn by …)_.

---

## Where the files go

**Every niche section below starts with a "Save to:" line: that is its folder.** Paths are relative to the project folder `F:\Programming Projects\tallaby\`, so `.editions-inbox/01-wave-1/earbuds/` means `F:\Programming Projects\tallaby\.editions-inbox\01-wave-1\earbuds\`.

For each image (you, or ChatGPT with file access):

1. Generate it from its prompt.
2. **Download it into that niche's "Save to" folder**, nowhere else.
3. **Name it exactly as the bold name before its prompt**, plus `.png`: packshots `<slug>.png`, scenes `scene-<slot>.png`, second angles `<slug>-2.png`. Example: `.editions-inbox/01-wave-1/earbuds/white-wireless-earbuds.png` and `.editions-inbox/01-wave-1/earbuds/scene-hero-wide.png`.
4. Keep the full resolution ChatGPT gives (no screenshots, no compression); PNG or JPG.
5. **Never overwrite.** Before making an image, look in its folder: if a file with that name already exists (any of .png, .jpg, .webp), it is done; skip it. Sections that already hold finished photos say so in an "Already in this folder" line.

```
.editions-inbox/
  00-global/                                  images every store shares (placeholders, empty states): see "Global images"
  00-live-templates/<niche>/                  the 22 live templates: their packshots and replacement scenes
  01-wave-1/<niche>/                          earbuds, kidswear, backpacks-travel, mobiles, audio, small-appliances, modest-wear, silver-jewelry, wearables
  02-wave-2-beauty/<niche>/                   … one folder per wave below, up to
  13-wave-13-books-and-stationery/<niche>/
  14-wave-14-new-niches/<niche>/              not created yet: make the folder when you start one (see "Wave 14")
  15-landing/<template key>/                  landing themes, one folder per theme (see "Wave 15")
```

Every folder up to wave 13 already exists (`.editions-inbox/README.md` lists them). The folder is git-ignored. If renaming is a pain, download them **in the order of this list** into the niche's folder, and I will match them by order and check each one by eye.

---

## Master prompt (paste once at the start of each chat)

```
You are my product photographer for an online store demo catalog. For every product I send next, create ONE photorealistic studio packshot with these rules, every time, without asking me questions:

- Square image, 1:1, high resolution.
- Pure white seamless background (#FFFFFF), no gradient, no floor line, no props.
- The product alone, centered, filling about 70% of the frame, fully in view (nothing cut off).
- Soft, even studio lighting from the front and above; one soft natural shadow under the product.
- Real materials and true colours; sharp focus; e-commerce catalog style.
- NO people, hands, feet or body parts. NO text, NO logos, NO brand names, NO labels, NO price tags, NO packaging.
- Keep the same camera angle, lighting and size from image to image, so the set looks like one shoot.

Reply with the image only. I will now send the products one by one.
```

---

**Clothing line** (add to the master prompt in clothing chats, where a niche says "Clothing line applies"): _"Clothes: no mannequin, no model, no hanger. Show the garment as a neat flat-lay seen from straight above, sleeves and legs arranged naturally, no labels or prints with words."_

---

## Status (2026-11-15)

Synced with `.editions-inbox/` on 2026-11-15 (file dates). _Have/need_ counts the essential photos only; a live template's _need_ is the photos it draws.

**Wave 1**

| Niche            | Template           | Have / need | State                                             |
| ---------------- | ------------------ | ----------- | ------------------------------------------------- |
| earbuds          | `wasla`            | 24 / 24     | Done, 2026-11-12 (named by title, matched by eye) |
| kidswear         | `fashion-warm`     | 24 / 24     | Done, 2026-11-12, premium kit too                 |
| backpacks-travel | `safar`            | 24 / 24     | Done, 2026-11-12 to 2026-11-15, premium kit too   |
| mobiles          | `techhub`          | 24 / 24     | Done, 2026-11-15, premium kit too                 |
| audio            | `electronics-luxe` | 24 / 24     | Done, 2026-11-15, premium kit too                 |
| small-appliances | `shasha`           | 24 / 24     | Done, 2026-11-15, premium kit too                 |
| modest-wear      | `sitara`           | 0 / 20      | Not started (optional)                            |
| silver-jewelry   | `fadda`            | 0 / 20      | Not started (optional)                            |
| wearables        | `saa`              | 0 / 20      | Not started (optional)                            |

**Live templates** (replace their Pexels photos)

| Niche               | Template       | Have / need | State                                                                                                                                                                                                              |
| ------------------- | -------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| dresses             | `fashion-luxe` | 8 / 8       | Done, 2026-11-15, premium kit too; in the template 2026-11-15 except scene-tile-1 (**make again**: a dark band came baked into its foot; keep the foot plain, the template adds its own fade) |
| lingerie-sleepwear  | `vella`        | 7 / 7       | Done, 2026-11-15, premium kit too; in the template 2026-11-15 |
| tshirts             | `streetwear`   | 12 / 12     | Done, 2026-11-15, premium kit too; in the template 2026-11-15 |
| menswear            | `zay`          | 8 / 8       | Done, 2026-11-15, premium kit too; in the template 2026-11-15 |
| pants-jeans         | `fashion-bold` | 11 / 11     | Done, 2026-11-15, premium kit too; in the template 2026-11-15 |
| sportswear          | `sports-luxe`  | 10 / 10     | Done, 2026-11-15, premium kit too; in the template 2026-11-15 |
| sneakers            | `sports-bold`  | 7 / 7       | Done, 2026-11-15, premium kit too; in the template 2026-11-15 |
| womens-shoes        | `kasr`         | 10 / 10     | Done, 2026-11-15, premium kit too; in the template 2026-11-15 |
| mens-shoes          | `ghorza`       | 8 / 8       | Done, 2026-11-15, premium kit too; in the template 2026-11-15 |
| slippers-clogs      | `tasfya`       | 7 / 7       | Done, 2026-11-15, premium kit too; in the template 2026-11-15 |
| handbags            | `shanta`       | 7 / 7       | Done, 2026-11-15; in the template 2026-11-15 |
| watches             | `saat`         | 5 / 8       | In the template 2026-11-15 (hero, men's tile, banner, story, about); **make again:** scene-tile-2, scene-tile-3, scene-tile-4 (they came back as a round picture on a white page: full-bleed 3:4, no circle frame) |
| gold-jewelry        | `jewelry-luxe` | 8 / 8       | Done, in the template 2026-11-15                                                                                                                                                                                   |
| belts-wallets       | `jewelry-warm` | 7 / 7       | Done, in the template 2026-11-15                                                                                                                                                                                   |
| silver-jewelry      | `fadda`        | 15 / 15     | Done, in the template 2026-11-15 (7 scenes, 8 packshots)                                                                                                                                                           |
| pc-gaming           | `arena`        | 7 / 7       | Done, in the template 2026-11-15                                                                                                                                                                                   |
| glasses             | `karat`        | 15 / 15     | Done, in the template 2026-11-15                                                                                                                                                                                   |
| fashion-jewelry     | `zahra`        | 8 / 8       | Done, in the template 2026-11-15                                                                                                                                                                                   |
| hair-accessories    | `kholkhal`     | 10 / 10     | Done, in the template 2026-11-15                                                                                                                                                                                   |
| phone-cases         | `volt`         | 5 / 5       | Done, in the template 2026-11-15                                                                                                                                                                                   |
| chargers-cables     | `kabl`         | 5 / 5       | Done, in the template 2026-11-15                                                                                                                                                                                   |
| lighting-smart-home | `zaki`         | 6 / 6       | Done, in the template 2026-11-15                                                                                                                                                                                   |

**Waves 2–13**: wave 2 (beauty) is in progress (2026-11-15: skincare and mens-grooming are in their templates; makeup, perfumes and haircare are waiting on the images listed in their sections). Wave 3 (home, 2026-11-15): bedding-textiles, decor, furniture and home-organisation are in their templates; plants-garden is waiting on its twelve product photos. Wave 4 (kitchen, 2026-11-15): cookware, tableware and coffee-gear are in their templates; kitchen-appliances is waiting on one wide photo. Wave 5 (food, 2026-11-15): bakery, fresh-produce, meat-poultry and spices-herbs are in their templates; grocery is waiting on one wide photo; fast-food has only its products; the rest are _Not started_.

| Wave | Industry              | Niche (template, essential photos)                                                                                                                                      | Essential |
| ---- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| 2    | Beauty                | skincare (`pure`, 20), makeup (`beauty-bold`, 24), perfumes (`perfumes-bold`, 21), haircare (`botanica`, 20), mens-grooming (`barber`, 20)                              | 105       |
| 3    | Home                  | furniture (`furniture-luxe`, 24), bedding-textiles (`mafrash`, 20), decor (`rokn`, 20), plants-garden (`zarea`, 20), home-organisation (`tanzim`, 20)                   | 104       |
| 4    | Kitchen               | cookware (`matbakh`, 20), tableware (`sufra`, 20), coffee-gear (`qahwa`, 20), kitchen-appliances (`beity`, 20)                                                          | 80        |
| 5    | Food                  | grocery (`souq`, 20), fresh-produce (`khodar`, 20), meat-poultry (`lahma`, 20), bakery (`loaf`, 20), spices-herbs (`atara`, 20), fast-food (`sizzle`, 20)               | 120       |
| 6    | Sweets                | oriental-sweets (`halawa`, 20), chocolate-cakes (`roast`, 20), coffee-beans (`bunn`, 20), dates-nuts (`grocery-luxe`, 24)                                               | 84        |
| 7    | Kids                  | toys (`farha`, 20), baby-essentials (`bambino`, 20), kids-gifts (`hadaya`, 20), school-supplies (`kids-bold`, 24)                                                       | 84        |
| 8    | Sports                | gym-fitness (`core`, 20), football (`koora`, 20), running (`stride`, 20), cycling (`darraga`, 20), outdoor-camping (`basecamp`, 20), yoga (`yoga`, 20)                  | 120       |
| 9    | Health                | vitamins-supplements (`nada`, 20), pharmacy-care (`ward`, 20), medical-devices (`beauty-luxe`, 24)                                                                      | 64        |
| 10   | Pets                  | pet-food (`grocery-warm`, 24), pet-accessories (`kids-warm`, 24), fish-birds (`sabaha`, 20)                                                                             | 68        |
| 11   | Auto                  | car-accessories (`garage`, 20), car-care (`garagy`, 20), tyres-batteries (`tyre`, 20), motorcycle (`moto`, 20), car-interior (`zeina`, 20), ev-charging (`kahraba`, 20) | 120       |
| 12   | Handmade              | handmade-gifts (`gifts-warm`, 24), ceramics (`fokhar`, 20), candles-soap (`gifts-luxe`, 24), crochet-embroidery (`tawla`, 20)                                           | 88        |
| 13   | Books & stationery    | books (`hekaya`, 20), stationery (`doodle`, 20), kids-books (`kids-luxe`, 24)                                                                                           | 64        |
| 14   | New niches (proposed) | flowers-bouquets, homemade-food, home-cleaning, prayer-essentials, tools-hardware (each needs a template, 20 each)                                                      | 100       |

**Still to make, essential only:**

| Part                                                     | Images                               |
| -------------------------------------------------------- | ------------------------------------ |
| Live templates (photos they draw)                        | 4 (watches tiles 2–4 and dresses tile 1, to make again) |
| Waves 2–13                                               | 1101                                 |
| **Essential total**                                      | **1187**                             |
| Wave 1 optional (modest-wear, silver-jewelry, wearables) | 60                                   |
| Wave 14, new niches (once each has a template)           | 100                                  |
| Global images                                            | 13                                   |

Before this trim (2026-11-12 plan: 16 products, 8 scenes and the 9-image kit per niche, every listed live photo) the same work was 1,963 images, plus 99 for the optional niches and 13 global. The cut: the premium kit, the fourth product of each category where no row needs it, and live scenes no template draws, all now under "Later (optional)". Second angles were always optional.

---

## Scene photos

Every new pack needs **8 scene photos**: the code requires each one (see "The essential set"). One more chat per niche with the scene master prompt below. Save scenes as `.editions-inbox/<wave>/<niche>/scene-<slug>.png` (packshots stay `<slug>.png`).

### Scene master prompt (paste once at the start of each scene chat)

```
You are my art director and photographer for a premium online store. For every scene I send next, create ONE photorealistic editorial photograph with these rules, every time, without asking me questions:

- Use the aspect ratio I give with each scene (16:9, 4:5, 3:4 or 21:9).
- Natural, soft directional light (window light or late-afternoon sun), real materials, gentle shadows, shallow depth of field where it helps.
- A calm composition with real empty space where I say "space for text", so a headline can sit there.
- The palette I give with each niche; keep it the same for the whole set, so the photos look like one campaign.
- NO people, faces, hands, feet or body parts. NO mannequins. NO text, NO letters, NO numbers, NO logos, NO brand names, NO screens showing anything.
- Products must look generic and unbranded, never a copy of a known brand's design.
- Expensive, quiet, magazine look. Not cluttered, not cartoonish, no glossy CGI look.

Reply with the image only. I will now send the scenes one by one.
```

Every niche's scene set is the same eight slots:

- **scene-hero-wide** (16:9, space for text on one side) and **scene-hero-tall** (4:5, space for text at the top): the first screen.
- **scene-tile-1 … scene-tile-4** (3:4): one per category, in the category order of the packshot list.
- **scene-banner** (21:9, space for text in the middle): a wide break between product rows.
- **scene-story** (4:5): the shop's story photo.

---

## Global images (all stores)

**Save to: `.editions-inbox/00-global/`**

**Status: Not started (0 of 13).** Not part of any niche's essential set: no code reads these files yet (a missing product photo shows an icon), so make them when there is time.

Placeholders and empty states every store shares: the default product photo, empty cart, no results, the store-offline page and others. One scene chat with the scene master prompt and this palette: _warm white, soft stone grey, sand, graphite._ Calm and neutral, never one trade's products.

- **product-placeholder** (1:1, pure white background): a soft embossed outline of a shopping bag on off-white paper, very subtle. Shown where a product has no photo yet.
- **category-placeholder** (3:4): plain warm-white paper with a soft diagonal window shadow. A category tile without a photo.
- **banner-placeholder** (21:9, space for text in the middle): soft daylight window shadows on a warm-white plaster wall.
- **hero-placeholder-wide** (16:9, space for text on one side) and **hero-placeholder-tall** (4:5, space for text at the top): a bright, empty shop corner: pale wood shelves, a plant, soft light.
- **empty-cart** (1:1): an empty woven shopping basket on a plain warm-white surface, soft shadow.
- **empty-wishlist** (1:1): an empty paper gift bag with a loose ribbon, standing on warm white.
- **no-results** (1:1): an empty pale-wood shelf against a warm-white wall, soft side light.
- **not-found** (16:9, space for text on one side): a quiet closed wooden door in a sunlit plaster wall, a potted plant beside it. No numbers.
- **store-offline** (16:9, space for text on one side): a shop doorway with a linen curtain drawn across it, warm late light. No signs.
- **order-confirmed** (1:1): a neatly wrapped parcel with a ribbon on a warm-white table.
- **order-tracking** (16:9): a delivery scooter parked alone on a quiet Cairo street in the morning, a plain box on its back. No rider, no logos, no plates.
- **og-default** (1.91:1, 1200×630): an abstract warm-white and sand composition of soft shadows: the default social card.

---

## Wave 1: done

All six received 2026-11-12 to 2026-11-15, each with its premium kit (earbuds with the older 24-image kit). Kept so the files can be matched when the packs are built.

### earbuds, template wasla — Done

**Save to: `.editions-inbox/01-wave-1/earbuds/`**

**Done, received 2026-11-12:** 49 files: the 16 products, the 8 scenes and the old 24-image extra kit. ChatGPT named them by their titles (only `white-wireless-earbuds.png` uses its slug), so they are matched by eye when the pack is built; `White earbuds on a mint desk(1).png` is a second take of one scene. Nothing to make.

Palette for scenes: _light grey, white, pale mint, graphite._ Add: _"Audio gear: unbranded, smooth surfaces, no logos on the case or the earbuds, cases shown open with the earbuds inside unless stated."_

True wireless

1. **white-wireless-earbuds**: White true wireless earbuds in an open white oval charging case.
2. **black-anc-earbuds**: Black noise-cancelling earbuds in an open matte black case.
3. **mint-wireless-earbuds**: Pale mint wireless earbuds in an open matching case.
4. **graphite-sport-earbuds**: Graphite sport earbuds with ear hooks in an open case.

Over-ear & on-ear 5. **black-over-ear-headphones**: Black over-ear wireless headphones, three-quarter view. 6. **beige-over-ear-headphones**: Beige over-ear wireless headphones with soft cushions. 7. **white-on-ear-headphones**: White foldable on-ear headphones, folded. 8. **kids-volume-limited-headphones**: Pastel blue kids' on-ear headphones.

Neckband & wired 9. **black-neckband-earphones**: Black neckband wireless earphones laid in a curve. 10. **white-usb-c-earphones**: White wired earphones with a USB-C plug, coiled neatly. 11. **black-gaming-earbuds**: Black wired gaming earbuds with an inline microphone, coiled. 12. **white-open-ear-earbuds**: White open-ear clip earbuds in an open case.

Cases & accessories 13. **silicone-earbuds-case-cover**: A soft lilac silicone cover for an earbuds case, with a small clip. 14. **memory-foam-ear-tips**: A set of grey memory-foam ear tips in three sizes in a small clear tray. 15. **headphone-stand**: A minimal walnut wood headphone stand, empty. 16. **headphone-travel-case**: A grey hard-shell zip headphone travel case, closed.

Scenes

- **scene-hero-wide**: White earbuds in an open case on a pale mint desk next to a ceramic mug and a plant leaf shadow, space for text on the left.
- **scene-hero-tall**: Beige over-ear headphones resting on a stack of blank-covered books by a window, space for text at the top.
- **scene-tile-1**: An open earbuds case on a light grey stone tile.
- **scene-tile-2**: Over-ear headphones hanging on a walnut stand on a clean desk.
- **scene-tile-3**: Neckband earphones on a gym bench next to a towel.
- **scene-tile-4**: Ear tips, a silicone case cover and a travel case arranged on white linen, from above.
- **scene-banner**: A long white desk with earbuds, headphones and a closed laptop (lid down), wide and minimal.
- **scene-story**: A tidy shop counter with small boxes (no labels) and earbuds cases in rows, soft light.

---

### kidswear, template fashion-warm — Done

**Save to: `.editions-inbox/01-wave-1/kidswear/`**

**Done, received 2026-11-12:** all 16 products, the 8 scenes and the 9-image premium kit are in the folder. Nothing to make; the list stays so the files can be matched.

Palette for scenes: _butter yellow, sky blue, warm white, soft coral._ Clothing line applies. Add: _"Kids' clothes for ages 2–10, simple and colourful, no characters, no prints with words."_

Tops

1. **yellow-kids-tshirt**: A butter-yellow cotton kids' t-shirt, flat-lay.
2. **striped-kids-long-sleeve**: A navy and white striped long-sleeve kids' top, flat-lay.
3. **white-kids-polo**: A white piqué kids' polo shirt, flat-lay.
4. **sky-blue-kids-hoodie**: A sky blue kids' zip hoodie, flat-lay.

Bottoms 5. **denim-kids-jeans**: Mid-blue kids' jeans with an elastic waist, flat-lay. 6. **beige-kids-chinos**: Beige kids' chino trousers, flat-lay. 7. **grey-kids-joggers**: Grey marl kids' jogger trousers, flat-lay. 8. **coral-kids-shorts**: Coral cotton kids' shorts, flat-lay.

Dresses & sets 9. **floral-girls-dress**: A small floral cotton girls' dress with short puff sleeves, flat-lay. 10. **mint-tulle-party-dress**: A mint green girls' party dress with a tulle skirt, flat-lay. 11. **linen-boys-set**: A boys' linen shirt and shorts set in sand, flat-lay side by side. 12. **cotton-pajama-kids-set**: A kids' cotton pajama set with tiny star dots, flat-lay.

Outerwear 13. **yellow-kids-raincoat**: A yellow hooded kids' raincoat, flat-lay. 14. **navy-kids-puffer**: A navy kids' puffer jacket, flat-lay. 15. **denim-kids-jacket**: A light denim kids' jacket, flat-lay. 16. **knit-kids-cardigan**: A cream knit kids' cardigan with wooden buttons, flat-lay.

Scenes

- **scene-hero-wide**: A sunny kids' room with a low wooden clothes rail of small colourful clothes, a woven basket and a paper lamp, space for text on the right.
- **scene-hero-tall**: Tiny clothes on wooden hangers on a white wall rail, a small yellow raincoat in front, space for text at the top.
- **scene-tile-1**: Folded kids' t-shirts in yellow, blue and white stacked on a wooden stool.
- **scene-tile-2**: Small jeans and joggers folded in an open wicker basket on a light floor.
- **scene-tile-3**: A floral girls' dress hanging on a little wooden hanger by a window with sheer curtains.
- **scene-tile-4**: A yellow raincoat and small rain boots by a door with soft daylight.
- **scene-banner**: A long row of small clothes on a rail against a pale blue wall, seen straight on.
- **scene-story**: A sewing table with soft cotton fabrics in pastel colours, buttons in a small dish, and pattern paper.

---

### backpacks-travel, template safar — Done

**Save to: `.editions-inbox/01-wave-1/backpacks-travel/`**

**Done, received 2026-11-12 to 2026-11-15:** all 16 products, the 8 scenes and the 9-image premium kit are in the folder. Nothing to make; the list stays so the files can be matched.

Palette for scenes: _stone grey, deep olive, sand, a little rust._ Add: _"Bags: shown standing upright, straps arranged neatly, zips closed, no logo patches."_

Backpacks

1. **black-laptop-backpack**: A black water-resistant laptop backpack with a padded back.
2. **olive-canvas-backpack**: An olive waxed-canvas roll-top backpack with brown leather straps.
3. **grey-everyday-backpack**: A grey minimalist everyday backpack with one front zip pocket.
4. **sand-kids-school-backpack**: A sand-coloured school backpack with two side pockets.

Luggage 5. **white-hard-cabin-suitcase**: A white hard-shell cabin suitcase on four wheels, handle down. 6. **navy-hard-medium-suitcase**: A navy hard-shell medium suitcase on four wheels. 7. **olive-soft-suitcase**: An olive fabric soft suitcase with a front pocket. 8. **grey-luggage-set**: Three nesting grey hard-shell suitcases, small, medium and large, standing side by side.

Duffels & weekenders 9. **brown-leather-weekender**: A brown leather weekender duffel bag with a shoulder strap. 10. **black-gym-duffel**: A black nylon gym duffel with a shoe pocket. 11. **canvas-tote-weekender**: A natural canvas weekender tote with leather handles. 12. **foldable-travel-duffel**: A navy foldable travel duffel, unfolded and standing.

Travel accessories 13. **grey-travel-pillow**: A grey memory-foam neck pillow. 14. **packing-cubes-set**: A set of four packing cubes in graduated sizes, stacked. 15. **black-toiletry-bag**: A black hanging toiletry bag, closed. 16. **passport-holder-wallet**: A tan leather passport holder wallet, closed.

Scenes

- **scene-hero-wide**: An olive backpack and a white cabin suitcase by a big airport-style window at sunrise, soft long shadows on a concrete floor, space for text on the left.
- **scene-hero-tall**: A backpack resting on a stone wall above a misty valley at dawn, space for text at the top.
- **scene-tile-1**: A grey backpack on a wooden bench in a sunlit entryway.
- **scene-tile-2**: A suitcase by a hotel window with sheer curtains and city light.
- **scene-tile-3**: A brown leather weekender on the back seat of a car with soft morning light.
- **scene-tile-4**: Packing cubes, a passport holder and a neck pillow laid out on white linen, from above.
- **scene-banner**: A desert road at golden hour with a backpack and duffel standing by a stone marker, wide and quiet.
- **scene-story**: A workshop table with canvas swatches, leather straps, brass buckles and a sewing awl.

---

### mobiles, template techhub — Done

**Save to: `.editions-inbox/01-wave-1/mobiles/`**

**Done, received 2026-11-15:** all 16 products, the 8 scenes and the 9-image premium kit are in the folder. Nothing to make; the list stays so the files can be matched.

Palette for scenes: _cool white, slate blue, silver, a little warm wood._ Add: _"Phones: generic unbranded smartphones, not any real brand's design (no notch shape, camera layout or colour that copies a known model), screen off and black, shown upright at a slight angle with the back visible when asked."_

Smartphones

1. **black-flagship-phone**: A black glass flagship smartphone, front three-quarter view, screen off.
2. **silver-flagship-phone-back**: A silver smartphone shown from the back, a simple round triple-camera island.
3. **blue-midrange-phone**: A slate blue midrange smartphone, back view, a simple vertical dual camera.
4. **green-budget-phone**: A sage green budget smartphone, back view.

Foldables & compact 5. **black-folding-phone-open**: A black book-style folding phone, half open like a book, screens off. 6. **lavender-flip-phone**: A lavender flip phone, half folded, screen off. 7. **white-compact-phone**: A small white compact smartphone, front three-quarter view, screen off. 8. **rugged-outdoor-phone**: A black and orange rugged outdoor smartphone with rubber corners.

Tablets 9. **grey-tablet**: A grey 11-inch tablet, screen off, standing at a slight angle. 10. **tablet-with-keyboard-cover**: A tablet in a navy keyboard cover, opened like a laptop, screen off. 11. **kids-tablet-bumper**: A small tablet in a chunky pastel green kids' bumper case with a handle. 12. **stylus-pen**: A white stylus pen lying diagonally.

Basic phones & extras 13. **black-feature-phone**: A small black keypad feature phone with plain keys (no letters). 14. **dual-sim-tray-tool-set**: A small SIM tray tool and two empty SIM trays laid neatly. 15. **phone-desk-stand**: An aluminium adjustable phone desk stand, empty. 16. **phone-ring-holder**: A silver phone ring holder, open.

Scenes

- **scene-hero-wide**: A dark smartphone standing on a light oak desk with morning sun and long soft shadows, space for text on the right.
- **scene-hero-tall**: Two phones, one face down showing the camera island, on a slate blue surface with a sharp shadow, space for text at the top.
- **scene-tile-1**: A smartphone leaning on a ceramic cup on a white table.
- **scene-tile-2**: A folding phone half open on a linen tablecloth.
- **scene-tile-3**: A tablet on a sofa arm with a knitted throw, screen off.
- **scene-tile-4**: Small phone accessories laid out on a light wood tray, from above.
- **scene-banner**: A long counter with five phones standing in a row, screens off, soft studio side light.
- **scene-story**: A clean repair bench with small screwdrivers, a phone opened face down on an anti-static mat, no hands.

---

### audio, template electronics-luxe — Done

**Save to: `.editions-inbox/01-wave-1/audio/`**

**Done, received 2026-11-15:** all 16 products, the 8 scenes and the 9-image premium kit are in the folder. Nothing to make; the list stays so the files can be matched.

Palette for scenes: _warm walnut, charcoal, cream, brushed aluminium._ Add: _"Audio gear: unbranded, premium materials (fabric, wood, aluminium), no logos, no screens."_

Speakers

1. **walnut-bookshelf-speakers**: A pair of walnut wood bookshelf speakers with charcoal fabric grilles.
2. **charcoal-portable-speaker**: A charcoal fabric portable cylinder speaker with a strap.
3. **cream-smart-speaker**: A round cream fabric home speaker.
4. **black-party-speaker**: A tall black party speaker with a top handle, lights off.

Headphones 5. **charcoal-studio-headphones**: Charcoal over-ear studio headphones with leather cushions. 6. **cream-wireless-headphones**: Cream wireless over-ear headphones with aluminium arms. 7. **walnut-headphones**: Over-ear headphones with walnut wood ear cups. 8. **black-dj-headphones**: Black folding DJ headphones with a coiled cable.

Soundbars & home audio 9. **black-soundbar**: A slim black fabric soundbar. 10. **soundbar-subwoofer-set**: A black soundbar with a matching square subwoofer. 11. **turntable**: A walnut and aluminium turntable with a blank black record (no label text). 12. **stereo-amplifier**: A brushed aluminium stereo amplifier with two plain knobs, no markings.

Mics & accessories 13. **usb-desk-microphone**: A black USB desk microphone on a short stand. 14. **wireless-lavalier-mics**: Two small black wireless clip microphones in an open charging case. 15. **speaker-stands-pair**: A pair of black speaker stands, empty. 16. **audio-cable-set**: A neatly coiled braided audio cable with gold-plated plugs.

Scenes

- **scene-hero-wide**: Walnut bookshelf speakers and a turntable on a low wooden cabinet in a warm living room at dusk, a lamp glowing, space for text on the left.
- **scene-hero-tall**: Cream headphones resting on a charcoal armchair arm with warm side light, space for text at the top.
- **scene-tile-1**: A portable speaker on a stone garden table at sunset.
- **scene-tile-2**: Studio headphones hanging on an aluminium stand on a dark desk.
- **scene-tile-3**: A soundbar under a blank wall-mounted TV with its screen off in a calm living room.
- **scene-tile-4**: A desk microphone on a walnut desk with soft window light.
- **scene-banner**: A long record shelf of blank-spined records with a turntable at the end, warm light.
- **scene-story**: A listening room with two speakers on stands, an armchair and acoustic wood panels.

---

### small-appliances, template shasha — Done

**Save to: `.editions-inbox/01-wave-1/small-appliances/`**

**Done, received 2026-11-15:** all 16 products, the 8 scenes and the 9-image premium kit are in the folder. Nothing to make; the list stays so the files can be matched.

Palette for scenes: _white, pale sage, warm oak, brushed steel._ Add: _"Appliances: unbranded, no logos, no display digits or button labels, cables tidy."_

Kitchen

1. **steel-electric-kettle**: A brushed steel electric kettle on its base.
2. **white-air-fryer**: A white rounded air fryer, basket closed.
3. **sage-stand-blender**: A sage green countertop blender with a glass jar.
4. **cream-toaster**: A cream two-slice toaster.

Coffee 5. **steel-espresso-machine**: A compact brushed steel espresso machine. 6. **black-drip-coffee-maker**: A black drip coffee maker with a glass carafe. 7. **white-milk-frother**: A white electric milk frother jug. 8. **steel-coffee-grinder**: A brushed steel electric coffee grinder.

Home care 9. **white-steam-iron**: A white and grey steam iron, standing on its heel. 10. **grey-garment-steamer**: A grey handheld garment steamer. 11. **white-stick-vacuum**: A white cordless stick vacuum, standing upright. 12. **round-robot-vacuum**: A round grey robot vacuum, top three-quarter view.

Personal care 13. **pink-hair-dryer**: A blush pink hair dryer. 14. **black-hair-straightener**: A black hair straightener, closed. 15. **grey-beard-trimmer**: A grey beard trimmer with a comb attachment. 16. **white-electric-toothbrush**: A white electric toothbrush on its charging stand.

Scenes

- **scene-hero-wide**: A bright kitchen counter in pale sage and oak with a steel kettle, a toaster and a bowl of lemons, morning sun, space for text on the right.
- **scene-hero-tall**: An espresso machine on an oak shelf with two small cups, soft steam, space for text at the top.
- **scene-tile-1**: An air fryer and a blender on a white counter with herbs in a jar.
- **scene-tile-2**: A drip coffee maker beside coffee beans in a glass jar, warm light.
- **scene-tile-3**: A stick vacuum leaning against a white wall in a hallway with oak floors.
- **scene-tile-4**: A hair dryer and a straightener on a marble bathroom shelf with a folded towel.
- **scene-banner**: A long kitchen counter with appliances spaced out, clean and wide.
- **scene-story**: A tidy small shop with appliances on white shelves, no signs or labels.

---

## Wave 1: optional niches

These templates already serve their niche with their own content, so a pack only makes them richer. Essential sets below if you make one.

### modest-wear, template sitara — Not started

**Save to: `.editions-inbox/01-wave-1/modest-wear/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Optional: Sitara already serves this niche with its own photos. A pack makes it richer; it doesn't block anything.

Palette for scenes: _soft sand, dusty rose, warm white, a touch of olive._ Clothing line applies. Add: _"Modest wear: long, loose cuts, nothing tight or short. Abayas and dresses shown full length on a flat-lay."_

Abayas

1. **black-classic-abaya**: A plain black crepe abaya with wide sleeves, full length, flat-lay.
2. **beige-open-abaya**: A beige open-front linen abaya with a matching belt, full length, flat-lay.
3. **navy-embroidered-abaya**: A navy abaya with fine tone-on-tone embroidery on the cuffs, full length, flat-lay.

Hijabs & scarves 5. **folded-chiffon-hijab-set**: Three chiffon hijabs folded in a neat stack, in beige, dusty rose and white. 6. **black-jersey-hijab**: A black jersey hijab, folded neatly in a square. 7. **olive-modal-scarf**: An olive green modal scarf, loosely folded.

Prayer & home sets 9. **white-prayer-isdal**: A white one-piece prayer isdal with a hood, flat-lay. 10. **grey-prayer-dress-set**: A soft grey two-piece prayer set, top and skirt, flat-lay. 11. **cotton-galabeya**: A long light-blue cotton galabeya with a simple neckline, flat-lay.

Dresses & sets 13. **long-pleated-skirt**: A long camel pleated maxi skirt, flat-lay. 14. **maxi-shirt-dress**: A long sage green shirt dress with long sleeves and a tie belt, flat-lay. 15. **wide-trousers-tunic-set**: A matching cream tunic and wide-leg trousers set, flat-lay side by side.

Scenes

- **scene-hero-wide**: Three abayas in sand, rose and black hanging on a pale wooden rail against a warm plaster wall, morning window light, space for text on the left.
- **scene-hero-tall**: One dusty rose abaya hanging on a wooden hanger against a plaster wall with soft arched-window shadow, space for text at the top.
- **scene-tile-1**: A black abaya draped over a cream armchair in a bright room.
- **scene-tile-2**: Folded hijabs in neutral colours stacked on a linen-covered table beside a small dried-flower vase.
- **scene-tile-3**: A white prayer isdal folded on a prayer rug with a geometric pattern, soft side light.
- **scene-tile-4**: A sage shirt dress laid on an unmade linen bed in morning light.
- **scene-banner**: A long linen tablecloth with folded scarves in a gradient from sand to rose, seen from above.
- **scene-story**: A tailor's table with fabric swatches, a measuring tape and scissors on cream linen.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **rose-kimono-abaya**: A dusty rose kimono-style abaya, full length, flat-lay.
5. **printed-silk-scarf**: A square silk scarf with a soft abstract floral print (no letters), folded into a triangle.
6. **satin-kaftan**: A long emerald satin kaftan with gold piping, flat-lay.
7. **long-cardigan**: A long oatmeal knit cardigan, flat-lay.

---

### silver-jewelry, template fadda — Not started

**Save to: `.editions-inbox/01-wave-1/silver-jewelry/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Optional: Fadda already serves this niche (accessories is switched). A pack makes it richer; it doesn't block anything.

Palette for scenes: _cool white, pale grey stone, soft blue-grey, black velvet accents._ Add: _"Jewelry: sterling silver, shown on the white background from slightly above, small and centred with lots of white space, no gemstones unless asked."_

Rings

1. **plain-silver-band**: A plain polished sterling silver band ring.
2. **twisted-silver-ring**: A twisted rope sterling silver ring.
3. **silver-signet-ring**: A sterling silver signet ring with a blank flat oval top.

Necklaces 5. **silver-snake-chain**: A fine sterling silver snake chain necklace laid in a soft curve. 6. **silver-coin-pendant**: A silver necklace with a small round hammered coin pendant (no engraving). 7. **silver-bar-necklace**: A silver necklace with a slim horizontal bar pendant, blank.

Earrings 9. **small-silver-hoops**: A pair of small polished silver hoop earrings. 10. **silver-stud-earrings**: A pair of small silver ball stud earrings. 11. **silver-drop-earrings**: A pair of silver teardrop drop earrings.

Bracelets 13. **silver-chain-bracelet**: A silver curb chain bracelet laid in a loop. 14. **silver-bangle**: A plain open silver bangle. 15. **silver-beaded-bracelet**: A bracelet of small round silver beads on a fine chain.

Scenes

- **scene-hero-wide**: A few silver rings and a chain on a pale grey stone slab, cool window light and a soft shadow, space for text on the right.
- **scene-hero-tall**: A silver chain hanging from a small piece of driftwood against a pale blue-grey wall, space for text at the top.
- **scene-tile-1**: Silver rings standing on a smooth river pebble on grey linen.
- **scene-tile-2**: A silver necklace in a shallow white ceramic dish.
- **scene-tile-3**: Silver earrings on a small square of black velvet on white marble.
- **scene-tile-4**: Silver bracelets around a stack of two linen-bound books with blank covers.
- **scene-banner**: A long grey stone ledge with silver pieces spaced along it, side light.
- **scene-story**: A silversmith's bench with a small anvil, files, a ring mandrel and silver wire, no hands.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **stacking-rings-set**: Three thin stacking silver rings standing together.
5. **silver-pearl-drop-necklace**: A silver chain with a single small white pearl drop.
6. **silver-ear-cuff**: A single silver ear cuff with a twisted texture.
7. **silver-cuff-bracelet**: A wide hammered silver cuff bracelet.

---

### wearables, template saa — Not started

**Save to: `.editions-inbox/01-wave-1/wearables/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Optional: Saa already serves this niche. A pack makes it richer; it doesn't block anything.

Palette for scenes: _graphite, cool white, pale lilac, a hint of sport orange._ Add: _"Smartwatches and bands: unbranded, screens off (black), shown upright, strap closed in a loop, no logos."_

Smartwatches

1. **graphite-square-smartwatch**: A graphite square smartwatch with a graphite sport band.
2. **silver-round-smartwatch**: A silver round smartwatch with a white sport band.
3. **lilac-smartwatch**: A lilac square smartwatch with a matching band.

Fitness bands & rings 5. **black-fitness-band**: A slim black fitness band. 6. **mint-fitness-band**: A slim mint fitness band. 7. **titanium-smart-ring**: A brushed titanium smart ring.

Straps 9. **milanese-loop-strap**: A silver mesh watch strap laid in a loop. 10. **leather-watch-strap**: A tan leather smartwatch strap laid flat. 11. **nylon-sport-loop**: A woven orange and grey nylon sport loop strap.

Chargers & care 13. **magnetic-watch-charger**: A white magnetic smartwatch charging puck with a coiled cable. 14. **watch-charging-stand**: A small aluminium smartwatch charging stand, empty. 15. **watch-screen-protector**: Two clear smartwatch screen protector covers.

Scenes

- **scene-hero-wide**: A graphite smartwatch on a dark stone ledge at dawn with a running track softly blurred behind, space for text on the left.
- **scene-hero-tall**: A smartwatch on a folded grey towel with a water bottle, cool light, space for text at the top.
- **scene-tile-1**: Three smartwatches on a light concrete block, side light.
- **scene-tile-2**: Fitness bands and a smart ring on a yoga mat, from above.
- **scene-tile-3**: Watch straps fanned out on cream linen.
- **scene-tile-4**: A smartwatch on its charging stand on a bedside table at night with a warm lamp.
- **scene-banner**: A long gym bench with a towel, a bottle and a smartwatch, wide and quiet.
- **scene-story**: A clean workbench with watch straps, spring-bar tools and small parts trays.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **rugged-outdoor-smartwatch**: A rugged black outdoor smartwatch with an orange band and a raised bezel.
5. **kids-gps-watch**: A chunky pastel blue kids' smartwatch.
6. **link-bracelet-strap**: A black steel link bracelet strap.
7. **watch-travel-case**: A grey zip watch travel case, closed.

---

## Live templates: replace the Pexels photos

The 21 live niche templates (and Fadda for silver jewelry) still show Pexels photos for their heroes, tiles, banners, stories and their own extra slots. Each line below replaces one of them, slot by slot, as each template draws it (checked in its code, 2026-11-12): the ratio to generate, what must stay in frame when the template crops it, and what the photo shows now (and what is wrong with it). Scene chats use the scene master prompt (give the niche's palette once); product angles use the packshot master prompt (plus the clothing line for clothes).

Save into `.editions-inbox/00-live-templates/<niche>/`: scenes as `scene-<slot>.png`, angles as `<slug>-2.png`. A line marked _(not drawn by …)_ is a pack photo no live template shows today: it now sits under the template's "Later (optional)" line, with the product angles. Fadda's 8 products are Pexels photos too, so its packshots are required, not optional. When a new photo shows a different subject, I update its alt text when I swap it in.

**Still worst today (2026-11-15), make these first:** gold-jewelry's chains tile (a bust), belts-wallets' card-holder tile (leather rolls), Fadda's eight Pexels product photos. The rest of the old worst list (sportswear's tiles, lingerie's pajama tile, slippers' hero and home-slippers tile, men's shoes' about photo, t-shirts' story and gallery, Fadda's hero and Rings and Stacks tiles, pc-gaming's hero, watches' women's and smart tiles) has arrived.

### dresses — Hareer (`fashion-luxe`), live — Done

**Save to: `.editions-inbox/00-live-templates/dresses/`**

**Status: Done; in the template 2026-11-15 except `scene-tile-1`, to make again (a dark band came baked into its foot: keep the foot plain, the template adds its own fade).** All 8 photos this template draws are in the folder (received 2026-11-15), plus the 9-image premium kit. Nothing essential left.

**Already in this folder (done, do not make again):** 12 product packshots. Only make the images listed below.

Palette for scenes: _ivory white, soft taupe, warm stone grey, jet black (blush and sage as dress colours only)._

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- ✓ **scene-hero-wide** (16:9, full-bleed under a 28% dim with the headline centred: keep the middle calm, dresses at both sides; phones crop the centre): A bright boutique fitting corner, a pale oak rail of dresses on the left (sage wrap, navy shirt dress, black satin, ivory linen, mocha pleated), a cream linen curtain and a tall plant on the right, a plain warm-white wall in the middle, soft window light, no mirror. _Now: Pexels 3965551, a boutique fitting corner with a rail, plants and cream curtains._
- ✓ **scene-tile-1** (3:4, category: Casual dresses; the name sits on a dark fade at the foot, keep the bottom fifth simple): A sage green wrap midi dress and a navy belted shirt dress on wooden hangers on a pale oak rail against a warm-white wall, morning light. _Now: Pexels 8030176, a mixed rail of white, black and rust dresses and coats: reads as a general rail, not casual dresses._
- ✓ **scene-tile-2** (3:4, category: Evening dresses): A burgundy velvet evening dress on a padded ivory hanger from a picture rail, its hem falling to a pale stone floor, side light on the velvet. _Now: Pexels 15893780, blush tulle and gold sequin gowns on white hangers: reads bridal._
- ✓ **scene-tile-3** (3:4, category: Summer dresses): A yellow floral sundress on a wooden hanger on a whitewashed wall peg beside a straw hat, a soft palm-leaf shadow. _Now: Pexels 17151139, a yellow cotton dress on a hook beside a straw hat (good subject; regenerate so the set matches)._
- ✓ **scene-tile-4** (3:4, category: Modest maxi dresses): A long dusty rose crepe maxi dress with long sleeves on a wooden hanger against a cream fitting-room door, the whole length to the hem in view. _Now: Pexels 10689510, a mocha tiered midi on a fitting-room door with other clothes and a gold mirror around it: busy, and not a maxi._
- ✓ **scene-banner** (generate 4:3: drawn as one half of a two-tone block, 3:4 on tablets, so keep the subject centred): Blush satin and ivory silk crepe in soft folds on a stone-grey surface, a thin taupe ribbon across them, low raking window light. _Now: Pexels 8793891, blush satin folds._
- ✓ **scene-story** (4:5, the about page beside "Few styles, well chosen"): A coral and a yellow summer dress on wooden hangers on a whitewashed wall hook, a woven basket on the floor below, warm afternoon light. _Now: Pexels 9788969, two summer dresses on hangers._
- ✓ **scene-look** (3:4, shop the look; the three dots point at the store's three newest dresses, at x/y % of the photo: yellow sundress 20/44, sky blue striped dress 45/52, white linen tiered dress 68/54): Three summer dresses on wooden hangers hanging from a pergola beam on a sunny terrace, left to right a yellow floral sundress (its body about 20% across, 44% down), a sky blue striped dress (about 45% across, 52% down) and a white linen tiered dress (about 68% across, 54% down), a whitewashed wall and a soft bougainvillea shadow behind. _Now: Pexels 8916600, three summer dresses on hangers on a terrace, yellow, light blue and white._

**Later (optional):** one more angle per product.

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **yellow-floral-sundress-2**: Yellow Floral Sundress — the back, as the same flat-lay.
2. **sky-blue-striped-dress-2**: Sky Blue Striped Dress — the back.
3. **white-linen-tiered-dress-2**: White Linen Tiered Dress — a close detail of the linen tiers and seams.
4. **sage-green-wrap-midi-dress-2**: Sage Green Wrap Midi Dress — the side, showing the wrap and tie.
5. **navy-belted-shirt-dress-2**: Navy Belted Shirt Dress — the back.
6. **beige-knit-midi-dress-2**: Beige Ribbed Knit Midi Dress — a close detail of the rib knit.
7. **terracotta-tshirt-dress-2**: Terracotta Cotton T-Shirt Dress — the back.
8. **burgundy-velvet-evening-dress-2**: Burgundy Velvet Evening Dress — the back.
9. **black-satin-slip-dress-2**: Black Satin Slip Evening Dress — the back, showing the straps.
10. **emerald-one-shoulder-gown-2**: Emerald Satin One-Shoulder Gown — the back.
11. **champagne-sequin-evening-dress-2**: Champagne Sequin Evening Dress — a close detail of the sequins.
12. **coral-off-shoulder-summer-dress-2**: Coral Off-Shoulder Summer Dress — the back.
13. **dusty-rose-maxi-dress-2**: Dusty Rose Crepe Maxi Dress — the back.
14. **olive-maxi-shirt-dress-2**: Olive Maxi Shirt Dress — a close detail of the collar and buttons.
15. **black-floral-chiffon-maxi-dress-2**: Black Floral Chiffon Maxi Dress — the back.
16. **mocha-pleated-maxi-dress-2**: Mocha Satin Pleated Maxi Dress — a close detail of the pleats.

---

### lingerie-sleepwear — Vella (`vella`), live — Done

**Save to: `.editions-inbox/00-live-templates/lingerie-sleepwear/`**

**Status: Done, in the template 2026-11-15.** All 7 photos this template draws are in the folder (received 2026-11-15), plus the 9-image premium kit. Nothing essential left.

**Already in this folder (done, do not make again):** 16 product packshots. Only make the images listed below.

Palette for scenes: _white, pale zinc grey, soft charcoal, one small signal-red accent (an object, never a garment)._ Add: _"Sleepwear: modest, nothing revealing; garments folded, hung or laid on furniture."_

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- ✓ **scene-hero-wide** (16:9, full-bleed under a 30% dim with the headline centred: keep the middle calm; phones crop the centre): A made bed in white and pale grey linen seen from the side, an ivory satin pajama set folded on the pillow on the left, a white waffle robe over the footboard on the right, a small red ceramic cup on the bedside table, soft morning window light. _Now: Pexels 5629138, a rumpled blush duvet and a white pillow: no garment in view._
- ✓ **scene-tile-1** (3:4, category: Pajama sets; the name sits under the photo): A navy cotton pajama set with white piping folded neatly on a white bed, the top laid over the trousers, seen from slightly above. _Now: Pexels 7445030, a plush sleep mask on pale blue bedding: no pajamas at all._
- ✓ **scene-tile-2** (3:4, category: Nightgowns): A long white cotton puff-sleeve nightgown on a wooden hanger on a white wardrobe door, full length in view, soft rainy-window light. _Now: Pexels 3932950, a long white embroidered dress on a hanger by a rainy window (good subject)._
- ✓ **scene-tile-3** (3:4, category: Robes): A white waffle robe and a grey hooded fleece robe on two wall hooks in a white dressing room, a folded towel on a stool below. _Now: Pexels 31145149, two white waffle robes on wall hooks._
- ✓ **scene-tile-4** (3:4, category: Loungewear): An oatmeal knit lounge set folded on a pale grey armchair with a knitted throw, a black jersey set folded beside it on the armrest. _Now: Pexels 18797320, taupe tops on a wooden rail beside baskets and a plant: reads as a shop rail, not loungewear._
- ✓ **scene-banner** (generate 1:1: drawn square beside the story text, 4:3 on phones, so keep the stack centred): Folded lounge sets stacked on the arm of a cream sofa, oatmeal knit, black jersey and lilac fleece, a mug on a side table, soft window light. _Now: Pexels 7691347, folded knits on a cream sofa._
- ✓ **scene-story** (4:5, the about page): A calm white bedroom corner, two robes on a wall rail, a green armchair with a folded pajama set on the seat, linen curtains, no books. _Now: Pexels 20065482, a white bedroom with two robes, a green armchair and a closed book._

**Later (optional):** one more angle per product.

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **ivory-satin-pajama-set-2**: Ivory Satin Long-Sleeve Pajama Set — the top's back, laid flat.
2. **navy-cotton-pajama-set-2**: Navy Cotton Long-Sleeve Pajama Set — a close detail of the collar and piping.
3. **pink-striped-pajama-set-2**: Pink Striped Cotton Short Pajama Set — the back, laid flat.
4. **sage-modal-pajama-set-2**: Sage Modal Pajama Set — a close detail of the modal fabric and buttons.
5. **champagne-satin-nightgown-2**: Champagne Satin Long Nightgown — the back, laid flat.
6. **white-cotton-nightgown-2**: White Cotton Puff-Sleeve Nightgown — a close detail of the puff sleeve.
7. **dusty-rose-nightgown-2**: Dusty Rose Cotton Nightgown — the back, laid flat.
8. **navy-printed-nightgown-2**: Navy Dotted Cotton Long-Sleeve Nightgown — a close detail of the dotted cotton.
9. **white-waffle-robe-2**: White Waffle Cotton Robe — the back, laid flat.
10. **blush-satin-robe-2**: Blush Satin Belted Robe — folded neatly with the belt on top.
11. **grey-fleece-robe-2**: Grey Hooded Fleece Robe — the back, showing the hood.
12. **beige-linen-robe-2**: Beige Linen Long Robe — a close detail of the linen and the belt loop.
13. **oatmeal-knit-lounge-set-2**: Oatmeal Knit Lounge Set — folded as a neat stack.
14. **black-jersey-lounge-set-2**: Black Jersey Lounge Set — folded as a neat stack.
15. **lilac-fleece-lounge-set-2**: Lilac Hooded Fleece Lounge Set — the hoodie's back, laid flat.
16. **cream-cotton-lounge-dress-2**: Cream Cotton Long-Sleeve Lounge Dress — the back, laid flat.

---

### tshirts — Streetwear (`streetwear`), live — Done

**Save to: `.editions-inbox/00-live-templates/tshirts/`**

**Status: Done, in the template 2026-11-15.** All 12 photos this template draws are in the folder (received 2026-11-15), plus the 9-image premium kit. Nothing essential left.

**Already in this folder (done, do not make again):** 12 product packshots. Only make the images listed below.

Palette for scenes: _white, raw concrete grey, acid lime, pure black._

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- ✓ **scene-hero-wide** (16:9 poster photo, all copy sits on the black band under it, a round sticker overlaps the photo's top edge: keep the top strip plain; 4:3 on phones, so keep the tees in the middle): A black steel rail against a raw concrete wall holding a row of crisp tees on black hangers, white, black, grey melange, sand, olive and one acid-lime tee in the middle, hard afternoon light and a long shadow. _Now: Pexels 40450765, tees in many colours on a rail._
- ✓ **scene-tile-1** (generate 4:3: wide cards, square on phones, so centre the subject; category: Basics): Three folded basic tees stacked, white, black and grey melange, on a bare concrete bench. _Now: Pexels 7319172, a white tee on a hanger in a shop._
- ✓ **scene-tile-2** (4:3, category: Oversized): A washed black oversized tee laid loose and flat on concrete, sleeves dropped wide, a stripe of sun across it. _Now: Pexels 37704842, a loose cream tee in sunlight (tiny neck label and hem tag)._
- ✓ **scene-tile-3** (4:3, category: Stripes & prints): A navy and white striped tee and a blue tie-dye tee folded side by side on pale concrete, seen from above. _Now: Pexels 7640756, a close-up of a striped weave: fabric, not a tee._
- ✓ **scene-tile-4** (4:3, category: Polos): Three piqué polos with tipped collars on black hangers, burgundy, white and forest green, against a grey concrete wall. _Now: Pexels 28460164, a pile of tipped polo collars._
- ✓ **scene-banner** (16:9 band, a paper title plate covers its bottom start corner, which flips with the language: keep the bottom third quiet; 4:3 on phones): A long tight row of white tees on black hangers on a black rail, receding into the frame, concrete wall, one acid-lime painted band low on the wall. _Now: Pexels 2112648, white tees on black hangers._
- ✓ **scene-story** (4:5, the about page's store photo): A small streetwear shop corner, folded tees stacked on a raw plywood table, a black rail of tees behind, concrete floor, one acid-lime stool. _Now: Pexels 9702241, a cotton branch on white: no shop and no tee._
- ✓ **scene-lookbook-1** (1:1, the large bento photo): A black tee and an acid-lime tee hanging side by side on a black rail, close on the necklines, concrete behind. _Now: Pexels 8146450, a yellow and a red tee on a rail: off the palette, a small label inside the red neck._
- ✓ **scene-lookbook-2** (1:1): A white basic tee laid perfectly flat on pale grey concrete, from straight above. _Now: Pexels 12039633, a white tee flat on pale grey (reads as a mock-up)._
- ✓ **scene-lookbook-3** (1:1): A close row of black tee sleeves on hangers with one acid-lime sleeve breaking the row. _Now: Pexels 9940948, a row of red tee sleeves: red is off the palette._
- ✓ **scene-lookbook-4** (1:1): Raw cotton bolls on a concrete ledge beside a folded white tee. _Now: Pexels 13924869, a close-up of raw cotton fibre._
- ✓ **scene-lookbook-5** (1:1): A rolled grey melange tee and a rolled black tee in a black wire basket on concrete, from above. _Now: Pexels 4440651, a steam iron on marble beside a grey tee: an appliance with a brand-like badge._

**Later (optional):** one more angle per product.

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **burgundy-tipped-polo-2**: Burgundy Tipped Polo — a close detail of the tipped collar and placket.
2. **white-pique-polo-2**: White Pique Polo — the back, laid flat.
3. **navy-pique-polo-2**: Navy Pique Polo — a close detail of the piqué knit.
4. **navy-white-striped-tshirt-2**: Navy and White Striped Tee — the back, laid flat.
5. **washed-black-oversized-tshirt-2**: Washed Black Oversized Tee — folded neatly.
6. **white-basic-cotton-tshirt-2**: White Basic Cotton Tee — a close detail of the neck rib.
7. **blue-tie-dye-tshirt-2**: Blue Tie-Dye Tee — the back, laid flat.
8. **sand-beige-oversized-tshirt-2**: Sand Beige Oversized Tee — the back, laid flat.
9. **black-basic-cotton-tshirt-2**: Black Basic Cotton Tee — folded neatly.
10. **forest-green-pique-polo-2**: Forest Green Pique Polo — the back, laid flat.
11. **black-chest-stripe-tshirt-2**: Black Tee with a White Chest Stripe — the back, laid flat.
12. **brown-oversized-tshirt-2**: Chocolate Brown Oversized Tee — folded neatly.
13. **dusty-blue-basic-tshirt-2**: Dusty Blue Basic Cotton Tee — folded neatly.
14. **green-white-colour-block-tshirt-2**: Green and White Colour-Block Tee — the back, laid flat.
15. **olive-oversized-tshirt-2**: Olive Oversized Tee — the back, laid flat.
16. **grey-melange-basic-tshirt-2**: Grey Melange Basic Tee — a close detail of the melange cotton.

---

### menswear — Zay (`zay`), live — Done

**Save to: `.editions-inbox/00-live-templates/menswear/`**

**Status: Done, in the template 2026-11-15.** All 8 photos this template draws are in the folder (received 2026-11-15), plus the 9-image premium kit. Nothing essential left.

**Already in this folder (done, do not make again):** 16 product packshots. Only make the images listed below.

Palette for scenes: _cool pale grey, light steel grey, periwinkle, deep navy._

Zay draws only the hero collage, the small category thumbs and the about photo. The pack's `hero`, `banner` and `look` are shown only by its second look (fashion-luxe), so they are not listed here.

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- ✓ **scene-hero-piece-1** (4:5, the collage's large photo, caption "The full outfit"): A full smart-casual outfit laid flat on pale grey linen from straight above, a navy bomber jacket, a white Oxford shirt, a folded grey crew sweater, stone chinos and brown penny loafers. _Now: Pexels 36910113, a checked blazer, chambray shirt, rust trousers, a tie and loafers: the rust and check fight the navy and grey palette, and the shop sells no ties._
- ✓ **scene-hero-piece-2** (1:1, caption "Shirts"): A folded light blue linen shirt lying on a folded white Oxford shirt, collars and buttons crisp, on pale grey. _Now: Pexels 6276002, a navy shirt collar and buttons._
- ✓ **scene-hero-piece-3** (4:3, caption "Knitwear"): A stack of folded knits, grey crew neck, beige quarter-zip and olive knit polo, on a pale steel-grey shelf, soft side light. _Now: Pexels 3633039, a navy knit texture close-up: fabric only._
- ✓ **scene-tile-1** (1:1, category: Shirts; a small round-cropped thumb, hidden on phones: one centred piece, tight framing): A white Oxford shirt folded with the collar up, centred on pale grey. _Now: Pexels 35150391, a light blue placket over a grey pinstripe._
- ✓ **scene-tile-2** (1:1, category: Polos & knitwear): A folded navy piqué polo resting on a folded grey sweater, centred on pale grey. _Now: Pexels 13889763, a stack of cream, beige and brown knits._
- ✓ **scene-tile-3** (1:1, category: Trousers): Stone chinos folded in thirds, waistband up, centred on pale grey. _Now: Pexels 6045283, trousers hanging close together._
- ✓ **scene-tile-4** (1:1, category: Jackets): A navy bomber jacket folded with its collar forward, centred on pale grey. _Now: Pexels 615003, brown and navy jackets on a rail._
- ✓ **scene-story** (4:5, the about page): A navy steel rail of shirts, knits and jackets in white, grey, navy and olive, a pair of brown loafers on the floor below, pale grey wall, window light. _Now: Pexels 7794265, the neck of a grey crew knit._

**Later (optional):** one more angle per product.

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **grey-crew-sweater-2**: Grey Crew-Neck Sweater — folded neatly.
2. **olive-field-jacket-2**: Olive Field Jacket — the back, laid flat.
3. **navy-bomber-jacket-2**: Navy Bomber Jacket — the back, laid flat.
4. **white-oxford-shirt-2**: White Oxford Shirt — a close detail of the collar and buttons.
5. **stone-chino-trousers-2**: Stone Chino Trousers — the back, laid flat.
6. **navy-pique-polo-2**: Navy Piqué Polo — folded neatly.
7. **light-blue-linen-shirt-2**: Light Blue Linen Shirt — folded neatly.
8. **charcoal-tailored-trousers-2**: Charcoal Tailored Trousers — a close detail of the waistband and crease.
9. **tan-suede-jacket-2**: Tan Faux Suede Jacket — the back, laid flat.
10. **olive-knit-polo-2**: Olive Knit Polo — a close detail of the knit collar.
11. **navy-striped-shirt-2**: Navy Striped Shirt — folded neatly.
12. **navy-drawstring-trousers-2**: Navy Drawstring Trousers — a close detail of the drawstring waist.
13. **black-leather-jacket-2**: Black Leather Jacket — the back, laid flat.
14. **beige-quarter-zip-sweater-2**: Beige Quarter-Zip Sweater — a close detail of the zip collar.
15. **black-overshirt-2**: Black Overshirt — the back, laid flat.
16. **black-cargo-trousers-2**: Black Cargo Trousers — the side, showing the cargo pocket.

---

### pants-jeans — Alwan (`fashion-bold`), live — Done

**Save to: `.editions-inbox/00-live-templates/pants-jeans/`**

**Status: Done, in the template 2026-11-15.** All 11 photos this template draws are in the folder (received 2026-11-15), plus the 9-image premium kit. Nothing essential left.

**Already in this folder (done, do not make again):** 12 product packshots. Only make the images listed below.

Palette for scenes: _white, pale chambray blue, deep indigo, top-stitch gold._

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- ✓ **scene-hero-wide** (16:9, slide 1 of the carousel: copy sits on a dark fade along the bottom, so keep the lower third quiet and the jeans in the upper two thirds): Rolled jeans in every wash, from bleached light to raw indigo, lined up in a neat row on a pale chambray surface, seen from slightly above, gold top-stitching showing on the cuffs. _Now: Pexels 19824259, rolled jeans._
- ✓ **scene-slide-2** (16:9, slide 2 "best sellers", same bottom fade): Jeans hanging from wooden hangers on a white wall rail, dark indigo on one end to light wash on the other, waistbands at the top. _Now: Pexels 16390580, jeans on wooden hangers, dark to light._
- ✓ **scene-banner** (16:9, used as slide 3 "tell us your length, we hem", same bottom fade): Indigo denim folded in heavy layers on chambray, a raw hem beside a neat gold-stitched hem, plain steel tailor's scissors closed beside them. _Now: Pexels 10133275, indigo denim folded._
- ✓ **scene-tile-1** (3:4, category: Jeans; name under the photo): A tall stack of folded jeans, light to dark wash, on a white table, the side seams and gold stitching facing the camera. _Now: Pexels 6764122, a close stack of folded jeans._
- ✓ **scene-tile-2** (3:4, category: Wide-leg trousers): One pair of beige linen wide-leg trousers hanging full length from a wooden hanger against a white wall, the legs falling straight. _Now: Pexels 31842963, many coloured trousers on white hangers with a drawstring pair in front: the busiest of the four tiles._
- ✓ **scene-tile-3** (3:4, category: Chinos & tailored): Beige chinos and navy tailored trousers folded over a wooden valet bar, a brown leather belt coiled below, chambray wall. _Now: Pexels 33633245, taupe trousers, a knit, a belt and boots laid out on navy._
- ✓ **scene-tile-4** (3:4, category: Joggers & sweatpants): Grey melange and black joggers folded with the cuffs forward on a white bench, soft cotton texture. _Now: Pexels 10348923, soft cotton and knit folded in earth tones._
- ✓ **scene-story** (3:4, set into the indigo panel, 4:3 on phones; also the about page, so keep the subject centred): Folded jeans stacked on a white table under a window, one pair opened across the top to show the gold top-stitched pocket seams, no patches or rivet marks. _Now: Pexels 4546763, folded jeans on white._
- ✓ **scene-fit-1** (1:1, step "measure a pair you love"): Mid blue jeans laid flat on pale chambray, a coiled cloth tape measure beside them with its blank back facing up so no markings show. _Now: Pexels 10895045, a tape measure on blue with its printed numbers in view._
- ✓ **scene-fit-2** (1:1, step "pick the cut and wash"): Five folded denim strips fanned out like a swatch book, bleached light to charcoal, on white. _Now: Pexels 30828508, denim bands, light to charcoal._
- ✓ **scene-fit-3** (1:1, step "we hem to your length"): A close-up of a fresh jeans hem with gold top-stitching, a gold thread spool and a pin cushion beside it on indigo denim. _Now: Pexels 4109765, an indigo hem with gold top-stitching._

**Later (optional):** one more angle per product.

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **light-wash-mom-jeans-2**: Light Wash Mom Jeans — the back, laid flat, showing the pockets.
2. **blue-wide-leg-jeans-2**: Blue Wide-Leg Jeans — the back, laid flat.
3. **mid-blue-straight-jeans-2**: Mid Blue Straight Jeans — folded neatly, the waistband on top.
4. **beige-chino-trousers-2**: Beige Chino Trousers — the back, laid flat.
5. **grey-melange-joggers-2**: Grey Melange Joggers — a close detail of the cuff and drawstring.
6. **beige-linen-wide-leg-trousers-2**: Beige Linen Wide-Leg Trousers — a close detail of the linen and waistband.
7. **black-slim-jeans-2**: Black Slim Jeans — the back, laid flat.
8. **navy-tailored-trousers-2**: Navy Tailored Trousers — folded over in half, showing the crease.
9. **black-tapered-joggers-2**: Black Tapered Joggers — the back, laid flat.
10. **black-wide-leg-trousers-2**: Black Wide-Leg Trousers — the back, laid flat.
11. **grey-straight-jeans-2**: Grey Straight Jeans — folded neatly, the waistband on top.
12. **olive-cargo-trousers-2**: Olive Cargo Trousers — the side, showing the cargo pocket.
13. **navy-side-stripe-joggers-2**: Navy Side-Stripe Joggers — the side, showing the stripe.
14. **terracotta-palazzo-trousers-2**: Terracotta Palazzo Trousers — a close detail of the belt.
15. **brown-corduroy-trousers-2**: Brown Corduroy Trousers — a close detail of the cord.
16. **beige-straight-sweatpants-2**: Beige Straight Sweatpants — the back, laid flat.

---

### sportswear — Madar (`sports-luxe`), live — Done

**Save to: `.editions-inbox/00-live-templates/sportswear/`**

**Status: Done, in the template 2026-11-15.** All 10 photos this template draws are in the folder (received 2026-11-15), plus the 9-image premium kit. Nothing essential left.

**Already in this folder (done, do not make again):** 16 product packshots. Only make the images listed below.

Palette for scenes: _white, ice blue, cobalt, graphite (steel blue as a soft extra)._ Add: _"Training wear: unbranded, no stripes, swooshes or logos, no gym machines or plates."_

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- ✓ **scene-hero-wide** (16:9, full-bleed, the headline and button sit on a dark fade at the bottom start, which flips with the language: keep the bottom third and both lower corners calm, the garments centred and high): Folded training pieces stacked crisp on a graphite bench, a slate quick-dry tee, cobalt leggings and a graphite zip jacket, close enough that the weave and mesh read, cool daylight. _Now: Pexels 1487809, a slate performance weave in folds: fabric only, no garment._
- ✓ **scene-tile-1** (3:4, category: Training tops): A black quick-dry training tee and a white mesh tank top folded side by side on a pale ice-blue bench, soft side light. _Now: Pexels 37496664, an open red locker with a key tag: no garment, red is off the palette._
- ✓ **scene-tile-2** (3:4, category: Leggings & joggers): Black high-waist leggings and grey training joggers folded with the waistbands forward on white. _Now: Pexels 36717697, a rolled mat, a dumbbell and a band: equipment, not garments._
- ✓ **scene-tile-3** (3:4, category: Shorts): Black running shorts, navy training shorts and olive cycling shorts folded in a column on ice blue, from above. _Now: Pexels 8454925, the curve of an orange running track: no garment._
- ✓ **scene-tile-4** (3:4, category: Jackets & hoodies): A graphite zip training jacket and a grey zip hoodie hanging from steel hooks on a clean white changing-room wall. _Now: Pexels 12255816, a wall of pale grey lockers: no garment._
- ✓ **scene-story** (1:1: cropped to a circle inside a steel ring on the home page, and used again on the about page, so the subject must sit in the centre): A pale wood changing-room bench with a folded cobalt training set and a plain steel water bottle in the middle, ice-blue tiled wall behind. _Now: Pexels 4162550, charcoal lockers and slatted benches: no garment._
- ✓ **scene-fabric-1** (1:1 macro, row "Quick-dry polyester"): Macro of pale grey perforated quick-dry polyester mesh in soft folds, cool side light. _Now: Pexels 10221743, pale perforated sports mesh._
- ✓ **scene-fabric-2** (1:1 macro, row "Nylon with elastane"): Macro of teal stretch nylon-elastane jersey with a gentle sheen, slightly stretched. _Now: Pexels 4863009, teal stretch jersey, crumpled._
- ✓ **scene-fabric-3** (1:1 macro, row "Cotton fleece"): Macro of heather grey cotton fleece on a folded edge, the soft brushed inside showing. _Now: Pexels 34860712, heather grey cotton jersey: jersey, not fleece._
- ✓ **scene-newsletter** (1:1: the sign-up card's start half, a 16:9 band on phones, so centre the subject): A cobalt technical knit training top folded flat on white, the ribbed collar and a zip pull in view, from above. _Now: Pexels 18372335, a cobalt technical knit, flat._

**Later (optional):** one more angle per product.

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **black-training-tshirt-2**: Black Quick-Dry Training Tee — the back, laid flat.
2. **black-high-waist-leggings-2**: Black High-Waist Leggings — a close detail of the high waistband.
3. **black-running-shorts-2**: Black Running Shorts with Liner — the back, laid flat.
4. **black-zip-training-jacket-2**: Black Zip Training Jacket — the back, laid flat.
5. **teal-sports-bra-2**: Teal Sports Bra — the back, laid flat.
6. **grey-training-joggers-2**: Grey Training Joggers — a close detail of the cuff.
7. **navy-training-shorts-2**: Navy Training Shorts — the back, laid flat.
8. **grey-zip-hoodie-2**: Grey Zip Hoodie — the back, showing the hood.
9. **white-mesh-tank-top-2**: White Mesh Tank Top — a close detail of the mesh.
10. **navy-seamless-leggings-2**: Navy Seamless Leggings — a close detail of the seamless knit.
11. **olive-cycling-shorts-2**: Olive Cycling Shorts — the back, laid flat.
12. **white-windbreaker-2**: White Windbreaker — folded neatly.
13. **grey-long-sleeve-training-top-2**: Grey Long-Sleeve Training Top — the back, laid flat.
14. **black-track-pants-2**: Black Track Pants — the side, laid flat.
15. **grey-sweat-shorts-2**: Grey Sweat Shorts — the back, laid flat.
16. **navy-quarter-zip-top-2**: Navy Quarter-Zip Top — a close detail of the zip collar.

---

### sneakers — Nabd (`sports-bold`), live — Done

**Save to: `.editions-inbox/00-live-templates/sneakers/`**

**Status: Done, in the template 2026-11-15.** All 7 photos this template draws are in the folder (received 2026-11-15), plus the 9-image premium kit. Nothing essential left.

**Already in this folder (done, do not make again):** 16 product packshots. Only make the images listed below.

Palette for scenes: _white, concrete grey, infrared red, navy ink (periwinkle as a small extra)._ Add: _"Sneakers: unbranded, no side stripes, swooshes, logos or sole lettering."_

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- ✓ **scene-hero-tall** (1:1: the hero bento's photo tile, 4:3 on tablets, so keep the pair centred with room on every side): A pair of white canvas low-top sneakers with white laces, three-quarter view, standing on stacked sheets of infrared red and concrete grey paper, hard sunlight and a crisp shadow. _Now: Pexels 4296075, white canvas low-tops on red, orange and green paper._
- ✓ **scene-tile-1** (1:1, category: Everyday white; cropped to a circle inside a ring: centre the pair with a small margin): A pair of white leather low-tops from above on pale concrete, toes pointing down, centred. _Now: Pexels 7193625, cream leather low-tops from above (served as a 4:3 crop from the top so the ring keeps the toes)._
- ✓ **scene-tile-2** (1:1, category: Running): A pair of grey knit runners side by side in profile on a concrete step, centred. _Now: Pexels 9207813, mint knit runners against a coral wall._
- ✓ **scene-tile-3** (1:1, category: High-tops): A pair of black canvas high-tops with white laces standing on a concrete ledge, centred. _Now: Pexels 29253011, black canvas mid-tops pegged on a clothesline._
- ✓ **scene-tile-4** (1:1, category: Slip-ons & canvas): A pair of navy canvas slip-ons on infrared red paper, from above, centred. _Now: Pexels 5488660, burgundy canvas low-tops on orange and blue paper._
- ✓ **scene-banner** (16:9 across the page, a white text card overlaps its bottom end corner, which flips with the language: keep both lower corners plain; 4:3 on phones): A sneaker shop wall, three rows of pale oak shelves with single sneakers in white, cream, olive, navy and grey evenly spaced, concrete wall, the bottom shelf empty. _Now: Pexels 13807630, white and olive pairs on oak shop shelves._
- ✓ **scene-story** (4:5, the about page): One white and navy chunky sneaker alone on a concrete plinth against an infrared red wall, large in the frame, hard side light. _Now: Pexels 11827147, one chunky sneaker on an orange shelf: the shoe fills about a tenth of the frame._

**Later (optional):** one more angle per product.

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **white-leather-low-top-2**: White Leather Low-Top — the sole, seen from below.
2. **black-mesh-runner-2**: Black Mesh Runner — the side profile of one shoe.
3. **black-canvas-high-top-2**: Black Canvas High-Top — the heel, from behind.
4. **navy-canvas-slip-on-2**: Navy Canvas Slip-On — the pair from straight above.
5. **white-chunky-sneaker-2**: White Chunky Sneaker — the side profile, showing the thick sole.
6. **grey-knit-runner-2**: Grey Knit Runner — a close detail of the knit upper.
7. **brown-leather-high-top-2**: Brown Leather High-Top — the heel, from behind.
8. **black-checker-slip-on-2**: Black and White Checkerboard Slip-On — the pair from straight above.
9. **white-green-heel-low-top-2**: White Leather Low-Top with a Green Heel — the heel, from behind.
10. **navy-orange-runner-2**: Navy and Orange Runner — the sole, seen from below.
11. **white-canvas-high-top-2**: White Canvas High-Top — the side profile of one shoe.
12. **beige-canvas-low-top-2**: Beige Canvas Low-Top — the pair from straight above.
13. **cream-suede-low-top-2**: Cream Suede Low-Top on a Gum Sole — the gum sole, seen from below.
14. **white-pink-runner-2**: White and Pink Runner — the side profile of one shoe.
15. **grey-suede-high-top-2**: Grey Suede High-Top — a close detail of the suede and laces.
16. **olive-canvas-low-top-2**: Olive Canvas Low-Top — the heel, from behind.

---

### womens-shoes — Kasr (`kasr`), live — Done

**Save to: `.editions-inbox/00-live-templates/womens-shoes/`**

**Status: Done, in the template 2026-11-15.** All 10 photos this template draws are in the folder (received 2026-11-15), plus the 9-image premium kit. Nothing essential left.

**Already in this folder (done, do not make again):** 16 product packshots. Only make the images listed below.

Palette for scenes: _white, porcelain grey, bordeaux, powder blue._ Add: _"Shoes: one pair or one shoe, the whole shoe in frame, no insole or sole lettering."_

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- ✓ **scene-hero-wide** (16:9 shelf photo, a label card covers the top start corner, which flips with the language: keep the top third plain wall and the pair on the lower middle): One pair of nude block-heel ankle-strap sandals on a white floating shelf against a porcelain-grey wall, the upper third empty wall, soft gallery light. _Now: Pexels 14928875, gold block-heel sandals on a white floating shelf._
- ✓ **scene-hero-side-1** (4:3 plinth tile "boots": the whole boot centred with room above the shaft): A black leather block-heel ankle boot on a white plinth against powder blue, the whole boot in frame with space above it. _Now: Pexels 27274309, a black ankle boot on a white plinth: the 4:3 crop trims the boot's top._
- ✓ **scene-hero-side-2** (4:3 plinth tile "heels": the whole shoe centred, toe included): A bordeaux suede kitten-heel slingback on a pale wooden block against porcelain grey, toe to heel in frame. _Now: Pexels 15792209, a coral strappy heel on a wooden block: the crop trims the toe, and coral is off the palette._
- ✓ **scene-tile-1** (3:4, category: Heels; drawn large at 4:3, so centre the pair): A pair of black patent pointed pumps on a white gallery plinth, powder-blue wall, sharp focus across both shoes. _Now: Pexels 13788573, blue suede heels on a cowhide bench: soft focus at the top._
- ✓ **scene-tile-2** (3:4, category: Flats & ballerinas; drawn as a small thumb, so one centred pair): Black bow ballerina flats side by side on a pale shelf, seen from slightly above. _Now: Pexels 37853534, tan cross-strap ballerinas on a shop shelf._
- ✓ **scene-tile-3** (3:4, category: Sandals; small thumb): Tan woven leather sandals on pale limestone in sunlight, centred. _Now: Pexels 38583189, tan sandals in white sand._
- ✓ **scene-tile-4** (3:4, category: Boots; small thumb): Camel suede ankle boots standing on a porcelain-grey step, centred. _Now: Pexels 5863649, rows of ankle boots on shop shelves: too busy for a small thumb._
- ✓ **scene-story** (16:9 wide rounded photo under the fit headline, 4:3 on phones): A long white gallery shelf against porcelain grey with four pairs spaced evenly, beige flats, bordeaux slingbacks, black pumps and camel ankle boots, soft light. _Now: Pexels 40773101, green polka-dot slingbacks on a boutique shelf: green is off the palette._
- ✓ **scene-about** (optional, 4:5: fills `photos.about`, which Kasr's about page reads before the story, so the about page gets an upright photo): An open powder-blue shoe box with plain white tissue and a pair of nude block heels inside, on a white table, no print on the box. _Now: the about page reuses the story photo, 40773101._
- ✓ **scene-banner** (generate 4:3: drawn 4:3 beside the sandals row and 3:4 on tablets and phones, headline on a dark fade at the foot: pair centred, bottom quiet): A pair of nude block-heel sandals on pale limestone steps in strong summer sun, a palm-frond shadow across the steps. _Now: Pexels 16217395, orange block-heel sandals on cracked concrete: orange is off the palette._

**Later (optional):** one more angle per product.

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **burgundy-kitten-heels-2**: Burgundy Suede Kitten-Heel Slingbacks — the heel and strap, from behind.
2. **beige-pointed-flats-2**: Beige Pointed Flats — the pair from straight above.
3. **black-pointed-pumps-2**: Black Patent Pointed Pumps — the side profile of one shoe.
4. **nude-block-heels-2**: Nude Block-Heel Ankle-Strap Sandals — the side profile of one shoe.
5. **gold-strappy-heels-2**: Gold Metallic Strappy Heels — a close detail of the straps.
6. **black-ballerina-flats-2**: Black Bow Ballerina Flats — a close detail of the bow.
7. **tan-leather-loafers-women-2**: Women's Tan Leather Loafers — the side profile of one shoe.
8. **silver-mary-janes-2**: Silver Metallic Mary Janes — the pair from straight above.
9. **white-flat-sandals-2**: White Two-Strap Flat Sandals — the pair from straight above.
10. **tan-woven-sandals-2**: Tan Woven Leather Sandals — a close detail of the weave.
11. **black-platform-sandals-2**: Black Platform Buckle Sandals — the side profile, showing the platform.
12. **beige-wedge-sandals-2**: Beige Canvas Jute Wedge Sandals — the side profile, showing the jute wedge.
13. **black-ankle-boots-2**: Black Leather Block-Heel Ankle Boots — the side profile of one boot.
14. **camel-suede-boots-2**: Camel Suede Ankle Boots — the heel, from behind.
15. **brown-knee-boots-2**: Brown Leather Knee Boots — the side profile of one boot.
16. **white-chelsea-boots-2**: White Leather Chelsea Boots — a close detail of the elastic side panel.

---

### mens-shoes — Ghorza (`ghorza`), live — Done

**Save to: `.editions-inbox/00-live-templates/mens-shoes/`**

**Status: Done, in the template 2026-11-15.** All 8 photos this template draws are in the folder (received 2026-11-15), plus the 9-image premium kit. Nothing essential left.

**Already in this folder (done, do not make again):** 16 product packshots. Only make the images listed below.

Palette for scenes: _white, cool steel grey, pale shoe-horn steel, espresso brown._ Add: _"Shoes: polished and new, never worn or scuffed; no insole or sole lettering; plain unlabelled tins and tools."_

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- ✓ **scene-hero-tall** (1:1 stage, cut to 4:3 from the foot on phones, a price tag overlaps a top corner: keep the whole shoe, sole included, in the lower three quarters): One black leather cap-toe oxford, three-quarter side view, on a matte black stage under one soft top light, deep black background, a mirror shine on the toe, the shoe large in the frame. _Now: Pexels 4161710, a black cap-toe shoe on a black stage (good; regenerate so the set matches)._
- ✓ **scene-tile-1** (3:4 rounded tile, category: Loafers & moccasins): Brown leather penny loafers on a pale steel-grey shelf, three-quarter view. _Now: Pexels 19335787, brown moccasin loafers on a cream rug._
- ✓ **scene-tile-2** (3:4, category: Oxfords & derbies): Brown wingtip brogues with cedar shoe trees on a steel-grey stand. _Now: Pexels 6765524, brown brogues with shoe trees on a shop stand._
- ✓ **scene-tile-3** (3:4, category: Boots): A pair of brown suede Chelsea boots on a lit oak shelf, centred. _Now: Pexels 37595187, a row of Chelsea boots with blurred price tags._
- ✓ **scene-tile-4** (3:4, category: Sandals & casual): A pair of brown leather two-strap sandals on pale planks beside a small succulent. _Now: Pexels 35059665, two-buckle suede sandals by a succulent (fine; regenerate so the set matches)._
- ✓ **scene-story** (3:4, the shine-bench story beside three ticked points, 4:3 on phones): A shoe-shine bench, black oxfords on wooden shoe trees on an espresso leather mat, plain unlabelled polish tins, horsehair brushes and a soft cloth, warm lamp light. _Now: Pexels 19165536, black oxfords on shoe trees on a cutting mat, black and white: ruler figures at the mat's edge, blurred jar labels._
- ✓ **scene-banner** (3:4 tall photo beside the oxfords row, a 16:9 band on tablets and 4:3 on phones, copy on a dark fade at the foot: pair in the upper middle): A pair of dark brown perforated derbies on a polished walnut block, espresso background, a soft spotlight, the lower third falling into shadow. _Now: Pexels 9992898, derbies on a log in a blurred room: on phones the copy covers the shoes._
- ✓ **scene-about** (4:5, the about page): Polished dark brown lace-up boots standing under a steel shelf with neat shoe trees and a folded cloth, cool grey wall. _Now: Pexels 5710709, worn, scuffed brown lace-up boots with dried wheat and a notebook._

**Later (optional):** one more angle per product.

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **brown-penny-loafers-2**: Brown Leather Penny Loafers — the side profile of one shoe.
2. **black-oxford-shoes-2**: Black Leather Oxford Shoes — the pair from straight above.
3. **brown-chelsea-boots-2**: Brown Suede Chelsea Boots — a close detail of the elastic side panel.
4. **white-leather-sneakers-men-2**: White Leather Sneakers — the sole, seen from below.
5. **navy-suede-loafers-2**: Navy Suede Loafers — the heel, from behind.
6. **brown-brogues-2**: Brown Leather Brogues — a close detail of the brogue punching.
7. **black-chelsea-boots-2**: Black Leather Chelsea Boots — the side profile of one boot.
8. **navy-boat-shoes-2**: Navy Leather Boat Shoes — a close detail of the laces and stitching.
9. **black-tassel-loafers-2**: Black Leather Tassel Loafers — a close detail of the tassels.
10. **dark-brown-derby-shoes-2**: Dark Brown Leather Derby Shoes — the side profile of one shoe.
11. **tan-desert-boots-2**: Tan Suede Desert Boots — the crepe sole, seen from below.
12. **brown-leather-sandals-men-2**: Brown Leather Sandals — the pair from straight above.
13. **tan-driving-moccasins-2**: Tan Suede Driving Moccasins — the pebbled sole and heel, from behind.
14. **burgundy-oxford-shoes-2**: Burgundy Leather Oxford Shoes — the side profile of one shoe.
15. **dark-brown-lace-up-boots-2**: Dark Brown Leather Lace-Up Boots — the heel, from behind.
16. **black-leather-slides-men-2**: Black Leather Slides — the pair from straight above.

---

### slippers-clogs — Tasfya (`tasfya`), live — Done

**Save to: `.editions-inbox/00-live-templates/slippers-clogs/`**

**Status: Done, in the template 2026-11-15.** All 7 photos this template draws are in the folder (received 2026-11-15), plus the 9-image premium kit. Nothing essential left.

**Already in this folder (done, do not make again):** 16 product packshots. Only make the images listed below.

Palette for scenes: _white, shallow-water aqua, pool-float pink, deep teal._ Add: _"Footwear: new and clean, unbranded, no rivet emblems, no charms, no lettering on footbeds or straps."_

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- ✓ **scene-hero-wide** (16:9 on phones, cut to a 21:9 band on desktop: keep the pair large inside the middle band; all copy sits on the teal under the photo, and a round pink sticker overlaps its top edge): A pair of pool-float pink rubber clogs side by side on pale pool-deck concrete at the water's edge, close and low, the pair large and centred, aqua water with sun ripples behind. _Now: Pexels 9308418, blue polka-dot flip-flops on a pool deck: the pair is small even after a 1.4× zoom._
- ✓ **scene-tile-1** (3:4 rounded tile, category: Clogs): A pair of sage green clogs on a pale pink tile, seen from slightly above. _Now: Pexels 8801134, pink clogs on pink._
- ✓ **scene-tile-2** (3:4, category: Slides): A pair of beige cushion slides on aqua pool tiles with a wet sheen. _Now: Pexels 13836590, sage slides on dark sand._
- ✓ **scene-tile-3** (3:4, category: Flip-flops): A pair of navy rubber flip-flops standing in white sand at the water's edge, the sea behind. _Now: Pexels 27719438, pink jelly flip-flops in sand by the sea._
- ✓ **scene-tile-4** (3:4, category: Home slippers): A pair of new grey fluffy home slippers with clean pale soles on a light oak floor beside a white rug, window light. _Now: Pexels 12969102, fluffy slippers that look worn, with grey soles._
- ✓ **scene-banner** (generate 4:3: one half of the two-tone block "Beach days", 3:4 on tablets, so centre the subject): Pink and teal striped beach towels on sand with a pair of black rubber slides and a pair of white flip-flops resting on them, from above. _Now: Pexels 18674213, striped towels on sand: no footwear in the photo._
- ✓ **scene-story** (4:5, the about page): White waffle home slippers beside a woven mat on a light floor, a deep teal door ajar behind. _Now: Pexels 34667259, white waffle slippers by a woven mat._

**Later (optional):** one more angle per product.

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **sage-green-clog-2**: Sage Green Clog — the side profile of one clog.
2. **beige-cushion-slide-2**: Beige Cushion Slide — the side profile, showing the thick sole.
3. **white-platform-flip-flops-2**: White Platform Flip-Flops — the side profile, showing the platform.
4. **grey-fluffy-home-slippers-2**: Grey Fluffy Home Slippers — the sole, seen from below.
5. **white-classic-clog-2**: White Classic Clog — the heel strap, from behind.
6. **black-rubber-slide-2**: Black Rubber Slide — the pair from straight above.
7. **navy-rubber-flip-flops-2**: Navy Rubber Flip-Flops — the side profile of one flip-flop.
8. **pink-fur-slides-2**: Pink Fur Slides — a close detail of the fur strap.
9. **black-classic-clog-2**: Black Classic Clog — the pair from straight above.
10. **white-two-strap-slide-2**: White Two-Strap Slide — the side profile of one slide.
11. **black-flip-flops-2**: Black Flip-Flops — the sole, seen from below.
12. **navy-knit-home-slippers-2**: Navy Knit Home Slippers — a close detail of the knit.
13. **pink-platform-clog-2**: Pink Platform Clog — the side profile, showing the platform.
14. **brown-buckle-cork-slide-2**: Brown Buckle Cork Slide — a close detail of the buckles and cork.
15. **tan-leather-flip-flops-2**: Tan Leather Flip-Flops — the pair from straight above.
16. **beige-closed-toe-slippers-2**: Beige Closed-Toe Slippers — the side profile of one slipper.

---

### handbags — Shanta (`shanta`), live — Done

**Save to: `.editions-inbox/00-live-templates/handbags/`**

**Status: Done, in the template 2026-11-15.** All 7 photos this template draws are in the folder (received 2026-11-15). Nothing essential left.

**Already in this folder (done, do not make again):** 16 product packshots. Only make the images listed below.

Palette for scenes: _white, mineral sage grey, camel, bottle green._ Add: _"Bags: unbranded, plain clasps and hardware, no embossed marks, charms or tags."_

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- ✓ **scene-hero-tall** (1:1 beside the copy panel, 3:4 on tablets, zooms slowly on scroll: bag centred with margin all round): One cognac leather top-handle bag on a white plinth against a mineral sage wall, dried palm leaves in a beige vase to one side, soft daylight. _Now: Pexels 5706272, one cognac bag on a plinth._
- ✓ **scene-tile-1** (3:4, category: Totes; the name and count sit on a dark fade at the foot, keep the bottom fifth simple): A black leather tote and a beige canvas tote standing on a pale oak bench. _Now: Pexels 36367487, a taupe pebbled tote on a pale blue canvas tote._
- ✓ **scene-tile-2** (3:4, category: Crossbody bags): A camel crossbody bag with its strap curled beside it on a sage-grey shelf, upright framing. _Now: Pexels 20591024, a black quilted chain bag on dark: a landscape shot cropped tall._
- ✓ **scene-tile-3** (3:4, category: Clutches & evening): A gold evening clutch and a faux pearl beaded clutch on a bottle-green velvet tray. _Now: Pexels 31551512, a beaded bag with a disco ball and dried flowers behind._
- ✓ **scene-tile-4** (3:4, category: Shoulder bags): A brown leather hobo bag hanging from a brass wall peg against a mineral sage wall. _Now: Pexels 4830929, a teal and a cognac top-handle bag among plants._
- ✓ **scene-story** (4:5 tall photo beside the story, zooms slowly on scroll; also the about page): A close-up of camel leather with cream double stitching and a brass D-ring, the edge of a bottle-green leather strap in one corner. _Now: Pexels 12105084, dark leather, cream stitching and a steel D-ring up close._
- ✓ **scene-anatomy** (3:4, one bag with four note dots at x/y % of the photo: the handles 63/31, the zip and pockets 75/47, the hardware 71/74, the size 42/66): One burgundy structured top-handle dome bag, front three-quarter view, a little right of centre on a plain mineral sage backdrop, its two rolled handles arching up to about a third from the top, a zip running over the top and down the right side, gold ring fittings at the handle bases and small gold metal feet at the lower right, the plain front panel filling the lower left. _Now: Pexels 22434764, a burgundy dome bag on a faintly lavender backdrop._

**Later (optional):** one more angle per product.

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **camel-crossbody-bag-2**: Camel Faux Leather Crossbody Bag — the back, with the strap laid out.
2. **white-mini-crossbody-2**: White Mini Crossbody Bag — open, showing the inside.
3. **olive-saddle-bag-2**: Olive Faux Leather Saddle Bag — the side, showing its depth.
4. **black-leather-tote-2**: Black Genuine Leather Tote — open from above, showing the inside.
5. **gold-evening-clutch-2**: Gold Evening Clutch — a close detail of the clasp.
6. **black-shoulder-bag-2**: Black Faux Leather Shoulder Bag — the back.
7. **beige-canvas-tote-2**: Beige Canvas Tote — open from above, showing the inside.
8. **black-crossbody-bag-2**: Black Crossbody Bag with Chain Strap — a close detail of the chain and quilting.
9. **black-satin-clutch-2**: Black Satin Clutch — the back.
10. **brown-hobo-bag-2**: Brown Genuine Leather Hobo Bag — the side, showing its depth.
11. **tan-leather-tote-2**: Tan Genuine Leather Tote — a close detail of the handle stitching.
12. **pearl-beaded-clutch-2**: Faux Pearl Beaded Clutch — a close detail of the beading.
13. **burgundy-baguette-bag-2**: Burgundy Faux Leather Baguette Bag — the back.
14. **woven-straw-tote-2**: Woven Straw Tote — a close detail of the weave.
15. **silver-chain-mini-bag-2**: Silver Mini Bag with Chain — open, showing the inside.
16. **cream-quilted-bag-2**: Cream Quilted Shoulder Bag — the side, showing its depth.

---

### glasses — Karat (`karat`), live — Done

**Save to: `.editions-inbox/00-live-templates/glasses/`**

**Status: Done, in the template 2026-11-15 (15 of 15).** Nothing essential left.

**Already in this folder (done, do not make again):** 12 product packshots. Only make the images listed below.

Palette for scenes: _blush pink paper, deep plum, mustard gold, warm white._ Add: _"Eyewear: frames unbranded, temples plain with no printing, lenses clean, reflections soft."_

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- **scene-hero-wide** (16:9, the poster: the copy sits over a dark fade on the left and bottom; phones crop it landscape from the centre): Three frames (round tortoiseshell, a mustard-gold aviator and a plum cat-eye) on blush paper, a plum paper fold casting a crisp sun shadow, the frames centre-right, calm blush space on the left for text. _Now: Pexels 26682030, two tortoiseshell frames on pink; clean but bare, only one colour of frame._
- **scene-tile-1** (3:4, category: Sunglasses; also story ring 1, shown as a small circle, so keep the subject centred): A round tortoiseshell pair, a red cat-eye pair and a gold aviator with green lenses fanned on blush paper in hard summer sun, the tinted lens shadows on the paper. _Now: Pexels 20093375._
- **scene-tile-2** (3:4, category: Optical frames; story ring 2, centred): A thin gold round optical frame and a clear crystal frame folded side by side on plum linen beside a small folded lens cloth. _Now: Pexels 13697735._
- **scene-tile-3** (3:4, category: Blue-light glasses; story ring 3, centred): A rose-gold cat-eye and a black round pair of clear-lens glasses resting on a closed plain laptop lid next to a white mug, cool morning light. _Now: Pexels 35597800._
- **scene-tile-4** (3:4, category: Sport and kids; story ring 4, centred): Small pink round kids' sunglasses, a sky-blue flexible kids' frame and a white cycling shield pair on mustard-yellow paper, bright and playful. _Now: Pexels 5713793._
- **scene-story** (4:5, the about page): Black and purple frames on blush paper beside a straw hat and a rolled plum beach towel, afternoon sun. _Now: Pexels 10154994, the same subject; keep it so the alt still fits._
- **scene-lookbook-1** (1:1, the bento's large photo): Black round glasses on the seat of a beige upholstered chair, a plum cushion edge, soft window light. _Now: Pexels 7602873._
- **scene-lookbook-2** (1:1, small, subject centred): A black rectangular frame standing open on a mustard plinth against blush. _Now: Pexels 25389282, a bare frame on white that reads like a packshot._
- **scene-lookbook-3** (1:1, small, centred): A black double-bridge frame on pale grey-pink paper with a hard window shadow. _Now: Pexels 32398468._
- **scene-lookbook-4** (1:1, small, centred): A black cat-eye frame lying on deep plum paper, one lens catching the light. _Now: Pexels 5752242, a frame on white, packshot-like._
- **scene-lookbook-5** (1:1, small, centred): Mirrored sunglasses lying lenses-up, reflecting a blue summer sky with soft clouds, on warm white sand. _Now: Pexels 4696100._
- **scene-stories-5** (1:1, shown as a small circle, centred, "Mirror lens"): Round sunglasses with blue mirrored lenses on blush paper, filling the middle of the frame. _Now: Pexels 36090899._
- **scene-stories-6** (1:1, circle, centred, "Black frame"): A dark round frame on pale linen, folded, seen close. _Now: Pexels 30336929._
- **scene-stories-7** (1:1, circle, centred, "Round"): Round black glasses on a beige seat seen from straight above. _Now: Pexels 7602881._
- **scene-stories-8** (1:1, circle, centred, "Desk days"): A thin gold frame on a light wood desk beside a closed blank notebook and a pencil. _Now: Pexels 7107485, a keyboard blurred behind it._

**Later (optional):** first the scenes below, which this template does not show (they only replace Pexels links left in the pack's data), then one more angle per product.

- **scene-hero-tall** (4:5, space for text at the top) _(not drawn by Karat)_: One red cat-eye pair standing open on a blush paper step, a soft plum shadow behind. _Now: Pexels 12693047._
- **scene-banner** (21:9, space for text in the middle) _(not drawn by Karat)_: A long blush paper sweep with five frames spaced along it, plum and mustard shadows. _Now: Pexels 1313064._

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **gold-round-optical-frame-2**: Gold Round Optical Frame — folded, three-quarter view from above.
2. **round-tortoise-sunglasses-2**: Round Tortoiseshell Sunglasses — side view showing the temple.
3. **rose-gold-cat-eye-blue-light-glasses-2**: Rose Gold Cat-Eye Blue-Light Glasses — folded, from the front.
4. **gold-aviator-sunglasses-2**: Gold Aviator Sunglasses — side view showing the double bridge and the temple.
5. **kids-sky-blue-flexible-frame-2**: Kids Sky Blue Flexible Frame — temples folded, from above.
6. **black-square-sunglasses-2**: Black Square Sunglasses — three-quarter view, temples open.
7. **clear-crystal-optical-frame-2**: Clear Crystal Optical Frame — side view showing the clear temple and its hinge.
8. **black-round-blue-light-glasses-2**: Black Round Blue-Light Glasses — folded, from the front.
9. **black-red-sport-sunglasses-2**: Black Sport Sunglasses with Red Lenses — side view showing the wrap.
10. **black-rectangle-optical-frame-2**: Black Rectangular Optical Frame — folded, three-quarter view.
11. **tortoise-square-blue-light-glasses-2**: Tortoiseshell Square Blue-Light Glasses — side view.
12. **white-shield-cycling-sunglasses-2**: White Cycling Sunglasses with Blue Shield Lens — three-quarter view from above.
13. **red-cat-eye-sunglasses-2**: Red Cat-Eye Sunglasses — folded, from the front.
14. **tortoise-browline-optical-frame-2**: Tortoiseshell Browline Optical Frame — side view showing the browline and the metal rim.
15. **navy-rectangle-blue-light-glasses-2**: Navy Rectangular Blue-Light Glasses — folded, three-quarter view.
16. **kids-pink-round-sunglasses-2**: Kids Pink Round Sunglasses — side view, temples open.

---

### watches — Saat (`saat`), live — Partial

**Save to: `.editions-inbox/00-live-templates/watches/`**

**Status: 5 of 8 in the template (2026-11-15). Make again: `scene-tile-2`, `scene-tile-3`, `scene-tile-4`:** the files came back as a round picture on a white page; make each a full-bleed 3:4 photo with no circle frame (the template crops it round itself).

**Already in this folder (done, do not make again):** 16 product packshots. Only make the images listed below.

Palette for scenes: _white, brushed steel grey, midnight blue, a small touch of seconds-hand red._ Add: _"Watches: unbranded, dials plain with simple baton marks and no numerals, words or logos; smartwatch screens off (black glass)."_

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- **scene-hero-wide** (16:9, `hero-halves`: shown square on desktop beside the midnight copy half, landscape first on phones, and it zooms slowly as the page scrolls, so put the watch dead centre with room around it; no text space needed): A steel chronograph with a plain midnight-blue dial and a red seconds hand lying on dark walnut wood, raking window light along the bracelet. _Now: Pexels 190819, a steel chronograph on dark wood; strong, keep the subject._
- **scene-tile-1** (3:4, category: Men's watches; shown in a round bezel ring, so centre the dial): A steel watch with a speckled navy dial standing on a small steel block on oak, window-blind shadows across it. _Now: Pexels 34069486._
- ✓ **scene-tile-2** (3:4, category: Women's watches; round crop, centred): A slim rose-gold mesh watch and a silver mother-of-pearl dial watch laid crossed on brushed steel over midnight-blue linen, crisp light. _Now: Pexels 34833638, a small square watch on a pearl bracelet among white petals; soft, pink, off the steel and midnight palette._
- ✓ **scene-tile-3** (3:4, category: Smart and sport; round crop, centred): A black smartwatch, screen off, and a black rubber-strap sport watch on a midnight-blue rubber mat with a steel water bottle edge, cool clean light. _Now: Pexels 13610157, a rose-gold smartwatch on a quilted cream bag; soft, reads as fashion, not sport._
- **scene-tile-4** (3:4, category: Classic and dress; round crop, centred): A white-dial watch on a brown leather strap and a gold watch with a black dial lying on an oak bench, warm side light. _Now: Pexels 5058216, one white-dial watch on oak; keep the mood._
- **scene-banner** (21:9, the smartwatch campaign beside the Smart and sport row: landscape on desktop, portrait on phones, so keep both watches close together in the centre; "hands or smart?"): A black smartwatch with its screen off and a steel analogue watch with a midnight dial side by side on pale grey stone, one red seconds hand the only colour. _Now: Pexels 437037, a smartwatch with an analogue face on its screen (a lit screen)._
- **scene-story** (4:5 slot, shown wide in `about-wide` and landscape on phones, so keep the movement in the centre band): An open pocket-watch movement, a case knife, a spare crystal and a spring-bar tool on a white bench, cool daylight. _Now: Pexels 8327593; a tiny stamp on the case knife._
- **scene-about** (4:5, the about page): A watchmaker's staking set and its punches on a worn wooden bench, a loupe beside it. _Now: Pexels 8327579._

**Later (optional):** first the scenes below, which this template does not show (they only replace Pexels links left in the pack's data), then one more angle per product.

- **scene-hero-tall** (4:5, space for text at the top) _(not drawn by Saat)_: Watchmaker's tweezers and a case knife on a white bench, an open steel watch out of focus behind. _Now: Pexels 8327595._

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **black-smartwatch-silicone-strap-2**: Black Smartwatch with Silicone Strap — side view showing the crown button, screen off.
2. **navy-dial-steel-watch-2**: Navy Dial Steel Watch — side view showing the crown.
3. **rose-gold-mesh-womens-watch-2**: Rose Gold Mesh Women's Watch — strap open, seen from above.
4. **brown-leather-chronograph-2**: Brown Leather Chronograph — side view showing the crown and pushers.
5. **black-mesh-minimal-watch-2**: Black Mesh Minimal Watch — the plain caseback, no engraving.
6. **silver-pearl-dial-womens-watch-2**: Silver Mother-of-Pearl Dial Women's Watch — three-quarter view.
7. **pink-smartwatch-2**: Pink Smartwatch — side view, screen off.
8. **gold-black-dial-leather-watch-2**: Gold Watch with Black Dial and Leather Strap — the buckle and the strap's back.
9. **silver-steel-white-dial-watch-2**: Silver Steel Watch with White Dial — the folding clasp, bracelet open.
10. **gold-oval-womens-watch-2**: Gold Oval Women's Watch — side view.
11. **black-silicone-sport-watch-2**: Black Sport Watch with Rubber Strap — side view showing the buttons.
12. **rose-gold-brown-leather-watch-2**: Rose Gold Watch with Brown Leather Strap — three-quarter view.
13. **two-tone-steel-watch-2**: Two-Tone Steel Watch — side view showing the crown.
14. **burgundy-leather-womens-watch-2**: Burgundy Leather Women's Watch — strap open, seen from above.
15. **silver-smartwatch-mesh-strap-2**: Round Silver Smartwatch with Mesh Strap — side view, screen off.
16. **white-ceramic-womens-watch-2**: White Ceramic Watch — the plain caseback, no engraving.

---

### gold-jewelry — Jewelry Luxe (`jewelry-luxe`), live — Done

**Save to: `.editions-inbox/00-live-templates/gold-jewelry/`**

**Status: Done, in the template 2026-11-15 (8 of 8).** Nothing essential left.

**Already in this folder (done, do not make again):** 16 product packshots. Only make the images listed below.

Palette for scenes: _porcelain white, ink black, champagne gold, warm stone grey._ Add: _"Jewelry: 21K yellow gold, never on skin, no hallmarks, stamps or engraved words, no price tags."_

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- **scene-hero-wide** (16:9, the `hero-video` poster, shown alone since the pack has no video: full width under a 35% dark veil, the copy centred; phones crop it from the centre): Two granulated 21K gold bangles and a rope chain on ink-black silk, warm low side light, the pieces low in the frame, calm dark space above the centre for the copy. _Now: Pexels 20493839, two granulated bangles with a green stone on dark cloth; good, keep the mood._
- **scene-tile-1** (3:4, category: Bands and rings; portrait tile): Two plain gold wedding bands and a twisted ring standing on a porcelain-white stone block, champagne light. _Now: Pexels 34372573, two thin bands on white pebbles beside linen; the bands are tiny in the frame._
- **scene-tile-2** (3:4, category: Chains and pendants): A rope chain and a Cuban link chain laid in soft curves on black velvet, a small plain gold disc pendant on one, lit from the side. _Now: Pexels 29013500, rope chains hung on a bust in a shop window: a bust reads as a mannequin and the window is busy._
- ✓ **scene-tile-3** (3:4, category: Bangles and bracelets): Three 21K bangles stacked with a link bracelet in a shallow black lacquer tray on warm stone. _Now: Pexels 40315331, woven bangles stacked in a tray._
- **scene-tile-4** (3:4, category: Earrings): Small gold hoops and crescent earrings on a rippled porcelain-white ceramic dish, soft shadows. _Now: Pexels 16935587, twisted hoops on rippled white._
- **scene-story** (4:5, `about-inset`: portrait on desktop, landscape on phones, so keep the balance in the centre; "gold is weighed in front of you"): A brass beam balance on a goldsmith's counter with a black weight in one pan and a small gold chain in the other, warm grey wall. _Now: Pexels 8431786, a beam balance with a black weight on grey; no gold on it._
- **scene-about** (4:5, the about page): Two gold wedding bands in an open ink-black velvet box on porcelain silk, three dark red rose petals beside it. _Now: Pexels 29612233, bands in a red box among petals; the red takes the frame._
- **scene-spot-photo** (4:5, `products-spotlight`: portrait on desktop, wide on tablets, landscape on phones under a 60% dark shade, so keep the pieces centred): A gold bangle, a ring and an open black ring box on champagne silk over porcelain, soft directional light. _Now: Pexels 30311749, on red and white, with an out-of-focus dark mark at the top edge._

**Later (optional):** first the scenes below, which this template does not show (they only replace Pexels links left in the pack's data), then one more angle per product.

- **scene-hero-tall** (4:5, space for text at the top) _(not drawn by Jewelry Luxe)_: Two-tone gold hoops on black glass with their reflection. _Now: Pexels 3266700._
- **scene-banner** (21:9, space for text in the middle) _(not drawn by Jewelry Luxe)_: A long ink-black velvet counter with gold chains and bangles spaced along it, warm side light. _Now: Pexels 4295007, a coin necklace on a black bust (a bust again)._

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **gold-wedding-band-2**: Plain Wedding Band, 21K, about 2.8 g — standing on edge, side view (inside plain, no engraving).
2. **gold-rope-chain-2**: Rope Chain, 21K, about 8 g — clasp detail, close.
3. **gold-bangle-set-2**: Set of Three Bangles, 21K, about 11.5 g — the three stacked, side view.
4. **gold-small-hoops-2**: Small Hoop Earrings, 18K, about 1.4 g — side view showing the hinge.
5. **gold-twist-ring-2**: Twisted Ring, 18K, about 2.2 g — three-quarter view.
6. **gold-name-plate-pendant-2**: Name Plate Pendant, 21K, about 2.5 g — the plate blank, close and slightly from the side.
7. **gold-engraved-bangle-2**: Engraved Bangle, 21K, about 7 g — standing, side view of the pattern (no letters).
8. **gold-drop-earrings-2**: Drop Earrings, 18K, about 2.4 g — side view.
9. **gold-floral-ring-2**: Engraved Flower Ring, 21K, about 2.6 g — top view of the flower.
10. **gold-hand-pendant-2**: Hand Pendant, 21K, about 1.8 g — the back of the pendant, plain.
11. **gold-link-bracelet-2**: Link Bracelet, 18K, about 5 g — clasp detail.
12. **gold-stud-earrings-2**: Small Stud Earrings, 18K, about 0.9 g — side view showing the post and back.
13. **gold-wide-band-ring-2**: Wide Brushed Band, 21K, about 4.3 g — standing on edge, three-quarter view.
14. **gold-cuban-chain-2**: Cuban Link Chain, 21K, about 10.5 g — the links close, with the clasp.
15. **gold-charm-bracelet-2**: Coin Charm Bracelet, 21K, about 6 g — the coins close (blank, no faces or words).
16. **gold-crescent-earrings-2**: Crescent Earrings, 21K, about 2 g — side view.

---

### fashion-jewelry — Zahra (`zahra`), live — Done

**Save to: `.editions-inbox/00-live-templates/fashion-jewelry/`**

**Status: Done, in the template 2026-11-15 (8 of 8).** Nothing essential left.

**Already in this folder (done, do not make again):** 16 product packshots. Only make the images listed below.

Palette for scenes: _white, blush plaster, dusty rose, deep petrol blue._ Add: _"Fashion jewelry: gold-tone and silver-tone, crystals and pearls; the piece fills at least half the frame, props (stones, dried flowers) stay small."_

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- **scene-hero-wide** (16:9, `hero-fullbleed`: copy on the photo, which drifts on scroll; phones crop it tall from the centre, so keep the pieces in the middle third, calm blush on the left and right): Gold-tone rings, a layered coin necklace and two pearl drops on blush plaster with two small dusty-rose stones, soft window light, no flowers. _Now: Pexels 9430992, silver rings, speckled stones and dried limonium; silver in a gold-led shop, and the sprigs compete with the pieces._
- **scene-tile-1** (3:4, category: Necklaces; tile with a caption under it): A gold layered coin necklace and a herringbone chain laid in curves on white marble, a petrol shadow edge. _Now: Pexels 4735887, two coin necklaces on marble (already fixed; this keeps it in one set)._
- **scene-tile-2** (3:4, category: Earrings): Chunky gold hoops and a pair of pearl drop earrings on white satin folds. _Now: Pexels 13081070, chunky hoops on white satin._
- **scene-tile-3** (3:4, category: Bracelets): A gold paperclip chain bracelet, a pink beaded bracelet and a crystal tennis bracelet on a white cloud-shaped ceramic dish on blush. _Now: Pexels 36823002, one pearl bracelet on a cloud dish; small._
- **scene-tile-4** (3:4, category: Rings): A gold signet ring, a pearl cocktail ring and a stack of thin silver rings in a pearly clay dish on white sheets, close. _Now: Pexels 9714276, rings in a clay dish; the rings sit small._
- **scene-story** (4:5 slot, shown square in `about-fullbleed` on desktop and landscape on phones; the gift-wrapping story): A small blush gift box half-wrapped in dusty-rose silk ribbon, an open petrol velvet ring box with a gold ring, two ribbon spools, on white linen. _Now: Pexels 4714615, vintage earrings, a velvet ring box and ribbon spools._
- **scene-about** (landscape, the about page): Silver-tone and gold-tone rings and a fine chain around a pale shell on blush plaster. _Now: Pexels 9430429, silver rings and a chain around a shell on blush._
- **scene-anatomy** (4:5, shown portrait at most 480 px wide, with four note dots): One gold-tone crystal necklace laid in a soft U on a pale pebble before a blush paper roll. The dots point at, in percent from the left and top: the plated clasp or bail near the top centre (51, 27), the chain running down the left (35, 43), the crystal pendant cluster low and right of centre (60, 66), and a small folded polishing cloth just left of the pendant (46, 70) for the care note. _Now: Pexels 27357178, a gold-tone crystal necklace on a pebble before pink paper; regenerate so each dot lands on its part._

**Later (optional):** first the scenes below, which this template does not show (they only replace Pexels links left in the pack's data), then one more angle per product.

- **scene-hero-tall** (4:5, space for text at the top) _(not drawn by Zahra)_: A gold chain draped over a smooth blush stone. _Now: Pexels 9430468._
- **scene-banner** (21:9, space for text in the middle) _(not drawn by Zahra)_: Stone-bead and gold bracelets spaced along white painted boards. _Now: Pexels 11185142._

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **gold-coin-layered-necklace-2**: Gold Layered Coin Necklace — the coins close (blank, no faces or words).
2. **gold-hoop-earrings-2**: Chunky Gold Hoop Earrings — side view showing the thickness.
3. **gold-chain-bracelet-2**: Gold Paperclip Chain Bracelet — clasp detail.
4. **gold-signet-ring-2**: Gold Signet Ring — three-quarter view, the top plain.
5. **pearl-pendant-necklace-2**: Pearl Pendant Necklace — the pendant close.
6. **pearl-drop-earrings-2**: Pearl Drop Earrings — side view.
7. **beaded-charm-bracelet-2**: Pink Beaded Charm Bracelet — the charms close.
8. **pearl-cocktail-ring-2**: Pearl Cocktail Ring — side view.
9. **gold-herringbone-necklace-2**: Gold Herringbone Necklace — the chain close, showing its flat sheen.
10. **crystal-stud-earrings-2**: Crystal Stud Earrings — side view showing the post.
11. **silver-cuff-bracelet-2**: Silver Cuff Bracelet — standing, side view of the opening.
12. **crystal-solitaire-ring-2**: Crystal Solitaire Ring — side view of the setting.
13. **silver-heart-pendant-necklace-2**: Silver Heart Pendant Necklace — the pendant close.
14. **silver-chain-drop-earrings-2**: Silver Chain Drop Earrings — hanging straight, front view.
15. **gold-tennis-bracelet-2**: Gold Crystal Tennis Bracelet — the clasp and a few stones close.
16. **stackable-silver-rings-2**: Stackable Silver Rings Set — the rings fanned apart.

---

### hair-accessories — Kholkhal (`kholkhal`), live — Done

**Save to: `.editions-inbox/00-live-templates/hair-accessories/`**

**Status: Done, in the template 2026-11-15 (10 of 10).** Nothing essential left.

**Already in this folder (done, do not make again):** 16 product packshots. Only make the images listed below.

Palette for scenes: _white, pale lilac, cherry red, butter yellow._ Add: _"Hair accessories: on paper, fabric or boxes only, never in hair or on a head; colours bright and clean."_

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- **scene-hero-wide** (16:9, carousel slide 1, everyday clips: full width with the copy on the photo; phones crop it tall from the centre, so keep the clips in the middle third, calm paper at both sides): Pastel snap clips and small claw clips scattered on white and pale lilac paper, one cherry clip as the accent, soft top light. _Now: Pexels 8468179, pastel snap clips on white, peach and pink paper; peach and pink drift off the lilac palette._
- **scene-hero-2** (16:9, carousel slide 2, claw clips; same crop): A large tortoise claw clip, a matte black one and a cream one in a row on a white chunky knit, window light. _Now: Pexels 20178660, one gold shell claw clip on a white knit; a single small clip._
- **scene-hero-3** (16:9, carousel slide 3, gifts under EGP 250; same crop): An open lilac gift box holding a satin scrunchie set, a pearl barrette and gold hair pins, a cherry satin ribbon loose beside it on white. _Now: Pexels 31702117, embroidered snap clips in two rows; it doesn't say "gift"._
- **scene-tile-1** (3:4, category: Claw clips; `categories-chips` crops it landscape on desktop and square on phones, so keep the subject in the centre): An amber tortoise claw clip on white faux fur, close. _Now: Pexels 20166053._
- **scene-tile-2** (3:4, category: Scrunchies; centred): Three satin scrunchies in ivory, blush and champagne stacked on a round lilac box. _Now: Pexels 6044137, scrunchies on a linen box with limonium; the sprig competes._
- **scene-tile-3** (3:4, category: Headbands; centred): A padded black velvet headband and a pearl headband on butter-yellow paper. _Now: Pexels 27592172, a fluffy teddy headband on butter yellow; not one the shop sells._
- **scene-tile-4** (3:4, category: Pins & barrettes; centred): A pearl barrette, a black satin bow barrette and a pair of crystal slides on blush-lilac sand. _Now: Pexels 9750766, one mother-of-pearl slide on sand; small._
- **scene-banner** (21:9 slot, the campaign beside the Scrunchies row: landscape on desktop, portrait on tablets and phones, so keep the subject in the centre): A big soft pile of velvet scrunchies (black, burgundy, green) and satin ones (ivory, blush) on pale lilac fabric, filling the middle. It carries the row, since the row's packshot thumbnails read small. _Now: Pexels 15130427, three spools of silk ribbon beside a white rose; no scrunchie in it._
- **scene-story** (4:5, `about-split-story`, "every order tied with a bow"): A small white box tied with a cherry satin bow, a cream claw clip resting on the lid, on white paper. _Now: Pexels 30056548, a cream satin bow on white paper._
- **scene-about** (landscape, the about page): A shop table with clips, scrunchies and headbands sorted into lilac trays, gift boxes stacked at the side. _Now: Pexels 4491555, a flower crown on gold polka-dot paper; the shop sells no flower crowns._

**Later (optional):** first the scenes below, which this template does not show (they only replace Pexels links left in the pack's data), then one more angle per product.

- **scene-hero-tall** (4:5, space for text at the top) _(not drawn by Kholkhal)_: Pearl hair pins beside a small glass jewelry box and a few peony petals. _Now: Pexels 4515450._

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **tortoise-claw-clip-2**: Large Tortoise Claw Clip — open, side view showing the spring and teeth.
2. **silk-scrunchie-set-2**: Satin Scrunchie Set of 3 (Ivory, Blush, Champagne) — the three in a row from above.
3. **padded-black-headband-2**: Padded Black Velvet Headband — side view showing the padding.
4. **pearl-barrette-2**: Pearl Barrette — the back with its clasp.
5. **black-matte-claw-clip-2**: Matte Black Claw Clip — open, side view.
6. **velvet-scrunchie-set-2**: Velvet Scrunchie Set of 3 (Black, Burgundy, Green) — stacked, three-quarter view.
7. **pearl-headband-2**: Pearl Headband — top view of the pearl band.
8. **black-bow-barrette-2**: Black Satin Bow Barrette — the back with its clip.
9. **cream-claw-clip-2**: Cream Claw Clip — open, side view.
10. **satin-bow-scrunchie-2**: Pink Satin Bow Scrunchie — side view of the bow.
11. **knotted-satin-headband-2**: Champagne Knotted Satin Headband — the knot close.
12. **gold-hair-pins-set-2**: Gold-Tone Hair Pin Set — the pins fanned out.
13. **pearl-mini-claw-clips-2**: Pearl Mini Claw Clips, Set of 4 — one open, side view.
14. **cotton-scrunchie-pack-2**: Cotton Scrunchie Pack of 5 (Neutrals) — stacked into a short tower.
15. **tortoise-thin-headband-2**: Thin Tortoise Headband — side view.
16. **crystal-hair-slides-2**: Crystal Hair Slides, Pair — one slide open, from the side.

---

### belts-wallets — Tibr (`jewelry-warm`), live — Done

**Save to: `.editions-inbox/00-live-templates/belts-wallets/`**

**Status: Done, in the template 2026-11-15 (7 of 7).** Nothing essential left.

**Already in this folder (done, do not make again):** 16 product packshots. Only make the images listed below.

Palette for scenes: _cordovan brown, canvas grey, brass, white paper._ Add: _"Leather goods: genuine leather, no stamped maker's marks, no printed boxes or tags; finished pieces, not just raw hides."_

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- **scene-hero-wide** (16:9, `hero-fullbleed`: the copy on the photo, parallax and fade on scroll; phones crop it tall from the centre, so keep the subject in the middle third): A leatherworker's bench: a tan hide, a round knife, an awl and a stitching wheel, with a finished brown belt coiled and a bifold wallet at the centre, warm workshop light, a calm darker area at one side for text. _Now: Pexels 6653239, tools on a tan hide; no finished piece in it._
- **scene-tile-1** (3:4, category: Belts): Three rolled leather belts, black, brown and tan braided, with silver and brass buckles on canvas-grey cloth. _Now: Pexels 31323080, three rolled belts with gunmetal buckles; good, keep._
- **scene-tile-2** (3:4, category: Wallets): A tan grained bifold wallet, half open, and a navy zip wallet on folds of black cloth. _Now: Pexels 6127090, one tan wallet on black cloth._
- **scene-tile-3** (3:4, category: Card holders & clips): A brown card holder with plain blank cards half out, a green card holder and a tan money clip wallet fanned on cordovan leather. _Now: Pexels 4452516, rolls of brown, burgundy and teal leather; no card holder in it (the weakest tile)._
- ✓ **scene-tile-4** (3:4, category: Key holders & small goods): A black key case with its snap open, a brown leather key ring on a plain brass ring and a black coin pouch on light wood. _Now: Pexels 37326800, snap-flap pouches with contrast stitching._
- **scene-banner** (21:9 slot, the workshop band in `about-overlap`: shown wide on desktop and landscape on phones with a text card overlapping one side, so keep the subject in the other two thirds): Leather tools, a waxed thread spool and cut wallet pieces on a green cutting mat with no printing, under a brass work lamp. _Now: Pexels 4452611; the stamps on the blades are blurred but there._
- **scene-story** (4:5, the care block beside four care steps: portrait on desktop, landscape on phones; also the about page): A brown belt and a black wallet beside an unlabelled tin of leather balm, a soft cloth and a horsehair brush on canvas grey. _Now: Pexels 4452395, a cognac hide over darker hides; it shows no care and no finished piece._

**Later (optional):** first the scenes below, which this template does not show (they only replace Pexels links left in the pack's data), then one more angle per product.

- **scene-hero-tall** (4:5, space for text at the top) _(not drawn by Tibr)_: The edge of a tan hide over pale weathered planks. _Now: Pexels 4452397._

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **brown-leather-belt-2**: Brown Leather Belt, Brass Buckle — the buckle close, three-quarter view.
2. **black-bifold-wallet-2**: Black Leather Bifold Wallet — open flat, showing the card slots.
3. **brown-card-holder-2**: Brown Leather Card Holder — the back, plain.
4. **tan-passport-cover-2**: Tan Leather Passport Cover — open flat, the inside pockets.
5. **black-leather-belt-2**: Black Leather Belt, Silver Buckle — the buckle close.
6. **navy-zip-wallet-2**: Navy Leather Zip-Around Wallet — open, showing the inside.
7. **green-card-holder-2**: Green Leather Card Holder — side view showing the edges and stitching.
8. **black-key-holder-2**: Black Leather Key Case — open, the key hooks showing.
9. **tan-braided-belt-2**: Tan Braided Leather Belt — the weave and the buckle close.
10. **brown-bifold-wallet-2**: Brown Leather Bifold Wallet — open flat.
11. **tan-money-clip-wallet-2**: Tan Leather Money Clip Wallet — the back, showing the steel clip.
12. **brown-leather-keychain-2**: Brown Leather Key Ring — side view.
13. **reversible-black-brown-belt-2**: Reversible Black and Brown Leather Belt — the brown back turned out, the swivel buckle close.
14. **tan-long-wallet-2**: Tan Leather Long Wallet — open flat.
15. **black-card-holder-2**: Black Leather Card Holder — side view showing the edges.
16. **black-coin-pouch-2**: Black Leather Coin Pouch — snap open, three-quarter view.

---

### silver-jewelry — Fadda (`fadda`), live (native: no pack) — Done

**Save to: `.editions-inbox/00-live-templates/silver-jewelry/`**

**Status: Done, in the template 2026-11-15 (15 of 15).** Nothing essential left.

Palette for scenes: _cool grey paper, pale stone grey, polished silver, graphite._ Add: _"Sterling silver, polished or brushed, no hallmarks or engraved words; on stone, linen or boxes, never on skin."_

Fadda has no pack: its photos are in `templates/fadda/index.ts` (`PHOTOS`), and **its eight products are Pexels photos too**. One photo (1378705) is the hero, the Rings tile and a product. These scenes replace them. The silver-jewelry pack planned in the main file (16 packshots, 8 scenes) can come later.

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- ✓ **scene-hero** (1:1, `hero-split`: square on desktop at 620 px or taller, portrait on tablets, square on phones; the copy sits in the other half, so the ring sits centred): One sculpted, organic sterling silver ring standing on dark graphite stone, a single cool light raking across its surface, deep soft shadow. _Now: Pexels 1378705, a sculpted ring on a dark surface; good, but it is also the Rings tile and the ring's product photo._
- ✓ **scene-tile-1** (3:4, category: Rings; portrait tile): Three different sterling silver rings (sculpted, plain and twisted) standing on a pale grey river stone on grey linen. _Now: Pexels 1378705, the hero photo again._
- ✓ **scene-tile-2** (3:4, category: Stacks): A stack of five thin silver rings on a slim silver cone (a ring stand), cool window light on pale stone. _Now: Pexels 1378706, the hero's own shoot._
- **scene-tile-3** (3:4, category: Bridal): A silver ring with a single clear stone in an open graphite velvet box on pale grey silk. _Now: Pexels 27405174._
- **scene-tile-4** (3:4, category: Bands): Two plain sterling silver bands, one brushed and one polished, leaning together on a pale grey stone slab. _Now: Pexels 35205571, also a product photo here and already used by another template._
- **scene-tile-5** (3:4, category: Selections): Eight silver rings set in a shallow grey linen ring tray, from slightly above. _Now: Pexels 16063791, a ring tray; also the Ring Selection product photo._
- **scene-about** (4:5, the about page): A silversmith's bench in a small Downtown Cairo studio: a bench pin, files, a ring mandrel, silver wire and small dishes of pieces, cool daylight from a tall window. _Now: Pexels 33873069, a silversmith's bench with tools and dishes; already used elsewhere._

Product photos and angles. The **main packshot is required** here, since each one replaces a Pexels photo: save as `<slug>.png` with the packshot master prompt. The angle is optional, as `<slug>-2.png`.

1. **sculpted-silver-ring**: Sculpted Silver Ring. Packshot: a sculpted organic sterling silver ring, three-quarter view. Angle: side view.
2. **leaf-pair-rings**: Silver Ring Pair. Packshot: two slim silver rings with a leaf texture, side by side. Angle: the two rings interlocked, from above.
3. **everyday-stack**: Everyday Stack of Five. Packshot: five thin silver rings stacked, front view. Angle: the five rings fanned apart.
4. **eternity-stack**: Stone-set Stack. Packshot: three thin silver rings set with small clear stones, stacked. Angle: the stones close, from the side.
5. **promise-ring**: Gem-set Promise Ring. Packshot: a fine silver ring with one small pale blue stone. Angle: the setting from the side.
6. **engagement-ring-box**: Engagement Ring in a Box. Packshot: a silver solitaire ring in an open grey velvet box, no lettering. Angle: the ring out of the box, three-quarter view.
7. **engraved-bands**: Engraved Band Pair. Packshot: two plain silver bands, the inside blank (no letters). Angle: both bands standing on edge, side view.
8. **ring-tray-set**: Ring Selection. Packshot: six assorted silver rings laid in a small row. Angle: the six rings in a loose circle, from above.

---

### phone-cases — Volt (`volt`), live — Done

**Save to: `.editions-inbox/00-live-templates/phone-cases/`**

**Status: Done, in the template 2026-11-15 (5 of 5).** Nothing essential left.

**Already in this folder (done, do not make again):** 16 product packshots. Only make the images listed below.

Palette for scenes: _white, navy, electric blue, lime._ Add: _"Phones and cases: unbranded, no logo or camera-maker mark on the back, screens off (black glass) or blank white."_

Volt draws only the category tiles and the about page photo. Its hero is a big word with the first featured product's packshot.

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- **scene-tile-1** (3:4, category: Clear cases; `categories-chips` crops it landscape on desktop and square on phones, so keep it centred): A phone in a clear magnetic case lying back-up on white, a navy phone body showing through the case, an electric-blue shadow edge, close on the corners. _Now: Pexels 13780411, a clear case on a blush phone on dark granite._
- **scene-tile-2** (3:4, category: Silicone cases; centred): Sage, pink, navy and black silicone cases stacked in a loose fan on white, a lime accent paper beneath. _Now: Pexels 32912373, purple, blue and white cases on black; dark against Volt's white page._
- **scene-tile-3** (3:4, category: Leather, wallet & rugged; centred): A brown leather case, a black faux-leather wallet flip case open with blank cards, and a black rugged case on its kickstand, on navy cloth. _Now: Pexels 19784109, one black rugged case with a ring stand on a desk._
- **scene-tile-4** (3:4, category: Protectors & straps; centred): A sheet of tempered glass with its fitting frame, a camera lens protector and a beaded phone strap beside a phone (screen off) on white. _Now: Pexels 11028408, a phone under a palm shadow; you can't see the protector._
- **scene-story** (4:5, the about page): A phone in a white bumper case, screen off, beside round glasses and a plain notebook on navy linen. _Now: Pexels 8100970, the same subject on black linen with a blank white screen._

**Later (optional):** first the scenes below, which this template does not show (they only replace Pexels links left in the pack's data), then one more angle per product.

- **scene-hero-wide** (16:9, space for text on one side) _(not drawn by Volt)_: A lilac silicone case on light wood beside two small plants. _Now: Pexels 2718446._
- **scene-hero-tall** (4:5, space for text at the top) _(not drawn by Volt)_: A red matte case on dry autumn leaves. _Now: Pexels 11059612._
- **scene-banner** (21:9, space for text in the middle) _(not drawn by Volt)_: A phone, screen off, on dark grained leather. _Now: Pexels 1350462._

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **clear-magnetic-case-2**: Clear Magnetic Case — the inside, showing the magnetic ring.
2. **sage-silicone-case-2**: Sage Silicone Case — side view showing the buttons.
3. **brown-leather-case-2**: Brown Genuine Leather Case — the inside, the soft lining.
4. **tempered-glass-protector-2**: Tempered Glass Protector with Fitting Frame — the glass lifted out of its frame.
5. **clear-slim-case-2**: Clear Slim Case — side view showing the thin edge.
6. **black-silicone-case-2**: Black Silicone Case — the inside, the soft lining.
7. **black-wallet-flip-case-2**: Black Faux Leather Wallet Flip Case — open flat, the card slots.
8. **camera-lens-protector-2**: Camera Lens Protector — the protector beside its applicator, from above.
9. **clear-bumper-case-2**: Clear Bumper Case with Reinforced Corners — a corner close.
10. **pink-silicone-case-2**: Pink Silicone Case — side view.
11. **tan-card-slot-case-2**: Tan Faux Leather Card Slot Case — the slot with a blank card half in.
12. **beaded-phone-strap-2**: Beaded Phone Strap — laid in a loop, from above.
13. **frosted-black-case-2**: Frosted Case with Black Edges — side view showing the black edge.
14. **navy-silicone-case-2**: Navy Silicone Case — the inside.
15. **black-rugged-case-2**: Black Rugged Case with Kickstand — the kickstand open, side view.
16. **crossbody-phone-lanyard-2**: Black Crossbody Phone Lanyard — the clip and the strap coiled.

---

### chargers-cables — Kabl (`kabl`), live — Done

**Save to: `.editions-inbox/00-live-templates/chargers-cables/`**

**Status: Done, in the template 2026-11-15 (5 of 5).** Nothing essential left.

**Already in this folder (done, do not make again):** 16 product packshots. Only make the images listed below.

Palette for scenes: _cool grey, navy, electric blue, soft yellow._ Add: _"Chargers and cables: unbranded, no printed watts, specs or marks on the plugs, phone screens off."_

Kabl draws the category tiles and the about page photo. Its hero is a search bar with no photo.

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- **scene-tile-1** (3:4, category: Chargers; portrait tile): A black GaN charger, a white 20 W charger and a black car charger standing in a row on cool grey, plugs facing the light. _Now: Pexels 16886336, white chargers in a power strip; faint embossed marks._
- **scene-tile-2** (3:4, category: Cables): A black braided USB-C cable, a white USB-C cable and a 3-in-1 cable coiled neatly side by side on navy cloth. _Now: Pexels 5208819, two white chargers with coiled cables on beige; it looks like the Chargers tile._
- **scene-tile-3** (3:4, category: Power banks): A black 20000 mAh power bank, a white magnetic one and a small pink one stacked on cool grey stone with a cable looped in front. _Now: Pexels 947407, a black battery on red leather; the red fights the palette._
- **scene-tile-4** (3:4, category: Wireless charging): A phone, screen off, lying on a round white charging pad beside a black 3-in-1 stand on a soft-yellow desk. _Now: Pexels 5083491, a phone on a pad; its screen shows a faint battery line._
- **scene-story** (4:5, the about page): A white charger, a braided USB-C cable and a grey power bank on pale marble, soft daylight. _Now: Pexels 3921706, the same subject; keep it so the alt still fits._

**Later (optional):** first the scenes below, which this template does not show (they only replace Pexels links left in the pack's data), then one more angle per product.

- **scene-hero-wide** (16:9, space for text on the right) _(not drawn by Kabl)_: A laptop corner, a black phone and a white charger with its cable coiled on beige. _Now: Pexels 5208870._
- **scene-hero-tall** (4:5, space for text at the top) _(not drawn by Kabl)_: A phone, screen off, on a bamboo stand beside a notebook on marble. _Now: Pexels 6373172._
- **scene-banner** (21:9, space for text in the middle) _(not drawn by Kabl)_: Two phones, screens off, charging side by side with white braided cables. _Now: Pexels 1028674._

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **black-65w-gan-charger-2**: Black 65W GaN Charger (2× USB-C + USB-A) — the ports side, close.
2. **black-braided-usb-c-cable-2m-2**: Black Braided USB-C Cable, 2 m — the plug and braid close.
3. **black-20000mah-power-bank-2**: Black 20000mAh Power Bank — the ports end.
4. **black-3-in-1-wireless-stand-2**: Black 3-in-1 Wireless Charging Stand — side view.
5. **white-20w-usb-c-charger-2**: White 20W USB-C Fast Charger — the port side and the pins.
6. **white-usb-c-cable-1m-2**: White USB-C Cable, 1 m — the two plugs close.
7. **white-10000mah-power-bank-2**: White 10000mAh Power Bank — the ports end.
8. **white-wireless-charging-pad-2**: White Wireless Charging Pad — side view showing its thin profile.
9. **white-dual-port-charger-2**: White Dual-Port Charger (USB-C + USB-A) — the ports close.
10. **white-usb-c-to-lightning-cable-2**: White USB-C to Lightning Cable (for iPhone) — the two plugs close.
11. **white-magnetic-power-bank-2**: White Magnetic Wireless Power Bank — the back, showing the magnetic ring.
12. **white-wireless-charging-stand-2**: White Wireless Charging Stand — side view.
13. **black-car-charger-2**: Black Car Charger — the ports end.
14. **black-3-in-1-cable-2**: Black 3-in-1 Braided Cable — the three tips fanned out.
15. **pink-mini-power-bank-2**: Pink Mini Power Bank — the port end.
16. **black-magnetic-car-mount-2**: Black Magnetic Wireless Car Mount — side view showing the vent clip.

---

### pc-gaming — Arena (`arena`), live — Done

**Save to: `.editions-inbox/00-live-templates/pc-gaming/`**

**Status: Done, in the template 2026-11-15 (7 of 7).** Nothing essential left.

**Already in this folder (done, do not make again):** 16 product packshots. Only make the images listed below.

Palette for scenes: _near-black, violet light, lime accent, cool graphite._ Add: _"Gaming gear: unbranded, RGB glow soft and violet, no logos on mice, headsets or controllers, monitors off or showing a plain dark gradient."_

Arena's page is dark, so its about page shows `photos.dark.story`. The light `story` is shown by no look.

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- ✓ **scene-hero-wide** (16:9, `hero-fullbleed` on the dark page: the copy reads over the dark upper half; phones crop it tall from the centre): A dark gaming desk in the lower third: a plain keyboard, a mouse, a headset on a stand and one wide curved monitor that is off, with a soft violet wall glow, a calm near-black space above for text. _Now: Pexels 1820328, three monitors showing a mountain dawn (lit screens with content)._
- **scene-tile-1** (3:4, category: Keyboards; portrait tile): A black mechanical keyboard, keycaps lit from below in violet to lime, close and angled on a dark desk mat. _Now: Pexels 37722338, keycaps lit blue to pink._
- **scene-tile-2** (3:4, category: Mice): A black honeycomb lightweight mouse side-on on a dark mat, a violet glow behind it. _Now: Pexels 19120448, a black mouse with a red monitor glow._
- **scene-tile-3** (3:4, category: Headsets & audio): A black gaming headset with a boom mic on a headset stand, a dark desk, violet rim light, nothing behind it. _Now: Pexels 7858756, a black and red headset with a blurred screen behind it._
- **scene-tile-4** (3:4, category: Controllers & desk gear): A black wireless gamepad and a USB desk microphone on a dark desk mat, a lime light edge. _Now: Pexels 27271924, one pale grey controller on a dark mat._
- **scene-story-dark** (4:5, Arena's about page, `photos.dark.story`): An empty dark game lounge with two low armchairs and two white controllers on a small lime table, violet ceiling light. _Now: Pexels 7862237, two white controllers on a yellow table._
- **scene-video-poster** (16:9, the `video-shop` player; with no video file the poster shows as a still above the product row, so keep the subject centred): A white wireless mouse and a white compact keyboard on a black desk mat, a soft violet glow from one side. _Now: Pexels 17821147, a lone white mouse on black._

**Later (optional):** first the scenes below, which this template does not show (they only replace Pexels links left in the pack's data), then one more angle per product.

- **scene-hero-tall** (4:5, space for text at the top) _(not drawn by Arena)_: A white and red mechanical keyboard on navy. _Now: Pexels 13728045._
- **scene-banner** (21:9, space for text in the middle) _(not drawn by Arena)_: A black controller in low violet light. _Now: Pexels 14205160._
- **scene-story** (4:5, space for text at the top) _(not drawn by Arena, the light story)_: A light corner desk by a window: a curved monitor that is off, a headset on a stand, a controller and plants. _Now: Pexels 28350931._

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **black-full-size-gaming-keyboard-2**: Black Full-Size Gaming Keyboard with Wrist Rest — side profile showing the key height.
2. **white-wireless-gaming-mouse-2**: White Wireless Gaming Mouse — side view showing the thumb buttons.
3. **black-gaming-headset-boom-mic-2**: Black Gaming Headset with Boom Mic — side view with the mic lowered.
4. **black-wireless-gamepad-2**: Black Wireless Gamepad — the top edge, showing the triggers.
5. **pink-compact-mechanical-keyboard-2**: Pink Compact Mechanical Keyboard — side profile.
6. **black-honeycomb-lightweight-mouse-2**: Black Honeycomb Lightweight Mouse — from above, the honeycomb shell.
7. **black-red-gaming-headset-2**: Black and Red Gaming Headset — the ear cushions from the inside.
8. **black-usb-desk-microphone-2**: Black USB Desk Microphone — side view on its stand.
9. **black-mechanical-keyboard-white-keycaps-2**: Black Mechanical Keyboard with White Keycaps — a corner close, the switches showing.
10. **black-wired-gaming-mouse-2**: Black Wired Gaming Mouse — side view with the cable.
11. **white-gaming-headset-boom-mic-2**: White Gaming Headset with Boom Mic — side view.
12. **black-xl-desk-mousepad-2**: Black Large Desk Mousepad — rolled half open, showing the stitched edge.
13. **white-compact-mechanical-keyboard-2**: White Compact Mechanical Keyboard — side profile.
14. **black-vertical-ergonomic-mouse-2**: Black Vertical Ergonomic Mouse — the side where the thumb rests.
15. **black-gaming-earbuds-case-2**: Black Gaming Earbuds — the case open with the earbuds inside, from above.
16. **black-headset-stand-2**: Black Headset Stand — side view, empty.

---

### lighting-smart-home — Zaki (`zaki`), live — Done

**Save to: `.editions-inbox/00-live-templates/lighting-smart-home/`**

**Status: Done, in the template 2026-11-15 (6 of 6).** Nothing essential left.

**Already in this folder (done, do not make again):** 12 product packshots. Only make the images listed below.

Palette for scenes: _pale green-grey walls, deep green, teal, warm yellow lamplight; bright daytime rooms._ Add: _"Lighting: lamps lit softly even in daylight, no visible brand on bulbs or plugs, phone and hub screens off; Egyptian flats, tiled or wood floors, no clutter."_

Zaki shows the pack's **`perLook.zaki`** store (Nawwara) and its photos. The pack's own photos (Dayy: hero 7045363 and 11125319, tiles 20056503, 13806238, 34771394, 29099976, banner 5400775, story 38014632, dark story 14161060) belong to `nour`, the other look, so they are not listed here.

Scenes (replace the Pexels photos; save as `scene-<slot>.png`)

- **scene-hero-wide** (16:9, `hero-halves`: cropped square from the centre on desktop beside the copy half, landscape on phones; no text space needed, centre the lights): A bright white kitchen in a Cairo flat, three black dome pendants lit warm over a pale green-grey island, morning daylight. _Now: Pexels 6283972, a white kitchen with three black pendants over the island; keep the subject._
- **scene-tile-1** (3:4, category: Pendants & chandeliers; `categories-feature-list` crops it landscape, so keep the lights in the middle band): Two clear glass globe pendants and a rattan dome lit over a wooden dining table in daylight. _Now: Pexels 12202390, clear glass pendants over a kitchen._
- **scene-tile-2** (3:4, category: Floor lamps): A wooden tripod floor lamp lit beside a deep green armchair against a pale panelled wall. _Now: Pexels 11545385, a pale floor lamp by a blue panelled wall; the blue is off palette._
- **scene-tile-3** (3:4, category: Table & desk lamps): A black metal desk lamp and a terracotta mushroom lamp, both lit, on a light wood desk in sunlit leaf shadows. _Now: Pexels 31410610, a wooden desk lamp in leaf shadows._
- **scene-tile-4** (3:4, category: Smart lighting): Warm teal-to-amber LED strip glowing under a floating shelf, a smart bulb lit in a white ceramic lamp and a phone face-down beside it. _Now: Pexels 28940512, bulbs, a plug and a camera on white; flat, and the camera isn't sold._
- **scene-story** (4:5, the about page): A lit white ceramic table lamp beside a potted plant on a light wooden desk against a pale green-grey wall, warm afternoon light. _Now: Pexels 32543097, a lit table lamp beside a plant on a wooden desk._

**Later (optional):** first the scenes below, which this template does not show (they only replace Pexels links left in the pack's data), then one more angle per product.

- **scene-hero-tall** (4:5, space for text at the top) _(not drawn by Zaki)_: A pale floor lamp lit in a bright corner by a window. _Now: Pexels 6508354._
- **scene-banner** (21:9, space for text in the middle) _(not drawn by Zaki)_: A long bright living room with three lamps lit at different heights. _Now: Pexels 5849392._

Product angles (optional, one more view each; the bold name is the file, `<slug>-2.png`, same master prompt, "show the same product from <angle>")

1. **brass-table-lamp-linen-shade-2**: Brass Table Lamp with Linen Shade — lit, three-quarter view.
2. **gold-three-ring-chandelier-2**: Gold Three-Ring Chandelier — from below, the rings stacked.
3. **black-arc-floor-lamp-2**: Black Arc Floor Lamp — side view showing the full arc.
4. **smart-led-strip-5m-2**: 5 m Smart LED Strip — the reel half unrolled, lit warm.
5. **glass-globe-pendant-light-2**: Glass Globe Pendant Light — lit.
6. **white-smart-led-bulb-2**: White Smart LED Bulb — lit warm, side view.
7. **wood-tripod-floor-lamp-2**: Wooden Tripod Floor Lamp — lit, three-quarter view.
8. **black-metal-desk-lamp-2**: Black Metal Desk Lamp — side view with the arm raised.
9. **rattan-dome-pendant-light-2**: Rattan Dome Pendant Light — lit, from slightly below.
10. **amber-filament-smart-bulb-2**: Amber Filament Smart Bulb — lit, the filament glowing.
11. **gold-slim-floor-lamp-2**: Slim Gold Floor Lamp — the shade close, lit.
12. **white-ceramic-table-lamp-2**: White Ceramic Table Lamp — lit.
13. **black-gold-dome-pendant-light-2**: Black and Gold Dome Pendant Light — from below, the gold inside lit.
14. **white-smart-night-lamp-2**: White Smart Night Lamp — lit soft warm.
15. **paper-column-floor-lamp-2**: Paper Column Floor Lamp — lit, the paper glowing.
16. **terracotta-mushroom-table-lamp-2**: Terracotta Mushroom Table Lamp — lit, side view.

---

## Later waves: every other niche (2026-11-12)

The rest of the platform's niches, so you can make photos ahead of time. Same rules: one ChatGPT chat per niche with the master prompt for its products (numbered in the order to save them), a second chat with the scene master prompt for the 8 scenes, files in `.editions-inbox/<wave>/<niche>/`. Make only what is above each niche's "Later (optional)" line. Each wave is one industry; I pick and redesign one template per niche when its photos arrive (`docs/systems/one-template-per-niche.md` §4), and switch the industry when all its niches are in.

| Wave | Industry           | Niches | Niche ids                                                                         | Essential images |
| ---- | ------------------ | ------ | --------------------------------------------------------------------------------- | ---------------- |
| 2    | Beauty             | 5      | skincare, makeup, perfumes, haircare, mens-grooming                               | 105              |
| 3    | Home               | 5      | furniture, bedding-textiles, decor, plants-garden, home-organisation              | 104              |
| 4    | Kitchen            | 4      | cookware, tableware, coffee-gear, kitchen-appliances                              | 80               |
| 5    | Food               | 6      | grocery, fresh-produce, meat-poultry, bakery, spices-herbs, fast-food             | 120              |
| 6    | Sweets             | 4      | oriental-sweets, chocolate-cakes, coffee-beans, dates-nuts                        | 84               |
| 7    | Kids               | 4      | toys, baby-essentials, kids-gifts, school-supplies                                | 84               |
| 8    | Sports             | 6      | gym-fitness, football, running, cycling, outdoor-camping, yoga                    | 120              |
| 9    | Health             | 3      | vitamins-supplements, pharmacy-care, medical-devices                              | 64               |
| 10   | Pets               | 3      | pet-food, pet-accessories, fish-birds                                             | 68               |
| 11   | Auto               | 6      | car-accessories, car-care, tyres-batteries, motorcycle, car-interior, ev-charging | 120              |
| 12   | Handmade           | 4      | handmade-gifts, ceramics, candles-soap, crochet-embroidery                        | 88               |
| 13   | Books & stationery | 3      | books, stationery, kids-books                                                     | 64               |

## Wave 2: Beauty (5 niches)

### skincare, template pure — Done

**Save to: `.editions-inbox/02-wave-2-beauty/skincare/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

**Status: Done, in the template 2026-11-15 (20 of 20).** The `sheet-masks-set` packshot came back as three sachets with a set of travel minis, so the product is named "Sheet Masks and Travel Minis Set".

Palette for scenes: _milky white, pale peach, soft clay, sea-glass green._ Add: _"Skincare: plain unlabelled bottles, jars and tubes in frosted glass or soft matte plastic, caps closed, no text, no printed lines or logos on any container."_

Cleansers & toners

1. **foaming-face-cleanser**: A plain unlabelled white pump bottle of foaming face cleanser.
2. **gel-cleanser-tube**: A plain unlabelled soft peach squeeze tube of gel cleanser, standing on its cap.
3. **rose-water-toner**: A plain unlabelled clear glass bottle of pale pink rose water toner with a white cap.

Serums 5. **vitamin-c-serum**: A plain unlabelled amber glass dropper bottle of serum. 6. **hyaluronic-serum**: A plain unlabelled frosted glass dropper bottle of clear serum. 7. **niacinamide-serum**: A plain unlabelled white dropper bottle of serum with a matte white bulb.

Moisturisers 9. **day-cream-jar**: A plain unlabelled round white jar of moisturiser, lid closed. 10. **open-gel-cream-jar**: A plain unlabelled frosted glass jar of light gel cream, lid off beside it, the cream smooth. 11. **eye-cream-tube**: A small plain unlabelled peach tube of eye cream with a metal tip.

Sunscreen & masks 13. **sunscreen-spf-tube**: A plain unlabelled white squeeze tube of sunscreen with an orange cap. 14. **clay-face-mask-jar**: A plain unlabelled shallow jar of green clay mask, lid off, the clay surface smooth. 15. **sheet-masks-set**: Three plain unlabelled pastel foil sachets of sheet masks fanned out.

Scenes

- **scene-hero-wide**: Frosted serum bottles and a cream jar on a pale clay stone ledge with water ripples of light and a sprig of eucalyptus, space for text on the left.
- **scene-hero-tall**: One amber dropper bottle on a wet sea-glass green tile with soft morning light, space for text at the top.
- **scene-tile-1**: A cleanser bottle and a rose water toner by a white basin with a folded linen towel.
- **scene-tile-2**: Three dropper bottles standing in a row on a peach plaster shelf, side light.
- **scene-tile-3**: An open cream jar on a round travertine tray with a little dried flower.
- **scene-tile-4**: A sunscreen tube and a clay mask jar on a sunny balcony ledge with a palm leaf shadow.
- **scene-banner**: A long white marble bathroom shelf with skincare bottles spaced out, calm and wide.
- **scene-story**: A small clean workshop bench with glass beakers, empty bottles, aloe leaves and clay powder in bowls.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **micellar-water-bottle**: A plain unlabelled tall clear bottle of micellar water with a flip cap.
5. **night-repair-oil**: A plain unlabelled small dark green glass bottle of face oil with a dropper.
6. **shea-body-lotion**: A plain unlabelled cream pump bottle of body lotion.
7. **lip-balm-tin**: A small plain unlabelled round silver tin of lip balm, open, the balm inside.

---

### makeup, template beauty-bold — Partial

**Save to: `.editions-inbox/02-wave-2-beauty/makeup/`**

**Essential: 24 images** (8 scenes, 16 products: the template shows a row of four per category).

**Status: Partial (24 of 25, received 2026-11-15).** The 24 essential images are in the folder and uploaded, and Beauty Bold is converted, but its hero carousel has three wide slides: slide 2 uses `scene-banner`, slide 3 needs **`scene-hero-3`** (below). The pack goes in as soon as it arrives.

Palette for scenes: _deep rose, warm nude, black lacquer, soft gold._ Add: _"Makeup: generic unbranded cases in plain colours, no embossing, no logo on caps or compacts; lipsticks shown with the bullet up, compacts open when asked."_

Lips

1. **red-matte-lipstick**: A red matte lipstick in a plain gold case, cap off beside it, the bullet up.
2. **nude-lipstick**: A warm nude lipstick in a plain black case, cap off, the bullet up.
3. **pink-lip-gloss**: A plain unlabelled clear tube of pink lip gloss with its wand lying beside it.
4. **lip-liner-trio**: Three wooden lip liner pencils in nude, rose and berry, laid diagonally.

Face 5. **liquid-foundation-bottle**: A plain unlabelled frosted glass bottle of beige liquid foundation with a black pump. 6. **pressed-powder-compact**: A round black compact of pressed powder, open, the mirror showing only white. 7. **blush-compact**: A square plain compact of rose blush, open. 8. **concealer-wand**: A plain unlabelled concealer tube with its doe-foot applicator beside it.

Eyes 9. **nude-eyeshadow-palette**: An open plain black eyeshadow palette of twelve nude and bronze shades, smooth pans. 10. **black-mascara**: A plain unlabelled black mascara tube with the wand lying beside it. 11. **liquid-eyeliner-pen**: A plain black liquid eyeliner pen, cap off. 12. **kohl-pencil**: A black kohl eye pencil in plain wood, sharpened.

Brushes & tools 13. **makeup-brush-set**: Seven makeup brushes with black handles and gold ferrules fanned out. 14. **beauty-sponge-trio**: Three teardrop makeup sponges in pink, nude and black. 15. **brush-roll-case**: A black faux-leather brush roll case, partly unrolled with brushes inside. 16. **eyelash-curler**: A plain gold eyelash curler lying flat.

Scenes

- **scene-hero-wide**: Lipsticks, an open palette and a powder compact on a deep rose satin cloth with soft gold light, space for text on the right.
- **scene-hero-tall**: A single red lipstick standing on a black lacquer tray with a strong soft shadow, space for text at the top.
- **scene-tile-1**: Lipsticks and glosses standing in a small brass cup on a nude plaster table.
- **scene-tile-2**: A foundation bottle and an open compact on a vanity with a round mirror showing only a plain wall.
- **scene-tile-3**: An open eyeshadow palette beside mascara and eyeliner on rose silk, from above.
- **scene-tile-4**: Makeup brushes in a ceramic cup on a vanity table by a window.
- **scene-banner**: A long dressing table with makeup spaced along it, warm gold side light.
- **scene-story**: A calm makeup studio counter with clean brushes drying on a towel, empty palettes and swatch cards with plain colour.
- **scene-hero-3** (16:9, carousel slide 3, brushes and tools; phones crop it tall from the centre, so keep the subject in the middle third): Makeup brushes with black handles and gold ferrules fanned on deep rose satin beside three makeup sponges, soft gold side light.

**Later (optional):** the premium kit and second angles (see "Later (optional)" at the end of this file).

---

### perfumes, template perfumes-bold — Partial

**Save to: `.editions-inbox/02-wave-2-beauty/perfumes/`**

**Essential: 21 images** (8 scenes, 13 products: three per category, plus a fourth in the first category, whose row shows four).

**Status: Partial (21 of 23, received 2026-11-15).** The 21 essential images are in the folder and uploaded. Perfumes Bold also draws a single-bottle anatomy photo with three note dots and a spotlight photo, which no essential scene can fill (a pack never shows one photo twice): make **`scene-anatomy`** and **`scene-spot-photo`** (below).

Palette for scenes: _deep amber, smoked oud brown, ivory, antique brass._ Add: _"Perfume: plain unlabelled glass bottles in simple generic shapes (cylinder, square, round), no engraving, never a copy of a known perfume bottle or cap; liquid colour visible."_

Eau de parfum

1. **amber-square-perfume**: A plain unlabelled square glass bottle of amber perfume with a black cap.
2. **clear-cylinder-perfume**: A plain unlabelled tall clear glass cylinder bottle of pale perfume with a silver cap.
3. **rose-round-perfume**: A plain unlabelled round flat glass bottle of pale pink perfume with a gold cap.
4. **dark-oud-perfume**: A plain unlabelled heavy dark smoked-glass bottle of perfume with a wooden cap.

Oud & oils 5. **oud-oil-vial**: A small plain unlabelled cut-glass vial of oud oil with a gold stopper. 6. **musk-roll-on-oil**: A plain unlabelled slim glass roll-on of white musk oil. 7. **attar-oil-set**: Three small plain unlabelled glass attar bottles with gold tops on a wooden tray.

Bakhoor & burners 9. **brass-incense-burner**: A brass mabkhara incense burner with a domed perforated lid, unlit. 10. **wood-incense-burner**: A dark wood and brass square incense burner, unlit. 11. **bakhoor-tin**: A plain unlabelled round brass tin of bakhoor pieces, open.

Body mists & gift sets 13. **body-mist-spray**: A plain unlabelled tall frosted spray bottle of peach body mist. 14. **body-splash-bottle**: A plain unlabelled clear flip-cap bottle of pale blue body splash. 15. **perfume-gift-box**: A plain black gift box, lid off, with two unlabelled perfume bottles in ivory satin.

Scenes

- **scene-hero-wide**: An amber perfume bottle on an antique brass tray with curls of incense smoke and warm evening light, space for text on the left.
- **scene-hero-tall**: A dark oud bottle on a carved wood box against an ivory wall with a mashrabiya shadow, space for text at the top.
- **scene-tile-1**: Three perfume bottles on an ivory marble plinth, soft side light.
- **scene-tile-2**: Oud oil vials and wood chips on a brass plate on dark wood.
- **scene-tile-3**: A brass incense burner with gentle smoke in a dim room with warm lamp light.
- **scene-tile-4**: A perfume gift box open on ivory satin with dried rose petals.
- **scene-banner**: A long dark wood shelf with perfume bottles spaced out and soft amber backlight.
- **scene-story**: An old perfumer's counter in a souk without signs, rows of plain glass bottles and brass funnels.
- **scene-anatomy** (4:5, shown portrait at most 480 px wide, with three note dots): One plain unlabelled square glass perfume bottle of amber perfume with a heavy black cap, standing alone, centred and large on an ivory backdrop, soft side light. The dots point at the cap (about 49% from the left, 15% from the top), the juice in the middle of the glass (50, 58) and the thick glass base (50, 85), so keep the cap at the top and the base near the bottom.
- **scene-spot-photo** (4:5, beside the three newest products; portrait on desktop, landscape on phones: keep the bottles centred): Three small plain attar bottles with gold tops and a brass dish of oud chips on warm amber fabric in golden evening light.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

8. **oud-wood-chips-jar**: A plain unlabelled glass jar of dark oud wood chips, lid off.
9. **incense-charcoal-tongs**: A small brass tongs and a pack of round charcoal tablets in a plain white box.
10. **travel-perfume-atomiser**: A plain gold refillable travel perfume atomiser.

---

### haircare, template botanica — Partial

**Save to: `.editions-inbox/02-wave-2-beauty/haircare/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

**Status: Partial (16 of 20, received 2026-11-15).** Make again: **`cream-hair-dryer`**, **`henna-powder-bag`**, **`keratin-treatment-kit`**, **`wooden-paddle-brush`**: each came back as a crowded set (bottles, brushes, a straightener or a dryer around the product) instead of the one product on white. Send each prompt again with "only this one product, nothing else in the frame".

Palette for scenes: _olive green, warm cream, honey, pale terracotta._ Add: _"Hair care: plain unlabelled bottles, jars and tubes, no text; tools unbranded with cables neatly coiled."_

Shampoo & conditioner

1. **olive-shampoo-bottle**: A plain unlabelled olive green pump bottle of shampoo.
2. **cream-conditioner-bottle**: A plain unlabelled cream flip-cap bottle of conditioner.
3. **curly-hair-shampoo**: A plain unlabelled honey-coloured squeeze bottle of curl shampoo.

Oils & serums 5. **argan-hair-oil**: A plain unlabelled amber glass bottle of hair oil with a dropper. 6. **rosemary-hair-oil**: A plain unlabelled clear glass bottle of golden oil with a rosemary sprig inside. 7. **hair-serum-pump**: A plain unlabelled small frosted pump bottle of hair serum.

Masks & treatments 9. **hair-mask-jar**: A plain unlabelled wide cream jar of hair mask, lid off, the mask smooth. 10. **keratin-treatment-kit**: Two plain unlabelled white bottles and a tub of a keratin kit, standing together. 11. **henna-powder-bag**: A clear unlabelled bag of green henna powder, sealed.

Tools 13. **cream-hair-dryer**: A cream and gold hair dryer with a nozzle. 14. **ceramic-curling-wand**: A black ceramic curling wand with its cable coiled. 15. **wooden-paddle-brush**: A wooden paddle hair brush with rubber pins.

Scenes

- **scene-hero-wide**: Shampoo and oil bottles on a pale terracotta bathroom shelf with olive branches and soft sun, space for text on the right.
- **scene-hero-tall**: One amber hair oil bottle beside a rosemary sprig on cream linen, warm light, space for text at the top.
- **scene-tile-1**: Shampoo and conditioner bottles on the edge of a cream tiled bath with water droplets.
- **scene-tile-2**: Hair oil bottles on a honey wood tray with olives and rosemary.
- **scene-tile-3**: An open hair mask jar beside a folded towel and a wooden comb.
- **scene-tile-4**: A hair dryer and a curling wand resting on a terracotta vanity.
- **scene-banner**: A long sunlit bathroom counter with haircare bottles spaced along it.
- **scene-story**: A small mixing room with copper pots, glass jars of oils, dried herbs and henna powder in bowls.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **shampoo-bar**: A round honey-coloured solid shampoo bar on a small wooden dish.
5. **leave-in-spray**: A plain unlabelled cream spray bottle of leave-in conditioner.
6. **hair-cream-bath-tub**: A plain unlabelled terracotta tub of hair cream bath, lid on.
7. **wide-tooth-comb**: A honey-coloured wide-tooth wooden comb.

---

### mens-grooming, template barber — Done

**Save to: `.editions-inbox/02-wave-2-beauty/mens-grooming/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

**Status: Done, in the template 2026-11-15 (20 of 20).**

Palette for scenes: _charcoal, cognac leather, slate, brushed chrome._ Add: _"Grooming: plain unlabelled bottles, tins and jars, tools unbranded, no blades exposed beyond what is normal for the product."_

Shaving

1. **chrome-safety-razor**: A brushed chrome double-edge safety razor, standing.
2. **shaving-brush**: A shaving brush with a dark wood handle and soft bristles.
3. **shaving-cream-jar**: A plain unlabelled black jar of shaving cream, lid off, the cream white.

Beard care 5. **beard-oil-dropper**: A plain unlabelled dark glass dropper bottle of beard oil. 6. **beard-balm-tin**: A plain unlabelled round black tin of beard balm, open. 7. **beard-comb-wood**: A dark wood beard comb.

Clippers & trimmers 9. **cordless-hair-clipper**: A black cordless hair clipper with a guard on, standing. 10. **foil-shaver**: A charcoal foil shaver with its cap on. 11. **nose-ear-trimmer**: A slim silver nose and ear trimmer.

Hair styling 13. **matte-hair-clay-tin**: A plain unlabelled round slate tin of hair clay, open. 14. **pomade-jar**: A plain unlabelled amber glass jar of pomade with a black lid. 15. **barber-comb-set**: Three black barber combs in different sizes.

Scenes

- **scene-hero-wide**: A safety razor, a shaving brush and an aftershave on a slate counter in a dark barber-style bathroom with warm side light, space for text on the left.
- **scene-hero-tall**: A beard oil bottle on a cognac leather tray against a charcoal wall, space for text at the top.
- **scene-tile-1**: A shaving set on a chrome stand by a basin with a folded towel.
- **scene-tile-2**: Beard oil, balm and a comb on a walnut board.
- **scene-tile-3**: A clipper and trimmer resting on a charcoal stone shelf.
- **scene-tile-4**: Open clay and pomade tins on a slate tray, from above.
- **scene-banner**: A long barber counter with grooming tools lined up, a big empty chair softly blurred.
- **scene-story**: An empty classic barber shop in Cairo with a leather chair, chrome tools on a tray and a mirror reflecting only the room.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **aftershave-bottle**: A plain unlabelled square glass bottle of blue aftershave with a black cap.
5. **boar-bristle-beard-brush**: An oval boar-bristle beard brush with a walnut back.
6. **clipper-guards-set**: A set of eight black clipper guards in graduated sizes laid in a row.
7. **grooming-travel-bag**: A cognac leather grooming travel bag, closed.

---

## Wave 3: Home (5 niches)

### furniture, template furniture-luxe — Done

**Save to: `.editions-inbox/03-wave-3-home/furniture/`**

**Essential: 24 images** (8 scenes, 16 products: the template shows a row of four per category).

**Status: Done, in the template 2026-11-15 (24 of 24).**

Palette for scenes: _warm walnut, oatmeal bouclé, travertine beige, deep forest green._ Add: _"Furniture: one piece alone, three-quarter view from slightly above, the whole piece in frame, no cushions with prints, no objects on it unless stated, unbranded."_

Living room

1. **oatmeal-three-seat-sofa**: An oatmeal fabric three-seat sofa with low wooden legs.
2. **green-velvet-armchair**: A deep forest green velvet armchair with a rounded back.
3. **l-shape-corner-sofa**: A light grey L-shaped corner sofa (rokna) with a chaise on the right.
4. **round-travertine-coffee-table**: A round travertine stone coffee table on a thick pedestal.

Bedroom 5. **upholstered-queen-bed**: A beige upholstered queen bed with a tall padded headboard, made with plain white bedding. 6. **walnut-nightstand**: A walnut two-drawer nightstand with brass knobs. 7. **oak-sliding-wardrobe**: A light oak two-door sliding wardrobe, doors closed. 8. **cane-dresser**: A walnut chest of six drawers with woven cane fronts.

Dining 9. **oval-oak-dining-table**: An oval light oak dining table for six on tapered legs, bare. 10. **boucle-dining-chair**: An oatmeal bouclé dining chair with walnut legs. 11. **walnut-sideboard**: A long low walnut sideboard with fluted doors. 12. **rattan-bar-stool**: A rattan counter stool with a black metal frame.

Office & storage 13. **oak-writing-desk**: A slim light oak writing desk with one drawer. 14. **ergonomic-office-chair**: A black mesh ergonomic office chair on castors. 15. **open-oak-bookcase**: A tall open light oak bookcase, empty. 16. **tv-unit-walnut**: A low walnut TV unit with two closed cabinets, nothing on top.

Scenes

- **scene-hero-wide**: A sunlit Cairo apartment living room with an oatmeal sofa, a travertine coffee table and tall windows with sheer curtains, space for text on the left.
- **scene-hero-tall**: A green velvet armchair by an arched window with a long afternoon light patch on a terrazzo floor, space for text at the top.
- **scene-tile-1**: A corner sofa in a calm living room with a jute rug.
- **scene-tile-2**: A made bed with a walnut nightstand and a linen lamp in morning light.
- **scene-tile-3**: An oak dining table with bouclé chairs under a paper pendant lamp.
- **scene-tile-4**: An oak desk and an office chair by a window with a plant.
- **scene-banner**: A wide open-plan room with sofa, dining table and sideboard in soft daylight, seen straight on.
- **scene-story**: A carpentry workshop in Damietta with wood planks, clamps, a half-finished chair frame and sawdust in the sunlight.

**Later (optional):** the premium kit and second angles (see "Later (optional)" at the end of this file).

---

### bedding-textiles, template mafrash — Done

**Save to: `.editions-inbox/03-wave-3-home/bedding-textiles/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

**Status: Done, in the template 2026-11-15 (20 of 20).**

Palette for scenes: _crisp white, dusty blue, sand linen, soft sage._ Add: _"Textiles: neatly folded and stacked, or laid flat seen from straight above, edges straight, no labels or tags, no prints with words."_

Bed sheets & sets

1. **white-cotton-sheet-set**: A white cotton bed sheet set folded in a neat stack with two pillowcases on top.
2. **dusty-blue-sheet-set**: A dusty blue percale sheet set, folded and stacked.
3. **sand-linen-duvet-cover**: A sand washed-linen duvet cover set, folded and stacked.

Duvets & blankets 5. **white-quilted-duvet**: A thick white quilted duvet, folded in thirds. 6. **sage-knit-throw**: A sage chunky knit throw blanket, loosely folded. 7. **grey-fleece-blanket**: A soft grey fleece blanket, folded in a square.

Pillows & towels 9. **white-bed-pillow**: A plump white rectangular bed pillow, lying flat. 10. **linen-cushion-cover**: A sand linen cushion with a plain piped edge. 11. **white-towel-stack**: Three white cotton bath towels folded and stacked by size.

Curtains & rugs 13. **sheer-white-curtain**: A sheer white curtain panel, folded with its top tape showing. 14. **blackout-curtain-blue**: A dusty blue blackout curtain panel, folded. 15. **jute-round-rug**: A round natural jute rug, seen from above.

Scenes

- **scene-hero-wide**: A freshly made bed in white and dusty blue linens in a bright bedroom with tall windows and sheer curtains moving slightly, space for text on the right.
- **scene-hero-tall**: Folded sheets stacked on a wooden stool by a window with soft morning light, space for text at the top.
- **scene-tile-1**: A bed made with sand linen, softly rumpled, seen from the side.
- **scene-tile-2**: A sage knit throw draped over the end of a bed.
- **scene-tile-3**: White towels folded on a wooden bathroom ladder by a basin.
- **scene-tile-4**: Sheer curtains in sunlight over a jute rug on a terrazzo floor.
- **scene-banner**: A long linen cupboard with open shelves of folded sheets in white, blue, sand and sage.
- **scene-story**: A textile workshop with bolts of cotton and linen, a sewing machine and folded samples on a long table.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **striped-sheet-set**: A white and sage fine-striped sheet set, folded and stacked.
5. **sand-bed-coverlet**: A sand quilted coverlet with diamond stitching, folded.
6. **blue-bath-towel-set**: A dusty blue bath towel, hand towel and face cloth, folded and stacked.
7. **cream-shaggy-rug**: A rectangular cream shaggy rug, seen from above.

---

### decor, template rokn — Done

**Save to: `.editions-inbox/03-wave-3-home/decor/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

**Status: Done, in the template 2026-11-15 (20 of 20).**

Palette for scenes: _terracotta, ivory plaster, black iron, dried-grass gold._ Add: _"Decor: unbranded objects; wall art shows abstract shapes or landscapes only, no faces, no letters or calligraphy; mirrors reflect only plain white; clocks have plain faces with simple marks, no numbers."_

Wall art & frames

1. **abstract-canvas-print**: A framed canvas of soft terracotta and ivory abstract shapes, front view.
2. **desert-landscape-print**: A framed print of a minimal desert dune landscape in a thin oak frame.
3. **black-frame-set**: Three empty thin black picture frames of different sizes, leaning together.

Vases & pottery 5. **terracotta-amphora-vase**: A tall terracotta vase with a matte unglazed finish. 6. **ivory-ribbed-vase**: An ivory ceramic ribbed vase. 7. **black-bud-vase-trio**: Three small black ceramic bud vases of different heights.

Mirrors & clocks 9. **round-arched-mirror**: A tall arched wall mirror in a thin black iron frame, reflecting only plain white. 10. **rattan-sunburst-mirror**: A round rattan sunburst mirror, reflecting only plain white. 11. **wood-wall-clock**: A round walnut wall clock with a plain face, simple marks and black hands, no numbers.

Candles & accents 13. **brass-ramadan-lantern**: A brass fanoos lantern with coloured glass panes, unlit. 14. **ceramic-candle-holders**: Two terracotta candle holders with ivory pillar candles, unlit. 15. **marble-decor-bowl**: A shallow white marble decorative bowl, empty.

Scenes

- **scene-hero-wide**: An ivory plaster wall with an arched mirror, a terracotta vase of dried grass and a low wooden bench, warm afternoon sun, space for text on the left.
- **scene-hero-tall**: A brass lantern on a terracotta floor with patterned light cast on an ivory wall, space for text at the top.
- **scene-tile-1**: An abstract canvas above a low console in a calm living room.
- **scene-tile-2**: Vases of different heights on a plaster shelf with dried grass.
- **scene-tile-3**: A rattan mirror and a wall clock on an ivory wall above a cane chair.
- **scene-tile-4**: Lanterns and candle holders grouped on a wooden tray at dusk.
- **scene-banner**: A long plaster niche shelf with pottery and dried flowers spaced along it.
- **scene-story**: A pottery studio with a wheel, unglazed terracotta vases drying on shelves and clay dust in sunlight.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **woven-wall-hanging**: A cream macramé wall hanging on a wooden rod.
5. **dried-pampas-bunch**: A bunch of dried pampas grass in a clear glass vase.
6. **iron-wall-clock**: A large black iron open-frame wall clock with no numbers.
7. **wooden-bead-garland**: A natural wooden bead garland with a tassel, laid in a curve.

---

### plants-garden, template zarea — Partial

**Save to: `.editions-inbox/03-wave-3-home/plants-garden/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

**Status: Partial (8 of 20, received 2026-11-15).** The 8 scenes are fine, but **all twelve product photos must be made again**: each came back with extra things around the product (bags of soil and pebbles, seed packets, other plants or tools). Send each prompt again in a fresh chat with "only this one product on white, nothing else in the frame".

Palette for scenes: _leaf green, sun-baked terracotta, whitewash, warm sand._ Add: _"Plants: healthy, real, shown in a plain pot fully in frame; seed packets, soil and fertiliser in plain unlabelled paper or clear bags with no text."_

Indoor plants

1. **monstera-in-pot**: A monstera plant in a white ceramic pot.
2. **snake-plant-pot**: A tall snake plant in a terracotta pot.
3. **fiddle-leaf-fig**: A small fiddle-leaf fig tree in a woven basket pot.

Succulents & cacti 5. **succulent-trio**: Three small succulents in matching terracotta pots. 6. **barrel-cactus**: A round barrel cactus in a sand-coloured concrete pot. 7. **aloe-vera-pot**: An aloe vera plant in a whitewashed clay pot.

Pots & planters 9. **terracotta-pot-set**: Three empty terracotta pots in graduated sizes with saucers. 10. **white-ceramic-planter**: An empty white ceramic planter on short wooden legs. 11. **rattan-plant-basket**: An empty woven rattan plant basket.

Seeds & garden tools 13. **seed-packets-set**: Four plain unlabelled kraft paper seed packets fanned out. 14. **potting-soil-bag**: A plain unlabelled clear bag of dark potting soil, sealed. 15. **garden-hand-tools**: A trowel, a hand fork and pruning shears with wooden handles laid side by side.

Scenes

- **scene-hero-wide**: A sunny whitewashed Cairo rooftop with potted plants, terracotta pots and a bougainvillea on the wall, space for text on the right.
- **scene-hero-tall**: A monstera by a tall window with leaf shadows on a whitewashed wall, space for text at the top.
- **scene-tile-1**: Indoor plants grouped on a wooden plant stand in a bright living room.
- **scene-tile-2**: Succulents and cacti on a sunny windowsill.
- **scene-tile-3**: Empty terracotta pots stacked on a garden bench.
- **scene-tile-4**: Garden tools and seed packets on a potting table with spilled soil.
- **scene-banner**: A long garden path lined with potted plants in late-afternoon sun.
- **scene-story**: A plant nursery greenhouse with rows of seedlings in trays, a hose coiled and warm filtered light.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **pothos-hanging-pot**: A trailing pothos in a white hanging pot with a rope hanger.
5. **jade-plant-pot**: A small jade plant with thick round leaves in a white pot.
6. **balcony-rail-planter**: An empty long green balcony rail planter.
7. **metal-watering-can**: A sage green metal watering can with a long spout.

---

### home-organisation, template tanzim — Done

**Save to: `.editions-inbox/03-wave-3-home/home-organisation/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

**Status: Done, in the template 2026-11-15 (20 of 20).**

Palette for scenes: _clean white, pale grey, light birch, soft butter._ Add: _"Storage: unbranded, empty unless stated, shown closed and square to the camera at a slight angle, no labels or label holders with writing."_

Storage boxes & bins

1. **clear-stacking-boxes**: Three clear plastic stacking storage boxes with white lids, stacked.
2. **fabric-storage-cube**: A pale grey fabric storage cube with side handles.
3. **underbed-storage-bag**: A white zip under-bed storage bag with a clear window, empty and flat.

Baskets 5. **seagrass-basket-handles**: A round seagrass basket with handles, empty. 6. **white-laundry-hamper**: A tall white woven laundry hamper with a lid. 7. **wire-basket-set**: Two white metal wire baskets, nested.

Closet & hangers 9. **velvet-hangers-set**: Ten slim grey velvet hangers stacked neatly. 10. **drawer-divider-set**: A set of pale grey fabric drawer organiser trays of different sizes. 11. **over-door-hook-rack**: A white metal over-door rack with six hooks.

Kitchen & bathroom 13. **spice-rack-tiered**: An empty white three-tier spice rack. 14. **pantry-jars-set**: Four clear unlabelled pantry jars with bamboo lids. 15. **under-sink-organiser**: A two-tier white under-sink sliding organiser, empty.

Scenes

- **scene-hero-wide**: A calm white walk-in closet with birch shelves, folded clothes in grey boxes and soft daylight, space for text on the left.
- **scene-hero-tall**: A tidy pantry shelf with clear jars of rice, lentils and pasta, space for text at the top.
- **scene-tile-1**: Stacked storage boxes on a birch shelf in a bright room.
- **scene-tile-2**: Baskets of folded towels under a white console.
- **scene-tile-3**: An open drawer with organiser trays and folded scarves, from above.
- **scene-tile-4**: A white bathroom with a caddy holding plain unlabelled bottles.
- **scene-banner**: A long wall of open white shelves with matching boxes and baskets, perfectly ordered.
- **scene-story**: A small stockroom with neat rows of baskets and boxes on metal shelves, soft light.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **birch-lidded-box**: A light birch wooden box with a lid.
5. **cotton-rope-basket**: A butter yellow cotton rope basket, empty.
6. **shoe-rack-birch**: A three-tier light birch shoe rack, empty.
7. **bathroom-caddy**: A pale grey corner bathroom shelf caddy, empty.

---

## Wave 4: Kitchen (4 niches)

### cookware, template matbakh — Done

**Save to: `.editions-inbox/04-wave-4-kitchen/cookware/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

**Status: Done, in the template 2026-11-15 (20 of 20).**

Palette for scenes: _charcoal granite, copper, warm cream, olive wood._ Add: _"Cookware: unbranded, no logos stamped on handles or bases, lids on unless stated, shown empty and clean at a slight three-quarter angle from above."_

Pots & sets

1. **granite-pot-set**: A set of three charcoal granite-coated pots with glass lids, nested in a pyramid.
2. **cream-granite-casserole**: A cream granite-coated casserole pot with a glass lid.
3. **stainless-stock-pot**: A tall stainless steel stock pot with a lid.

Pans 5. **granite-frying-pan**: A charcoal granite-coated frying pan with a wood-look handle. 6. **cast-iron-skillet**: A black cast iron skillet. 7. **copper-saute-pan**: A copper sauté pan with a brass handle.

Ovenware & tagines 9. **clay-tagine-pot**: A traditional Egyptian unglazed clay tagine (tajin) dish, round and shallow. 10. **enamel-baking-tray**: A cream enamel rectangular baking tray with handles. 11. **round-oven-tray-sinia**: A large round aluminium oven tray (sinia).

Utensils & knives 13. **olive-wood-utensils**: Four olive wood cooking utensils: a spoon, a spatula, a slotted spoon and a fork, laid side by side. 14. **silicone-utensil-set**: A black silicone utensil set standing in a round holder. 15. **chef-knife-block**: A wooden knife block holding five kitchen knives, handles up.

Scenes

- **scene-hero-wide**: A warm cream kitchen with a granite pot on the hob, copper pans hanging on a rail and soft steam in morning light, space for text on the left.
- **scene-hero-tall**: A clay tagine on an olive wood board with tomatoes and herbs around it, space for text at the top.
- **scene-tile-1**: A set of pots stacked on a cream tiled counter.
- **scene-tile-2**: A cast iron skillet and a frying pan on a black stone hob.
- **scene-tile-3**: A round oven tray of roast potatoes on a rustic table, from above.
- **scene-tile-4**: Olive wood utensils in a ceramic jar beside a chopping board.
- **scene-banner**: A long kitchen counter with pots, pans and a knife block spaced out, warm side light.
- **scene-story**: An old Cairo metalwork shop with copper pots on shelves, a hammer and a small anvil on a worn bench.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **pressure-cooker**: A stainless steel pressure cooker with a black handle, lid locked.
5. **granite-grill-pan**: A square charcoal grill pan with ridges.
6. **glass-oven-dish**: A rectangular clear glass oven dish, empty.
7. **wooden-chopping-board**: A thick olive wood chopping board with a handle.

---

### tableware, template sufra — Done

**Save to: `.editions-inbox/04-wave-4-kitchen/tableware/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

**Status: Done, in the template 2026-11-15 (20 of 20).**

Palette for scenes: _porcelain white, cobalt blue, linen beige, gold rim._ Add: _"Tableware: unbranded, no stamps or text on the base, plain or simple geometric patterns only, clean and empty unless stated."_

Dinnerware

1. **white-porcelain-dinner-set**: A white porcelain dinner set: a dinner plate, a side plate and a bowl, stacked.
2. **gold-rim-dinner-set**: A white dinner set with a thin gold rim, stacked.
3. **cobalt-pattern-plates**: Two plates with a cobalt blue geometric border pattern, one leaning on the other.

Glassware & mugs 5. **clear-water-glasses**: Six clear tumblers in a neat group. 6. **gold-rim-juice-glasses**: Four tall glasses with a gold rim, in a row. 7. **ceramic-mug-pair**: Two white ceramic mugs with cobalt handles.

Tea & coffee sets 9. **egyptian-tea-glasses-set**: Six small clear Egyptian tea glasses on matching saucers with small spoons. 10. **porcelain-tea-set**: A white porcelain teapot with four cups and saucers, gold rim. 11. **turkish-coffee-cups-set**: Six small white Turkish coffee cups on saucers with gold detail.

Cutlery & serving 13. **gold-cutlery-set**: A gold cutlery set for one: fork, knife, spoon and teaspoon, laid side by side. 14. **steel-cutlery-set**: A brushed steel cutlery set for one, laid side by side. 15. **wooden-serving-board**: A long acacia wood serving board with a handle, empty.

Scenes

- **scene-hero-wide**: A long dining table set for a family meal with white and gold plates, linen napkins and tea glasses, warm sunset light, space for text on the right.
- **scene-hero-tall**: A stack of white plates and cobalt-patterned bowls on a linen cloth, space for text at the top.
- **scene-tile-1**: A single place setting on a beige linen tablecloth, from above.
- **scene-tile-2**: Glasses and a water jug on a sunny windowsill with light through them.
- **scene-tile-3**: Tea glasses with tea on a brass tray on a balcony table at golden hour.
- **scene-tile-4**: Cutlery and a serving board on a white table with a folded napkin.
- **scene-banner**: A wide Ramadan iftar table with dishes, dates and tea glasses, seen straight on, no people.
- **scene-story**: A porcelain workshop with plain white plates drying on racks and a brush and cobalt paint pots on a bench.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **stoneware-bowl-set**: Four beige speckled stoneware bowls, stacked.
5. **glass-water-jug**: A clear glass water jug with a slim neck.
6. **brass-serving-tray**: A round engraved brass serving tray, empty, plain geometric pattern.
7. **porcelain-serving-platter**: A large oval white porcelain serving platter, empty.

---

### coffee-gear, template qahwa — Done

**Save to: `.editions-inbox/04-wave-4-kitchen/coffee-gear/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

**Status: Done, in the template 2026-11-15 (20 of 20).**

Palette for scenes: _espresso brown, brushed steel, sand ceramic, matte black._ Add: _"Coffee gear: unbranded, no logos, no dials with numbers, scales with the display off; never a copy of a known brand's iconic design."_

Turkish coffee

1. **copper-kanaka**: A small copper Turkish coffee pot (kanaka) with a long brass handle.
2. **steel-kanaka-set**: Three brushed steel kanakas in graduated sizes.
3. **brass-hand-grinder**: A tall brass Turkish manual coffee grinder.

Pour-over & brewers 5. **ceramic-v-dripper**: A sand ceramic cone coffee dripper on a glass server. 6. **glass-french-press**: A glass and steel French press, plunger up. 7. **steel-moka-pot**: An octagonal steel stovetop moka pot.

Espresso & machines 9. **black-espresso-machine**: A compact matte black espresso machine with one portafilter, no labels. 10. **capsule-coffee-machine**: A small simple matte black capsule coffee machine, generic box shape. 11. **steel-portafilter**: A steel espresso portafilter with a wooden handle.

Grinders & tools 13. **burr-coffee-grinder-black**: A matte black electric burr coffee grinder with a clear bean hopper. 14. **coffee-scale-off**: A slim black coffee scale with its display off. 15. **espresso-tamper**: A steel espresso tamper with a walnut handle.

Scenes

- **scene-hero-wide**: A home coffee corner on a sand stone counter with an espresso machine, a grinder and two cups, early morning light, space for text on the left.
- **scene-hero-tall**: A copper kanaka with foamy Turkish coffee next to a small cup on a brass tray, space for text at the top.
- **scene-tile-1**: Kanakas and a brass grinder on a wooden shelf.
- **scene-tile-2**: A ceramic dripper brewing into a glass server with soft steam, side light.
- **scene-tile-3**: A portafilter and a frothing pitcher beside an espresso machine on a black counter.
- **scene-tile-4**: A grinder, scale and tamper on a walnut board, from above.
- **scene-banner**: A long specialty coffee bar counter with brewers lined up, no screens, soft light.
- **scene-story**: A small roastery-style workbench with green beans in a sack, a hand grinder and brewing tools.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **sand-coffee-heater**: A small copper tray of hot sand for brewing Turkish coffee, with one kanaka in it.
5. **gooseneck-kettle**: A matte black gooseneck pour-over kettle.
6. **milk-frothing-pitcher**: A brushed steel milk frothing pitcher.
7. **coffee-canister**: A matte black airtight coffee canister, closed.

---

### kitchen-appliances, template beity — Partial

**Save to: `.editions-inbox/04-wave-4-kitchen/kitchen-appliances/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

**Status: Partial (20 of 21, received 2026-11-15).** The 20 essential images are in the folder and uploaded, but Beity's hero carousel has three wide slides and the set has only two wide photos (`scene-hero-wide`, `scene-banner`): make **`scene-hero-3`** (below).

Palette for scenes: _soft white, terracotta red, pale oat, stainless steel._ Add: _"Appliances: unbranded, no logos, no display digits or button labels, cables tidy, doors and lids closed unless stated."_

Food prep

1. **food-processor-white**: A white food processor with a clear bowl and lid.
2. **terracotta-stand-mixer**: A terracotta red stand mixer with a steel bowl, head down.
3. **steel-hand-blender**: A stainless steel hand blender with a whisk and a chopper bowl beside it.

Juicers & blenders 5. **slow-juicer**: A white vertical slow juicer. 6. **citrus-press**: A stainless steel electric citrus press with a cone on top. 7. **personal-blender-bottle**: A small oat-coloured personal blender with a travel bottle.

Cooking 9. **countertop-electric-oven**: A stainless steel countertop electric oven with a glass door, empty. 10. **white-microwave**: A white microwave oven with a plain door and no display numbers. 11. **multi-rice-cooker**: A white electric rice cooker with a lid.

Breakfast & snacks 13. **sandwich-maker**: A terracotta red sandwich maker, closed. 14. **waffle-maker**: A round black waffle maker, closed. 15. **egg-boiler**: A small white electric egg boiler with a clear dome.

Scenes

- **scene-hero-wide**: A bright oat-and-white kitchen with a terracotta stand mixer, a food processor and fresh ingredients in bowls, morning sun, space for text on the right.
- **scene-hero-tall**: A stand mixer with a bowl of dough on a pale oat counter, flour dusted, space for text at the top.
- **scene-tile-1**: A food processor and a hand blender on a counter with chopped vegetables.
- **scene-tile-2**: A juicer beside a bowl of oranges and a glass of juice.
- **scene-tile-3**: A countertop oven with a golden baked tray inside, warm light.
- **scene-tile-4**: A sandwich maker and a waffle maker on a breakfast table with fruit.
- **scene-banner**: A long white kitchen counter with appliances spaced out and a window of daylight.
- **scene-story**: A tidy appliance shop with boxes without labels on shelves and appliances displayed on white plinths.
- **scene-hero-3** (16:9, carousel slide 3; phones crop it tall from the centre, so keep the subject in the middle third): A terracotta stand mixer, a food processor and a slow juicer lined up on a pale stone counter in warm morning light, a bowl of oranges beside them.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **electric-hand-mixer**: A white electric hand mixer with two beaters.
5. **high-power-blender**: A steel high-power blender with a tall clear jar.
6. **contact-grill**: A black contact grill with ridged plates, closed.
7. **popcorn-maker**: A red hot-air popcorn maker.

---

## Wave 5: Food (6 niches)

### grocery, template souq — Partial

**Save to: `.editions-inbox/05-wave-5-food/grocery/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

**Status: Partial (20 of 21, received 2026-11-15).** The 20 essential images are in the folder and uploaded, but Souq's hero carousel has three wide slides and the set has only two wide photos (`scene-hero-wide`, `scene-banner`): make **`scene-hero-3`** (below).

Palette for scenes: _wheat beige, market red, kraft brown, fresh green._ Add: _"Grocery: every pack is a plain unlabelled clear bag, jar, bottle, tin or carton with no text, no printed design and no brand; the food inside clearly visible where the pack is clear."_

Rice, pasta & pulses

1. **egyptian-rice-bag**: A plain unlabelled clear bag of short-grain Egyptian rice, sealed.
2. **pasta-penne-bag**: A plain unlabelled clear bag of penne pasta, sealed.
3. **brown-lentils-bag**: A plain unlabelled clear bag of brown lentils, sealed.

Oils, jars & tins 5. **sunflower-oil-bottle**: A plain unlabelled clear bottle of sunflower oil with a yellow cap. 6. **tahini-jar**: A plain unlabelled glass jar of tahini with a white lid. 7. **black-honey-jar**: A plain unlabelled glass jar of Egyptian black honey (molasses).

Dairy & cheese 9. **white-cheese-block**: A block of Egyptian white cheese (gebna beida) on a plain white plate. 10. **roumy-cheese-wedge**: A wedge of aged roumy cheese on a plain white plate. 11. **milk-bottle-plain**: A plain unlabelled clear bottle of fresh milk.

Tea, sugar & breakfast 13. **loose-black-tea-tin**: A plain unlabelled round tin of loose black tea, lid off, tea leaves visible. 14. **white-sugar-bag**: A plain unlabelled clear bag of white sugar, sealed. 15. **halawa-tahiniya-tub**: A plain unlabelled clear tub of halawa tahiniya.

Scenes

- **scene-hero-wide**: A neat neighbourhood grocery shelf of plain jars, sacks of rice and lentils and baskets of eggs in warm light, no signs, space for text on the left.
- **scene-hero-tall**: Open kraft sacks of rice, lentils and beans with wooden scoops, from slightly above, space for text at the top.
- **scene-tile-1**: Clear jars of rice, pasta and lentils lined up on a wooden shelf.
- **scene-tile-2**: Oil bottles and tahini jars on a sunny pantry shelf.
- **scene-tile-3**: White cheese, roumy and olives on a wooden board on a breakfast table.
- **scene-tile-4**: A tea glass, sugar bowl and jam jars on a white tablecloth in morning light.
- **scene-banner**: A wide pantry with neatly ordered plain jars and baskets, seen straight on.
- **scene-story**: A small family grocery counter with a scale (display off), sacks of grains and an old wooden drawer cabinet.
- **scene-hero-3** (16:9, carousel slide 3; phones crop it tall from the centre, so keep the subject in the middle third): Bags of rice and lentils, a bottle of oil and a jar of honey on a warm wooden pantry shelf, soft morning light.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **fava-beans-bag**: A plain unlabelled clear bag of dried fava beans (ful), sealed.
5. **plain-food-tins**: Three plain unlabelled silver food tins stacked.
6. **plain-yogurt-cups**: Four plain unlabelled white yogurt cups.
7. **mixed-jam-jars**: Three plain unlabelled small glass jars of apricot, strawberry and fig jam.

---

### fresh-produce, template khodar — Done

**Save to: `.editions-inbox/05-wave-5-food/fresh-produce/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

**Status: Done, in the template 2026-11-15 (20 of 20).**

Palette for scenes: _leaf green, tomato red, crate wood, sunshine yellow._ Add: _"Produce: fresh, raw, washed and neat, the real colours, piled in a small group or alone on white, no stickers, no crates or baskets unless stated."_

Vegetables

1. **ripe-tomatoes**: A small pile of ripe red tomatoes.
2. **baladi-cucumbers**: A group of small Egyptian baladi cucumbers.
3. **green-bell-peppers**: Three green bell peppers.

Fruits 5. **egyptian-mangoes**: Three ripe Egyptian mangoes, yellow-green with a red blush. 6. **fresh-guavas**: A small pile of ripe yellow-green guavas, one cut in half showing pink flesh. 7. **navel-oranges**: A small pile of navel oranges, one with a leaf.

Greens & herbs 9. **molokhia-leaves-bunch**: A fresh bunch of molokhia leaves. 10. **parsley-dill-bunch**: A bunch of flat parsley and a bunch of dill, side by side. 11. **fresh-mint-bunch**: A fresh bunch of mint.

Boxes & bundles 13. **salad-veg-box**: A plain white box filled with tomatoes, cucumbers, lettuce and lemons, seen from above. 14. **fruit-mix-basket**: A small woven basket of mixed fruit: mango, oranges, bananas and grapes. 15. **potatoes-onions-pack**: A clear unlabelled net bag of potatoes and a net bag of red onions side by side.

Scenes

- **scene-hero-wide**: A morning market stall of crates of tomatoes, mangoes and greens under a canvas shade in soft sun, no signs, space for text on the right.
- **scene-hero-tall**: A wooden crate of mangoes with leaves in sunlight on a green background, space for text at the top.
- **scene-tile-1**: Tomatoes and cucumbers in a wooden crate with water drops.
- **scene-tile-2**: Mangoes and guavas in a straw basket on a farm table.
- **scene-tile-3**: Bunches of herbs and molokhia standing in a jar of water on a kitchen sill.
- **scene-tile-4**: A white produce box open on a doorstep in morning light.
- **scene-banner**: A long farm field row at golden hour with crates of produce at the edge.
- **scene-story**: A Nile Delta farm field with rows of greens, a wooden cart of crates and palm trees behind.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **purple-eggplants**: Two round purple eggplants.
5. **red-grapes-bunch**: A bunch of red grapes.
6. **arugula-gargeer-bunch**: A bunch of fresh arugula (gargeer).
7. **lemons-limes-pile**: A small pile of yellow lemons and small green limes.

---

### meat-poultry, template lahma — Done

**Save to: `.editions-inbox/05-wave-5-food/meat-poultry/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

**Status: Done, in the template 2026-11-15 (20 of 20).**

Palette for scenes: _deep burgundy, butcher-paper white, slate grey, rosemary green._ Add: _"Meat: raw, fresh and neatly trimmed, laid on a plain white tray or white butcher paper, no blood pooling, no packaging labels, appetising and clean."_

Beef & veal

1. **beef-ribeye-steaks**: Two raw ribeye steaks side by side.
2. **beef-cubes**: Raw beef cubes for stew in a neat pile.
3. **minced-beef**: A neat mound of fresh minced beef.

Lamb 5. **lamb-chops**: Raw lamb chops (rack cut) laid in a row. 6. **lamb-leg**: A raw bone-in leg of lamb. 7. **lamb-shoulder-cubes**: Raw lamb shoulder pieces on the bone.

Poultry 9. **whole-chicken**: A whole raw chicken, trussed. 10. **chicken-breast-fillets**: Raw skinless chicken breast fillets. 11. **chicken-thighs**: Raw chicken thighs, skin on.

Ready to cook 13. **raw-kofta-skewers**: Raw kofta on four wooden skewers. 14. **sogo-sausages**: A coil of raw Egyptian sausage (sogo'). 15. **marinated-shish-tawook**: Raw marinated chicken cubes (shish tawook) on skewers.

Scenes

- **scene-hero-wide**: Raw steaks on butcher paper on a slate board with rosemary, coarse salt and garlic, moody side light, space for text on the left.
- **scene-hero-tall**: A rack of lamb on a slate board with rosemary sprigs, space for text at the top.
- **scene-tile-1**: Raw beef cuts on butcher paper with peppercorns, from above.
- **scene-tile-2**: Lamb chops on a dark stone board with herbs.
- **scene-tile-3**: A whole raw chicken in a white ceramic dish with lemons and thyme.
- **scene-tile-4**: Kofta and shish tawook skewers ready on a grill tray, unlit.
- **scene-banner**: A long clean butcher counter with cuts laid neatly on white trays behind glass, no signs.
- **scene-story**: A clean butcher shop back room with hanging hooks (empty), a wooden block and knives on a magnetic rail, white tiles.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **veal-escalope**: Thin raw veal escalopes laid overlapping.
5. **lamb-liver**: Fresh raw lamb liver slices, neat.
6. **whole-duck**: A whole raw duck.
7. **hawawshi-meat-mix**: Raw spiced minced meat with onions and peppers for hawawshi in a plain white bowl.

---

### bakery, template loaf — Done

**Save to: `.editions-inbox/05-wave-5-food/bakery/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

**Status: Done, in the template 2026-11-15 (20 of 20).**

Palette for scenes: _golden crust, flour white, oven black, warm wheat._ Add: _"Bakery: freshly baked, golden, shown on a plain white plate, a plain white paper bag or alone on white; no printed bags, no text."_

Breads

1. **aish-baladi-loaves**: Three round Egyptian baladi bread loaves, puffed.
2. **fino-bread-rolls**: Four long soft fino bread rolls.
3. **sourdough-loaf**: A round crusty sourdough loaf with a scored top.

Pastries 5. **butter-croissants**: Three golden butter croissants. 6. **pain-au-chocolat**: Two pain au chocolat on a plain white plate. 7. **cheese-pate**: Three golden cheese-filled pastry triangles (pate) on a plain white plate.

Savoury pies 9. **feteer-meshaltet**: A round flaky feteer meshaltet on a plain white plate. 10. **meat-sambousek**: Six crescent meat sambousek on a plain white plate. 11. **spinach-fatayer**: Four triangle spinach fatayer on a plain white plate.

Biscuits & rusks 13. **date-qurs**: Four round date-filled qurs biscuits. 14. **boksomat-rusks**: A clear unlabelled bag of golden boksomat rusks, sealed. 15. **sesame-ring-biscuits**: A small pile of sesame ring biscuits.

Scenes

- **scene-hero-wide**: A rustic bakery counter with fresh loaves, croissants and baladi bread on wooden boards, flour dust in warm morning light, space for text on the right.
- **scene-hero-tall**: Baladi bread loaves stacked on a woven palm tray, steam rising, space for text at the top.
- **scene-tile-1**: Bread loaves in a basket on a flour-dusted table.
- **scene-tile-2**: Croissants on a cooling rack by a window.
- **scene-tile-3**: A feteer and sambousek on a wooden board with a bowl of honey.
- **scene-tile-4**: Biscuits and rusks in a glass jar with a tea glass beside it.
- **scene-banner**: A long wooden bread shelf with loaves in rows, warm light.
- **scene-story**: A traditional bakery with a glowing brick oven, a long wooden peel and dough resting on trays.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **sliced-toast-bread**: A loaf of white toast bread with a few slices leaning.
5. **cinnamon-rolls**: Four glazed cinnamon rolls on a plain white plate.
6. **zaatar-manakish**: A round zaatar manakish flatbread on a plain white plate.
7. **butter-cookies-box**: A plain white box, lid off, of round butter cookies.

---

### spices-herbs, template atara — Done

**Save to: `.editions-inbox/05-wave-5-food/spices-herbs/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

**Status: Done, in the template 2026-11-15 (20 of 20).** The `black-seed-oil-bottle` packshot came back with a jar of seeds and a jar of honey beside the bottle, so the product is named "Black Seed Oil Set with Seeds and Honey".

Palette for scenes: _saffron orange, cumin brown, dried-rose pink, old brass._ Add: _"Spices: shown as a neat mound on a plain white plate or in a plain unlabelled clear jar; honey and oils in plain unlabelled glass jars and bottles; no text anywhere."_

Ground spices

1. **ground-cumin-jar**: A plain unlabelled clear jar of ground cumin.
2. **black-pepper-jar**: A plain unlabelled clear jar of whole black peppercorns.
3. **ground-coriander**: A neat mound of ground coriander on a plain white plate.

Blends & whole spices 5. **kofta-spice-blend**: A neat mound of red-brown kofta spice blend on a plain white plate. 6. **cinnamon-sticks-bundle**: A bundle of cinnamon sticks tied with twine. 7. **dukkah-mix-jar**: A plain unlabelled clear jar of Egyptian dukkah.

Herbs & herbal teas 9. **dried-hibiscus-karkade**: A clear unlabelled bag of dried hibiscus flowers (karkadeh). 10. **dried-mint-jar**: A plain unlabelled clear jar of dried mint. 11. **chamomile-flowers**: A neat mound of dried chamomile flowers on a plain white plate.

Honey & natural oils 13. **clover-honey-jar**: A plain unlabelled glass jar of golden honey with a wooden dipper on top. 14. **black-seed-oil-bottle**: A plain unlabelled amber glass bottle of black seed oil. 15. **black-seeds-jar**: A plain unlabelled clear jar of black seeds (habbet el baraka).

Scenes

- **scene-hero-wide**: Mounds of colourful spices in brass bowls on an old wooden souk counter with warm light, no signs, space for text on the left.
- **scene-hero-tall**: A brass scoop in a sack of dried hibiscus with saffron threads scattered, space for text at the top.
- **scene-tile-1**: Small heaps of cumin, turmeric and coriander on a slate board.
- **scene-tile-2**: Cinnamon sticks, star anise and dukkah in small dishes, from above.
- **scene-tile-3**: A glass of red karkadeh beside dried hibiscus and mint.
- **scene-tile-4**: A honey jar with a dripping dipper beside a bottle of oil on a wooden table.
- **scene-banner**: A long row of open spice sacks on a souk counter, seen straight on.
- **scene-story**: An old attar shop with wooden drawers, glass jars, a brass mortar and pestle and hanging dried herbs.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **turmeric-powder**: A neat mound of bright turmeric powder on a plain white plate.
5. **saffron-threads-jar**: A tiny plain unlabelled glass jar of saffron threads.
6. **fenugreek-seeds-helba**: A plain unlabelled clear jar of fenugreek seeds (helba).
7. **olive-oil-bottle**: A plain unlabelled tall glass bottle of green olive oil.

---

### fast-food, template sizzle — Not started

**Save to: `.editions-inbox/05-wave-5-food/fast-food/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _ketchup red, mustard yellow, kraft brown, char black._ Add: _"Food: freshly made, appetising and neat, served on a plain white plate, in a plain white box or wrapped in plain kraft paper; no printed packaging, no cups with logos, no drinks with brands."_

Egyptian breakfast

1. **ful-medames-plate**: A plain white bowl of ful medames topped with olive oil, cumin and a little parsley.
2. **taameya-falafel-plate**: Six green Egyptian taameya patties with sesame on a plain white plate.
3. **ful-taameya-sandwiches**: Two baladi bread sandwiches of ful and taameya on plain kraft paper.

Sandwiches & shawarma 5. **chicken-shawarma-wrap**: A chicken shawarma wrap cut in half on plain kraft paper. 6. **beef-shawarma-plate**: Beef shawarma with tahini, pickles and fries on a plain white plate. 7. **hawawshi-baladi**: A crispy hawawshi in baladi bread cut into quarters on a plain white plate.

Burgers & fried chicken 9. **classic-beef-burger**: A classic beef burger with cheese, lettuce and tomato. 10. **fried-chicken-bucket**: Crispy fried chicken pieces in a plain white bucket. 11. **crispy-chicken-sandwich**: A crispy chicken sandwich in a soft bun.

Koshari, pizza & crepes 13. **koshari-bowl**: A plain white bowl of koshari topped with tomato sauce and crispy onions. 14. **margherita-pizza**: A round margherita pizza in an open plain white box. 15. **sweet-feteer-plate**: A sweet feteer with powdered sugar on a plain white plate.

Scenes

- **scene-hero-wide**: A wooden table with a burger, fries, shawarma and a bowl of koshari under warm restaurant light, no cups with logos, space for text on the right.
- **scene-hero-tall**: A juicy burger on kraft paper with fries on a dark table, dramatic side light, space for text at the top.
- **scene-tile-1**: A spread of ful, taameya, baladi bread and pickles on a metal tray, from above.
- **scene-tile-2**: A shawarma spit glowing in a clean open kitchen, softly blurred.
- **scene-tile-3**: Fried chicken and fries on a tray with dipping sauces.
- **scene-tile-4**: A koshari bowl and a pizza on a rustic table.
- **scene-banner**: A long counter of finished dishes lined up under warm pendant lights, no signs.
- **scene-story**: A clean Egyptian street-food kitchen with a big pot of ful, a frying pan of taameya and stacks of baladi bread.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **egg-shakshuka-pan**: A small black pan of eggs with tomatoes and peppers.
5. **liver-sandwich-alexandrian**: Two fino sandwiches of Alexandrian liver with peppers on plain kraft paper.
6. **fries-box**: Golden fries in a plain white paper box.
7. **savoury-crepe-roll**: A rolled savoury crepe cut in half showing a chicken and cheese filling.

---

## Wave 6: Sweets (4 niches)

### oriental-sweets, template halawa — Not started

**Save to: `.editions-inbox/06-wave-6-sweets/oriental-sweets/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _syrup gold, pistachio green, copper, warm ivory._ Add: _"Sweets: freshly made, glossy and neat, shown on a plain white plate, in a plain white box or a round metal tray as stated; no printed boxes, no text."_

Trays & syrup sweets

1. **basbousa-tray**: A round tray of basbousa cut in diamonds, each with an almond on top.
2. **konafa-nabulsi**: A round golden konafa with a cut slice showing the cream inside, on a plain white plate.
3. **konafa-with-mango**: A square of konafa topped with mango cream on a plain white plate.

Baklava & goulash 5. **pistachio-baklava**: Diamond-cut pistachio baklava in a neat grid on a plain white plate. 6. **cashew-baklava-fingers**: Rolled baklava fingers with cashews in a plain white box, lid off. 7. **goulash-with-nuts**: A square of golden layered goulash pastry with nuts on a plain white plate.

Kahk & biscuits 9. **eid-kahk-sugar**: A small pile of Egyptian Eid kahk dusted with powdered sugar. 10. **ghorayeba-biscuits**: Round ghorayeba biscuits each with a pistachio, in a neat group. 11. **petit-four-mix**: A plain white box, lid off, of mixed petit four biscuits.

Warm & Ramadan sweets 13. **om-ali-dish**: A clay dish of baked om ali with nuts and raisins. 14. **zalabia-luqmat-el-qadi**: Golden luqmat el qadi balls glazed with syrup on a plain white plate. 15. **meshabek-spirals**: Bright orange meshabek spirals on a plain white plate.

Scenes

- **scene-hero-wide**: Copper trays of basbousa, konafa and baklava on a sweets shop counter under warm light, no signs, space for text on the left.
- **scene-hero-tall**: A round konafa with one slice cut out and set on a small plate beside it, syrup shine, space for text at the top.
- **scene-tile-1**: A big round tray of basbousa on a carved wood table.
- **scene-tile-2**: Baklava stacked in a brass dish with crushed pistachios.
- **scene-tile-3**: A plate of kahk and ghorayeba with a tea glass for Eid morning.
- **scene-tile-4**: Om ali steaming in a clay dish on a Ramadan table with a lantern.
- **scene-banner**: A long glass display of oriental sweets in neat rows, warm light.
- **scene-story**: A traditional sweets kitchen with big copper trays, a pot of syrup and konafa dough threads on a table.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **qatayef-assafiri**: Five folded qatayef filled with cream and pistachio on a plain white plate.
5. **bird-nest-baklava**: Six round bird-nest kunafa rolls with whole pistachios.
6. **date-maamoul**: Four patterned date maamoul cookies.
7. **roz-bel-laban-cups**: Three clear cups of rice pudding (roz bel laban) with cinnamon on top.

---

### chocolate-cakes, template roast — Not started

**Save to: `.editions-inbox/06-wave-6-sweets/chocolate-cakes/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _cocoa brown, blush pink, cream, gold leaf._ Add: _"Cakes and chocolate: freshly made, neat and glossy, on a plain white cake stand, a plain white plate or in a plain white box; no writing or numbers on cakes, no candles, no toppers, no printed wrappers."_

Cakes

1. **chocolate-fudge-cake**: A round chocolate fudge cake with glossy ganache, one slice cut.
2. **red-velvet-cake**: A round red velvet cake with cream cheese frosting on a plain white stand.
3. **blush-birthday-cake**: A two-tier blush pink buttercream cake with fresh flowers, no writing.

Cupcakes & small cakes 5. **vanilla-cupcakes**: Four vanilla cupcakes with swirled cream frosting. 6. **chocolate-cupcakes**: Four chocolate cupcakes with chocolate swirls. 7. **macarons-set**: Twelve pastel macarons in neat rows in a plain white box.

Chocolates 9. **truffles-box**: A plain white box, lid off, of sixteen dusted chocolate truffles. 10. **dark-chocolate-bar**: A plain unwrapped dark chocolate bar with a few squares broken off. 11. **chocolate-dates**: Chocolate-covered dates in a neat group.

Cookies & brownies 13. **chocolate-chip-cookies**: A stack of five chocolate chip cookies. 14. **fudge-brownies**: Six square fudge brownies on a plain white plate. 15. **molten-lava-cake**: A chocolate molten lava cake cut open on a plain white plate.

Scenes

- **scene-hero-wide**: A chocolate fudge cake on a cake stand on a marble table with cocoa dust and gold leaf, soft window light, space for text on the right.
- **scene-hero-tall**: A blush cake with fresh flowers on a cream stand against a blush wall, space for text at the top.
- **scene-tile-1**: A slice of chocolate cake on a plate with a fork, side light.
- **scene-tile-2**: Cupcakes and macarons on a tiered stand.
- **scene-tile-3**: Truffles and broken chocolate on parchment, from above.
- **scene-tile-4**: Brownies and cookies on a wooden board with a glass of milk.
- **scene-banner**: A long patisserie counter with cakes under glass domes, warm light, no signs.
- **scene-story**: A pastry kitchen with melted chocolate in a bowl, piping bags and a cake on a turntable.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **caramel-biscuit-cheesecake**: A round caramel biscuit cheesecake on a plain white plate.
5. **eclairs-trio**: Three chocolate éclairs on a plain white plate.
6. **hazelnut-pralines**: Six gold-dusted hazelnut pralines on a plain white plate.
7. **tiramisu-cup**: A clear cup of tiramisu dusted with cocoa.

---

### coffee-beans, template bunn — Not started

**Save to: `.editions-inbox/06-wave-6-sweets/coffee-beans/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _roasted brown, cardamom green, kraft beige, matte black._ Add: _"Coffee: beans or ground coffee in plain unlabelled kraft bags with a clear window, clear jars or as a neat mound on a plain white plate; capsules plain and generic, never a known brand's shape; no text anywhere."_

Turkish coffee

1. **turkish-coffee-medium**: A plain unlabelled kraft bag of medium-roast ground Turkish coffee with a clear window.
2. **turkish-coffee-cardamom**: A plain unlabelled kraft bag of Turkish coffee with cardamom (mohawag) and a clear window.
3. **dark-turkish-coffee-ground**: A neat mound of dark ground Turkish coffee on a plain white plate.

Espresso & specialty beans 5. **espresso-blend-beans**: A plain unlabelled black stand-up bag of espresso beans with a clear window. 6. **brazilian-beans**: A neat mound of medium-roast Brazilian coffee beans on a plain white plate. 7. **ethiopian-single-origin**: A plain unlabelled kraft bag of light-roast Ethiopian beans, open, beans visible.

Arabic & flavoured coffee 9. **arabic-coffee-light**: A plain unlabelled clear jar of light-roast Arabic (Saudi) coffee with cardamom. 10. **hazelnut-flavoured-coffee**: A plain unlabelled kraft bag of hazelnut flavoured ground coffee. 11. **french-coffee-blend**: A plain unlabelled kraft bag of French coffee blend with a clear window.

Capsules & instant 13. **coffee-capsules-plain**: Ten plain generic round coffee capsules in brown and black, no marks. 14. **drip-coffee-bags**: Five plain white drip coffee bags fanned out. 15. **instant-coffee-jar**: A plain unlabelled glass jar of instant coffee granules.

Scenes

- **scene-hero-wide**: Freshly roasted beans pouring into a copper cooling tray in a roastery with warm light and soft smoke, no signs, space for text on the left.
- **scene-hero-tall**: A kraft bag of coffee spilling beans onto a dark wood table beside a finjan of Turkish coffee, space for text at the top.
- **scene-tile-1**: Ground Turkish coffee in a brass dish with cardamom pods.
- **scene-tile-2**: Espresso beans in a black bowl beside a small espresso cup, side light.
- **scene-tile-3**: An Arabic dallah coffee pot with small cups and dates on a brass tray.
- **scene-tile-4**: Capsules and drip bags arranged on kraft paper, from above.
- **scene-banner**: A long roastery counter with sacks of beans and glass jars in a row, seen straight on.
- **scene-story**: An old Cairo coffee roaster with a drum roaster, burlap sacks and a brass scale (display-free).

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **green-cardamom-pods**: A plain unlabelled clear jar of green cardamom pods.
5. **yemeni-mocha-beans**: A plain unlabelled clear jar of Yemeni mocha beans.
6. **green-coffee-beans**: A plain unlabelled clear bag of raw green coffee beans.
7. **coffee-sampler-box**: A plain kraft box, lid off, with four small unlabelled coffee bags.

---

### dates-nuts, template grocery-luxe — Not started

**Save to: `.editions-inbox/06-wave-6-sweets/dates-nuts/`**

**Essential: 24 images** (8 scenes, 16 products: the template shows a row of four per category). Nothing in the inbox yet.

Palette for scenes: _date brown, pistachio green, almond cream, Ramadan gold._ Add: _"Dates and nuts: shown as a neat mound on a plain white plate, in a plain white box or a clear unlabelled jar or bag; dried fruit glossy and neat; no text."_

Dates

1. **siwi-dates**: A neat mound of soft Siwi dates on a plain white plate.
2. **medjool-dates**: Large Medjool dates in a neat row in a plain white box.
3. **ajwa-dates**: A neat mound of dark Ajwa dates on a plain white plate.
4. **stuffed-dates-almond**: Dates stuffed with almonds arranged in a plain white box.

Nuts 5. **roasted-cashews**: A neat mound of roasted cashews on a plain white plate. 6. **salted-pistachios**: A plain unlabelled clear jar of salted pistachios in the shell. 7. **raw-almonds**: A neat mound of raw almonds on a plain white plate. 8. **mixed-nuts-jar**: A plain unlabelled clear jar of mixed nuts.

Seeds & snacks 9. **roasted-peanuts-soudani**: A neat mound of roasted peanuts (soudani) in their shells. 10. **white-melon-seeds-lib**: A neat mound of white melon seeds (lib abyad) on a plain white plate. 11. **walnuts-in-shell**: A small pile of walnuts in the shell, one cracked. 12. **hazelnuts-roasted**: A neat mound of roasted hazelnuts on a plain white plate.

Dried fruits & yameesh 13. **qamar-el-din-sheet**: A folded sheet of orange qamar el din apricot paste, unwrapped. 14. **dried-apricots**: A neat mound of dried apricots on a plain white plate. 15. **dried-figs-raisins**: Dried figs and golden raisins in two small piles side by side. 16. **ramadan-yameesh-box**: A plain white box, lid off, divided into sections of dates, nuts, raisins and apricots.

Scenes

- **scene-hero-wide**: Brass bowls of dates, pistachios and dried apricots on a Ramadan table with a lit lantern at dusk, space for text on the right.
- **scene-hero-tall**: A mound of Medjool dates on a gold tray with dried palm fronds, space for text at the top.
- **scene-tile-1**: Dates on a woven palm-leaf tray in sunlight.
- **scene-tile-2**: Cashews, almonds and pistachios in small ceramic bowls, from above.
- **scene-tile-3**: Roasted peanuts and seeds in paper cones on a wooden table.
- **scene-tile-4**: Qamar el din, apricots and figs on a cream linen cloth.
- **scene-banner**: A long souk counter of open sacks of nuts and dates in a row, no signs.
- **scene-story**: A Siwa palm grove at golden hour with crates of fresh dates under the palms.

**Later (optional):** the premium kit and second angles (see "Later (optional)" at the end of this file).

---

## Wave 7: Kids (4 niches)

### toys, template farha — Not started

**Save to: `.editions-inbox/07-wave-7-kids/toys/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _primary red, sunshine yellow, natural beech, sky blue._ Add: _"Toys: generic and unbranded, no characters from films or shows, no dolls with human faces, no letters or numbers on blocks or boxes; plush animals have simple stitched eyes."_

Wooden & building toys

1. **wooden-stacking-rainbow**: A wooden stacking rainbow of seven painted arches.
2. **plain-wooden-blocks**: A set of plain beech wooden building blocks in mixed shapes, stacked loosely.
3. **colour-building-bricks**: A small pile of plain coloured plastic building bricks, no logos on the studs.

Puzzles & games 5. **wooden-animal-puzzle**: A wooden jigsaw puzzle of a simple elephant and tree, one piece out. 6. **floor-puzzle-landscape**: A finished floor puzzle of a simple landscape, seen from above. 7. **wooden-board-game-set**: A wooden tic-tac-toe board with red and blue pieces.

Plush toys 9. **beige-teddy-bear**: A soft beige teddy bear sitting, simple stitched eyes, no bow tag. 10. **grey-plush-elephant**: A grey plush elephant sitting. 11. **plush-camel**: A sand-coloured plush camel sitting.

Cars & ride-ons 13. **wooden-toy-train**: A wooden toy train with three coloured carriages. 14. **red-toy-car**: A red toy car with rubber wheels, no markings. 15. **kids-balance-bike**: A sky blue wooden balance bike for toddlers.

Scenes

- **scene-hero-wide**: A sunny playroom with a wooden stacking rainbow, a teddy bear and a toy train on a soft rug, low shelves of toys, space for text on the left.
- **scene-hero-tall**: Wooden blocks stacked into a little tower on a beech table by a window, space for text at the top.
- **scene-tile-1**: Building blocks and a shape sorter on a playroom rug.
- **scene-tile-2**: A half-finished puzzle on a wooden floor, from above.
- **scene-tile-3**: Plush animals sitting in a row on a window seat.
- **scene-tile-4**: A balance bike and a scooter by a sunny balcony door.
- **scene-banner**: A long low toy shelf with toys spaced out in baskets, seen straight on.
- **scene-story**: A toymaker's bench with wooden parts, non-toxic paint pots, brushes and a half-painted train.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **wooden-shape-sorter**: A wooden shape sorter box with coloured shapes beside it.
5. **stacking-cups**: Ten bright plastic stacking cups in a tower.
6. **knitted-bunny**: A cream knitted bunny with long ears, sitting.
7. **three-wheel-scooter**: A yellow three-wheel kids' scooter, standing.

---

### baby-essentials, template bambino — Not started

**Save to: `.editions-inbox/07-wave-7-kids/baby-essentials/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _powder blue, milk white, soft sand, pale sage._ Add: _"Baby products: generic and unbranded; diapers, wipes and formula in plain unlabelled packs and tins with no text and no printed babies; gear shown empty, no baby in it."_

Feeding

1. **glass-baby-bottle**: A clear glass baby bottle with a soft sage nipple and cap.
2. **anti-colic-bottle-set**: Three plain clear baby bottles with white caps in a row.
3. **silicone-bib-and-bowl**: A sage silicone bib and a suction bowl with a spoon.

Diapering & bath 5. **diaper-pack-plain**: A plain unlabelled white pack of baby diapers. 6. **baby-wipes-pack**: A plain unlabelled white pack of baby wipes with a flip lid. 7. **hooded-baby-towel**: A powder blue hooded baby towel, folded.

Sleep & soothing 9. **muslin-swaddle-set**: Three muslin swaddles in sand, sage and blue, folded and stacked. 10. **silicone-pacifier-pair**: Two silicone pacifiers in sage and sand. 11. **wooden-baby-crib**: A white wooden baby crib with plain white bedding, empty.

Gear & outings 13. **sand-stroller**: A sand-coloured baby stroller with the canopy open, empty. 14. **infant-car-seat**: A grey infant car seat carrier, empty. 15. **diaper-changing-bag**: A sage diaper changing backpack, closed.

Scenes

- **scene-hero-wide**: A calm nursery in milk white and powder blue with a wooden crib, a soft rug and sheer curtains in morning light, space for text on the right.
- **scene-hero-tall**: Folded muslin swaddles and a baby bottle on a white dresser, soft light, space for text at the top.
- **scene-tile-1**: Bottles and a bib on a sunny kitchen counter.
- **scene-tile-2**: A changing table with folded towels and plain unlabelled packs.
- **scene-tile-3**: An empty crib with a muslin blanket and a knitted bunny.
- **scene-tile-4**: An empty stroller parked by a garden gate with soft afternoon light.
- **scene-banner**: A long white nursery shelf with baskets, folded clothes and bottles spaced out.
- **scene-story**: A small baby shop with soft blankets folded on white shelves and an empty stroller on display, no signs.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **formula-tin-plain**: A plain unlabelled white tin of baby formula with a scoop on top.
5. **baby-bath-tub**: A white baby bath tub, empty.
6. **sleeping-bag-baby**: A powder blue baby sleeping bag, laid flat.
7. **baby-carrier**: A powder blue soft baby carrier, empty, straps arranged neatly.

---

### kids-gifts, template hadaya — Not started

**Save to: `.editions-inbox/07-wave-7-kids/kids-gifts/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _party pink, mint, confetti gold, white._ Add: _"Gifts: unbranded, no printed names, letters or numbers anywhere (no number balloons, no name cards); gift boxes plain or with a simple ribbon."_

Sebou' & newborn gifts

1. **sebou-ibreeq-jug**: A decorated white and gold sebou' ibreeq jug for a baby boy, with a mint ribbon.
2. **sebou-olla-jar**: A decorated pink and gold sebou' olla jar for a baby girl, with a ribbon.
3. **sebou-favour-bags**: Six small white organza favour bags with candied almonds, tied with gold ribbon.

Birthday gifts 5. **wrapped-gift-box-pink**: A gift box wrapped in pink paper with a big white satin bow. 6. **mint-gift-box-trio**: Three mint gift boxes of different sizes stacked, with gold ribbon. 7. **kids-surprise-box**: An open white gift box filled with small wooden toys and crayons.

Party supplies 9. **pastel-balloon-bunch**: A bunch of plain pastel pink, mint and white balloons with ribbons. 10. **gold-foil-star-balloons**: Three gold foil star balloons. 11. **paper-party-plates-set**: A stack of plain pink and mint paper party plates with matching cups.

Party favours 13. **favour-boxes-set**: Six small white favour boxes with pink ribbons. 14. **candy-jar-favours**: Four small clear unlabelled jars of pastel sweets with ribbons. 15. **party-hats-set**: Four plain pastel paper party hats.

Scenes

- **scene-hero-wide**: A kids' party table with pastel balloons, a white cake on a stand (no writing, no candles), gift boxes and paper garlands, space for text on the left.
- **scene-hero-tall**: A pile of wrapped gifts in pink and mint with gold ribbons on a white floor, space for text at the top.
- **scene-tile-1**: A sebou' table with decorated jugs and jars, candles unlit and favour bags.
- **scene-tile-2**: A wrapped gift box on a white chair with a balloon tied to it.
- **scene-tile-3**: Balloons floating near the ceiling of a sunny room with garlands.
- **scene-tile-4**: Favour boxes and candy jars lined up on a white table.
- **scene-banner**: A long dessert table with pastel garlands and balloons, seen straight on.
- **scene-story**: A gift-wrapping table with ribbon spools, tissue paper, scissors and plain boxes.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **newborn-gift-basket**: A woven basket with a folded blanket, a plush bunny and a baby bottle.
5. **music-box-carousel**: A small pastel carousel music box with horses, no characters.
6. **paper-garland-pompoms**: Pastel tissue paper pompoms and a fan garland.
7. **bubble-wands-set**: Six bubble wands in pastel bottles with no labels.

---

### school-supplies, template kids-bold — Not started

**Save to: `.editions-inbox/07-wave-7-kids/school-supplies/`**

**Essential: 24 images** (8 scenes, 16 products: the template shows a row of four per category). Nothing in the inbox yet.

Palette for scenes: _notebook blue, pencil yellow, eraser pink, chalkboard green._ Add: _"Stationery: unbranded; notebooks and covers plain with no printing, no letters or numbers on rulers (plain tick marks only), pencils plain with no stamps; bottles and boxes unlabelled."_

Notebooks & paper

1. **plain-spiral-notebooks**: Three spiral notebooks with plain blue, yellow and pink covers, stacked.
2. **kraft-exercise-books**: A stack of five plain kraft-cover exercise books.
3. **drawing-sketchbook**: A plain black hardcover sketchbook, closed.
4. **coloured-paper-pack**: A fan of coloured craft paper sheets.

Writing & colouring 5. **yellow-pencils-set**: Six plain yellow pencils with pink erasers, sharpened. 6. **school-colour-pencils-tin**: An open plain tin of twenty-four coloured pencils. 7. **wax-crayons-set**: A set of twelve plain wax crayons in a row. 8. **school-eraser-sharpener-pair**: Two pink erasers and a plain metal sharpener.

Pencil cases & desk 9. **blue-zip-school-pencil-case**: A blue zip fabric pencil case, closed. 10. **hard-pencil-box**: A yellow two-layer hard pencil box, open, empty. 11. **plain-ruler-set**: A plain clear ruler, a set square and a protractor with tick marks only, no numbers. 12. **school-glue-scissors**: A plain unlabelled white glue stick and a pair of kids' safety scissors.

Lunch & bottles 13. **bento-lunch-box**: A pink bento lunch box with three compartments, lid off. 14. **kids-water-bottle**: A blue kids' water bottle (zamzamiya) with a flip straw. 15. **insulated-lunch-bag**: A green insulated lunch bag, closed. 16. **snack-containers-set**: Three small stacking snack containers in blue, yellow and pink.

Scenes

- **scene-hero-wide**: A sunny kids' study desk by a window with notebooks, a pencil cup and a lunch box, a chalkboard-green wall, space for text on the right.
- **scene-hero-tall**: Coloured pencils standing in a jar on a wooden desk, morning light, space for text at the top.
- **scene-tile-1**: Plain notebooks stacked on a school desk.
- **scene-tile-2**: Coloured pencils and crayons spread on white paper, from above.
- **scene-tile-3**: An open pencil box with a ruler and erasers on a desk.
- **scene-tile-4**: A packed bento lunch box of sandwiches and fruit beside a water bottle.
- **scene-banner**: A long classroom table with supplies spaced out in front of a blank chalkboard.
- **scene-story**: A small stationery shop with neat shelves of notebooks, pencil cups and boxes without labels.

**Later (optional):** the premium kit and second angles (see "Later (optional)" at the end of this file).

---

## Wave 8: Sports (6 niches)

### gym-fitness, template core — Not started

**Save to: `.editions-inbox/08-wave-8-sports/gym-fitness/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _charcoal, iron black, chalk white, signal red._ Add: _"Gym gear: unbranded, plain matte finishes, no numbers or weight markings on plates, dumbbells or kettlebells, no logos, bands and ropes coiled neatly."_

Weights

1. **black-hex-dumbbells-pair**: A pair of black rubber hex dumbbells with chrome handles, side by side.
2. **adjustable-dial-dumbbell**: A single grey adjustable dumbbell resting in its black tray.
3. **cast-iron-kettlebell**: A matte black cast-iron kettlebell.

Home gym 5. **adjustable-weight-bench**: A black adjustable weight bench, back slightly raised, side view. 6. **folding-home-treadmill**: A compact grey folding treadmill, unfolded, side view, console blank. 7. **doorway-pull-up-bar**: A black steel doorway pull-up bar with foam grips, lying flat.

Bands & mobility 9. **resistance-bands-set**: Five resistance tube bands in graded colours with two handles, coiled neatly. 10. **fabric-loop-bands**: Three fabric booty loop bands in grey, black and red, stacked. 11. **textured-foam-roller**: A black textured foam roller standing on its end.

Gym accessories 13. **weightlifting-gloves**: A pair of black padded weightlifting gloves. 14. **leather-lifting-belt**: A brown leather weightlifting belt, closed in a loop. 15. **plain-shaker-bottle**: A plain black shaker bottle with a flip cap, no print.

Scenes

- **scene-hero-wide**: A quiet home gym corner with a rack of black hex dumbbells on a concrete floor, high window light and long shadows, space for text on the right.
- **scene-hero-tall**: A cast-iron kettlebell on a chalk-dusted black rubber floor with a hard side light, space for text at the top.
- **scene-tile-1**: A row of dumbbells on a steel rack, close and low angle.
- **scene-tile-2**: A weight bench by a large window in an empty loft gym.
- **scene-tile-3**: Resistance bands and a foam roller on a grey mat, from above.
- **scene-tile-4**: Lifting gloves, a belt and a shaker bottle on a wooden bench.
- **scene-banner**: A long empty gym floor with plates stacked against a charcoal wall, wide and calm.
- **scene-story**: A small Cairo fitness-equipment showroom with benches, racks and kettlebells in rows, no signs.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **red-bumper-plate**: A red rubber bumper weight plate standing upright, no markings.
5. **ab-roller-wheel**: A black ab roller wheel with two foam handles.
6. **speed-jump-rope**: A black speed jump rope with aluminium handles, coiled.
7. **wrist-wraps-pair**: A pair of black and red wrist wraps, rolled.

---

### football, template koora — Not started

**Save to: `.editions-inbox/08-wave-8-sports/football/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _pitch green, white, floodlight silver, night navy._ Clothing line applies to jerseys and kits. Add: _"Football gear: plain jerseys with no crests, numbers, sponsors or club stripes; balls and boots unbranded with no logos or printed words; boots shown as a pair side by side."_

Balls

1. **white-match-football**: A white size-5 match football with plain green panels.
2. **futsal-low-bounce-ball**: A white and navy low-bounce futsal ball.
3. **orange-training-football**: A bright orange training football.

Jerseys & kits 5. **plain-white-football-jersey**: A plain white short-sleeve football jersey, flat-lay. 6. **navy-green-collar-jersey**: A plain navy football jersey with a green collar, flat-lay. 7. **lime-goalkeeper-jersey**: A plain lime long-sleeve goalkeeper jersey with padded elbows, flat-lay.

Boots 9. **black-firm-ground-boots**: A pair of black firm-ground football boots with white studs. 10. **white-turf-boots**: A pair of white turf football boots with rubber pimple soles. 11. **indoor-futsal-shoes**: A pair of navy indoor futsal shoes with flat gum soles.

Training gear 13. **goalkeeper-gloves-pair**: A pair of lime and black goalkeeper gloves. 14. **shin-guards-pair**: A pair of white and navy shin guards with ankle sleeves. 15. **training-cones-stack**: A stack of orange training marker cones.

Scenes

- **scene-hero-wide**: An empty floodlit five-a-side pitch at dusk with a white ball on the centre spot, space for text on the left.
- **scene-hero-tall**: A pair of boots resting on fresh green grass with a goal net softly blurred behind, space for text at the top.
- **scene-tile-1**: Footballs in a mesh bag on the touchline of a green pitch.
- **scene-tile-2**: Plain jerseys hanging on hooks in a clean white changing room.
- **scene-tile-3**: Football boots on a wooden changing-room bench.
- **scene-tile-4**: Cones, shin guards and goalkeeper gloves on artificial turf, from above.
- **scene-banner**: A wide empty stadium stand in night navy with silver floodlights, quiet.
- **scene-story**: A neighbourhood sports shop wall with boots on shelves and plain jerseys on a rail, no signs.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **mini-skills-football**: A small white skills football with plain black panels.
5. **kids-football-kit-set**: A plain sky blue kids' football shirt and white shorts, flat-lay side by side.
6. **kids-football-boots**: A pair of small green kids' football boots with velcro straps.
7. **ball-carry-net-bag**: A black mesh net bag holding three plain white footballs.

---

### running, template stride — Not started

**Save to: `.editions-inbox/08-wave-8-sports/running/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _dawn peach, asphalt grey, white, electric blue._ Clothing line applies to apparel. Add: _"Running gear: unbranded, shoes shown as a single shoe in side view with laces tied, no logos, stripes or printed words."_

Running shoes

1. **blue-road-running-shoe**: An electric blue road running shoe with a white foam sole.
2. **white-cushioned-running-shoe**: A white cushioned running shoe with a thick sole.
3. **grey-trail-running-shoe**: A grey trail running shoe with an orange lugged sole.

Apparel 5. **running-shorts-with-liner**: Black lightweight running shorts with a liner, flat-lay. 6. **white-running-tshirt**: A white breathable mesh running t-shirt, flat-lay. 7. **peach-running-jacket**: A peach ultralight running jacket, flat-lay.

Accessories 9. **running-waist-belt**: A slim black running waist belt with a zip pocket. 10. **phone-armband**: A grey running phone armband, empty, strap closed. 11. **hydration-running-vest**: A blue hydration running vest with two soft flasks in the front pockets.

Hydration & recovery 13. **soft-flask-handheld**: A clear handheld soft flask with a blue hand strap, empty. 14. **insulated-sports-bottle**: A white insulated sports bottle with a blue lid. 15. **massage-balls-set**: Two massage balls, one spiky and one smooth, side by side.

Scenes

- **scene-hero-wide**: An empty Corniche promenade at sunrise with a pair of running shoes on the stone edge and the Nile softly blurred, space for text on the right.
- **scene-hero-tall**: A running shoe on wet asphalt with peach dawn light, space for text at the top.
- **scene-tile-1**: Running shoes on a white wooden step by a door.
- **scene-tile-2**: Folded running clothes on a grey stool with soft window light.
- **scene-tile-3**: A hydration vest hanging on a hook against a white wall.
- **scene-tile-4**: Bottles, a soft flask and massage balls on a concrete ledge.
- **scene-banner**: A long empty running track at dawn, lanes in perspective, no numbers.
- **scene-story**: A running shop wall of single shoes on floating shelves, soft light, no signs.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **black-racing-flat**: A light black racing shoe with a thin sole.
5. **grey-running-tights**: Grey full-length running tights, flat-lay.
6. **white-running-cap**: A white lightweight running cap.
7. **compression-socks-pair**: A pair of blue compression running socks, flat-lay.

---

### cycling, template darraga — Not started

**Save to: `.editions-inbox/08-wave-8-sports/cycling/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _olive green, cream, burnt orange, steel grey._ Clothing line applies to the jersey. Add: _"Bikes and scooters: shown alone, side view, fully in frame, standing on a kickstand or upright, no decals, logos or frame lettering; parts and gear unbranded."_

Bikes

1. **olive-mountain-bike**: An olive green hardtail mountain bike with knobby tyres, side view.
2. **grey-road-bike**: A steel grey road bike with drop handlebars, side view.
3. **cream-city-bike-basket**: A cream city bike with a front wicker basket, side view.

Scooters & e-bikes 5. **grey-electric-scooter**: A grey electric kick scooter, standing upright, side view. 6. **olive-city-e-bike**: An olive step-through electric city bike with a rear rack, side view. 7. **adult-kick-scooter**: A black adult kick scooter with large wheels, side view.

Helmets & gear 9. **matte-cycling-helmet**: A matte olive cycling helmet with vents, three-quarter view. 10. **cycling-gloves-pair**: A pair of grey fingerless cycling gloves. 11. **cycling-sport-glasses**: Wraparound cycling glasses with a smoked lens, folded open.

Accessories & parts 13. **steel-u-lock**: A black steel bike U-lock with its key. 14. **bike-light-set**: A front white and rear red bike light pair. 15. **mini-bike-pump**: A small silver aluminium bike pump.

Scenes

- **scene-hero-wide**: An olive mountain bike leaning on a stone wall on an empty desert road near Fayoum at golden hour, space for text on the left.
- **scene-hero-tall**: A cream city bike parked against a pastel wall in a quiet Zamalek street, space for text at the top.
- **scene-tile-1**: A road bike on a wall hook in a bright workshop.
- **scene-tile-2**: An electric scooter parked in a quiet paved courtyard.
- **scene-tile-3**: A helmet, gloves and glasses on a wooden bench.
- **scene-tile-4**: A lock, lights and a pump laid out on a steel workbench, from above.
- **scene-banner**: A long row of bikes parked along a sunlit wall, side view, no signs.
- **scene-story**: A bike repair workshop with a bike on a stand, tools on a pegboard and spare tyres hanging, no people.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **kids-bike-training-wheels**: An orange kids' bike with training wheels, side view.
5. **kids-three-wheel-scooter**: A pastel orange kids' three-wheel scooter.
6. **orange-cycling-jersey**: A plain burnt orange short-sleeve cycling jersey, flat-lay.
7. **bottle-cage-and-bottle**: A black bottle cage holding a cream cycling bottle.

---

### outdoor-camping, template basecamp — Not started

**Save to: `.editions-inbox/08-wave-8-sports/outdoor-camping/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _desert sand, terracotta, deep teal, charcoal._ Add: _"Camping gear: unbranded, plain fabrics with no logos or printed words, tents and chairs shown set up and fully in frame."_

Tents & sleeping

1. **teal-dome-tent**: A deep teal four-person dome tent, set up, three-quarter view.
2. **sand-sleeping-bag**: A sand mummy sleeping bag, rolled and strapped.
3. **inflatable-sleeping-pad**: A terracotta inflatable sleeping pad, flat.

Camp furniture 5. **folding-camp-chair**: A charcoal folding camp chair with a cup holder, open. 6. **folding-camp-table**: An aluminium folding camp table with a slatted top, open. 7. **camping-cot**: A teal folding camping cot, open, side view.

Cooking & grills 9. **portable-charcoal-grill**: A black portable charcoal grill with folding legs. 10. **single-burner-gas-stove**: A compact single-burner camping gas stove. 11. **nesting-cookware-set**: A nesting aluminium camping cookware set, stacked.

Lights, tools & fishing 13. **led-camp-lantern**: A charcoal LED camping lantern with a handle, unlit. 14. **folding-multi-tool**: A steel folding multi-tool, half open. 15. **spinning-fishing-rod**: A spinning fishing rod with a reel, lying diagonally.

Scenes

- **scene-hero-wide**: A teal dome tent on a Red Sea beach campsite at sunset, a folding chair beside it, space for text on the right.
- **scene-hero-tall**: A lantern glowing on a rock above a quiet Sinai valley at dusk, space for text at the top.
- **scene-tile-1**: A tent and a rolled sleeping bag in white desert sand near rock formations.
- **scene-tile-2**: Two camp chairs and a table facing a calm sea.
- **scene-tile-3**: A charcoal grill and a thermos on a flat rock with soft smoke.
- **scene-tile-4**: A fishing rod and tackle box on a wooden jetty at dawn.
- **scene-banner**: A wide desert campsite at blue hour with a small campfire and an empty tent, quiet.
- **scene-story**: A gear shop storeroom with tents, chairs and lanterns on wooden shelves, no signs.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **camping-pillow**: A small grey compressible camping pillow.
5. **teal-hammock**: A teal parachute hammock, folded with its straps.
6. **steel-vacuum-thermos**: A tall steel vacuum thermos flask with a cup lid.
7. **fishing-tackle-box**: A teal fishing tackle box, closed.

---

### yoga, template yoga — Not started

**Save to: `.editions-inbox/08-wave-8-sports/yoga/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _sage, oat, blush clay, warm white._ Clothing line applies to yoga wear. Add: _"Yoga gear: natural matte materials (cork, cotton, natural rubber), mats shown rolled or partly unrolled, no prints, patterns with words or logos."_

Mats

1. **sage-yoga-mat-rolled**: A sage green yoga mat, rolled and tied with a cotton strap.
2. **cork-yoga-mat**: A natural cork yoga mat, partly unrolled.
3. **foldable-travel-yoga-mat**: A thin oat-coloured travel yoga mat, folded square.

Props 5. **cork-blocks-pair**: A pair of cork yoga blocks, one standing and one lying. 6. **cotton-yoga-strap**: An oat cotton yoga strap with a metal buckle, coiled. 7. **round-yoga-bolster**: A sage round yoga bolster with a carry handle.

Yoga wear 9. **sage-high-waist-leggings**: Sage high-waist yoga leggings, flat-lay. 10. **oat-sports-bra**: An oat seamless sports bra, flat-lay. 11. **wide-leg-yoga-pants**: Loose warm white wide-leg yoga pants, flat-lay.

Pilates & calm 13. **pilates-ring**: A grey pilates ring with soft pads. 14. **mini-pilates-ball**: A small sage pilates ball. 15. **canvas-yoga-mat-bag**: An oat canvas yoga mat bag, closed.

Scenes

- **scene-hero-wide**: A sunlit studio with a sage mat unrolled on pale wood, a plant and soft leaf shadows on a warm white wall, space for text on the left.
- **scene-hero-tall**: A rolled mat and cork blocks by an arched window with sheer curtains, space for text at the top.
- **scene-tile-1**: Rolled mats standing in a woven basket.
- **scene-tile-2**: A bolster, blocks and a strap on an oat rug.
- **scene-tile-3**: Folded yoga wear stacked on a wooden stool.
- **scene-tile-4**: A singing bowl and a meditation cushion on a linen floor cloth.
- **scene-banner**: A long empty studio floor with mats laid in a row, morning light.
- **scene-story**: A rooftop studio in Cairo at sunrise with mats, plants and a low wooden shelf of props.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **thick-pilates-mat**: A thick blush clay pilates mat, rolled.
5. **meditation-cushion**: A round blush clay meditation cushion.
6. **long-sleeve-wrap-top**: A blush clay long-sleeve wrap top, flat-lay.
7. **brass-singing-bowl**: A brass singing bowl on a small cushion with its wooden striker.

---

## Wave 9: Health (3 niches)

### vitamins-supplements, template nada — Not started

**Save to: `.editions-inbox/09-wave-9-health/vitamins-supplements/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _citrus orange, cream, leaf green, white._ Add: _"Supplements: plain unlabelled tubs, bottles, jars and pouches with no text, numbers, pictures or printed labels; capsules or powder only when asked, in a small neat dish, never spilled."_

Vitamins & minerals

1. **white-vitamin-bottle**: A plain unlabelled white vitamin bottle with an orange cap.
2. **amber-vitamin-d-bottle**: A plain unlabelled amber glass dropper bottle.
3. **effervescent-tablet-tube**: A plain unlabelled white effervescent tablet tube with an orange lid.

Protein & sports nutrition 5. **protein-powder-tub**: A large plain unlabelled black protein powder tub with a screw lid. 6. **creatine-powder-tub**: A small plain unlabelled white powder tub. 7. **pre-workout-tub**: A plain unlabelled orange powder tub with a scoop resting on the lid.

Omega & collagen 9. **omega-3-softgel-bottle**: A plain unlabelled amber bottle beside a small white dish of golden softgels. 10. **collagen-powder-pouch**: A plain unlabelled cream stand-up powder pouch with a zip top. 11. **collagen-sachets-box**: A plain unlabelled white box with a few blank sachets in front.

Wellness 13. **probiotic-capsule-bottle**: A plain unlabelled leaf green capsule bottle. 14. **herbal-tea-tin**: A plain unlabelled cream tea tin, closed. 15. **weekly-pill-organizer**: A clear weekly pill organiser with seven blank compartments, empty.

Scenes

- **scene-hero-wide**: A bright kitchen counter with plain supplement bottles, a bowl of oranges and a glass of water, morning sun, space for text on the right.
- **scene-hero-tall**: A plain white bottle and a sliced orange on a cream stone surface with leaf shadows, space for text at the top.
- **scene-tile-1**: Plain vitamin bottles on a white shelf with a small plant.
- **scene-tile-2**: A protein tub and a plain shaker on a gym bench beside a towel.
- **scene-tile-3**: A collagen pouch and a glass of juice on a light wood tray.
- **scene-tile-4**: A tea tin and a pill organiser on a bedside table at morning light.
- **scene-banner**: A long counter with plain bottles and tubs spaced out, citrus and leaves between them, wide and clean.
- **scene-story**: A tidy health shop with plain bottles on white shelves and a wooden counter, no signs or labels.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **gummy-vitamins-jar**: A plain unlabelled clear jar of orange and green gummy vitamins.
5. **protein-bars-row**: Three protein bars in plain unprinted silver wrappers, in a row.
6. **liquid-collagen-vials**: Four small plain glass vials with orange caps in a row.
7. **glass-supplement-jars-set**: Three plain unlabelled glass jars with wooden lids, in a row.

---

### pharmacy-care, template ward — Not started

**Save to: `.editions-inbox/09-wave-9-health/pharmacy-care/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _clinical white, pale aqua, soft blue, silver._ Add: _"Pharmacy products: plain unlabelled tubes, bottles, jars and boxes in white and soft colours, no text, numbers, crosses or brand marks, no pills or syringes."_

Oral care

1. **soft-toothbrushes-pair**: Two soft toothbrushes, white and aqua, side by side.
2. **plain-toothpaste-tube**: A plain unlabelled white toothpaste tube with a blue cap.
3. **mouthwash-bottle**: A plain unlabelled pale aqua mouthwash bottle.

First aid 5. **first-aid-kit-box**: A plain white zipped first aid pouch, closed, no symbols. 6. **gauze-bandage-roll**: A white gauze bandage roll. 7. **fabric-plasters-fanned**: A few plain skin-tone fabric plasters fanned out.

Hygiene & sanitizers 9. **hand-sanitizer-pump**: A plain unlabelled clear hand sanitizer pump bottle with a blue gel. 10. **surgical-masks-stack**: A neat stack of pale blue surgical face masks. 11. **wet-wipes-pack**: A plain unlabelled white soft pack of wet wipes.

Skin & body care 13. **moisturiser-cream-jar**: A plain unlabelled white cream jar, lid on. 14. **sunscreen-tube**: A plain unlabelled soft blue sunscreen tube. 15. **lip-balm-stick**: A plain unlabelled white lip balm stick.

Scenes

- **scene-hero-wide**: A clean white bathroom shelf with plain toothbrushes, a lotion pump and a folded towel, soft morning light, space for text on the left.
- **scene-hero-tall**: A plain cream jar and a lotion bottle on pale aqua tiles with a soft shadow, space for text at the top.
- **scene-tile-1**: Toothbrushes in a glass cup by a white basin.
- **scene-tile-2**: A plain first aid pouch, gauze and a bandage on a white table, from above.
- **scene-tile-3**: A sanitizer bottle and masks by a front door on a small tray.
- **scene-tile-4**: Plain skin care tubes and jars on a silver tray beside a folded linen towel.
- **scene-banner**: A long white bathroom counter with plain bottles spaced along it, wide and calm.
- **scene-story**: A bright neighbourhood pharmacy counter with plain white boxes on shelves behind it, no signs, labels or crosses.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **dental-floss-case**: A small white dental floss case.
5. **elastic-bandage-roll**: A beige elastic bandage roll with a metal clip.
6. **antiseptic-spray-bottle**: A plain unlabelled white spray bottle.
7. **body-lotion-pump**: A plain unlabelled pale aqua body lotion pump bottle.

---

### medical-devices, template beauty-luxe — Not started

**Save to: `.editions-inbox/09-wave-9-health/medical-devices/`**

**Essential: 24 images** (8 scenes, 16 products: the template shows a row of four per category). Nothing in the inbox yet.

Palette for scenes: _cool grey, white, pale teal, graphite._ Add: _"Medical devices: generic and unbranded, every display blank (dark grey, no digits or symbols), cuffs and cables coiled neatly, no logos, printed scales or markings."_

Monitors

1. **upper-arm-bp-monitor**: A white upper-arm blood pressure monitor with its grey cuff coiled beside it, blank screen.
2. **wrist-bp-monitor**: A white wrist blood pressure monitor with the cuff closed, blank screen.
3. **glucometer-kit**: A small grey glucometer with a blank screen and a plain unlabelled test strip tube.
4. **fingertip-pulse-oximeter**: A white and teal fingertip pulse oximeter, closed, blank display.

Thermometers & breathing 5. **digital-stick-thermometer**: A white digital stick thermometer, blank display. 6. **infrared-forehead-thermometer**: A white infrared forehead thermometer, side view, blank display. 7. **compressor-nebulizer**: A white compressor nebulizer with its tubing and a clear mask, coiled. 8. **dual-head-stethoscope**: A graphite stethoscope laid in a neat loop.

Mobility 9. **folding-wheelchair**: A black and silver folding wheelchair, open, three-quarter view. 10. **aluminium-crutches-pair**: A pair of silver aluminium crutches, standing side by side. 11. **adjustable-walking-cane**: A graphite adjustable walking cane with a quad base. 12. **folding-rollator-walker**: A grey folding rollator walker with a seat, open, side view.

Supports & scales 13. **knee-support-brace**: A grey knee support brace with side straps. 14. **lumbar-back-belt**: A grey lumbar back support belt, closed. 15. **wrist-splint**: A black wrist splint with velcro straps. 16. **digital-bathroom-scale**: A white glass bathroom scale, blank display, no markings.

Scenes

- **scene-hero-wide**: A calm bright living room with a blood pressure monitor and a glass of water on a white side table, soft daylight, space for text on the right.
- **scene-hero-tall**: A pulse oximeter and a thermometer on a pale teal surface with a soft shadow, space for text at the top.
- **scene-tile-1**: A blood pressure monitor and glucometer on a wooden bedside table.
- **scene-tile-2**: A nebulizer on a white shelf beside a folded blanket.
- **scene-tile-3**: A folding wheelchair by a sunny window in a quiet hallway.
- **scene-tile-4**: A knee brace and a back belt on a grey linen bed.
- **scene-banner**: A long clean white counter with devices spaced along it, blank screens, wide and calm.
- **scene-story**: A tidy medical supplies shop with wheelchairs and boxed devices on white shelves, no signs or labels.

**Later (optional):** the premium kit and second angles (see "Later (optional)" at the end of this file).

---

## Wave 10: Pets (3 niches)

### pet-food, template grocery-warm — Not started

**Save to: `.editions-inbox/10-wave-10-pets/pet-food/`**

**Essential: 24 images** (8 scenes, 16 products: the template shows a row of four per category). Nothing in the inbox yet.

Palette for scenes: _warm biscuit, cream, sage, terracotta._ Add: _"Pet food: plain unlabelled bags, pouches, tins and jars with no text, numbers or pictures of animals; kibble shown only in a bowl when asked; no animals in the image."_

Cat food

1. **cat-dry-food-bag**: A plain unlabelled kraft stand-up bag of dry cat food, closed.
2. **cat-kibble-ceramic-bowl**: A small cream ceramic bowl filled with dry cat kibble.
3. **cat-wet-food-pouches**: Three plain unlabelled sage wet food pouches standing in a row.
4. **cat-wet-food-tins**: A stack of three small plain silver pet food tins.

Dog food 5. **dog-dry-food-sack**: A large plain unlabelled terracotta dry dog food bag, standing. 6. **dog-kibble-steel-bowl**: A steel bowl filled with dry dog kibble. 7. **dog-wet-food-cans**: Three plain unlabelled tall silver dog food cans in a row. 8. **puppy-food-bag**: A small plain unlabelled cream bag of puppy food, closed.

Treats & chews 9. **dog-chew-sticks-jar**: A glass jar of natural dog chew sticks with a wooden lid. 10. **bone-biscuits-jar**: A glass jar of bone-shaped dog biscuits. 11. **creamy-cat-treat-tubes**: Five plain unprinted cat treat tubes fanned out. 12. **dental-chews-pouch**: A plain unlabelled sage pouch with a few green dental chews in front.

Feeding 13. **airtight-food-container**: A plain cream airtight pet food storage bin with a lid. 14. **steel-measuring-scoop**: A steel pet food measuring scoop with no markings. 15. **slow-feeder-bowl**: A terracotta slow feeder bowl with a maze pattern, empty. 16. **automatic-pet-feeder**: A white automatic pet feeder, blank display.

Scenes

- **scene-hero-wide**: A sunny kitchen floor with a ceramic bowl of kibble by a window and a plain food bin beside it, no animals, space for text on the left.
- **scene-hero-tall**: A cream bowl of kibble on terracotta tiles with soft morning shadows, space for text at the top.
- **scene-tile-1**: A plain kraft food bag and a small bowl on a wooden kitchen shelf.
- **scene-tile-2**: A steel bowl of kibble on a doormat by a garden door.
- **scene-tile-3**: Jars of treats on an open shelf with soft light.
- **scene-tile-4**: A slow feeder and a scoop on a sage mat, from above.
- **scene-banner**: A long kitchen counter with plain jars of kibble and treats spaced out, wide and warm.
- **scene-story**: A small pet food shop with plain sacks on wooden pallets and glass jars of treats on the counter, no signs or labels.

**Later (optional):** the premium kit and second angles (see "Later (optional)" at the end of this file).

---

### pet-accessories, template kids-warm — Not started

**Save to: `.editions-inbox/10-wave-10-pets/pet-accessories/`**

**Essential: 24 images** (8 scenes, 16 products: the template shows a row of four per category). Nothing in the inbox yet.

Palette for scenes: _soft grey, mustard, denim blue, cream._ Add: _"Pet accessories: unbranded, plain fabrics, no prints with words, no paw-print logos, empty beds and carriers, no animal in the image."_

Beds & homes

1. **round-plush-pet-bed**: A round soft grey plush pet bed, empty.
2. **sisal-cat-tree**: A cream three-level cat tree with sisal posts.
3. **felt-cat-cave**: A grey felt cat cave with a round opening.
4. **wooden-dog-house**: A small natural wood dog house with a pitched roof.

Litter & grooming 5. **covered-litter-box**: A grey covered cat litter box with a swing door. 6. **litter-scoop**: A mustard plastic litter scoop. 7. **slicker-grooming-brush**: A pet slicker brush with a wooden handle. 8. **pet-nail-clipper**: A pet nail clipper with mustard grips.

Walking & travel 9. **denim-dog-collar**: A denim blue dog collar with a brass buckle, closed in a loop. 10. **rope-dog-leash**: A cream rope dog leash with a brass clip, coiled. 11. **padded-dog-harness**: A mustard padded dog harness, laid flat. 12. **pet-travel-carrier**: A grey hard pet travel carrier with a wire door, closed and empty.

Toys 13. **cotton-rope-toy**: A knotted cotton rope dog toy in cream and blue. 14. **feather-wand-toy**: A cat feather wand toy lying diagonally. 15. **rubber-chew-ball**: A mustard rubber chew ball. 16. **cardboard-cat-scratcher**: A wave-shaped cardboard cat scratcher.

Scenes

- **scene-hero-wide**: An empty grey pet bed in a patch of sunlight on a wooden floor beside a sofa, space for text on the right.
- **scene-hero-tall**: A cat tree by a tall window with sheer curtains, empty, space for text at the top.
- **scene-tile-1**: An empty felt cat cave on a cream rug.
- **scene-tile-2**: A covered litter box in a clean laundry corner.
- **scene-tile-3**: A leash and collar hanging on a hook by a front door.
- **scene-tile-4**: Toys scattered on a mustard blanket, from above.
- **scene-banner**: A long living room floor with a pet bed, a basket of toys and a carrier spaced out, calm.
- **scene-story**: A cosy pet shop with beds stacked on shelves and leashes hanging on a pegboard, no signs.

**Later (optional):** the premium kit and second angles (see "Later (optional)" at the end of this file).

---

### fish-birds, template sabaha — Not started

**Save to: `.editions-inbox/10-wave-10-pets/fish-birds/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _aqua, sand, leaf green, pale wood._ Add: _"Aquariums and cages: shown with no fish or birds, clean water and live plants in tanks, plain glass and wire, unbranded equipment with no labels; food in plain unlabelled tubs or jars."_

Aquariums

1. **rimless-planted-aquarium**: A rimless glass aquarium with green plants, sand and a stone, no fish.
2. **desktop-nano-aquarium**: A small cube aquarium with moss and pebbles, no fish.
3. **glass-betta-bowl**: A round glass bowl with a single plant and pebbles, no fish.

Aquarium equipment 5. **hang-on-back-filter**: A black hang-on-back aquarium filter. 6. **aquarium-air-pump**: A small grey air pump with clear tubing and an air stone, coiled. 7. **aquarium-heater**: A glass submersible aquarium heater with a black cap, no markings.

Bird cages 9. **white-wire-bird-cage**: A white wire bird cage with a domed top, empty. 10. **black-parrot-cage**: A tall black parrot cage on wheels, empty, side view. 11. **bird-travel-cage**: A small sand-coloured bird travel cage with a handle, empty.

Food & care 13. **bird-seed-mix-jar**: A glass jar of mixed bird seed with a wooden lid. 14. **fish-flakes-tub**: A small plain unlabelled aqua fish food tub. 15. **wooden-perch-swing**: A natural wood bird perch swing.

Scenes

- **scene-hero-wide**: A planted aquarium glowing softly in a calm living room at dusk, no fish, space for text on the left.
- **scene-hero-tall**: An empty white bird cage by a sunny window with green plants, space for text at the top.
- **scene-tile-1**: A rimless planted tank on a pale wood shelf.
- **scene-tile-2**: Filters, heaters and tubing on an aqua mat, from above.
- **scene-tile-3**: An empty bird cage on a balcony with potted plants and morning light.
- **scene-tile-4**: A jar of seed and feeder cups on a wooden table.
- **scene-banner**: A long wall of planted aquariums in a row, soft blue-green light, no fish.
- **scene-story**: A neighbourhood aquarium shop with glass tanks of plants on shelves and cages hanging above, no signs.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **aquarium-with-wood-cabinet**: A medium planted aquarium on a pale wood cabinet, no fish.
5. **led-aquarium-light-bar**: A slim black LED aquarium light bar on extendable brackets.
6. **wooden-bird-nest-box**: A pale wood bird nest box with a round hole.
7. **bird-feeder-cups**: Two white ceramic bird feeder cups with clips.

---

## Wave 11: Auto (6 niches)

### car-accessories, template garage — Not started

**Save to: `.editions-inbox/11-wave-11-auto/car-accessories/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _graphite, gloss black, amber, cool white._ Add: _"Car gadgets: unbranded, screens and displays off (black), cables coiled neatly, no logos, button labels or printed markings."_

Car tech

1. **front-dash-cam**: A small black front dash cam with a windshield mount, screen off.
2. **android-car-screen**: A black 9-inch car multimedia screen in its dash frame, screen off.
3. **reverse-parking-camera**: A small black reverse parking camera with its cable coiled.

Phone holders & chargers 5. **car-vent-phone-holder**: A black clip-on air vent phone holder with adjustable arms. 6. **suction-dashboard-holder**: A black suction-cup dashboard phone holder with a telescopic arm. 7. **dual-usb-c-car-charger**: A small aluminium dual USB-C car charger plug.

Car lights 9. **led-headlight-bulbs-pair**: A pair of LED headlight bulbs with small cooling fans. 10. **ambient-led-strip-kit**: A coiled ambient LED strip kit with a small control box. 11. **round-fog-lamps-pair**: A pair of round black fog lamps with clear lenses.

Car audio 13. **door-speakers-pair**: A pair of round black car door speakers with grilles. 14. **under-seat-subwoofer**: A slim black under-seat subwoofer box. 15. **car-amplifier**: A compact black car amplifier with a brushed aluminium top.

Scenes

- **scene-hero-wide**: A clean modern car interior at night with soft amber ambient lights and a dash cam on the windshield, screen off, space for text on the right.
- **scene-hero-tall**: A phone holder on a graphite dashboard with city lights blurred through the windshield, space for text at the top.
- **scene-tile-1**: A car screen glowing faintly blank in a dark dashboard.
- **scene-tile-2**: A vent phone holder and a charger in a car's centre console.
- **scene-tile-3**: Headlights of a parked car glowing in a dim Cairo garage.
- **scene-tile-4**: A door speaker and a subwoofer on a black workshop mat.
- **scene-banner**: A wide dark underground car park with one car's lights on, calm and cinematic.
- **scene-story**: A car accessories shop counter with boxed gadgets (no labels) and a fitting bay behind, no people.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **parking-sensors-kit**: Four black parking sensors and a small control box, laid neatly.
5. **wireless-charging-car-mount**: A black wireless charging car mount with clamping arms.
6. **led-interior-dome-light**: A flat white LED interior dome light panel.
7. **bluetooth-fm-transmitter**: A small black FM transmitter plug, display off.

---

### car-care, template garagy — Not started

**Save to: `.editions-inbox/11-wave-11-auto/car-care/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _ocean blue, foam white, chrome silver, citrus yellow._ Add: _"Car care products: plain unlabelled bottles, spray bottles, jugs and tins with no text, numbers or printed labels; towels, mitts and pads plain."_

Wash

1. **car-shampoo-bottle**: A plain unlabelled blue car shampoo bottle with a flip cap.
2. **snow-foam-lance**: A snow foam lance with a clear bottle and a brass fitting.
3. **chenille-wash-mitt**: A blue chenille microfibre wash mitt.

Polish & protection 5. **carnauba-wax-tin**: A plain unlabelled round silver wax tin, lid off, yellow wax inside. 6. **ceramic-coating-kit**: A small plain glass coating bottle with a foam applicator block. 7. **car-polish-bottle**: A plain unlabelled white polish bottle.

Interior cleaning 9. **dashboard-shine-spray**: A plain unlabelled white trigger spray bottle. 10. **microfiber-towels-stack**: A stack of folded microfibre towels in blue, grey and yellow. 11. **detailing-brushes-set**: Three soft detailing brushes with wooden handles, in a row.

Oils & fluids 13. **engine-oil-jug**: A plain unlabelled black four-litre engine oil jug. 14. **coolant-jug**: A plain unlabelled translucent jug of green coolant. 15. **windshield-washer-fluid**: A plain unlabelled translucent jug of blue washer fluid.

Scenes

- **scene-hero-wide**: A gleaming dark blue car covered in white foam in a clean detailing bay, soft light, space for text on the left.
- **scene-hero-tall**: Water beads on a freshly waxed blue car bonnet, close and glossy, space for text at the top.
- **scene-tile-1**: A wash bucket and mitt beside a wet car wheel.
- **scene-tile-2**: A polisher and a wax tin on a car bonnet under bright lamps.
- **scene-tile-3**: A clean car interior with folded microfibre towels on the seat.
- **scene-tile-4**: Plain oil and coolant jugs on a garage shelf.
- **scene-banner**: A long detailing studio with a car under strip lights, chrome reflections, wide.
- **scene-story**: A tidy detailing garage in Cairo with plain bottles on steel shelves and hoses coiled on the wall, no signs.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **wash-bucket-grit-guard**: A white wash bucket with a black grit guard inside.
5. **dual-action-polisher**: A grey dual-action polisher machine with a yellow foam pad.
6. **vent-clip-air-freshener**: A small chrome vent clip air freshener, no markings.
7. **oil-funnel-and-filter**: A yellow funnel beside a plain blue oil filter.

---

### tyres-batteries, template tyre — Not started

**Save to: `.editions-inbox/11-wave-11-auto/tyres-batteries/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _asphalt black, rubber grey, safety yellow, white._ Add: _"Tyres and wheels: plain sidewalls with no lettering, numbers or logos, clean tread; batteries in plain cases with no text, stickers or symbols."_

Car tyres

1. **passenger-car-tyre**: A black passenger car tyre standing upright, three-quarter view.
2. **all-terrain-suv-tyre**: A chunky all-terrain SUV tyre, three-quarter view.
3. **low-profile-sport-tyre**: A low-profile sport tyre with a directional tread, standing.

Batteries 5. **black-car-battery**: A plain black car battery with red and black terminal covers. 6. **grey-agm-battery**: A plain grey AGM car battery, three-quarter view. 7. **motorcycle-battery**: A small plain black motorcycle battery.

Rims 9. **silver-five-spoke-rim**: A silver five-spoke alloy rim, front three-quarter view. 10. **black-multi-spoke-rim**: A gloss black multi-spoke alloy rim. 11. **steel-wheel-rim**: A plain black steel wheel rim.

Tools & care 13. **portable-tyre-inflator**: A compact black tyre inflator with a coiled hose, blank display. 14. **cross-lug-wrench**: A steel cross lug wrench. 15. **jumper-cables-set**: Red and black jumper cables with copper clamps, coiled.

Scenes

- **scene-hero-wide**: A neat stack of new tyres in a clean workshop with yellow floor lines and soft daylight from a roller door, space for text on the right.
- **scene-hero-tall**: A single tyre standing on wet asphalt with a low sun behind, space for text at the top.
- **scene-tile-1**: Tyres on a steel rack in rows, low angle.
- **scene-tile-2**: A car battery on a workshop bench beside a toolbox.
- **scene-tile-3**: A row of alloy rims leaning on a white wall.
- **scene-tile-4**: An inflator, gauge and lug wrench on a rubber mat, from above.
- **scene-banner**: A wide tyre shop interior with a car on a lift and wheels lined up, no signs.
- **scene-story**: A Cairo tyre and battery shop front at morning with stacked tyres and an open roller shutter, no signs or text.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **tyre-set-of-four**: Four car tyres stacked in a neat column.
5. **portable-jump-starter**: A compact black and yellow jump starter with clamps coiled beside it.
6. **mounted-alloy-wheel**: A silver alloy wheel with a tyre fitted, standing.
7. **tyre-pressure-gauge**: A chrome dial tyre pressure gauge, dial face blank.

---

### motorcycle, template moto — Not started

**Save to: `.editions-inbox/11-wave-11-auto/motorcycle/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _rust red, matte black, khaki, cream._ Clothing line applies to the jacket. Add: _"Motorcycle gear: unbranded, no decals, numbers or logos, helmets empty with clear or smoked visors; motorcycles and scooters shown alone, side view, fully in frame, on the kickstand, no rider."_

Bikes & scooters

1. **black-commuter-motorcycle**: A black 150cc commuter motorcycle, side view, on its kickstand.
2. **cream-retro-scooter**: A cream retro scooter with a round headlight, side view.
3. **khaki-adventure-motorcycle**: A khaki adventure motorcycle with tall suspension, side view.

Helmets 5. **matte-full-face-helmet**: A matte black full-face motorcycle helmet with a smoked visor, three-quarter view. 6. **cream-open-face-helmet**: A cream open-face retro helmet with a short brown peak. 7. **grey-modular-helmet**: A grey modular helmet with the chin bar raised.

Riding gear 9. **brown-leather-riding-jacket**: A brown leather riding jacket with padded shoulders, flat-lay. 10. **mesh-riding-gloves**: A pair of black mesh riding gloves with knuckle guards. 11. **leather-riding-boots**: A pair of black leather ankle riding boots.

Parts & accessories 13. **motorcycle-top-box**: A matte black motorcycle top box, closed. 14. **handlebar-mirrors-pair**: A pair of round chrome handlebar mirrors. 15. **disc-brake-lock**: A yellow and black disc brake lock with its key.

Scenes

- **scene-hero-wide**: A cream retro scooter parked alone on an empty Alexandria seafront road at sunset, space for text on the left.
- **scene-hero-tall**: A matte black helmet resting on a motorcycle seat in a dim garage with warm light, space for text at the top.
- **scene-tile-1**: A commuter motorcycle parked alone in a quiet old Cairo street at dawn.
- **scene-tile-2**: Helmets on a wooden shelf against a brick wall.
- **scene-tile-3**: A leather jacket and gloves on a workshop bench.
- **scene-tile-4**: Mirrors, a top box and a disc lock on a concrete floor, from above.
- **scene-banner**: An adventure motorcycle parked alone on a long desert road, wide and quiet.
- **scene-story**: A small motorcycle workshop with a bike on a stand, tools on a pegboard and helmets on shelves, no people.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **electric-moped**: A matte grey electric moped, side view.
5. **rust-half-helmet**: A rust red half helmet with a leather strap.
6. **two-piece-rain-suit**: A khaki two-piece riding rain suit, folded.
7. **chain-lube-spray**: A plain unlabelled black spray can.

---

### car-interior, template zeina — Not started

**Save to: `.editions-inbox/11-wave-11-auto/car-interior/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _tan leather, espresso brown, cream, smoke grey._ Add: _"Interior accessories: shown alone and off the car unless stated, unbranded, plain stitching, no logos, emblems or printed patterns."_

Seat covers

1. **tan-leather-seat-cover**: A tan leather seat cover fitted on a single detached car seat, three-quarter view.
2. **grey-fabric-seat-cover-set**: A smoke grey fabric seat cover set, folded in a neat stack.
3. **black-quilted-seat-cover**: A black diamond-quilted seat cover fitted on a single detached car seat.

Floor mats 5. **diamond-stitched-floor-mats**: A set of espresso brown diamond-stitched leather floor mats, laid out. 6. **black-rubber-floor-mats**: A set of four black rubber floor mats, laid out. 7. **trunk-boot-liner**: A black rubber trunk liner with raised edges.

Steering & dashboard 9. **tan-steering-wheel-cover**: A tan stitched leather steering wheel cover, on its own. 10. **carpet-dashboard-cover**: A black carpet dashboard cover, laid flat. 11. **folding-windshield-sunshade**: A silver folding windshield sunshade, folded.

Organisers & comfort 13. **leather-seat-back-organiser**: A tan leather seat-back organiser with pockets, laid flat. 14. **folding-trunk-organiser**: A grey folding trunk organiser box, open. 15. **lumbar-support-cushion**: An espresso brown lumbar support cushion.

Scenes

- **scene-hero-wide**: A warm car interior with tan leather seats and soft afternoon light through the windows, space for text on the right.
- **scene-hero-tall**: A close view of a stitched tan leather seat with a cream cushion, space for text at the top.
- **scene-tile-1**: Front seats in a quilted black cover, door open, soft light.
- **scene-tile-2**: Diamond-stitched floor mats inside a clean car footwell.
- **scene-tile-3**: A leather steering wheel cover in a cream and brown cabin.
- **scene-tile-4**: A tidy trunk with a folding organiser and a liner.
- **scene-banner**: A long upholstery workshop table with rolls of leather and fabric, wide and warm.
- **scene-story**: A car upholstery workshop with a seat on a stand, leather swatches and a sewing machine, no people.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **wooden-bead-seat-cushion**: A natural wooden bead seat cushion.
5. **carpet-floor-mats-set**: A set of grey carpet floor mats with a heel pad.
6. **memory-foam-neck-pillow**: A cream memory-foam headrest neck pillow.
7. **leather-tissue-box-holder**: A tan leather tissue box holder, closed.

---

### ev-charging, template kahraba — Not started

**Save to: `.editions-inbox/11-wave-11-auto/ev-charging/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _cool white, electric teal, graphite, pale concrete._ Add: _"EV chargers: generic unbranded wall units, cables and plugs, displays and LEDs off or a soft plain teal glow with no symbols, connectors clean, cables coiled neatly, no text or logos."_

Home chargers

1. **white-wallbox-charger**: A white rounded home wallbox charger with a coiled cable.
2. **graphite-smart-wallbox**: A graphite square smart wallbox, untethered, with a socket.
3. **wallbox-with-holster**: A white wallbox with its plug resting in a side holster.

Portable chargers 5. **portable-type-2-charger**: A portable EV charger with an inline control box and a Type 2 plug, coiled. 6. **portable-gb-t-charger**: A portable EV charger with a GB/T plug and a wall plug, coiled. 7. **ev-charger-carry-case**: A grey hard carry case for a portable charger, closed.

Cables & adapters 9. **type-2-charging-cable**: A black Type 2 to Type 2 charging cable, coiled neatly. 10. **gb-t-to-type-2-adapter**: A short GB/T to Type 2 charging adapter. 11. **ccs-dc-adapter**: A black CCS fast-charging adapter.

Mounts & accessories 13. **wall-cable-holster**: A white wall-mounted cable hook with a plug dock. 14. **charging-pedestal-post**: A slim white and graphite charging pedestal post, standing. 15. **connector-dust-cap**: A black rubber connector dust cap.

Scenes

- **scene-hero-wide**: A modern villa carport in New Cairo with a white wallbox on a pale concrete wall and a cable coiled, an unbranded electric car parked, space for text on the left.
- **scene-hero-tall**: A wallbox glowing softly teal on a concrete wall at dusk, space for text at the top.
- **scene-tile-1**: A wallbox and holster on a white garage wall with soft daylight.
- **scene-tile-2**: A portable charger in its open case in a car trunk.
- **scene-tile-3**: Charging cables coiled on a concrete floor, from above.
- **scene-tile-4**: A charging pedestal in a quiet landscaped parking lot.
- **scene-banner**: A wide row of charging posts in an empty modern car park at blue hour.
- **scene-story**: An installer's workbench with wallboxes, cable reels and tools on a pegboard, no people.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **compact-three-phase-charger**: A compact grey three-phase wall charger.
5. **blue-industrial-plug-adapter**: A blue industrial socket adapter with a short cable.
6. **cable-storage-bag**: A grey zip charging cable storage bag, closed.
7. **cable-reel-organiser**: A graphite wall cable reel organiser, empty.

---

## Wave 12: Handmade (4 niches)

### handmade-gifts, template gifts-warm — Not started

**Save to: `.editions-inbox/12-wave-12-handmade/handmade-gifts/`**

**Essential: 24 images** (8 scenes, 16 products: the template shows a row of four per category). Nothing in the inbox yet.

Palette for scenes: _dusty pink, kraft brown, cream, soft gold._ Add: _"Handmade gifts: clearly handmade, unbranded, no names, initials, letters or messages on anything; gift boxes closed with plain ribbon."_

Gift boxes

1. **kraft-gift-box-ribbon**: A kraft gift box tied with a dusty pink satin ribbon, closed.
2. **wooden-box-dried-flowers**: An open wooden gift box filled with dried flowers and a small candle.
3. **velvet-gift-box**: A small dusty pink velvet gift box, closed.
4. **wicker-gift-hamper**: A wicker gift hamper with cream tissue paper and a closed lid.

Resin art 5. **resin-coasters-set**: Four round resin coasters with pressed flowers and gold flakes, stacked. 6. **resin-serving-tray**: An oval resin tray with soft pink swirls and gold handles. 7. **resin-flower-keychain**: A clear resin keychain with a tiny pressed flower. 8. **resin-bookmark**: A clear resin bookmark with dried petals and a tassel.

Macrame & wall decor 9. **macrame-wall-hanging**: A cream macrame wall hanging on a wooden dowel. 10. **macrame-plant-hanger**: A cream macrame plant hanger holding an empty clay pot. 11. **dried-flower-frame**: A wooden frame with pressed dried flowers behind glass. 12. **woven-wall-basket**: A round woven wall basket in kraft and pink.

Keepsakes 13. **wooden-keepsake-box**: A small carved wooden keepsake box, closed. 14. **leather-card-holder**: A hand-stitched tan leather card holder. 15. **hand-painted-wooden-tray**: A small wooden tray hand-painted with pink flowers. 16. **beaded-bracelet-set**: Three handmade beaded bracelets in pink, cream and gold, stacked.

Scenes

- **scene-hero-wide**: A wrapped kraft gift box with a pink ribbon and dried flowers on a cream linen table, soft window light, space for text on the left.
- **scene-hero-tall**: An open wooden gift box with dried flowers on a pale pink wall shelf, space for text at the top.
- **scene-tile-1**: Stacked gift boxes with ribbons on a wooden table.
- **scene-tile-2**: Resin coasters and a tray on white marble with soft sunlight.
- **scene-tile-3**: A macrame hanging on a cream plaster wall above a plant.
- **scene-tile-4**: A keepsake box and bracelets on kraft paper, from above.
- **scene-banner**: A long crafting table with ribbons, kraft paper and dried flowers laid out, wide and calm.
- **scene-story**: A small home studio with shelves of handmade gifts, rolls of ribbon and a wrapping table, no people.

**Later (optional):** the premium kit and second angles (see "Later (optional)" at the end of this file).

---

### ceramics, template fokhar — Not started

**Save to: `.editions-inbox/12-wave-12-handmade/ceramics/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _terracotta, sand, cobalt blue, off-white._ Add: _"Ceramics: clearly handmade with small irregularities and real glaze, empty unless stated, no stamps, letters or painted words."_

Mugs & cups

1. **speckled-stoneware-mug**: An off-white speckled stoneware mug.
2. **cobalt-glazed-mug**: A cobalt blue glazed mug with a dripping glaze edge.
3. **espresso-cups-set**: Three small sand-coloured espresso cups with saucers, in a row.

Plates & bowls 5. **rimmed-dinner-plate**: An off-white rimmed stoneware dinner plate with a blue edge. 6. **large-serving-bowl**: A large sand-glazed serving bowl. 7. **dip-bowls-set**: Three small cobalt dip bowls.

Pots & tagines 9. **terracotta-tagine**: A terracotta tagine with its conical lid. 10. **clay-cooking-pot**: A round unglazed clay cooking pot with a lid. 11. **clay-water-qolla**: A traditional unglazed clay water jug (qolla) with a narrow neck.

Decor 13. **terracotta-vase**: A tall terracotta vase with a narrow neck. 14. **clay-incense-burner**: A small clay incense burner on a short pedestal, empty. 15. **ceramic-planter**: A round off-white ceramic planter with a drainage saucer, empty.

Scenes

- **scene-hero-wide**: Handmade mugs and bowls on a rough wooden table in a sunlit pottery studio, space for text on the right.
- **scene-hero-tall**: A terracotta vase on a sand plaster ledge with an arched shadow, space for text at the top.
- **scene-tile-1**: Mugs drying on a wooden shelf by a window.
- **scene-tile-2**: Stacked plates and bowls on an off-white linen cloth.
- **scene-tile-3**: A tagine on a stone kitchen counter with soft warm light.
- **scene-tile-4**: Vases and a planter on a terracotta tiled floor.
- **scene-banner**: A long kiln room shelf of glazed pieces in a row, wide and warm.
- **scene-story**: A pottery workshop in Fustat with a wheel, clay, tools and drying pots on wooden boards, no people.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **handleless-tea-cups**: Four small handle-less terracotta tea cups, stacked two by two.
5. **oval-ceramic-platter**: An oval off-white ceramic platter.
6. **glazed-oven-casserole**: A cobalt glazed oven casserole dish with two handles.
7. **ceramic-candle-holder**: A sand ceramic candle holder.

---

### candles-soap, template gifts-luxe — Not started

**Save to: `.editions-inbox/12-wave-12-handmade/candles-soap/`**

**Essential: 24 images** (8 scenes, 16 products: the template shows a row of four per category). Nothing in the inbox yet.

Palette for scenes: _honey, ivory, lavender grey, olive._ Add: _"Candles and soaps: handmade look, unbranded, plain jars, tins and wrapping with no labels, stickers or stamped words; candles unlit unless stated."_

Candles

1. **amber-jar-soy-candle**: A soy candle in a plain amber glass jar with a wooden wick.
2. **ivory-pillar-candles-set**: Three ivory pillar candles of different heights.
3. **travel-tin-candle**: A small plain silver tin candle, lid off.
4. **beeswax-taper-candles**: A pair of honey beeswax taper candles.

Soap 5. **olive-oil-soap-bar**: A green olive oil soap bar, rough-cut. 6. **goat-milk-soap-bar**: An ivory goat milk soap bar. 7. **black-soap-jar**: A small plain glass jar of dark Moroccan black soap paste. 8. **soap-on-wooden-dish**: A lavender soap bar on a slatted wooden soap dish.

Bath 9. **bath-bombs-set**: Five round bath bombs in ivory, lavender and olive. 10. **bath-salt-jar**: A plain glass jar of pink and white bath salts. 11. **natural-loofah**: A natural dried loofah sponge. 12. **sugar-scrub-jar**: A plain glass jar of honey sugar body scrub with a wooden spoon.

Home fragrance 13. **reed-diffuser**: A plain glass reed diffuser bottle with natural reeds. 14. **wax-melt-cubes**: A tray of six honey wax melt cubes. 15. **ceramic-wax-warmer**: An ivory ceramic wax warmer, unlit. 16. **brass-bakhoor-burner**: A small brass bakhoor burner with a domed lid.

Scenes

- **scene-hero-wide**: A lit soy candle and soap bars on a stone bath ledge with soft evening light, space for text on the left.
- **scene-hero-tall**: Pillar candles glowing on a lavender grey windowsill at dusk, space for text at the top.
- **scene-tile-1**: Candles on a wooden tray with dried lavender.
- **scene-tile-2**: Stacked soap bars on olive leaves on a marble slab.
- **scene-tile-3**: Bath bombs and salts by a white bath with soft steam.
- **scene-tile-4**: A reed diffuser and a wax warmer on a bedside table.
- **scene-banner**: A long workshop table with cooling soap bars and candle jars in rows, wide and calm.
- **scene-story**: A small soap and candle workshop with a melting pot, moulds and drying racks, no people.

**Later (optional):** the premium kit and second angles (see "Later (optional)" at the end of this file).

---

### crochet-embroidery, template tawla — Not started

**Save to: `.editions-inbox/12-wave-12-handmade/crochet-embroidery/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _mustard, sage, rose, natural ecru._ Add: _"Crochet and embroidery: clearly handmade stitches, natural yarns, no letters, names or characters; amigurumi as simple plants and fruit."_

Crochet bags

1. **crochet-tote-bag**: An ecru crochet tote bag with long handles.
2. **round-crochet-bag**: A round mustard crochet shoulder bag with a wooden ring handle.
3. **crochet-market-net-bag**: A sage crochet net market bag, empty.

Home crochet 5. **crochet-table-runner**: An ecru crochet lace table runner, laid straight. 6. **crochet-coasters-set**: Four round crochet coasters in mustard, sage, rose and ecru, stacked. 7. **granny-square-cushion**: A square cushion covered in colourful granny squares.

Embroidery 9. **floral-embroidery-hoop**: A wooden embroidery hoop with a stitched floral design. 10. **embroidered-cushion**: A linen cushion with rose and sage embroidered flowers. 11. **embroidered-napkins-set**: Four linen napkins with small embroidered flowers, folded and stacked.

Amigurumi & yarn 13. **amigurumi-cactus**: A small crochet cactus in a crochet pot. 14. **amigurumi-strawberry**: A small crochet strawberry with a green top. 15. **yarn-skeins-set**: Five skeins of yarn in mustard, sage, rose, ecru and white, in a row.

Scenes

- **scene-hero-wide**: A crochet tote and yarn balls on a wooden chair by a sunny window, space for text on the right.
- **scene-hero-tall**: An embroidery hoop on a cream wall above a basket of yarn, space for text at the top.
- **scene-tile-1**: Crochet bags hanging on wooden pegs against an ecru wall.
- **scene-tile-2**: A crochet runner and coasters on a dining table with a vase.
- **scene-tile-3**: Embroidered cushions on a linen sofa.
- **scene-tile-4**: Yarn skeins and amigurumi on a woven tray, from above.
- **scene-banner**: A long table with a gradient of yarn balls and hooks laid out, wide and soft.
- **scene-story**: A cosy craft corner with a basket of yarn, a half-made granny square on the chair arm and threads on a shelf, no people.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **crochet-zip-pouch**: A small rose crochet zip pouch.
5. **crochet-storage-basket**: A chunky ecru crochet storage basket, empty.
6. **cross-stitch-kit**: A cross-stitch kit with a geometric pattern half stitched in a hoop and threads beside it.
7. **crochet-hooks-roll**: A fabric roll of crochet hooks, open.

---

## Wave 13: Books & stationery (3 niches)

### books, template hekaya — Not started

**Save to: `.editions-inbox/13-wave-13-books-and-stationery/books/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _deep green, cream, oxblood, walnut._ Add: _"Books: closed, with plain cloth or paper covers and blank spines, no titles, letters, numbers or pictures; cream page edges."_

Novels & fiction

1. **green-cloth-hardcover**: A closed deep green cloth hardcover book, standing at a slight angle.
2. **paperback-stack-pastel**: A stack of five closed paperbacks in pastel plain covers.
3. **boxed-novel-set**: Three plain oxblood hardcovers in a matching plain slipcase.

Non-fiction & self-development 5. **cream-hardcover-dust-jacket**: A closed hardcover with a plain cream dust jacket. 6. **oxblood-linen-hardcover**: A closed oxblood linen hardcover lying flat. 7. **non-fiction-stack**: A stack of three closed hardcovers in green, cream and oxblood.

Religious books 9. **large-book-on-rehal**: A large closed hardcover with a plain gold geometric border, on a carved wooden rehal stand. 10. **leather-pocket-book**: A small closed brown leather-bound book with a plain cover. 11. **religious-books-set**: Four closed matching dark green volumes with plain gold-edged covers, standing.

Study & reference 13. **thick-reference-book**: A thick closed reference book with a plain dark blue cover. 14. **encyclopaedia-set**: Six closed matching walnut-brown volumes standing in a row, blank spines. 15. **textbook-stack**: A stack of three large closed softcover textbooks in plain colours.

Scenes

- **scene-hero-wide**: A warm reading corner with a deep green armchair, a walnut side table and a stack of closed plain books, lamp light, space for text on the left.
- **scene-hero-tall**: Closed plain books on a walnut shelf with soft window light, space for text at the top.
- **scene-tile-1**: A stack of plain paperbacks on a café table with a cup of tea.
- **scene-tile-2**: A closed hardcover on a linen armchair with reading glasses.
- **scene-tile-3**: A closed book on a carved wooden rehal on a patterned rug, soft light.
- **scene-tile-4**: Reference volumes on a desk in a quiet study.
- **scene-banner**: A long wall of shelves with blank-spined books in green, cream and oxblood, wide and warm.
- **scene-story**: An old downtown Cairo bookshop with wooden shelves of blank-spined books and a ladder, no people or signs.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **pocket-paperbacks-row**: Four small closed pocket paperbacks standing in a row.
5. **gift-edition-book**: A closed hardcover with gilded page edges and a ribbon marker.
6. **velvet-gift-book-box**: A closed oxblood velvet book box, plain.
7. **used-books-bundle**: A bundle of four worn closed books tied with string.

---

### stationery, template doodle — Not started

**Save to: `.editions-inbox/13-wave-13-books-and-stationery/stationery/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). Nothing in the inbox yet.

Palette for scenes: _paper white, cobalt, sunflower yellow, kraft._ Add: _"Stationery: unbranded, plain covers, pens capped, no printed letters, numbers, measurement marks or stickers with words."_

Pens & writing

1. **gel-pens-set**: Six coloured gel pens fanned out, capped.
2. **cobalt-fountain-pen**: A cobalt blue fountain pen, capped, lying diagonally.
3. **highlighters-set**: Five pastel highlighters in a row, capped.

Notebooks & planners 5. **hardcover-a5-notebook**: A closed cobalt hardcover A5 notebook with an elastic band. 6. **kraft-spiral-notebook**: A closed kraft spiral notebook. 7. **leather-planner**: A closed tan leather planner with a strap.

Desk & office 9. **metal-stapler**: A cobalt metal stapler, closed. 10. **mesh-desk-organiser**: A black mesh desk organiser, empty. 11. **kraft-file-folders**: Three kraft file folders stacked, slightly fanned.

School supplies 13. **zip-pencil-case**: A sunflower yellow zip pencil case, closed. 14. **coloured-pencils-tin**: An open tin of coloured pencils in a rainbow row. 15. **eraser-sharpener-set**: A white eraser and a cobalt pencil sharpener side by side.

Scenes

- **scene-hero-wide**: A tidy white desk with a cobalt notebook, a fountain pen and a yellow mug, morning sun, space for text on the right.
- **scene-hero-tall**: Pencils in a kraft cup on a white shelf with soft shadows, space for text at the top.
- **scene-tile-1**: Pens and highlighters on a white desk, from above.
- **scene-tile-2**: Closed notebooks and a planner stacked on a wooden table.
- **scene-tile-3**: A desk organiser, stapler and folders on a clean office desk.
- **scene-tile-4**: A pencil case, coloured pencils and paints on a kids' desk.
- **scene-banner**: A long desk with stationery laid out in a colour gradient, from above.
- **scene-story**: A neighbourhood stationery shop with pens in glass jars and notebooks on wooden shelves, no signs or labels.

**Later (optional):** the products below (each the fourth of its category: it only fills wider grids, and no section of this template needs it), then the premium kit and second angles (see "Later (optional)" at the end of this file).

4. **wooden-pencils-set**: Six sharpened natural wood pencils in a row.
5. **sticky-notes-pads**: Four pads of sticky notes in yellow, blue, pink and white, stacked.
6. **paper-clips-dish**: Gold paper clips in a small white ceramic dish.
7. **watercolour-paint-set**: An open watercolour paint palette with a brush.

---

### kids-books, template kids-luxe — Not started

**Save to: `.editions-inbox/13-wave-13-books-and-stationery/kids-books/`**

**Essential: 24 images** (8 scenes, 16 products: the template shows a row of four per category). Nothing in the inbox yet.

Palette for scenes: _tomato red, sunshine yellow, sky blue, cream._ Add: _"Children's books: closed, chunky and colourful, covers with simple abstract shapes (circles, waves, stars), no titles, letters, numbers, characters, animals or faces."_

Picture books

1. **square-picture-book**: A closed square hardcover picture book with big yellow and red circles.
2. **landscape-picture-book**: A closed wide landscape picture book with blue wave shapes.
3. **picture-books-stack**: A stack of four closed picture books in bright plain colours.
4. **picture-books-slipcase**: Three closed picture books in a sky blue slipcase.

Board books 5. **chunky-board-books-set**: Four small chunky board books with rounded corners, standing. 6. **soft-cloth-book**: A soft fabric baby book with coloured shapes, closed. 7. **vinyl-bath-book**: A small vinyl bath book in sky blue and yellow, closed. 8. **lift-the-flap-book**: A closed board book with a small die-cut flap on the cover.

Colouring & activity 9. **colouring-book**: A closed colouring book with simple outlined shapes on the cover. 10. **sticker-activity-book**: A closed activity book with a sheet of plain shape stickers peeking out. 11. **wipe-clean-activity-book**: A closed spiral wipe-clean activity book with a marker clipped to it. 12. **activity-pad**: A thick spiral activity pad with a red cover.

Bedtime stories 13. **moon-stars-hardcover**: A closed navy hardcover with a simple yellow moon and stars. 14. **story-books-box**: A box of six small closed story books in bright spines. 15. **padded-storybook**: A padded closed storybook with rounded corners in cream and red. 16. **bedtime-stories-treasury**: A thick closed storybook treasury with a sky blue cloth cover.

Scenes

- **scene-hero-wide**: A sunny children's reading nook with floor cushions, a low wooden shelf and colourful closed books, space for text on the left.
- **scene-hero-tall**: Closed picture books leaning on a low shelf against a pale yellow wall, space for text at the top.
- **scene-tile-1**: Picture books spread on a cream rug, from above.
- **scene-tile-2**: Board books in a woven basket on a playroom floor.
- **scene-tile-3**: A colouring book and crayons on a small wooden table.
- **scene-tile-4**: A storybook on a bed with a soft blanket and a night lamp glowing.
- **scene-banner**: A long low bookshelf with colourful books facing out, seen straight on.
- **scene-story**: A cosy children's bookshop corner with low wooden shelves, a small rug and floor cushions, no people or signs.

**Later (optional):** the premium kit and second angles (see "Later (optional)" at the end of this file).

---

## Wave 14: popular niches not in the code yet (proposed 2026-11-15)

The code has 83 niches (`templates/editions/niches.ts`), the same ones as this file. These five are common small-seller trades in Egypt and the Arab world that no niche covers yet, neither by its keywords nor by its product list; some of their words land in a neighbouring niche today (shown below). **Each needs a niche row and a template before its pack can be built** (every existing template already serves one niche, `editions/niche-templates.ts`), so make their photos last. The essential set is the same: 8 scenes and 12 products. Their folders don't exist yet: create `.editions-inbox/14-wave-14-new-niches/<niche>/` when you start one.

| Niche             | Today matched to                                                                     | Template         |
| ----------------- | ------------------------------------------------------------------------------------ | ---------------- |
| Niche             | Today matched to                                                                     | Template         |
| ---               | ---                                                                                  | ---              |
| flowers-bouquets  | plants-garden ("ورد"), which sells potted plants, not cut flowers                    | needs a template |
| homemade-food     | nothing ("أكل بيتي"); fast-food is street food                                       | `tabkha` (2026-12-16) |
| home-cleaning     | grocery, car-care ("منظفات"); neither lists a cleaning product                       | `nazafa` (2026-12-16) |
| prayer-essentials | nothing for prayer mats or beads (books has the rehal, modest-wear the prayer isdal) | `sakina` (2026-12-16) |
| tools-hardware    | nothing ("عدد", "شنيور")                                                             | `idda` (2026-12-16) |

Checked and left out, since a niche already lists their products: oud and bakhoor (perfumes: its "Oud & oils" and "Bakhoor & burners" categories; the old `oud` template was deleted for bad UI on 2026-11-04), honey and natural oils (spices-herbs), party supplies and balloons (kids-gifts), gift boxes and hampers (handmade-gifts, kids-gifts), abayas and hijabs (modest-wear), phones (mobiles), bags (handbags, backpacks-travel), baby (baby-essentials), jewelry. Printed and personalised gifts are mostly words and names on the product, which these photos can't show.

### flowers-bouquets, template `yasmin` — done 2026-12-05 (generated by Codex, checked by eye, uploaded)

**Save to: `.editions-inbox/14-wave-14-new-niches/flowers-bouquets/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

Palette for scenes: _blush pink, ivory, sage green, deep burgundy._ Add: _"Flowers: fresh real blooms, wrapped in plain kraft or tissue paper, no cards, tags or ribbons with writing."_

Bouquets

1. **red-rose-bouquet**: A round bouquet of deep red roses wrapped in plain black tissue paper, tied with a satin ribbon.
2. **blush-peony-bouquet**: A loose bouquet of blush pink peonies wrapped in plain ivory paper.
3. **mixed-spring-bouquet**: White tulips, pink ranunculus and eucalyptus wrapped in plain kraft paper.

Flower boxes 4. **round-rose-box**: A round plain blush hat box packed with pink roses, the lid leaning beside it. 5. **heart-rose-box**: A heart-shaped plain white box filled with red roses. 6. **acrylic-flower-box**: A clear square acrylic box of white roses and baby's breath.

Vases & plants 7. **white-lily-vase**: White lilies and greenery in a tall clear glass vase. 8. **pink-tulip-vase**: Pink tulips in a round clear glass vase. 9. **sunflower-jar**: Sunflowers in a short clear glass jar.

Dried & gift 10. **dried-flower-bouquet**: Dried pampas grass, lavender and wheat wrapped in plain kraft paper. 11. **preserved-rose-dome**: A single preserved red rose under a glass dome on a wooden base. 12. **roses-chocolate-basket**: A small woven basket of pink roses beside a plain unlabelled box of chocolates.

Scenes

- **scene-hero-wide**: A large blush peony bouquet on a pale marble counter in a bright flower studio, buckets of roses softly blurred behind, space for text on the left.
- **scene-hero-tall**: A red rose bouquet in black paper lying on ivory linen with a few loose petals, space for text at the top.
- **scene-tile-1**: Wrapped bouquets standing in a zinc bucket by a sunny window.
- **scene-tile-2**: An open round box of pink roses on a soft pink velvet chair.
- **scene-tile-3**: A tall vase of white lilies on a wooden side table in a calm living room.
- **scene-tile-4**: Dried flowers and a preserved rose dome on a sage green shelf.
- **scene-banner**: A long florist's workbench with stems, scissors, kraft paper rolls and plain ribbons, wide and calm.
- **scene-story**: A small flower shop's cool room with buckets of roses, tulips and greenery on shelves, no signs.

**Later (optional):** the premium kit and second angles (see "Later (optional)" at the end of this file).

---

### womens-tops, template `noura` — done 2026-12-05 (generated by Codex, checked by eye, uploaded)

**Save to: `.editions-inbox/14-wave-14-new-niches/womens-tops/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). **Clothing line applies.**

Palette for scenes: _chalk white, butter yellow, pale sky blue, terracotta._ Add: _"Women's clothes: modest cuts with sleeves, plain fabric or simple stripes, no prints with words."_

Blouses

1. **white-poplin-blouse**: A white cotton poplin blouse with full sleeves and a small round collar.
2. **sky-satin-blouse**: A pale sky blue satin blouse with a soft bow at the neck.
3. **butter-pleated-blouse**: A butter yellow blouse with fine pleats across the front and long sleeves.

Shirts

4. **blue-stripe-shirt**: An oversized shirt with thin sky blue and white stripes.
5. **terracotta-linen-shirt**: A terracotta linen shirt with a chest pocket and rolled cuffs.
6. **ecru-denim-shirt**: An ecru denim shirt with tonal buttons.

Matching sets

7. **sand-linen-set**: A sand linen set: a long-sleeved shirt and wide trousers, laid side by side.
8. **sky-knit-set**: A pale blue fine-knit set: a long-sleeved top and a long skirt.
9. **terracotta-crepe-set**: A terracotta crepe set: a long tunic and straight trousers.

Vests & layers

10. **cream-tailored-vest**: A cream tailored vest with covered buttons.
11. **butter-knit-cardigan**: A butter yellow short knit cardigan with round buttons.
12. **sky-light-kimono**: A pale blue light open kimono jacket with wide sleeves.

Scenes

- **scene-hero-wide**: A white blouse and a sky blue shirt on wooden hangers on a thin brass rail against a sunlit chalk wall, all in the right half, space for text on the left.
- **scene-hero-tall**: A folded stack of butter, sky and white shirts on a chalk plaster ledge in window light, space for text at the top.
- **scene-tile-1**: Three blouses on hangers on a brass rail by a sheer curtain.
- **scene-tile-2**: Striped and linen shirts folded on a pale wooden chair.
- **scene-tile-3**: A sand linen set hanging from a wall peg above a woven basket.
- **scene-tile-4**: A cream vest and a yellow cardigan on hangers against a terracotta wall.
- **scene-banner**: A long chalk table with folded shirts at both ends, fabric swatches and a brass thimble, wide and calm, space for text in the middle.
- **scene-story**: A bright small clothing studio: a rail of pale garments, a wooden table with folded fabric and a tall window, no signs.

**Later (optional):** second angles (see "Later (optional)" at the end of this file).

---

### winter-wear, template `dafa` — done 2026-12-05 (generated by Codex, checked by eye, uploaded)

**Save to: `.editions-inbox/14-wave-14-new-niches/winter-wear/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). **Clothing line applies.**

Palette for scenes: _oat, camel, forest green, charcoal._ Add: _"Winter clothes: heavy real textures (wool, knit, quilting), plain, unbranded, no fur heads or animal shapes."_

Coats

1. **camel-wool-coat**: A long camel wool coat with wide lapels and a belt.
2. **charcoal-overcoat**: A straight charcoal wool overcoat with three buttons.
3. **oat-teddy-coat**: An oat teddy-fleece coat with large pockets.

Jackets

4. **forest-puffer-jacket**: A forest green quilted puffer jacket with a high collar.
5. **black-biker-jacket**: A plain black faux-leather jacket with a zip.
6. **brown-suede-jacket**: A brown faux-suede jacket with a cream fleece lining.

Sweaters

7. **cream-cable-sweater**: A cream cable-knit sweater with a round neck.
8. **forest-turtleneck**: A forest green ribbed turtleneck sweater.
9. **camel-zip-cardigan**: A camel chunky-knit cardigan with a zip.

Scarves & hats

10. **grey-wool-scarf**: A charcoal wool scarf with a short fringe, folded once.
11. **oat-knit-beanie**: An oat ribbed knit beanie.
12. **green-knit-gloves**: A pair of forest green knitted gloves laid flat, empty.

Scenes

- **scene-hero-wide**: A camel coat and a forest green scarf on a dark wooden coat stand in the right half of a warm dim room, low winter window light, space for text on the left.
- **scene-hero-tall**: A tall stack of folded cream, camel and green sweaters on a dark wooden stool, space for text at the top.
- **scene-tile-1**: Two long wool coats on heavy wooden hangers against a forest green wall.
- **scene-tile-2**: A quilted green jacket hanging on an iron hook beside a rain-streaked window.
- **scene-tile-3**: Chunky sweaters folded on an open dark shelf.
- **scene-tile-4**: A wool scarf, a beanie and gloves on an oat wool blanket.
- **scene-banner**: A long dark bench with folded knitwear at both ends and balls of wool, wide and calm, space for text in the middle.
- **scene-story**: A warm clothing shop corner: coats on a rail, wooden shelves of knitwear and a soft lamp, no signs.

**Later (optional):** second angles (see "Later (optional)" at the end of this file).

---

### uniforms-scrubs, template `mihna` — done 2026-12-05 (generated by Codex, checked by eye, uploaded)

**Save to: `.editions-inbox/14-wave-14-new-niches/uniforms-scrubs/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). **Clothing line applies.**

Palette for scenes: _clean white, petrol teal, navy, light grey._ Add: _"Uniforms: plain, no badges, crosses, name tags, embroidery or logos; no medicine or medical devices."_

Scrubs

1. **teal-scrub-set**: A petrol teal scrub set: a V-neck top and straight trousers, laid side by side.
2. **navy-scrub-set**: A navy scrub set with a zip-neck top and jogger trousers.
3. **grey-scrub-top**: A light grey V-neck scrub top with two pockets.

Lab coats

4. **long-white-lab-coat**: A long white lab coat with notched lapels and three pockets.
5. **short-white-lab-coat**: A short white lab coat with press studs.
6. **stand-collar-lab-coat**: A white lab coat with a stand collar and a side closing.

Kitchen & café

7. **white-chef-jacket**: A white double-breasted chef jacket with plain white buttons.
8. **navy-bib-apron**: A navy canvas bib apron with leather-look straps.
9. **grey-waist-apron**: A light grey waist apron with a wide pocket.

Work & reception

10. **navy-work-jacket**: A navy cotton work jacket with chest pockets.
11. **teal-polo-shirt**: A plain petrol teal polo shirt.
12. **grey-work-trousers**: Light grey work trousers with side pockets.

Scenes

- **scene-hero-wide**: A teal scrub set and a white lab coat on steel hangers on a slim steel rail in the right half of a bright white room, space for text on the left.
- **scene-hero-tall**: Neatly folded teal, navy and white scrubs in a precise stack on a white ledge, space for text at the top.
- **scene-tile-1**: Teal and navy scrub tops in a row on a steel rail.
- **scene-tile-2**: Two white lab coats on hangers against a petrol teal wall.
- **scene-tile-3**: A chef jacket and a navy apron on wall hooks beside white tiles.
- **scene-tile-4**: A navy work jacket and a folded teal polo on a light grey locker bench.
- **scene-banner**: A long white table with folded uniforms in exact rows at both ends, wide and calm, space for text in the middle.
- **scene-story**: A tidy uniform workroom: rolls of teal, navy and white fabric on shelves and a cutting table, no signs.

**Later (optional):** second angles (see "Later (optional)" at the end of this file).

---

### womens-boutique, template `jouri` — done 2026-12-08 (generated by Codex, checked by eye, uploaded; replaced the first Pexels set the same day)

**Save to: `.editions-inbox/14-wave-14-new-niches/womens-boutique/`** (the Pexels ids are in `pexels-sources.txt` there)

The first set was Pexels photos (owner, 2026-12-08: "use images from pexels"); the owner then asked for Codex photos the same day, so the template uses 20 Codex images: 12 flat-lay packshots on #F7F2F0 (3:4) and 8 scenes named `scene-*-v2` (the Pexels files stay in storage, unused, never overwritten). The prompt is `codex/codex-prompt.md` in the folder above, with the PNGs beside it. Palette: burgundy #591D25, dusty rose, warm beige, cream.

### homemade-food, template `tabkha` — done 2026-12-16 (generated by Codex, checked by eye, uploaded; packshots used as `<slug>-v2`, re-cut from the same images)

**Save to: `.editions-inbox/14-wave-14-new-niches/homemade-food/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

Palette for scenes: _warm terracotta, cream, olive green, wood brown._ Add: _"Home-cooked Egyptian food: real, freshly made dishes in plain trays, pots and clear containers, no stickers or labels."_

Main dishes

1. **mahshi-tray**: A round tray of mahshi: stuffed vine leaves, zucchini and peppers in neat rows.
2. **macarona-bechamel-tray**: Baked macarona béchamel in a rectangular glass dish, golden top, one square cut out.
3. **molokhia-pot**: A small clay pot of green molokhia.

Ready to cook (frozen) 4. **kofta-skewers-box**: Raw kofta skewers lined up in a clear food container, lid off. 5. **sambousek-box**: Uncooked sambousek pastries in rows in a clear container. 6. **marinated-chicken-tray**: Marinated chicken pieces with herbs in a clear covered tray.

Sides & pickles 7. **mixed-pickles-jar**: A glass jar of mixed pickles (carrots, cucumbers, lemons), lid off. 8. **baba-ghanoush-bowl**: A bowl of baba ghanoush with a swirl of olive oil. 9. **vermicelli-rice-pot**: A pot of white rice with golden vermicelli.

Homemade desserts 10. **basbousa-tray**: A tray of basbousa cut into diamonds, an almond on each. 11. **rice-pudding-cups**: Four clear cups of rice pudding dusted with cinnamon. 12. **ghorayeba-plate**: A plate of ghorayeba butter cookies.

Scenes

- **scene-hero-wide**: A home kitchen table laid with trays of mahshi, macarona béchamel and salads, warm afternoon window light, space for text on the left.
- **scene-hero-tall**: A pot of molokhia on a wooden table with round baladi bread beside it, space for text at the top.
- **scene-tile-1**: A tray of stuffed vine leaves on a terracotta tablecloth.
- **scene-tile-2**: Clear containers of kofta and sambousek stacked on a freezer shelf, cool light.
- **scene-tile-3**: Jars of pickles and small bowls of dips on a wooden board.
- **scene-tile-4**: A tray of basbousa and cups of rice pudding on a cream counter.
- **scene-banner**: A long table of home-cooked dishes in plain dishes, seen from above.
- **scene-story**: A clean home kitchen: pots on the stove, chopped vegetables on a board and food containers ready to pack, no people.

**Later (optional):** the premium kit and second angles (see "Later (optional)" at the end of this file).

---

### home-cleaning, template `nazafa` — done 2026-12-16 (generated by Codex, checked by eye, uploaded; 22 images: two more 16:9 scenes for the hero slideshow, `scene-slide-1` (kitchen sink) and `scene-slide-2` (hallway floor))

**Save to: `.editions-inbox/14-wave-14-new-niches/home-cleaning/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

Palette for scenes: _fresh white, aqua, lemon yellow, mint._ Add: _"Cleaning products: plain unlabelled bottles, sprays and tubs, no printed words, warning symbols or logos."_

Laundry

1. **laundry-detergent-bottle**: A plain unlabelled white bottle of liquid laundry detergent with a blue cap.
2. **laundry-powder-tub**: A plain unlabelled tub of laundry powder, lid off, a scoop inside.
3. **fabric-softener-bottle**: A plain unlabelled pale pink fabric softener bottle.

Kitchen & dishes 4. **dish-soap-pump**: A plain clear pump bottle of green dish soap. 5. **kitchen-trigger-spray**: A plain unlabelled white trigger spray bottle. 6. **kitchen-sponges**: A stack of yellow and green kitchen sponges.

Floors & surfaces 7. **lemon-floor-cleaner**: A plain unlabelled large bottle of pale yellow floor cleaner. 8. **spin-mop-bucket**: A grey and white spin mop and bucket. 9. **microfiber-cloths**: A stack of folded microfiber cloths in blue, pink and yellow.

Tools & fresh air 10. **cleaning-caddy**: A white plastic cleaning caddy holding brushes and a spray bottle. 11. **air-freshener-spray**: A plain unlabelled aqua air freshener spray bottle. 12. **toilet-brush-holder**: A white toilet brush in its holder.

Scenes

- **scene-hero-wide**: A bright white laundry room with folded towels on a shelf, a detergent bottle and a basket on the counter, morning light, space for text on the right.
- **scene-hero-tall**: A spray bottle and folded microfiber cloths on a clean aqua tile counter, space for text at the top.
- **scene-tile-1**: Laundry bottles beside a washing machine with a basket of fresh towels.
- **scene-tile-2**: Dish soap and sponges by a spotless kitchen sink.
- **scene-tile-3**: A spin mop and bucket on a shining light floor in a hallway.
- **scene-tile-4**: A cleaning caddy on a white bathroom shelf beside a plant.
- **scene-banner**: A long shelf of plain cleaning bottles in white, aqua and yellow, evenly spaced.
- **scene-story**: A tidy small store room with shelves of plain bottles, boxes and mops, no labels.

**Later (optional):** the premium kit and second angles (see "Later (optional)" at the end of this file).

---

### prayer-essentials, template `sakina` — done 2026-12-16 (generated by Codex, checked by eye, uploaded)

**Save to: `.editions-inbox/14-wave-14-new-niches/prayer-essentials/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

Palette for scenes: _ivory, emerald green, gold, soft beige._ Add: _"Prayer goods: no Arabic or Latin writing and no calligraphy anywhere; books always closed with plain covers; patterns geometric only."_

Prayer mats

1. **emerald-velvet-prayer-mat**: A folded emerald velvet prayer mat with a plain geometric border.
2. **travel-prayer-mat**: A thin beige travel prayer mat rolled beside its small pouch.
3. **kids-padded-prayer-mat**: A small soft padded pale blue prayer mat, folded.

Prayer beads 4. **wooden-misbaha**: A wooden prayer bead misbaha laid in a loop. 5. **crystal-misbaha**: A misbaha of clear crystal beads with a gold tassel. 6. **amber-misbaha**: A misbaha of honey amber beads in a coil.

Home 7. **prayer-mat-basket**: A woven basket holding three rolled prayer mats in emerald, beige and burgundy. 8. **brass-lantern**: A small brass lantern with glass panels and a lit candle inside. 9. **geometric-wall-art**: A framed gold geometric star pattern on ivory, no writing.

Gift sets & wear 10. **prayer-gift-box**: An open green velvet box with a folded prayer mat, a misbaha and a small perfume bottle. 11. **white-prayer-cap**: A white knitted prayer cap, flat. 12. **ivory-prayer-scarf**: A large ivory cotton prayer scarf, folded.

Scenes

- **scene-hero-wide**: An emerald prayer mat laid out in a calm sunlit room with a brass lantern and a misbaha beside it, space for text on the left.
- **scene-hero-tall**: A folded beige prayer mat and a wooden misbaha on a low stool by an arched window, soft morning light, space for text at the top.
- **scene-tile-1**: Folded prayer mats stacked on a low wooden bench.
- **scene-tile-2**: Three misbahas on a small brass tray, from above.
- **scene-tile-3**: A brass lantern glowing on a shelf beside geometric wall art.
- **scene-tile-4**: An open gift box with a prayer mat and misbaha on ivory linen.
- **scene-banner**: A long ivory shelf with lanterns, misbahas and folded mats spaced along it, warm side light.
- **scene-story**: A quiet small shop with shelves of folded prayer mats in many colours, no signs or writing.

**Later (optional):** the premium kit and second angles (see "Later (optional)" at the end of this file).

---

### tools-hardware, template `idda` — done 2026-12-16 (generated by Codex, checked by eye, uploaded)

**Save to: `.editions-inbox/14-wave-14-new-niches/tools-hardware/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

Palette for scenes: _steel grey, safety yellow, charcoal, warm plywood._ Add: _"Tools: unbranded, no logos, model numbers or measurement markings on bodies, blades or cases; batteries plain."_

Power tools

1. **cordless-drill**: A yellow and charcoal cordless drill with its battery, standing upright.
2. **angle-grinder**: A charcoal angle grinder with a plain cutting disc.
3. **jigsaw**: A yellow and grey jigsaw, side view.

Hand tools 4. **screwdriver-set**: A set of six screwdrivers with yellow handles in a plain stand. 5. **claw-hammer**: A steel claw hammer with a black rubber grip, lying diagonally. 6. **adjustable-wrench**: A steel adjustable wrench, lying diagonally.

Measuring & electrical 7. **spirit-level**: A yellow spirit level with green bubble vials, no markings. 8. **cable-reel**: A charcoal extension cable reel with a plain socket box. 9. **led-work-light**: A small yellow LED work light on a stand, lit.

Storage & safety 10. **tool-box**: A charcoal plastic tool box with a yellow latch, closed. 11. **drill-bits-case**: An open plain grey case of drill bits in graduated sizes. 12. **safety-glasses-gloves**: Clear safety glasses resting on a folded pair of grey work gloves.

Scenes

- **scene-hero-wide**: A cordless drill and a tool box on a plywood workbench in a clean garage workshop, a pegboard of tools softly blurred behind, morning light, space for text on the left.
- **scene-hero-tall**: A drill standing on a stack of plywood offcuts against a charcoal wall, space for text at the top.
- **scene-tile-1**: A grinder and a jigsaw on a workbench beside sawdust and a plank.
- **scene-tile-2**: Hand tools hanging in a neat row on a pegboard.
- **scene-tile-3**: A spirit level and a cable reel on a half-finished wooden shelf.
- **scene-tile-4**: An open tool box and drill bits on a concrete floor, from above.
- **scene-banner**: A long workbench with tools laid out in a tidy line, wide and calm.
- **scene-story**: A small hardware shop with shelves of boxed tools, bins of screws and coiled cables, no signs or labels.

**Later (optional):** the premium kit and second angles (see "Later (optional)" at the end of this file).

---

### swimwear, template `mawja` — done 2026-12-16 (generated by Codex, checked by eye, uploaded; `scene-tile-3-v2` and `straw-beach-bag-v2` re-made: the first tile showed a toddler swim brief, the first bag packshot added a bikini and towels)

**Save to: `.editions-inbox/14-wave-14-new-niches/swimwear/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). **Clothing line applies.**

Palette for scenes: _sea salt white, navy, sea blue, warm sand, a touch of coral._ Add: _"Swimwear is a sensitive trade: every garment only as a neat flat lay seen from straight above or neatly folded, never on a body, mannequin, dress form or body-shaped hanger; modest and non-suggestive; scenes are beach still lifes with no people."_

Burkinis

1. **navy-burkini**: A navy full burkini laid flat from above: a long-sleeved hooded tunic laid above matching long trousers.
2. **teal-wave-burkini**: A teal full burkini with a small white wave print: a long-sleeved tunic laid above matching long trousers.
3. **black-coral-burkini**: A black full burkini with thin coral piping on the cuffs and hem: a long-sleeved tunic laid above matching long trousers.

Swimsuits

4. **navy-one-piece**: A plain navy one-piece swimsuit with wide straps, laid flat from above.
5. **coral-skirted-swimsuit**: A coral one-piece swimsuit with a short attached skirt and wide straps, laid flat from above.
6. **striped-swim-shorts**: Men's swim shorts in navy and white stripes with a white drawstring, laid flat from above.

Kids swimwear

7. **kids-zip-swimsuit**: A kids' long-sleeved one-piece zip swimsuit in sea blue with coral sleeves, laid flat from above.
8. **kids-wave-shorts**: Kids' turquoise swim shorts with a small white wave print, laid flat from above.
9. **girls-ruffle-swim-set**: A girl's two-piece swim set: a long-sleeved coral top with a small ruffle laid above matching leggings.

Beach & cover-ups

10. **white-beach-kaftan**: A white linen beach kaftan with navy trim at the neck and sleeves, laid flat from above.
11. **straw-beach-bag**: A woven straw beach tote with rope handles, standing, empty.
12. **striped-beach-towel**: A navy and sand striped cotton beach towel, folded in a neat square.

Scenes

- **scene-hero-wide**: A calm turquoise sea and pale sand at noon seen from a white-washed terrace; a folded navy towel and a straw hat on the low white wall along the bottom edge, the upper two thirds open sea and sky (space for a headline on either side).
- **scene-hero-tall**: The same terrace in portrait: a folded towel and plain sandals on the white wall at the bottom, open sea and sky in the top half (space for text at the top).
- **scene-tile-1**: A folded navy burkini on a white-washed wooden bench by the sea.
- **scene-tile-2**: A navy and a coral swimsuit folded side by side on a white cotton cushion of a sun lounger.
- **scene-tile-3**: Small folded kids' swimwear in sea blue and coral beside a plain toy bucket and spade on pale sand.
- **scene-tile-4**: A straw beach bag, a straw hat and a rolled striped towel on a white stone pool edge beside clear turquoise water.
- **scene-banner**: A very wide calm view of turquoise sea meeting pale sand, two folded striped towels at the far ends, the middle empty (space for text in the middle).
- **scene-story**: A woven straw beach bag holding a folded burkini, a rolled towel and plain sunglasses, on sand in the striped shade of a parasol.

**Later (optional):** second angles (see "Later (optional)" at the end of this file).

---

### fabrics-sewing, template `khayt` — done 2026-12-16 (generated by Codex, checked by eye, uploaded; `white-cotton-poplin` made twice: the first stack touched the frame edge, the upload uses `white-cotton-poplin-2.png`)

**Save to: `.editions-inbox/14-wave-14-new-niches/fabrics-sewing/`**

**Essential: 21 images** (9 scenes, 12 products: three per category). The 9th scene, `scene-swatches`, is the theme's own (`photos.custom.swatches`): the second photo of the hero collage.

Palette for scenes: _indigo ink (#1E1B2E), tailor's-chalk blue (#2E3A87), soft lavender (#E8E4F1), warm white (#FAF8F5), natural undyed linen, with a small touch of pin red (#D64545)._ Add: _"Fabric and sewing supplies: unbranded, no selvedge printing, no labels or tags on bolts or spools; measuring tapes and rulers turned away or out of focus so no numbers or markings show; no people, hands, mannequins or dress forms."_

Cotton & linen

1. **white-cotton-poplin**: A neat folded stack of crisp white cotton poplin, the folds square and even.
2. **natural-linen-fabric**: A small bolt of natural undyed linen, slightly textured, standing on its end.
3. **indigo-printed-cotton**: A neat folded stack of indigo cotton with a small white geometric print.

Chiffon & satin

4. **lavender-chiffon**: Sheer lavender chiffon folded in soft even layers, a little translucent.
5. **navy-satin**: A small bolt of deep navy satin with a soft sheen, rolled on its card core (no print on the core).
6. **ivory-lining-fabric**: A neat folded stack of smooth ivory lining fabric.

Threads & notions

7. **sewing-thread-set**: Twelve plain sewing thread spools in a neat 4×3 grid, indigo, blues, lavender, white, grey and one red.
8. **invisible-zips**: Five plain invisible zips in navy, lavender, white, grey and black laid side by side, slightly fanned.
9. **shell-buttons**: A small shallow white dish of round mother-of-pearl shell buttons in two sizes.

Sewing tools

10. **tailor-scissors**: A pair of long steel tailor's shears with black handles, lying diagonally, closed.
11. **pins-pincushion**: A round lavender fabric pincushion with glass-head pins in it, a few pins beside it.
12. **tailor-chalk-set**: Four flat triangular tailor's chalks in white, blue, red and yellow, laid in a fan.

Scenes

- **scene-hero-wide** (16:9): A fabric shop wall of shelves holding bolts of fabric in indigo, chalk blue, lavender, white and natural linen, soft window light, the bolts on the right two thirds, calm space for text on the left.
- **scene-hero-tall** (4:5): A tailor's cutting table from a 45° angle: folded indigo and lavender fabric, a pair of shears, a few pins and a piece of blue tailor's chalk, a measuring tape rolled and turned so no marks show; calm empty space at the top.
- **scene-tile-1** (3:4): Bolts of white cotton and natural linen standing upright side by side on a light wooden shelf.
- **scene-tile-2** (3:4): Lavender chiffon and navy satin draped in soft folds over a wooden rail, light coming through the chiffon.
- **scene-tile-3** (3:4): Thread spools, shell buttons and folded zips arranged in a shallow wooden tray, seen from above.
- **scene-tile-4** (3:4): Tailor's shears, a pincushion and chalk on a folded piece of indigo fabric, seen from above.
- **scene-banner** (21:9): A long cutting table with a length of chalk-blue fabric unrolled along it, a pair of shears and a few pins at one end; wide, calm, even light, space in the middle.
- **scene-story** (4:5): A small fabric shop counter with folded fabrics in neat piles, a spool rack behind, soft daylight, no signs or labels.
- **scene-swatches** (1:1): Small square fabric swatches (cotton, linen, chiffon, satin, in indigo, blues, lavender, white and natural) pinned in a neat grid on a natural linen board, a few red-headed pins, seen straight on.

**Later (optional):** second angles (see "Later (optional)" at the end of this file).

---

### art-supplies, template `alwan` — done 2026-12-16 (generated by Codex, checked by eye, uploaded; `scene-hero-tall` made twice: the first brush had a stamped mark on its ferrule, the upload uses `scene-hero-tall-2.png`; packshots trimmed and centred at ~70% of a white 1200 square)

**Save to: `.editions-inbox/14-wave-14-new-niches/art-supplies/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

Palette for scenes: _lots of white, violet-black ink (#232136), cobalt blue (#2346D8), cadmium yellow (#F2C230), warm paper (#F1EEE7), raw wood and steel._ Add: _"Art supplies: unbranded; paint tubes, pots, pans and markers carry NO printed labels, colour names, numbers or scales; sketchbooks and pads are closed with plain covers; canvases are blank or carry only loose abstract brushstrokes (non-figurative, no lettering, never a copy of a known painting); no people, hands or artworks of people."_

Paints

1. **acrylic-tube-set**: Six plain unlabelled aluminium paint tubes with coloured caps (cobalt, yellow, red, green, white, black), laid side by side in a neat fan.
2. **watercolor-pan-tin**: An open plain metal tin of twelve watercolour half-pans in a clean colour range, no writing.
3. **gouache-jar-set**: Six small clear glass jars of opaque paint (cobalt, yellow, red, green, white, violet) with plain white lids, in two rows.

Brushes & tools

4. **brush-set**: Eight artist brushes with raw wooden handles and steel ferrules, round and flat, fanned out, no printing on the handles.
5. **palette-knife-set**: Three steel palette knives with wooden handles in different blade shapes, laid diagonally side by side.
6. **wooden-palette**: An oval wooden mixing palette with a thumb hole and a few small dabs of cobalt, yellow and white paint.

Canvases & paper

7. **stretched-canvas**: A blank white stretched canvas on a wooden frame, standing at a slight angle so its depth shows.
8. **canvas-board-trio**: Three blank canvas boards of different sizes stacked slightly offset.
9. **hardcover-sketchbook**: A closed hardcover sketchbook with a plain cobalt cloth cover and an elastic band, no writing.

Drawing & markers

10. **graphite-pencil-set**: Twelve plain unprinted graphite pencils with natural wood ends in an open plain metal tin.
11. **charcoal-sticks**: A small bundle of willow charcoal sticks and two compressed charcoal blocks on white.
12. **brush-marker-set**: Twelve plain double-ended brush markers with colour-matched caps in a neat row, no printing on the bodies.

Scenes

- **scene-hero-wide** (16:9): A big white studio table under a window: a blank stretched canvas leaning on the wall, paint tubes, a glass jar of brushes and a sheet of paper with wet cobalt and yellow swatches; lots of white, calm space for text on the left.
- **scene-hero-tall** (4:5): One big, confident cobalt brushstroke across a sheet of white paper on the table, a wide flat brush resting beside it and a few yellow dabs; calm white space at the top.
- **scene-tile-1** (3:4): Open paint pots and unlabelled tubes beside a white sheet of wet colour swatches, seen from above.
- **scene-tile-2** (3:4): Brushes standing in two glass jars of water on a white windowsill, soft light.
- **scene-tile-3** (3:4): Blank stretched canvases of three sizes leaning against a white wall on a wooden floor, a closed sketchbook on top.
- **scene-tile-4** (3:4): Graphite pencils, charcoal sticks and markers on a sheet of paper with loose abstract charcoal marks (no figures, no lettering), seen from above.
- **scene-banner** (21:9): A long white studio wall with a wide row of painted colour swatch cards pinned in a line, wide and calm, space in the middle.
- **scene-story** (4:5): A wooden easel holding a canvas of loose abstract cobalt and yellow brushstrokes (non-figurative, no lettering) in a bright, tidy studio corner.

**Later (optional):** second angles (see "Later (optional)" at the end of this file).

---

### water-filters, template `safi` — done 2026-12-16 (generated by Codex, checked by eye, uploaded)

**Save to: `.editions-inbox/14-wave-14-new-niches/water-filters/`**

**Essential: 20 images** (8 scenes, 12 products: three per category).

Palette for scenes: _lots of clear white and pale sky (#F5F9FC), pale water blue (#E3EEF6), deep water blue (#0F5FA8) in small touches, a soft aqua glint (#3BC2E0) only in light on water and glass, brushed chrome, clear glass and white plastic; ink navy (#0E1B2B) only in shadows._ Add: _"Water filters: unbranded; housings, jugs, cartridges and taps carry NO printed labels, stickers, numbers, stage labels, arrows, measuring scales, gauges with readings, certification marks or icons; no boxes with print; water is clear and still; no people, hands or reflections of people."_

Jug & bottle filters

1. **filter-jug-clear**: A clear water filter jug with a white lid and a white cartridge visible inside, two thirds full of still clear water.
2. **glass-filter-carafe**: A tall clear glass carafe with a white filter funnel set in its neck, half full of water.
3. **filter-bottle**: A reusable frosted pale-blue water bottle with a white flip cap and a white filter tube visible inside.

Tap & shower filters

4. **tap-filter-chrome**: A compact chrome and white tap-mounted water filter with its round adapter ring, standing upright.
5. **shower-filter**: A slim brushed-chrome inline shower filter cylinder with threaded ends.
6. **countertop-filter**: A white countertop filter housing with a short chrome swivel spout and a thin clear hose coiled beside it.

Under-sink systems

7. **under-sink-housings**: Three clear filter housings in a row on a white metal bracket, white cartridges inside, short white push-fit tubes.
8. **under-sink-tank-unit**: A compact under-sink unit: two slim white housings on a bracket beside a small round white storage tank.
9. **drinking-water-faucet**: A slim brushed-chrome drinking-water faucet with a tall curved spout and a small lever, on its own base.

Spare cartridges

10. **sediment-cartridge**: A white spun sediment cartridge, a plain cylinder with a textured surface.
11. **carbon-block-cartridge**: A dark grey carbon block cartridge with plain white end caps.
12. **jug-cartridge-trio**: Three white jug filter cartridges standing side by side.

Scenes

- **scene-hero-wide** (16:9): A clear glass of still water and a filter jug on a white kitchen counter by a sunny window, soft light through the water; the objects on the right, calm space for text on the left.
- **scene-hero-tall** (4:5): A single clear glass of water on a pale counter at the window, sunlight drawing soft blue-white light on the stone; calm space at the top.
- **scene-tile-1** (3:4): A filter jug and two clear glasses of water on a pale blue-white kitchen table.
- **scene-tile-2** (3:4): A small white and chrome filter fitted on a chrome kitchen tap over a clean white sink.
- **scene-tile-3** (3:4): An under-sink filter system with clear housings and white tubes, neatly installed in an open white cabinet.
- **scene-tile-4** (3:4): Spare cartridges standing in a neat row on a white shelf, soft light.
- **scene-banner** (21:9): A long, very calm white kitchen counter in morning light, a glass carafe of water at one end and a filter jug at the other, space in the middle.
- **scene-story** (4:5): Bright shelves in a small tidy shop with filter jugs, housings and cartridges in neat rows, no boxes with print.

**Later (optional):** second angles (see "Later (optional)" at the end of this file).

---

## Alternates of high-demand niches (2026-12-16, docs/superpowers/specs/2026-12-16-demand-led-themes.md)

Each alternate template has its own 20 photos (never shared with its niche's primary), saved to `.editions-inbox/16-alternates/<key>/codex/` and uploaded to `library-media/editions/<niche>-<key>/`.

### menswear (alternate), template `tiraz` — done 2026-12-16 (generated by Codex, checked by eye, uploaded; `scene-hero-wide` made twice: the first had small printed neck labels inside three collars, the upload uses `scene-hero-wide-2.png`)

**Save to: `.editions-inbox/16-alternates/tiraz/`** (uploaded to `library-media/editions/menswear-tiraz/`; not shared with Zay, the niche's primary)

**Essential: 20 images** (8 scenes, 12 products: three per category). Packshots are portrait 3:4 on one pale stone-grey paper (#E6E6DF), not white: the theme's product stage is `3:4 cover` on that colour. `scene-story` is the theme's "fabric and fit" photo: one shirt laid flat from above, its collar, a cuff and the cloth clearly visible for the photo's note dots.

Palette for scenes: _olive (#4A5427), chino khaki (#E2DCCB), sage-grey chalk (#EEF0EA), graphite (#1F231C), with navy, white, ecru and tobacco brown where a garment needs it._ Add: _"Men's casual clothing: unbranded, no labels, tags, prints or logos; garments as flat-lays, folded stacks or on plain wooden hangers along a rail; no people, hands, mannequins, dress forms or body-shaped hangers."_

Shirts

1. **chambray-shirt**: A light blue cotton chambray button-down shirt, long sleeves, laid flat.
2. **ecru-linen-camp-shirt**: An ecru linen short-sleeve camp-collar shirt, laid flat.
3. **khaki-check-shirt**: A long-sleeve shirt in a small khaki and olive check, laid flat.

Polos

4. **white-pique-polo**: A white cotton piqué polo, short sleeves, two buttons, laid flat.
5. **sage-knit-polo**: A sage green fine-knit polo with a ribbed collar, short sleeves, laid flat.
6. **navy-zip-polo**: A navy long-sleeve polo with a short zip at the neck, laid flat.

Jackets & overshirts

7. **olive-cotton-overshirt**: A heavy olive cotton overshirt with two chest pockets, laid flat.
8. **stone-harrington-jacket**: A stone-coloured cotton zip jacket with a short collar and ribbed cuffs and hem, laid flat.
9. **brown-corduroy-jacket**: A tobacco-brown corduroy button jacket with chest pockets, laid flat.

Trousers

10. **sand-chinos**: Sand-coloured cotton chinos, laid flat at full length.
11. **olive-chinos**: Olive cotton chinos, laid flat at full length.
12. **charcoal-pleated-trousers**: Charcoal relaxed trousers with front pleats, laid flat at full length.

Scenes

- **scene-hero-wide** (16:9, the About page): A long black metal clothing rail along a sage-grey wall, shirts and overshirts in olive, khaki, white, navy and tobacco on plain wooden hangers, soft window light, the rail on the right two thirds, calm space on the left.
- **scene-hero-tall** (4:5, the hero): A close view of the same rail from a slight angle, shirts and overshirts on plain wooden hangers, the colours olive, khaki, white and navy, calm empty wall at the top.
- **scene-tile-1** (3:4, Shirts): A neat stack of folded shirts (chambray, ecru, white, small check) on a light wooden shelf, collars forward.
- **scene-tile-2** (3:4, Polos): Folded polos in white, sage and navy stacked on a pale stone bench against a sage-grey wall.
- **scene-tile-3** (3:4, Jackets & overshirts): An olive overshirt and a tobacco corduroy jacket on plain wooden hangers on two wall pegs, sage-grey wall.
- **scene-tile-4** (3:4, Trousers): Chinos in sand, olive and charcoal folded over a wooden bar of a clothes rack, seen from the side.
- **scene-banner** (21:9): A long low wooden shelf with neat piles of folded shirts and polos in olive, khaki, white and navy, even light, calm empty wall above the middle.
- **scene-story** (4:5, fabric and fit): One white Oxford cotton button-down shirt laid perfectly flat from straight above on chino-khaki linen, collar at the top centre, both sleeves straight down the sides so each cuff with its button shows near the bottom corners, the front buttons and the weave of the cloth sharp; nothing else in the frame.

**Later (optional):** a second angle per product (the back, or a close detail of the collar).

---

### tshirts (alternate template `sibgha`) — proposed 2026-12-16 (generated by Codex, to be checked by eye and uploaded to `library-media/editions/tshirts-sibgha/`)

**Save to: `.editions-inbox/16-alternates/sibgha/`**

**Essential: 20 images** (8 scenes, 12 products: three per category). **Clothing line applies.**

Palette for scenes: _heather grey cotton (#E4E3DF), raw concrete, pale plywood and light oak, ink (#1D1A26), cotton white, and the garments' own bold colourways (dye violet #6A2FC0, burnt orange, olive, sage, sand, black, white, heather grey)._ Add: _"Plain basics only: no prints, text, logos, graphics, labels or tags on any garment. Garments only as flat lays from above, neat folded stacks, or on plain wooden hangers along a rail; never on people, mannequins, dress forms or body-shaped hangers."_

Oversized T-shirts

1. **oversized-tee-black**: A plain black heavyweight cotton oversized T-shirt with dropped shoulders, laid flat from above.
2. **oversized-tee-white**: A plain off-white heavyweight cotton oversized T-shirt with dropped shoulders and a ribbed neck, laid flat from above.
3. **oversized-tee-violet**: A plain dye-violet oversized cotton T-shirt with dropped shoulders, laid flat from above.

Hoodies

4. **hoodie-heather-grey**: A plain heather grey oversized pullover hoodie with a kangaroo pocket, laid flat from above, hood flat behind the neck.
5. **hoodie-olive**: A plain olive green oversized pullover hoodie with a kangaroo pocket, laid flat from above.
6. **zip-hoodie-black**: A plain black zip-up hoodie with a matte black zip, laid flat from above, zipped closed.

Sweatshirts

7. **sweatshirt-burnt-orange**: A plain burnt orange crewneck sweatshirt with ribbed cuffs and hem, laid flat from above.
8. **sweatshirt-cream**: A plain cream crewneck sweatshirt with ribbed cuffs and hem, laid flat from above.
9. **half-zip-sweatshirt-sage**: A plain sage green half-zip sweatshirt with a stand collar, laid flat from above.

Sweatpants

10. **joggers-heather-grey**: Plain heather grey cotton joggers with ribbed cuffs and a white drawstring, laid flat from above.
11. **wide-sweatpants-black**: Plain black wide-leg cotton sweatpants with an elastic waist and drawstring, laid flat from above.
12. **cargo-joggers-sand**: Plain sand beige cotton cargo joggers with side pockets and ribbed cuffs, laid flat from above.

Scenes

- **scene-hero-wide** (16:9): A raw concrete studio with a long black steel clothing rail across the upper part of the frame, plain oversized hoodies and T-shirts on light wooden hangers in bold colourways (violet, burnt orange, olive, black, white, heather grey), soft side light; the lower third is calm concrete floor and wall (space for a headline at the bottom start).
- **scene-hero-tall** (4:5): The same studio closer, the rail of colourful hoodies on wooden hangers filling the upper half; calm concrete below (space for text at the bottom).
- **scene-tile-1** (3:4): A neat stack of folded plain oversized T-shirts in black, white, violet and heather grey on a concrete ledge.
- **scene-tile-2** (3:4): Three plain hoodies (olive, heather grey, black) on light wooden hangers on a black steel rail against a concrete wall.
- **scene-tile-3** (3:4): Folded plain crewneck sweatshirts in burnt orange, cream and sage stacked on a pale plywood bench.
- **scene-tile-4** (3:4): Neatly folded plain joggers and sweatpants in heather grey, black and sand stacked on a light oak stool on a concrete floor.
- **scene-banner** (21:9): A long concrete wall of open plywood cubbies, each holding a neat stack of folded plain T-shirts of one colour, the colours running in a gradient (black, grey, white, sand, orange, red, violet, blue, olive); even light, the whole width filled.
- **scene-story** (4:5): A plain heather grey hoodie folded neatly on a raw plywood stool beside a concrete wall, low side light showing the cotton texture.

**Later (optional):** none.

---

### kidswear (alternate template `burum`) — done 2026-12-16, 20 of 20 uploaded (generated by Codex, checked by eye; `scene-hero-wide` came back with a baked-in rounded white frame, so the upload is `scene-hero-wide-2.png`, the same photo cropped inside the frame; `scene-story.png` was saved empty (all zero bytes), so the upload is the remake `scene-story-2.png`, full-bleed with no border)

**Save to: `.editions-inbox/16-alternates/burum/codex/`** (uploaded to `library-media/editions/kidswear-burum/`; not shared with Fashion warm, the niche's primary)

**Essential: 20 images** (8 scenes, 12 products: three per category). **Clothing line applies.** Packshots are 1:1 flat lays on pure white (the theme's product stage is `1:1 contain` on white). The two hero scenes are shown as small rounded capsules inside the headline: ask for a photo that fills the frame edge to edge, with no frame, border or rounded corners of its own.

Palette for scenes: _petal milk walls (#FCF6F3), butter oat (#F6ECD0), eucalyptus green (#1F6B5B), dusty rose (#E8B4A8), pale birch and light oak wood, unbleached linen, and the garments' own soft solid colours (butter yellow, sage, blush, powder blue, oat, cream, eucalyptus)._ Add: _"Children's garments only, in plain solid colours: no prints, graphics, text, logos, labels or tags on any garment, no toys with faces. Garments only as flat lays from above, neat folded stacks, or on small plain wooden hangers along a low rail; never on a child, people, mannequins, dress forms or body-shaped hangers."_

Sets

1. **linen-shirt-shorts-set**: A child's sage linen short-sleeve button shirt with matching sage linen shorts, laid flat together from above.
2. **knit-cardigan-trousers-set**: A child's butter-yellow knit cardigan with wooden buttons and matching knit trousers, laid flat together from above.
3. **newborn-cotton-set**: A newborn's blush cotton wrap top with matching footless leggings, laid flat together from above.

Pyjamas

4. **cotton-pyjamas-powder-blue**: A child's powder-blue cotton long-sleeve pyjama top and trousers with thin white piping, laid flat from above.
5. **fleece-pyjamas-oat**: A child's oat-coloured soft fleece pyjama top and trousers with ribbed cuffs, laid flat from above.
6. **short-pyjamas-sage**: A child's sage cotton short-sleeve pyjama top with matching shorts, laid flat from above.

Dresses

7. **smocked-dress-blush**: A little girl's blush cotton dress with a smocked chest and short puff sleeves, laid flat from above.
8. **linen-pinafore-butter**: A little girl's butter-yellow linen pinafore dress with wide straps and two wooden buttons, laid flat from above.
9. **knit-dress-oat**: A little girl's oat knit long-sleeve dress with a round neck, laid flat from above.

T-shirts and school basics

10. **cotton-tee-white**: A child's plain white cotton crew-neck T-shirt, laid flat from above.
11. **school-polo-navy**: A child's plain soft navy cotton piqué polo shirt with two buttons, laid flat from above.
12. **school-chinos-grey**: A child's plain mid-grey cotton chino trousers with an adjustable waist, laid flat from above.

Scenes

- **scene-hero-wide** (16:9, the hero's first small photo): Seen from straight above, a neat row of tiny folded knit cardigans and rompers in butter, sage, blush and powder blue lying side by side on unbleached linen, the linen running to every edge of the frame.
- **scene-hero-pill** (16:9, the hero's second small photo): A low pale birch clothing rail against a petal-pink plaster wall, five tiny garments on small plain wooden hangers (a sage romper, a butter dress, a blush cardigan, a powder-blue shirt, an oat knit), centred.
- **scene-tile-1** (3:4, Sets): A child's two-piece sage linen set folded neatly on a pale birch shelf, with a butter knit set folded beside it, petal plaster wall behind.
- **scene-tile-2** (3:4, Pyjamas): A neat stack of folded children's pyjama sets in powder blue, oat and sage on a small light oak stool, soft morning light.
- **scene-tile-3** (3:4, Dresses): Three little girls' dresses (blush, butter, oat) on small plain wooden hangers on a low birch rail against a petal plaster wall.
- **scene-tile-4** (3:4, Tees and school clothes): Folded children's white T-shirts, a navy polo and grey chino trousers stacked neatly on a pale birch bench, petal plaster wall behind.
- **scene-banner** (21:9, the wide rail): A long low birch rail across a petal plaster wall, holding a soft gradient of tiny garments on small plain wooden hangers (butter, sage, powder blue, blush, oat, cream), calm empty wall above the rail in the middle.
- **scene-story** (4:5, the story and the About page) — **still to make**: A small open birch wardrobe with neat folded stacks of children's clothes in butter, sage, blush and powder blue on its shelves and two tiny garments on wooden hangers, soft window light, calm empty wall above; the photo fills the frame edge to edge.

**Later (optional):** none.

### lingerie-sleepwear (alternate: modest pyjamas and home wear), template `duha` — done 2026-12-16, 20 of 20 uploaded (generated by Codex, checked by eye; packshots kept at 3:4 on the lilac-grey paper, no remakes)

**Save to: `.editions-inbox/16-alternates/duha/codex/`** (prompt `codex-prompt.md`, brief `photo-brief.md` beside it; upload to `library-media/editions/lingerie-sleepwear-duha/`, not shared with Vella, the niche's primary)

**Essential: 20 images** (8 scenes, 12 products: three per category). Packshots are portrait 3:4 on one pale lilac-grey paper (#ECE8EF), not white: the theme's product stage is `3:4 cover` on that colour. Modest home wear only: full pyjama sets, house galabeyas and robes, folded or laid flat, or on flat wooden hangers on wall pegs; never lingerie or underwear, nothing revealing, no people, hands, mannequins or body-shaped hangers, no labels or text. Palette: dusk mauve (#6A3A6E), lilac linen (#E9E3EE), pillow white (#F4F2F6), aubergine grey (#2A2230), with powder blue, sage, champagne, navy and butter yellow where a garment needs it; soft morning window light.

- Cotton pyjama sets: `striped-cotton-pyjama-set`, `sage-cotton-pyjama-set`, `floral-cotton-pyjama-set` (white jersey with small lilac flowers).
- Satin pyjamas: `mauve-satin-pyjama-set` (made), `champagne-satin-pyjama-set`, `navy-satin-pyjama-set`.
- House galabeyas and robes: `striped-house-galabeya`, `lilac-embroidered-galabeya`, `white-waffle-robe`.
- Kids' pyjamas: `kids-stars-pyjama-set`, `kids-butter-pyjama-set`, `kids-check-flannel-set`.
- Scenes: `scene-hero-wide` (16:9, the end of a made bed and an oak bench with folded sets), `scene-hero-tall` (4:5, the stack up close), `scene-tile-1` … `-4` (3:4, one per category), `scene-banner` (21:9, a low oak dresser under a window with folded sets and a robe), `scene-story` (4:5, a mauve satin set beside a folded waffle robe on lilac linen, from above).

Each prompt in full: `codex-prompt.md`.

**Later (optional):** a second angle per product (a close detail of the collar, piping or embroidery).

### womens-boutique (alternate: women's matching sets and co-ords), template `siyyan` — done 2026-12-17, 20 of 20 uploaded (generated by Codex, checked by eye; packshots trimmed and centred at ~75% of a white 1200 square; six single-piece packshots (`ivory-satin-blouse`, `sky-striped-shirt`, `navy-pleated-skirt`, `cream-knit-top`, `navy-knit-cardigan`, `rose-knit-top`) first came back as two-piece outfits, so the uploads use their `-2.png` remakes; `scene-tile-4` first showed long knit dresses with neck labels, the upload uses `scene-tile-4-2.png`; `scene-banner` and `scene-banner-2` had neck labels in every collar and `scene-banner-3` showed long dresses, so the upload is `scene-banner-4.png`, a Codex edit of `-2` with the labels removed; `sage-linen-shirt-set.png` is an older stray file, unused)

**Save to: `.editions-inbox/16-alternates/siyyan/codex/`** (prompt `codex-prompt.md`, brief `photo-brief.md` beside it; upload to `library-media/editions/womens-boutique-siyyan/`, not shared with Jouri, the niche's primary)

**Essential: 20 images** (8 scenes, 12 products: three per category). Packshots are square 1:1 flat lays on pure white: the theme's product stage is `1:1 contain` on white. The set and its two pieces (`sage-linen-set`, `sage-linen-shirt`, `sage-linen-trousers`) must be one fabric and colour: the home's set section shows them side by side. Modest only: long or elbow sleeves, long trousers, ankle-length skirts; folded, laid flat or on flat wooden hangers on a rail; no people, hands, mannequins or body-shaped hangers, no labels or text. Palette: pattern-paper blue-grey (#E9EDF0), cool white (#F6F8FA), saffron (#83560A), deep ink (#1E2330), dusty rose (#C98F9A), with sage, oat, ivory, navy, sky blue and rose where a garment needs it; soft, cool, even daylight.

- Sets: `oat-linen-set`, `rose-crepe-set`, `sage-linen-set`.
- Shirts and blouses: `ivory-satin-blouse`, `sage-linen-shirt`, `sky-striped-shirt`.
- Trousers and skirts: `navy-pleated-skirt`, `sage-linen-trousers`, `oat-wide-trousers`.
- Knitwear: `cream-knit-top`, `navy-knit-cardigan`, `rose-knit-top`.
- Scenes: `scene-hero-wide` (16:9, an ash rail of two-piece sets on flat hangers in a blue-grey plaster studio), `scene-hero-tall` (4:5, three sets on the rail up close), `scene-tile-1` … `-4` (3:4, one per category), `scene-banner` (21:9, a long ash cutting table with shirts and blouses laid flat and a roll of pattern paper), `scene-story` (4:5, the sage linen set laid flat from above; the set section and the About page).

Each prompt in full: `codex-prompt.md`.

**Later (optional):** a second angle per product (a close detail of the collar, buttons or pleats).

### pants-jeans (alternate: jeans and trousers), template `haffa` — done 2026-12-17, 20 of 20 uploaded (generated by Codex, checked by eye; packshots trimmed and centred at ~75% of a white 1200 square, every cut reads clearly, the raw indigo pair shows its selvedge cuffs; `scene-newsletter` first came back with the jeans folded so short they read as shorts, so the upload is `scene-newsletter-2.png`, the lower legs at full length with selvedge cuffs)

**Save to: `.editions-inbox/16-alternates/haffa/codex/`** (prompt `codex-prompt.md`, brief `photo-brief.md` beside it; upload to `library-media/editions/pants-jeans-haffa/`, not shared with Alwan (`fashion-bold`), the niche's primary)

**Essential: 20 images** (8 scenes, 12 products: three per category). Packshots are square 1:1 flat lays on pure white, each pair at full length from the front (the theme's product stage is `1:1 contain` on white), so its cut reads: the home's cut chart sets `dark-indigo-slim-jeans`, `raw-indigo-straight-jeans`, `indigo-wide-leg-jeans` and `olive-cargo-trousers` beside drawings of those cuts. Unbranded: no back patches with writing, labels, tags or logos; folded, laid flat or on flat wooden hangers; no people, hands, mannequins or leg forms. Palette: light-wash denim blue-grey (#D8E0EA), bleached denim (#EEF2F7), selvedge green (#2C6417, only as the selvedge thread), raw indigo (#121A30), copper (#B06A3B, rivets only), with the jeans' washes from light blue to raw indigo and black, plus sand, ecru and olive; soft, cool, even daylight.

- Slim jeans: `mid-blue-slim-jeans`, `dark-indigo-slim-jeans`, `black-slim-jeans`.
- Straight jeans: `light-wash-straight-jeans`, `raw-indigo-straight-jeans` (hems turned up, the selvedge showing), `grey-straight-jeans`.
- Wide-leg trousers: `ecru-wide-trousers`, `indigo-wide-leg-jeans`, `light-wide-leg-jeans`.
- Cargo and chinos: `sand-chinos`, `olive-cargo-trousers`, `black-cargo-trousers`.
- Scenes: `scene-hero` (4:5, a tall column of folded jeans by wash on an oak shelf; cropped 4:3 on phones), `scene-tile-1` … `-4` (1:1, one per category), `scene-banner` (4:5, the denim wall of oak cubbies sorted by wash; the inset banner), `scene-story` (4:5, a cutting table with a roll of raw denim showing its green-thread selvedge; the About page), `scene-newsletter` (16:9, turned-up hems showing the selvedge).

Each prompt in full: `codex-prompt.md`.

**Later (optional):** a second angle per product (the back with its pockets, or a close detail of the selvedge, rivets or side pocket).

---

## Wave 15: landing themes (one-product pages, owner 2026-12-05)

Photos for landing themes (`.claude/skills/store-templates/references/landing-pages.md`, ROADMAP F-132). Each theme has its own folder, `.editions-inbox/15-landing/<template key>/`, and uploads to `library-media/editions/landing/<template key>/` (code: `editionPhoto("landing/<key>", slug)`). Same bar as every wave: packshots on white, scenes with **no people, faces, hands or other body parts, no logos, no lettering**. Packs are plain coloured packs with **no words, no brand marks and no fake labels**.

### khodra (greens drink powder), template `khodra` — Proposed 2026-12-05

**Save to: `.editions-inbox/15-landing/khodra/`**

**Essential: 18 images** (5 products, 7 scenes, 6 ingredients). Palette: _deep leaf green, fresh apple green, cream, warm stone._ Add: _"A plain greens drink powder brand: matte pouches with no writing, real fresh produce, bright morning light, clean and appetising."_

Products (packshots on pure white, the same angle and size)

1. **greens-apple-pouch**: A matte deep green stand-up pouch with a pale apple-green band across the middle and a zip top, plain, no writing.
2. **greens-mint-pouch**: The same pouch with a mint-green band.
3. **greens-original-pouch**: The same pouch with a cream band.
4. **greens-sachets-box**: A plain deep green carton box with five slim single-serve stick sachets fanned in front of it, no writing.
5. **shaker-bottle**: An empty clear shaker bottle with a deep green screw lid.

Scenes

- **scene-hero-wide**: The green pouch standing on a pale stone counter beside a tall glass of green drink with ice and green apple slices, morning light, the products in the right half and calm space for text on the left.
- **scene-hero-tall**: The same pouch and glass, portrait, the products in the lower half and space for text at the top.
- **scene-benefit-1**: A measuring scoop of fine green powder resting on the rim of a glass of water, on a light stone surface.
- **scene-benefit-2**: A tall glass of green drink with ice and a sprig of mint on a sunny café table.
- **scene-benefit-3**: The pouch and a shaker bottle inside an open canvas tote bag on a wooden bench.
- **scene-banner**: A wide flat lay on pale green: fresh spinach, kale, green apples, ginger, mint and one pouch, calm space in the middle.
- **scene-story**: A bright small kitchen table with glass jars of green powder, a wooden scoop and baskets of fresh greens, no signs.

Ingredients (top-down, each alone on a soft cream background, centred, the same scale)

- **ing-spinach**: A small pile of fresh spinach leaves.
- **ing-kale**: Two curly kale leaves.
- **ing-apple**: A green apple and one half of it.
- **ing-ginger**: A piece of fresh ginger root with one slice cut.
- **ing-mint**: A sprig of fresh mint.
- **ing-chia**: A small mound of chia seeds.

---

## Wave 16: digital products (2026-12-25)

### digital-games, template `kotshena` — done 2026-12-25 (drawn as vector art, checked by eye, uploaded)

A file has nothing to photograph, so its 18 covers, `scene-tile-1..6` and `scene-about` are drawn by `.editions-inbox/17-digital/draw.mjs`: cards, sheets, books and phones with a thick ink outline on flat burgundy, mustard, rose, sky, mint and red. No lettering, people or logos. No image is missing.

## Later (optional)

Make these only after a niche's essential photos are in, and only when a template will use them. Each niche's own "Later (optional)" line lists its extra products, live templates' undrawn scenes and their second angles; the two lists below apply to every niche.

### Premium kit (9 per niche)

Moved here on 2026-11-15 (owner: only the essential set for now). Already made for kidswear, backpacks-travel, mobiles, audio, small-appliances (2026-11-12 to 2026-11-15) and ten live templates (dresses, lingerie-sleepwear, tshirts, menswear, pants-jeans, sportswear, sneakers, womens-shoes, mens-shoes, slippers-clogs; sportswear's `scene-newsletter` is one of its essential photos). Earbuds has the older 24-image kit.

So a template can show a second hero slide, a call-to-action band, an offer, Ramadan, the about page, the newsletter and the social card with real photos, a niche can also get these. Send them **in the niche's scene chat, after its 8 scenes**, so ChatGPT already knows the shop, its products and its palette; start the first one with _"Same shop, same palette and light as the scenes above."_ Save them in the niche's same "Save to" folder.

**Trimmed (owner, 2026-11-12): 9 images, one of each kind, no more.** Phone versions only where a wide photo would crop badly (the hero and the call to action).

1. **scene-hero-2** (16:9, space for text on the right): a second hero slide: the shop's best seller close up, in the setting it is used in.
2. **scene-hero-tall-2** (4:5, space for text at the top): the phone version of scene-hero-2.
3. **scene-cta-wide** (21:9, a calm empty middle for text, products only at the two ends): a call-to-action band.
4. **scene-cta-tall** (4:5, space for text at the top): the same call to action for phones.
5. **scene-offer** (16:9, space for text on one side): an offer banner: the products on a bold block of the palette's accent colour, crisp shadow. No text, no numbers, no percent signs.
6. **scene-season-ramadan** (16:9, space for text on one side): the products on a Ramadan evening table: a brass lantern, dates in a small bowl, warm amber light.
7. **scene-about-2** (4:5): the shop's back room: shelves of the products and a packing table with tissue paper and plain boxes.
8. **scene-newsletter** (4:3, space for text on one side): a quiet close-up of the products' material or texture.
9. **scene-og** (1.91:1, 1200×630, products centred with wide margins all round): the social share card shown when the store's link is posted.

Do not make the old extras (scene-hero-3, scene-season-eid, scene-season-summer, scene-about-3, scene-packaging, scene-delivery, scene-gallery-1…4, scene-collection-1…4, scene-texture) for new niches. Niches that already have them (earbuds, 2026-11-12) keep them; nothing is deleted.

### haircare (alternate), template `khusla` — done 2026-12-17, 33 of 33 uploaded to `library-media/editions/haircare-khusla/` (generated by Codex, checked by eye; 14 packshots first came back filling 85–94% of the frame, so every packshot is trimmed and centred at ~70% of a white 1200×1600 (3:4) canvas; `scene-hero-wide` sat off-centre with a window view, so the upload is `scene-hero-wide-2.png`, the bottles centred on the tile ledge)

**Save to: `.editions-inbox/16-alternates/haircare-khusla/`** (upload to `library-media/editions/haircare-khusla/` as WebP, without upsert; never shared with Sage (`botanica`), the niche's primary)

**33 images:** 18 product packshots (six categories × three) and 15 scenes: the hero (`scene-hero-wide`), its two side photos (`scene-hero-tile-1`, `-2`), the six category photos (`scene-tile-1` … `-6`, in category order), the routine's four texture photos (`scene-step-1` … `-4`), the banner (`scene-banner`) and the About / phone photo (`scene-hero-tall`). Names are exact: the demo (`packages/store-sections/src/templates/khusla/demo.ts`) already points at them.

Palette for scenes: _lacquer blue (#1F3B6E), porcelain white (#F3F6F9), mist blue-grey (#DDE5EC), slate (#4B5A6B), with clear glass, white and pale sky blue (#7FA7D6)._ Cool, clean, salon-fresh: glazed tile, water, glass, chrome. Not green, not botanical, not warm cream or terracotta. Add to every scene: _"Hair care: plain unlabelled bottles, jars and tubes in white, frosted or clear glass and pale blue plastic, caps closed unless the prompt says open, no text, printed lines or logos on any container; tools unbranded."_

---

#### Prompt to paste into Codex (one run)

Generate photorealistic images for a hair care online store demo (an Egyptian shop selling shampoo, conditioner, hair masks, styling products, hair oils and serums, and hair tools). Use your image generation tool once per image and save each result as a PNG in the current folder with EXACTLY the file name given (e.g. ./daily-shampoo.png). Never overwrite a file that already exists: skip any image whose file is already in the folder. Do not ask questions; do every image listed, then list the files you saved.

GLOBAL RULES (every image):
- NO people, faces, hands, fingers, feet or any body part. NO hair on a head, no wigs, no hair extensions, no loose strands of hair anywhere. NO mannequins or head forms.
- NO text, letters, numbers, logos, brand names, labels, price tags, printed lines or signs anywhere: every bottle, jar, tube and tin is plain and unlabelled.
- Generic unbranded products, sharp focus, real materials (glass, matte plastic, metal, wood, satin), premium quiet magazine look, not CGI, not cluttered.
- One palette for the whole set: lacquer blue (#1F3B6E), porcelain white (#F3F6F9), mist blue-grey (#DDE5EC) and slate (#4B5A6B), with clear glass, white and pale sky blue (#7FA7D6). Cool, clean light. Nothing green or botanical, no warm cream or terracotta.
- Scenes: no baked-in borders, frames, circles or colour bands; the photo fills the whole frame.

PART A — 18 PRODUCT PHOTOS (square 1:1, high resolution):
Studio packshot of ONE product alone on a pure white seamless background (#FFFFFF), the product standing upright (or lying flat where the prompt says), whole and centred, filling about 70% of the frame height, front view at a slight downward angle, soft even light, one soft natural shadow under it. Only this one product, nothing else in the frame. Same camera, light, background and scale for all 18 so they look like one shoot.

Shampoo
1. daily-shampoo.png: a plain unlabelled tall white plastic bottle of shampoo with a pale sky-blue flip cap.
2. shampoo-bar.png: a round pale blue-grey solid shampoo bar resting in the open base of a small plain brushed-metal tin, the tin's lid leaning behind it.
3. clarifying-shampoo.png: a plain unlabelled tall clear bottle of transparent pale blue shampoo with a white screw cap.

Conditioner
4. daily-conditioner.png: a plain unlabelled white plastic bottle of conditioner standing on its wide white flip cap.
5. detangling-conditioner.png: a plain unlabelled mist blue-grey pump bottle of conditioner with a white pump.
6. leave-in-conditioner.png: a plain unlabelled slim white spray bottle of leave-in conditioner with a clear cap.

Hair masks
7. cream-hair-mask.png: a plain unlabelled wide white jar of hair mask, lid off and resting beside it, the thick white cream smooth with one soft swirl.
8. shea-hair-mask.png: a plain unlabelled squat clear glass jar of ivory hair mask with a brushed-metal lid closed.
9. overnight-hair-mask.png: a plain unlabelled soft pale blue squeeze tube of hair mask standing on its white cap.

Styling
10. curl-cream.png: a plain unlabelled white squeeze tube of curl cream with a lacquer-blue cap, standing on its cap.
11. styling-gel.png: a plain unlabelled clear jar of transparent styling gel with a white lid closed.
12. sea-salt-spray.png: a plain unlabelled frosted glass spray bottle with a silver spray nozzle and a clear cap.

Oils & serums
13. hair-oil.png: a plain unlabelled clear glass bottle of pale golden hair oil with a white dropper bulb.
14. hair-serum.png: a plain unlabelled frosted pale blue glass pump bottle of hair serum with a silver pump.
15. argan-oil.png: a small plain unlabelled clear glass bottle of golden argan oil with a silver screw cap.

Hair tools
16. paddle-brush.png: a wide paddle hair brush with a smooth light wooden handle and a pale blue-grey cushion with white bristles, lying flat seen from above, no hair in it.
17. wide-tooth-comb.png: a wide-tooth comb in smooth white matte acetate, lying flat seen from above, no hair in it.
18. satin-bonnet.png: a lacquer-blue satin hair bonnet with an elastic edge, laid flat and neatly gathered, seen from above.

PART B — 15 SCENE PHOTOS (editorial, natural soft cool daylight, gentle shadows, calm and uncluttered):
19. scene-hero-wide.png (4:3 landscape): a glazed pale blue square-tile bathroom ledge with fine white grout, a few drops of water on the tiles, plain unlabelled shampoo and conditioner bottles in white, frosted glass and pale blue standing in a loose group in the centre of the frame with clear even margins on every side (the photo is cropped tall on phones and wide on computers), soft morning light from a window at one side, calm empty tile in the lower left corner.
20. scene-hero-tall.png (4:5 portrait): a wall shelf of glazed pale blue tiles in a calm bathroom, two plain unlabelled bottles, a white wide-tooth comb and a wooden paddle brush resting on it in the lower half, calm empty tiled wall in the top third.
21. scene-hero-tile-1.png (4:3 landscape): a wooden paddle brush and a white wide-tooth comb resting on a neatly folded pale blue cotton towel on a white tile surface, seen slightly from above, soft side light.
22. scene-hero-tile-2.png (4:3 landscape): an open plain white jar of thick white hair mask with its lid beside it on wet white glazed tiles with small water drops, soft cool light, close view.
23. scene-tile-1.png (1:1 square): three plain unlabelled shampoo bottles (white, clear pale blue, frosted) standing on the edge of a white ceramic basin, a few water drops, pale blue tiles behind.
24. scene-tile-2.png (1:1 square): two plain unlabelled conditioner bottles, one white flip-cap and one mist blue-grey pump, on a narrow glass shelf over pale blue tiles.
25. scene-tile-3.png (1:1 square): two open plain jars of thick white hair mask on a pale grey stone tray, a small white spatula resting across one jar.
26. scene-tile-4.png (1:1 square): a plain white tube of curl cream, a clear jar of styling gel and a frosted spray bottle on a mist blue-grey shelf, side light.
27. scene-tile-5.png (1:1 square): three plain unlabelled glass bottles of hair oil and serum (dropper, pump, screw cap) in a row on a clear glass shelf, cool light through the golden oil.
28. scene-tile-6.png (1:1 square): a wooden paddle brush, a white wide-tooth comb and a folded lacquer-blue satin bonnet laid out on a white tile surface, seen from straight above.
29. scene-step-1.png (4:5 portrait): a close-up texture of white shampoo lather with small bubbles on a pale blue glazed tile, nothing else in the frame.
30. scene-step-2.png (4:5 portrait): a close-up texture of a smooth swirl of white conditioner cream on a pale blue-grey ceramic surface, nothing else in the frame.
31. scene-step-3.png (4:5 portrait): a close-up seen from above into an open jar of thick ivory hair mask with a soft swirl in it, nothing else in the frame.
32. scene-step-4.png (4:5 portrait): a close-up texture of a curl of white styling cream and a few drops of clear gel on a mist blue-grey glass surface, nothing else in the frame.
33. scene-banner.png (21:9 very wide landscape): a long clear glass bathroom shelf across pale blue square tiles, plain unlabelled dropper bottles of golden hair oil and frosted pump bottles of serum spaced along the two ends, a calm empty stretch of tiles in the middle (space for a headline), soft even cool light.

---

#### Check by eye before upload (references/photos.md)

Reject or ask again when: any person, hand, finger, face, hair on a head, wig or loose hair shows (also reflected); any text, number, logo or label-like mark appears on a container, tin or tile; a packshot's background isn't clean white or the product is cut off or joined by other products; a scene has a baked-in frame or band; a photo is a near copy of one in Sage's (`botanica`) haircare set. Log the result in this niche's section of `docs/systems/editions-photos.md` (the lead adds the section).

### modest-wear (alternate), template `riwaq` — done 2026-12-17, 30 of 30 uploaded to `library-media/editions/modest-wear-riwaq/` (generated by Codex, checked by eye; packshots 1:1 cover on the chalk stage; four first makes failed and use their `-2.png` remakes: `scene-hero-wide` had small labels inside the abayas' necklines and no room for text, `dusty-rose-isdal` read as a folded blanket, `scene-slide-1` and `scene-about` read as bath towels)

**Save to: `.editions-inbox/16-alternates/modest-wear-riwaq/`** (upload to `library-media/editions/modest-wear-riwaq/` as WebP, without upsert; never shared with Sitara (`sitara`), the niche's primary, or Duha (`duha`))

**30 images:** 15 product packshots (five categories × three) and 15 scenes: the hero's three slides (`scene-hero-wide`, its phone crop `scene-hero-tall`, `scene-slide-1`, `scene-slide-2`), the five category photos (`scene-tile-1` … `-5`, in category order), the cloth board's four fabric close-ups (`scene-swatch-1` … `-4`), the banner (`scene-banner`) and the About photo (`scene-about`). Names are exact: the demo (`packages/store-sections/src/templates/riwaq/demo.ts`) already points at them.

Palette for scenes: _limestone (#E6E0D5), lattice sand (#D9CFBE), smoke taupe (#5C5456), abaya black (#1D1A15), chalk (#F1EEE8), with polished brass (#B8975A) and natural wood._ Calm, dignified, editorial: pale stone walls, wooden hangers, a brass rail, folded cloth, soft daylight through a wooden lattice. Not pink, not mauve or lilac, not wine, not white-and-black studio. Add to every scene: _"Modest garments only, shown on wooden hangers, folded or laid flat; plain fabrics with no print, text or logo; never worn, never on a mannequin or body form."_

---

#### Prompt to paste into Codex (one run)

Generate photorealistic images for a modest-wear online store demo (an Egyptian shop selling abayas, isdals, galabeyas and kaftans, two-piece modest sets, and hijabs and scarves). Use your image generation tool once per image and save each result as a PNG in the current folder with EXACTLY the file name given (e.g. ./black-crepe-open-abaya.png). Never overwrite a file that already exists: skip any image whose file is already in the folder. Do not ask questions; do every image listed, then list the files you saved.

GLOBAL RULES (every image):
- NO people, faces, hands, fingers, feet or any body part. NO mannequins, dress forms, body forms, busts or head forms. No garment is worn or shaped like a body.
- NO text, letters, numbers, logos, brand names, labels, tags, price tags, signs or printed patterns with letters anywhere.
- Generic unbranded garments, sharp focus, real fabrics (crepe, cotton, linen, satin, chiffon, jersey, modal), quiet premium magazine look, not CGI, not cluttered, modest and dignified.
- One palette for the whole set: limestone (#E6E0D5), lattice sand (#D9CFBE), smoke taupe (#5C5456), abaya black (#1D1A15) and chalk (#F1EEE8), with polished brass (#B8975A) and natural light wood. Garment colours stay in that world: black, sand, taupe, grey, olive, ivory, navy, mocha, champagne, a dusty rose and a sage only where named.
- Scenes: no baked-in borders, frames, circles or colour bands; the photo fills the whole frame.

PART A — 15 PRODUCT PHOTOS (square 1:1, high resolution):
Studio packshot of ONE garment, neatly folded into a soft square (or laid flat where the prompt says), seen from straight above on a seamless matte chalk paper background (#F1EEE8, one flat even colour, no texture, no vignette), no props, no hanger, the garment centred and fully in view, filling about 70% of the frame with even margins on every side, soft even light from above, one soft natural shadow. Same camera, light, background and scale for all 15 so they look like one shoot.

Abayas
1. black-crepe-open-abaya.png: a black matte crepe open abaya, folded square with one wide sleeve laid across the top so its cut shows.
2. embroidered-black-abaya.png: a black crepe abaya folded square, a band of fine gold-thread embroidery along the folded sleeve edge on top.
3. taupe-crepe-abaya.png: a warm taupe crepe abaya folded square, its matching self-fabric belt coiled neatly on top.

Isdals
4. sand-cotton-isdal.png: a sand-coloured soft cotton one-piece isdal folded square, the hood folded flat on top.
5. grey-cotton-isdal.png: a light grey cotton one-piece isdal folded square, the attached hood folded flat on top.
6. dusty-rose-isdal.png: a dusty rose cotton isdal folded square, a narrow tone-on-tone embroidered edge showing along the top fold.

Galabeyas & kaftans
7. olive-linen-galabeya.png: an olive green linen galabeya folded square, the round neckline on top.
8. ivory-linen-kaftan.png: an ivory linen kaftan folded square, one wide sleeve folded over the top.
9. navy-linen-galabeya.png: a navy linen galabeya folded square, a short row of plain fabric-covered buttons showing at the front.

Sets
10. champagne-satin-set.png: a champagne satin two-piece set, the long shirt folded square with the folded wide skirt beneath it, both edges visible.
11. mocha-satin-set.png: a mocha satin two-piece set, the long shirt folded square on top of the folded wide trousers.
12. black-crepe-set.png: a black crepe two-piece set, the long kimono folded square on top of the folded wide trousers.

Hijabs & scarves
13. chiffon-hijab-sand.png: a sand-coloured chiffon rectangular hijab folded into a neat square, its light layers showing at the edge.
14. jersey-hijab-black.png: a black jersey rectangular hijab folded into a neat square.
15. modal-scarf-sage.png: a sage green modal long scarf folded into a neat square, a stitched edge visible.

PART B — 15 SCENE PHOTOS (editorial, soft natural daylight, gentle shadows, calm and uncluttered):
16. scene-hero-wide.png (16:9 landscape): a long polished brass clothes rail on a pale limestone wall, six abayas in black, taupe, sand and olive hanging on light wooden hangers spaced evenly along the middle third of the frame, the hems falling straight, soft daylight from one side; calm empty limestone wall in the left third AND the right third of the frame (the words sit on either side, depending on the language).
17. scene-hero-tall.png (4:5 portrait): the same rail closer: three abayas on wooden hangers hanging from the brass rail in the lower two thirds, calm empty limestone wall in the top third.
18. scene-slide-1.png (16:9 landscape): a tall neat stack of folded cotton isdals in sand, grey and dusty rose on a light wooden table against a limestone wall, the stack in the middle third, calm empty wall on both sides.
19. scene-slide-2.png (16:9 landscape): a close-up of fine gold-thread embroidery on the sleeve edge of a black crepe abaya laid flat on chalk linen, the embroidery running across the middle of the frame, calm plain black cloth and chalk linen to both sides.
20. scene-tile-1.png (1:1 square): three abayas (black, taupe, black with gold embroidery) on wooden hangers on a short brass rail, against a limestone wall.
21. scene-tile-2.png (1:1 square): folded cotton isdals in sand and grey on a wooden bench, one hood folded on top, limestone wall behind.
22. scene-tile-3.png (1:1 square): an olive linen galabeya and an ivory linen kaftan on wooden hangers hooked on a wooden peg rail, soft side light on the linen texture.
23. scene-tile-4.png (1:1 square): a champagne satin two-piece set laid flat on a sand-coloured linen surface seen from straight above, the shirt above the folded skirt.
24. scene-tile-5.png (1:1 square): folded hijabs and scarves in sand, black, sage and grey stacked on an open wooden shelf, the chiffon edges soft.
25. scene-swatch-1.png (1:1 square): a close-up of black matte crepe cloth in soft folds filling the whole frame, its fine grain visible, nothing else in the frame.
26. scene-swatch-2.png (1:1 square): a close-up of sand-coloured soft cotton cloth filling the whole frame, its weave visible, one gentle fold, nothing else in the frame.
27. scene-swatch-3.png (1:1 square): a close-up of olive linen cloth filling the whole frame, its slubbed texture visible, one soft crease, nothing else in the frame.
28. scene-swatch-4.png (1:1 square): a close-up of champagne satin cloth in soft folds filling the whole frame, a gentle sheen on the folds, nothing else in the frame.
29. scene-banner.png (16:9 landscape): a quiet dressing alcove under a pale stone arch, warm daylight falling through a carved wooden lattice screen (mashrabiya) onto the limestone floor in a soft pattern, one black embroidered abaya hanging on a wooden hanger from a brass hook on the side wall, a small wooden stool; the light pattern and the abaya in the upper and middle part of the frame, calm empty stone floor in the lower left and lower right corners (a card covers one of them).
30. scene-about.png (4:5 portrait): folded hijabs and scarves in sand and grey tones on an open wooden shelf in a limestone room, a brass hook with an empty wooden hanger above, calm empty wall in the top third.

---

#### Check by eye before upload (references/photos.md)

Reject or ask again when: any person, hand, finger, face or body part shows (also reflected or as a shadow); a mannequin, dress form, bust or any garment shaped as if worn appears; any text, number, logo, label, tag or letter-like pattern appears; a packshot's background isn't the flat chalk paper, the garment is cut off, joined by a second product, or on a hanger; the swatch close-ups show anything but the cloth (the theme cuts them with pinked edges itself, so no baked-in zigzag, frame or border); a scene has a baked-in frame or band; a photo is a near copy of one in Sitara's or Duha's sets. Log the result in this niche's section of `docs/systems/editions-photos.md` (the lead adds the section).

### menswear (alternate: formal and occasion wear), template `hindam` — done 2026-12-17, 28 of 28 uploaded to `library-media/editions/menswear-hindam/` (generated by Codex, checked by eye; packshots 3:4 on #DCDCDA paper. First makes failed and use later files: the three blazers came back as whole suits and the shoes with a suit (`-2`); the suits filled 95% of the frame, then came back with a shirt and tie (`navy-two-piece-suit-2`, `charcoal-two-piece-suit-3`, `black-evening-suit-3`); `scene-hero-tall` had a flat grey slab and `scene-look-4` a printed neck label (`-2`))

**Save to: `.editions-inbox/16-alternates/menswear-hindam/`** (upload to `library-media/editions/menswear-hindam/` as WebP, without upsert; never shared with Zay (`zay`), the niche's primary, Tiraz (`tiraz`), its first alternate, or the `menswear` pack)

**28 images:** 15 product packshots (five categories × three) and 13 scenes: the hero (`scene-hero-wide`, and `scene-hero-tall` for phones), the five category photos (`scene-tile-1` … `-5`, in category order), the occasion board's four looks (`scene-look-1` … `-4`: wedding, Eid, office, weekend), the banner (`scene-banner`) and the About photo (`scene-story`). Names are exact: the demo (`packages/store-sections/src/templates/hindam/demo.ts`) already points at them.

Palette for scenes: _charcoal worsted (#23262B), saddle leather (#5A3720), shirting pearl (#ECEEF0), canvas (#DFDCD5), flannel grey (#53575E), with a small touch of brass (#A8823F)._ A quiet tailor's house: dark-stained walnut and oak, panelled walls in charcoal, canvas and pearl-grey cloth, brass hooks and rails, the cloth itself in navy, charcoal, black, white, light blue, camel and beige. Not warm cream with terracotta, not olive (Tiraz), not a bright shop. Add to every scene: _"Formal menswear: plain unbranded suits, blazers, shirts, trousers, ties, belts and shoes; no labels, tags, logos, monograms or printed text anywhere, also not inside collars or on shoe insoles."_

---

#### Prompt to paste into Codex (one run)

Generate photorealistic images for a formal menswear online store demo (an Egyptian shop selling suits, blazers, formal shirts, dress trousers, and dress shoes, belts and ties, for weddings, Eid and the office). Use your image generation tool once per image and save each result as a PNG in the current folder with EXACTLY the file name given (e.g. ./navy-two-piece-suit.png). Never overwrite a file that already exists: skip any image whose file is already in the folder. Do not ask questions; do every image listed, then list the files you saved.

GLOBAL RULES (every image):
- NO people, faces, hands, fingers, feet or any body part, also not reflected in a mirror, glass or polished shoe. NO mannequins, dress forms, body forms, busts or body-shaped hangers: garments are laid flat, folded, rolled, or hang on plain wooden hangers along a rail.
- NO text, letters, numbers, logos, brand names, monograms, labels, size tags, swing tags with print, price tags or printed lines anywhere: no neck labels inside collars, no logos on buttons, buckles or insoles, no numbers on the tape measure (a plain unmarked tape), no writing in the swatch book.
- Generic unbranded garments that look like no known maker's design, sharp focus, real cloth (smooth worsted, flannel, poplin, a small check), crisp pressed edges, premium quiet magazine look, not CGI, not cluttered.
- One palette for the whole set: charcoal worsted (#23262B), saddle leather (#5A3720), shirting pearl (#ECEEF0), canvas (#DFDCD5) and flannel grey (#53575E), with a small touch of brass (#A8823F). Soft, even, slightly cool daylight from one side.
- Scenes: no baked-in borders, frames, circles or colour bands; the photo fills the whole frame.

PART A — 15 PRODUCT PHOTOS (portrait 3:4, high resolution):
Studio flat-lay of ONE product alone, seen straight from above, on one plain pale flannel-grey paper (#DCDCDA) that fills the whole frame edge to edge, whole, centred side to side and placed a little above the middle, filling about 70% of the frame height with clear paper below it (the product name and price sit over the bottom fifth of the photo), neatly pressed and squared, soft even light, a very soft shadow. A suit is shown as its jacket laid flat with the sleeves folded neatly at the sides and the matching trousers folded once and laid just below it, both inside the frame. Only this one product, nothing else in the frame. Same camera, height, light, paper and scale for all 15 so they look like one shoot.

Suits
1. navy-two-piece-suit.png: a plain navy two-button suit: jacket with notch lapels laid flat, matching navy trousers folded below it.
2. charcoal-two-piece-suit.png: a plain charcoal-grey two-button suit: jacket with notch lapels laid flat, matching trousers folded below it.
3. black-evening-suit.png: a plain black one-button suit with peak lapels: jacket laid flat, matching black trousers folded below it.

Blazers
4. camel-blazer.png: a plain camel two-button blazer with two flap pockets, laid flat, sleeves folded at its sides.
5. navy-blazer.png: a plain navy two-button blazer with plain brass-coloured buttons (no engraving), laid flat.
6. grey-check-blazer.png: a grey blazer in a small, quiet check, two buttons, laid flat.

Formal shirts
7. white-formal-shirt.png: a white formal shirt, buttoned, folded as from a shop (collar up, shoulders square, sleeves folded behind), seen from above.
8. light-blue-formal-shirt.png: a light blue formal shirt folded the same way, collar up.
9. white-double-cuff-shirt.png: a white formal shirt laid flat with its sleeves folded across, both double (turned-back) cuffs visible, plain round cufflinks in them (no engraving).

Dress trousers
10. charcoal-dress-trousers.png: plain charcoal dress trousers folded once lengthwise along the crease, the front crease sharp, laid flat.
11. beige-dress-trousers.png: plain beige dress trousers folded the same way.
12. light-grey-pleated-trousers.png: plain light grey dress trousers with one front pleat, folded the same way.

Shoes and accessories
13. black-lace-up-shoes.png: a pair of plain black lace-up dress shoes with slim soles, side by side, seen from above at a slight angle, polished, no insole marks.
14. brown-dress-belt.png: a plain saddle-brown dress belt neatly coiled, its plain metal buckle in front.
15. navy-tie.png: a plain navy tie laid in a soft S-curve, no pattern, no label.

PART B — 13 SCENE PHOTOS (editorial, soft side daylight, gentle shadows, calm and uncluttered):
16. scene-hero-wide.png (16:9 landscape): a long dark walnut clothes rail running across the frame in a quiet tailor's house, eight suits and blazers (navy, charcoal, black, camel, grey check) on plain wooden hangers, evenly spaced, against a charcoal panelled wall; the garments in the upper two thirds, a calm plain floor and wall band along the bottom third (the store's words sit over the lower part, so keep it quiet and even), no gaps showing anything behind.
17. scene-hero-tall.png (4:5 portrait): the same rail seen closer and from the end, five suits and blazers on plain wooden hangers receding in a line, charcoal panelled wall; the garments in the upper half, a calm plain lower half for words.
18. scene-tile-1.png (3:4 portrait): three suits (navy, charcoal, black) on plain wooden hangers on a short walnut rail, seen from the front, charcoal wall.
19. scene-tile-2.png (3:4 portrait): three blazers (camel, navy, grey check) folded and stacked on a walnut table, the lapels showing, canvas-coloured wall behind.
20. scene-tile-3.png (3:4 portrait): a tall neat stack of folded formal shirts (white, light blue, pearl grey) on a walnut shelf, collars facing out, seen from the front.
21. scene-tile-4.png (3:4 portrait): dress trousers (charcoal, beige, light grey) hanging folded over the bars of plain wooden trouser hangers on a walnut rail, the creases sharp.
22. scene-tile-5.png (3:4 portrait): a pair of black lace-up dress shoes on a walnut bench, a coiled saddle-brown belt and two rolled plain ties (navy, burgundy) beside them, seen from slightly above.
23. scene-look-1.png (3:4 portrait, the wedding look): a black peak-lapel suit on a plain wooden hanger hanging from a brass hook on a charcoal panelled wall, and below it on a walnut bench a folded white shirt with a plain black tie on it and a pair of black dress shoes. Evening mood: warm lamp light from one side.
24. scene-look-2.png (3:4 portrait, the Eid look): a navy blazer on a plain wooden hanger over a folded light blue shirt and folded beige trousers, hanging from a brass hook on a canvas-coloured wall, a coiled brown belt on the walnut bench below. Bright, fresh morning light.
25. scene-look-3.png (3:4 portrait, the office look): on a walnut desk-height shelf, a stack of folded formal shirts (white on top) beside folded grey dress trousers and a coiled belt, a pair of black dress shoes on the floor below, pearl-grey wall. Even, cool daylight.
26. scene-look-4.png (3:4 portrait, the weekend look): a grey check blazer on a plain wooden hanger over folded light beige trousers and a white shirt with its collar open, hanging from a brass hook on a pearl-grey wall, a pair of brown suede loafers (plain) on the floor below. Soft, relaxed afternoon light.
27. scene-banner.png (16:9 landscape): a long walnut tailor's table seen from slightly above: rolled plain ties (navy, burgundy, charcoal), a coiled saddle-brown belt, a plain cloth tape measure with NO numbers or marks, a flat piece of white tailor's chalk and a fan of small plain cloth swatches; the objects gathered toward the end of the frame, calm empty table on the rest (a text card sits over one corner).
28. scene-story.png (4:5 portrait): a walnut work table with an open swatch book of plain cloth squares (navy, charcoal, grey, camel; nothing written), a plain unmarked cloth tape measure, a flat piece of white tailor's chalk and a pair of plain steel scissors, seen from above at an angle, charcoal wall softly out of focus.

---

#### Check by eye before upload (references/photos.md)

Reject or ask again when: any person, hand, finger, foot or face shows (also reflected in a mirror, glass or a polished shoe); a mannequin, dress form, bust or body-shaped hanger appears; any text, number, label, size tag, neck label, monogram, logo, engraved button or buckle, or numbers on the tape measure appear; a garment looks like a known maker's own design; a packshot's paper isn't the one plain flannel grey (#DCDCDA) filling the frame, the product is cut off or joined by another product; a suit packshot is missing its trousers; a scene has a baked-in frame or band; the hero's lower third is busy (the words sit there); a photo is a near copy of one in Zay's (`zay`), Tiraz's (`tiraz`) or the `menswear` pack's set. Log the result in this niche's section of `docs/systems/editions-photos.md` (the lead adds the section).

### perfumes (alternate), template `anbar` — done 2026-12-17, 24 of 24 uploaded to `library-media/editions/perfumes-anbar/` (generated by Codex, checked by eye; packshots 3:4 on alabaster #EDE6DE. The first run uploaded its own photos before the check, so the five that failed were deleted from the bucket after their remakes: the three body mists were far bigger than the set (`jasmine-body-mist-2`, `bergamot-body-mist-2`; the first musk remake came back amber, so `musk-body-mist-3`), and two scenes had bottles too close to known brands (`scene-hero-wide-2`, `scene-tile-5-2`))

24 images for the theme's demo (`packages/store-sections/src/templates/anbar/demo.ts`): 15 packshots and 9 scenes. Save each one in this folder with exactly the file name given, as PNG at full resolution. Never overwrite a file that is already here. After checking by eye, convert to WebP and upload, without upsert, to `library-media/editions/perfumes-anbar/<name>.webp` (the paths the demo already points at).

Check every image before use (store-templates skill, references/photos.md): no people, hands, fingers or any body part (also none reflected in glass); no text, letters, numbers, logos or labels on any bottle, cap, box or surface; bottles generic and unbranded, never a copy of a known perfume's bottle; packshots on the one alabaster paper, whole and uncut.

#### Prompt to paste first (one chat for the whole set)

```
Generate photorealistic images for a perfume shop's online store demo (an Egyptian shop selling perfume, body mist, perfume oils, musk, oud and bakhoor). Use your image generation tool once per image and save each result as a PNG in the current folder with EXACTLY the file name given (e.g. ./oud-eau-de-parfum.png). Never overwrite a file that already exists: skip any image whose file is already in the folder. Do not ask questions; do every image listed, then list the files you saved.

GLOBAL RULES (every image):
- NO people, faces, hands, fingers, feet or any body part, not even reflected in glass or metal.
- NO text, letters, numbers, logos, brand names, labels, engravings, stickers or price tags anywhere: bottles, caps, boxes and trays are plain.
- Generic unbranded bottles and boxes, never a copy of a known perfume's bottle or cap.
- Real glass, brass, wood, stone and resin, true colours, sharp focus, premium quiet magazine look, not CGI, not cluttered, no glossy fantasy glow.
- One palette for the whole set: cognac amber (#6B3312), oud black (#241812), incense-smoke grey (#ECE8E5), sandalwood (#E3D8CC) and resin gold (#B0843F), with clear glass, pale rose and soft white where the product needs it.
```

#### Part A: 15 product photos (portrait 3:4, high resolution)

Paste this line once before the list:

```
Studio packshot of ONE product, standing upright, seen straight on from a slightly raised camera, on a seamless matte alabaster paper background (#EDE6DE, one flat even colour, no texture, no vignette, no floor line), no props, centred and fully in view, filling about 65% of the frame height with even margins, soft even light from the front and above with one soft natural shadow under it. Same camera, light, background and scale for all 15 so they look like one shoot.
```

1. **oud-eau-de-parfum.png**: a tall rectangular perfume bottle of thick dark amber glass with a heavy faceted black cap, the liquid deep cognac.
2. **white-musk-oil.png**: a small round clear glass perfume oil bottle with a white dropper top, the oil pale and clear.
3. **rose-eau-de-parfum.png**: a rounded clear glass perfume bottle with a pale rose-tinted liquid and a smooth brushed gold cap.
4. **citrus-eau-de-toilette.png**: a slim cylindrical clear glass perfume bottle with a pale yellow-green liquid and a plain white cap.
5. **oud-oil.png**: a small tall faceted crystal attar bottle with a long slim glass stopper, holding dark amber oil.
6. **musk-body-mist.png**: a tall frosted white glass spray bottle with a matte white cap, plain.
7. **jasmine-body-mist.png**: a tall frosted glass spray bottle with a very pale ivory tint and a matte gold cap, plain.
8. **bergamot-body-mist.png**: a tall frosted glass spray bottle with a very pale green tint and a matte white cap, plain.
9. **oud-bakhoor.png**: an open round plain wooden box holding small dark brown oud bakhoor pieces, the lid leaning against its side.
10. **musk-eau-de-parfum.png**: a square heavy clear glass perfume bottle with a pale clear liquid and a round matte white stone-like cap.
11. **orange-blossom-oil.png**: a small round amber glass roll-on perfume oil bottle with a gold cap.
12. **fresh-hair-mist.png**: a short slim clear glass spray bottle with a very pale clear liquid and a brushed silver cap.
13. **vanilla-eau-de-parfum.png**: a round, slightly flattened amber glass perfume bottle with a warm honey-coloured liquid and a dark wooden cap.
14. **sandalwood-oil.png**: a small square clear glass perfume oil bottle with a dark wooden screw cap, holding golden oil.
15. **vanilla-bakhoor.png**: an open plain round brass tin holding small caramel-brown bakhoor pieces, the lid leaning against its side.

#### Part B: 9 scene photos (editorial, natural soft light, gentle shadows, calm and uncluttered)

16. **scene-hero-tall.png** (4:5 portrait): one amber glass perfume bottle with a dark cap standing on a rough honed travertine plinth, warm late-afternoon light from one side making the glass glow, a thin wisp of incense smoke drifting behind it, incense-smoke grey plaster wall; the bottle and plinth fill the lower two thirds, calm empty wall above.
17. **scene-hero-wide.png** (16:9 landscape): a dark oud-wood cabinet with three open shelves holding rows of plain perfume bottles in amber and clear glass and a few small attar bottles, soft window light from the left; the cabinet on the right two thirds, calm empty smoke-grey wall on the left third (space for text).
18. **scene-tile-1.png** (3:4 portrait): dark oud wood chips and a few pieces of bakhoor in a small brass dish beside a small dark amber attar bottle, on dark oud-black wood, low warm light, a little smoke.
19. **scene-tile-2.png** (3:4 portrait): a small clear glass musk oil bottle on a fold of soft white cotton cloth, a few white musk crystals beside it, pale sandalwood background, soft bright light.
20. **scene-tile-3.png** (3:4 portrait): a pale rose-tinted perfume bottle among fresh jasmine flowers and pale pink rose petals on a sandalwood linen cloth, soft morning light.
21. **scene-tile-4.png** (3:4 portrait): a slim clear glass perfume bottle beside a halved lemon, a strip of bergamot peel and a sprig of fresh mint on a pale grey stone slab, cool bright light.
22. **scene-tile-5.png** (3:4 portrait): an amber glass perfume bottle beside vanilla pods, cinnamon sticks and a small block of sandalwood on dark wood, warm low light.
23. **scene-story.png** (21:9 very wide landscape): a brass incense burner (mabkhara) on a round brass tray with a few bakhoor pieces beside it, a slow ribbon of smoke rising, on a dark oud-black wooden table against a dark smoky wall, warm low side light; the burner a little off centre, calm dark space on both sides. Keep the burner inside the middle half so a narrower 4:3 crop still holds it.
24. **scene-banner.png** (4:5 portrait): one perfume bottle in amber glass on a deep cognac velvet tray with a few dried rose petals around it, soft warm light, a sandalwood wall behind; the tray in the lower half, calm space above.

### skincare (alternate: natural soap, oils and scrubs), template `ghasool` — done 2026-12-17, 23 of 23 uploaded to `library-media/editions/skincare-ghasool/` (generated by Codex, checked by eye; packshots trimmed and centred at ~75% of a white 1200 square; `charcoal-soap` was shot near eye level, off the set's raised angle, so the upload is `charcoal-soap-2`)

Save to: `.editions-inbox/16-alternates/skincare-ghasool/` (PNG, full resolution).
Upload later to: `library-media/editions/skincare-ghasool/<file>.webp` (no upsert; the theme already points there, `PHOTO_FOLDER` in `packages/store-sections/src/templates/ghasool/demo.ts`).
23 images: 12 product packshots, 7 scenes, 4 ingredient close-ups (tile order: olive, black seed, shea, clay; tile N opens the store's Nth category). Not generated yet.

#### Prompt for Codex (paste as is)

Generate photorealistic images for a natural soap and body care online store demo (an Egyptian shop selling handmade soap bars, pressed oils, body butters, scrubs, clay masks and loofahs). Use your image generation tool once per image and save each result as a PNG in the current folder with EXACTLY the file name given (e.g. ./olive-oil-soap.png). Never overwrite a file that already exists: skip any image whose file is already in the folder. Do not ask questions; do every image listed, then list the files you saved.

GLOBAL RULES (every image):
- NO people, faces, hands, fingers, feet or any body part, not even partly, reflected or in shadow. NO mannequins.
- NO text, letters, numbers, logos, brand names, labels, stickers, stamps with letters, tags, price tags or printed packaging anywhere. Bottles, jars and pouches are plain and unlabelled; soap bars are plain or carry only a simple leaf or circle imprint, never letters.
- Generic unbranded products, real materials (soap, glass, amber glass, kraft paper, clay, wood, linen), true colours, sharp focus, a quiet premium magazine look, not CGI, not cluttered.
- One palette for the whole set: kaolin grey (#EFEDEA), rose clay (#EAD8CF), charcoal plum (#4B3A54) and olive-oil gold (#C7A24C), with warm light oak wood, cream, sage, black charcoal and terracotta-red clay only where the product itself has that colour.
- No baked-in frames, borders, circles, bands or vignettes.

PART A — 12 PRODUCT PHOTOS (square 1:1, high resolution):
Studio packshot of ONE product alone on a pure white seamless background (#FFFFFF, flat, no texture, no gradient), centred, whole and fully in view, filling about 70% of the frame, seen from a slightly raised three-quarter front angle, soft even light, one soft natural shadow under it. Same camera, angle, light and scale for all 12 so they look like one shoot.
1. olive-oil-soap.png: one rectangular bar of pale olive-green soap with softly bevelled edges and a faint matte surface, a simple embossed olive-leaf imprint on top, no letters.
2. rose-clay-soap.png: one rectangular bar of soft dusty-pink rose clay soap with bevelled edges and a few dried rose petals pressed into its top.
3. charcoal-soap.png: one rectangular bar of matte black charcoal soap with bevelled edges and a thin pale grey swirl through it.
4. black-seed-oil.png: a small plain amber glass dropper bottle (about 30 ml) with a black rubber dropper bulb, dark oil visible inside, no label.
5. sweet-almond-oil.png: a slim plain amber glass bottle (about 100 ml) with a black screw cap, golden oil inside, no label.
6. rosemary-oil.png: a small plain clear glass dropper bottle with a black dropper, pale golden-green oil inside, one small sprig of fresh rosemary lying beside it.
7. shea-butter.png: a short wide clear glass jar with its brushed metal lid leaning against it, filled with whipped ivory shea butter with a soft swirl on top, no label.
8. coffee-scrub.png: a short clear glass jar of dark brown ground-coffee body scrub with a small wooden spoon resting in it, its metal lid beside it, no label.
9. sugar-rose-scrub.png: a short clear glass jar of pale pink sugar scrub with dried rose petals mixed in and a few petals on top, metal lid beside it, no label.
10. green-clay-mask.png: a short plain amber glass jar of fine sage-green clay powder, lid off and beside it, a small heap of the powder in front.
11. red-clay-powder.png: a small plain kraft paper stand-up pouch, folded open at the top, showing fine terracotta-red clay powder inside, no print.
12. bath-loofah.png: one natural dried luffa sponge, cylindrical, cream-beige, with a short natural jute hanging cord tied at one end.

PART B — 7 SCENE PHOTOS (editorial, natural soft window light, gentle shadows, calm and uncluttered, the palette above):
13. scene-hero-wide.png (16:9 landscape): a long light-oak wooden drying rack with three slatted shelves holding neat rows of plain soap bars curing, in pale olive green, dusty rose, cream, sage and charcoal black, against a kaolin-grey limewashed plaster wall, soft morning window light from the left, the rack filling the middle and right of the frame, calm empty wall at the top and on the left.
14. scene-tile-1.png (3:4 portrait): a neat tower of plain soap bars stacked crosswise in pale olive green, dusty rose, cream and charcoal black on a light oak board, kaolin-grey wall behind.
15. scene-tile-2.png (3:4 portrait): four plain amber and clear glass oil bottles of different heights grouped on a pale stone ledge, a few olives and a sprig of rosemary beside them, kaolin-grey wall, soft light catching the oil.
16. scene-tile-3.png (3:4 portrait): three short glass jars of ivory whipped butter, dark coffee scrub and pale pink sugar scrub on a rose-clay coloured linen cloth, a small wooden spoon, seen from slightly above.
17. scene-tile-4.png (3:4 portrait): two small ceramic bowls of fine sage-green and terracotta-red clay powder beside two natural dried luffa sponges on a light oak tray, kaolin-grey background.
18. scene-banner.png (21:9 very wide landscape): a close, low view along the slats of a light-oak drying rack with long rows of plain soap bars in olive, rose, cream and charcoal curing side by side, kaolin-grey wall above, calm empty space in the middle of the frame for a headline, soft even light.
19. scene-story.png (4:5 portrait): a freshly cut block of pale olive-green soap on a light oak table, a plain steel soap-cutting blade lying beside it and four cut bars set out in a row, a folded rose-clay linen cloth at the edge, soft window light, empty kaolin-grey wall at the top.

PART C — 4 INGREDIENT CLOSE-UPS (square 1:1, shown cropped to a circle, so keep the subject centred with calm space around it; seen from straight above on the same pale kaolin-grey stone surface #EFEDEA, soft even light, one soft shadow, the same scale and light for all four):
20. ingredient-olive.png: a small shallow glass dish of golden-green olive oil with three green olives and one small olive sprig beside it.
21. ingredient-black-seed.png: a small heap of black seeds (nigella) in a tiny ceramic dish, a few seeds scattered around it.
22. ingredient-shea.png: a small heap of whole brown shea nuts beside a small wooden scoop of raw ivory shea butter.
23. ingredient-clay.png: a small mound of fine terracotta-red clay powder beside a small mound of sage-green clay powder, a few grains scattered.

#### Check by eye before uploading

Reject and make again when: any hand, finger or body part shows; any letter, number, logo, label or printed mark shows (also on bottles, jars, pouches and soap bars); a packshot background is not clean white or the product is cut off; a scene has a baked-in band, frame, circle or border; an ingredient close-up is not centred enough to survive a circle crop; or an image repeats another one in this set or in Pure's (`skincare`).

### makeup (alternate), template `mirah` — done 2026-12-17, 37 of 37 uploaded to `library-media/editions/makeup-mirah/` (generated by Codex, checked by eye; packshots square on one lilac acrylic sheet, shown at 3:4 cover; the five long items (`lip-liner`, `eyeliner-pen`, `kohl-pencil`, `powder-brush`, `eyeshadow-brush`) first ran across the whole square, so the 3:4 crop cut them; the uploads are their `-2` remakes, laid diagonally in the middle of the frame)

**Save to: `.editions-inbox/16-alternates/makeup-mirah/`** (upload to `library-media/editions/makeup-mirah/` as WebP, without upsert; never shared with Beauty Bold (`beauty-bold`), the niche's primary)

**37 images:** 24 product packshots (eight categories × three) and 13 scenes: the hero (`scene-hero`, square, shown on the hero's stage), the eight category photos (`scene-tile-1` … `-8`, in category order), the story's round photo (`scene-story`, square), the banner (`scene-banner`), the newsletter photo (`scene-newsletter`) and the About photo (`scene-about`). Names are exact: the demo (`packages/store-sections/src/templates/mirah/demo.ts`) already points at them.

Packshots are NOT on white: all 24 stand on ONE pale lilac acrylic sheet (#F1EEF6), the same sheet, camera and light for the whole set. They are shown cropped to 3:4 (cover), so each product sits in the middle third of the square with clear empty acrylic on the left and right.

Palette for scenes: _ultraviolet (#392B88), mirror lilac white (#F7F5FB), powder lilac (#EBE7F4), aubergine ink (#1C1733), dusk grey-violet (#58526D), with a lipstick red accent (#E0435F), clear and lilac acrylic, and the colours of the products themselves._ A backstage vanity under cool light: acrylic blocks and risers, mirrored trays, paper swatches. Not cream, not terracotta, not pink-and-gold, not marble. Add to every scene: _"Makeup: plain unbranded lipsticks, compacts, palettes, tubes and bottles in black, clear, silver and lilac, closed unless the prompt says open, no text, printed lines or logos on anything."_

---

#### Prompt to paste into Codex (one run)

Generate photorealistic images for a makeup online store demo (an Egyptian shop selling lipsticks, blush, eyeshadow palettes, nail polish, lip gloss, foundation and concealer, mascara and liners, and brushes and sponges). Use your image generation tool once per image and save each result as a PNG in the current folder with EXACTLY the file name given (e.g. ./matte-lipstick.png). Never overwrite a file that already exists: skip any image whose file is already in the folder. Do not ask questions; do every image listed, then list the files you saved.

GLOBAL RULES (every image):
- NO people, faces, lips, eyes, lashes, cheeks, hands, fingers, nails, feet, skin or any body part. NO swatches on skin, no arms or wrists. NO mannequins, busts or head forms. NO reflections of a person in any mirror or mirrored surface.
- NO text, letters, numbers, logos, brand names, labels, price tags, printed lines or signs anywhere: every lipstick, compact, palette, tube and bottle is plain and unbranded.
- Colour swatches appear only as abstract smears and strokes on paper or acrylic, never on a body.
- Generic unbranded products, sharp focus, real materials (acrylic, glass, brushed metal, matte plastic, soft bristles), premium quiet magazine look, not CGI, not cluttered.
- One palette for the whole set: ultraviolet (#392B88), mirror lilac white (#F7F5FB), powder lilac (#EBE7F4), aubergine ink (#1C1733) and dusk grey-violet (#58526D), with a lipstick red accent (#E0435F) and clear or lilac acrylic. Cool, soft backstage light. No cream, terracotta, gold-and-pink or marble.
- Scenes: no baked-in borders, frames, circles or colour bands; the photo fills the whole frame.

PART A — 24 PRODUCT PHOTOS (square 1:1, high resolution):
Studio packshot of ONE product alone standing on a smooth pale lilac acrylic sheet (#F1EEF6) that curves up into a seamless pale lilac background of the same colour, the product upright (or lying flat where the prompt says), whole, centred, about 55% of the frame height and no wider than the middle third of the frame, clear empty lilac on the left and right, front view at a slight downward angle, soft even light, one soft reflection and shadow on the acrylic under it. Only this one product, nothing else in the frame. Same sheet, camera, light and scale for all 24 so they look like one shoot.

Lipsticks
1. matte-lipstick.png: a plain unbranded lipstick in a matte black metal case, cap off and standing beside it, the bullet a deep matte red.
2. satin-lipstick.png: a plain unbranded lipstick in a polished silver metal case, cap off beside it, the bullet a soft rose pink with a light sheen.
3. lip-liner.png: a plain unbranded wooden lip liner pencil in deep rose, sharpened, cap off, lying flat at a slight angle.

Blush
4. powder-blush.png: a plain unbranded round compact of pressed peach blush, lid open and empty inside (no mirror shown), the powder smooth.
5. cream-blush.png: a small plain unbranded clear glass jar of coral cream blush, lid off beside it, one soft swirl in the cream.
6. blush-stick.png: a plain unbranded twist-up blush stick in a matte black case, cap off, the stick soft pink.

Eyeshadow
7. eyeshadow-palette-12.png: a plain unbranded black rectangular eyeshadow palette, lid open flat (no mirror shown), twelve square pans in nudes, browns, gold, plum and charcoal.
8. quad-eyeshadow.png: a small plain unbranded square palette of four eyeshadow pans in copper, bronze, brown and gold, lid open (no mirror shown).
9. single-eyeshadow.png: one small round plain unbranded compact of pressed champagne gold eyeshadow, lid open (no mirror shown).

Nail polish
10. red-nail-polish.png: a plain unbranded square glass bottle of glossy red nail polish with a black cap.
11. beige-nail-polish.png: a plain unbranded square glass bottle of creamy beige nail polish with a black cap.
12. top-coat.png: a plain unbranded square glass bottle of clear glossy top coat with a silver cap.

Lip gloss
13. clear-lip-gloss.png: a plain unbranded clear tube of transparent lip gloss with a silver cap, standing upright.
14. tinted-lip-gloss.png: a plain unbranded clear tube of sheer pink lip gloss with a black cap, standing upright.
15. shimmer-lip-gloss.png: a plain unbranded clear tube of lip gloss with fine gold shimmer, a silver cap, standing upright.

Foundation and concealer
16. liquid-foundation.png: a plain unbranded frosted glass bottle of warm beige liquid foundation with a black pump.
17. liquid-concealer.png: a plain unbranded slim frosted tube of light beige concealer with a black wand cap, standing upright.
18. foundation-stick.png: a plain unbranded twist-up foundation stick in a matte black case, cap off, the stick light beige.

Mascara and liners
19. black-mascara.png: a plain unbranded matte black mascara tube, closed, standing upright.
20. eyeliner-pen.png: a plain unbranded slim black liquid eyeliner pen, cap on, lying flat at a slight angle.
21. kohl-pencil.png: a plain unbranded black wooden kohl pencil, sharpened, cap off beside it, lying flat at a slight angle.

Brushes and sponges
22. powder-brush.png: a large dense powder brush with a black handle, a silver ferrule and soft dark bristles, lying flat at a slight angle.
23. makeup-sponge.png: one oval lilac makeup sponge standing on its round end.
24. eyeshadow-brush.png: a small flat eyeshadow brush with a black handle and a silver ferrule, lying flat at a slight angle.

PART B — 13 SCENE PHOTOS (editorial, cool soft backstage light, gentle shadows, calm and uncluttered):
25. scene-hero.png (1:1 square): plain unbranded lipsticks in black and silver cases and two square bottles of red and beige nail polish standing on a stepped block of clear and lilac acrylic, a lilac mirrored tray under them, a powder lilac background, the group centred with even margins on every side.
26. scene-tile-1.png (3:4 portrait): five plain unbranded lipsticks with caps off, bullets in nude, pink, red, berry and coral, standing in a row on a clear acrylic riser, lilac background.
27. scene-tile-2.png (3:4 portrait): a round compact of peach blush and a jar of coral cream blush on a lilac acrylic block, a soft blush brush resting beside them.
28. scene-tile-3.png (3:4 portrait): an open plain eyeshadow palette (no mirror shown) lying on lilac acrylic, a few abstract smears of gold, copper and plum shadow on a sheet of white paper beside it.
29. scene-tile-4.png (3:4 portrait): four plain square nail polish bottles in red, beige, fuchsia and navy standing in a loose group on a mirrored lilac tray, no reflection of anything but the bottles.
30. scene-tile-5.png (3:4 portrait): three clear tubes of lip gloss (clear, pink, gold shimmer) standing upright in a small clear acrylic stand, lilac background.
31. scene-tile-6.png (3:4 portrait): a frosted foundation bottle with a pump, a concealer tube and a foundation stick on a pale lilac acrylic block, a few abstract strokes of beige foundation on white paper in front.
32. scene-tile-7.png (3:4 portrait): a black mascara tube, an eyeliner pen and a black kohl pencil laid in parallel on a clear acrylic tray, seen from above, powder lilac underneath.
33. scene-tile-8.png (3:4 portrait): makeup brushes of different sizes with black handles standing in a clear acrylic cup, two lilac sponges beside it.
34. scene-story.png (1:1 square): a vanity table seen from slightly above: an open eyeshadow palette (no mirror shown), lipsticks with caps off, a brush cup and a lilac sponge arranged on a lilac acrylic tray, the arrangement centred (the photo is shown in a circle).
35. scene-banner.png (3:2 landscape): makeup brushes of different sizes in a clear acrylic cup on the right side of a powder lilac table, two sponges and a closed compact near it, calm empty table and wall on the left (space for words), soft side light.
36. scene-newsletter.png (16:9 wide landscape): abstract swatches of makeup colour on a large sheet of white paper seen from straight above: broad smears and strokes of lipstick red, berry, rose, coral, gold and plum eyeshadow and beige foundation, arranged loosely across the sheet with calm white paper in the middle, no products, no tools.
37. scene-about.png (4:5 portrait): an open vanity drawer seen from above, lined in lilac, with plain unbranded lipsticks, compacts, eyeshadow palettes and brushes laid in neat rows in clear acrylic dividers.

---

#### Check by eye before upload (references/photos.md)

Reject or ask again when: any person, hand, finger, face, lip, eye, nail or skin shows (also reflected in a mirrored tray or acrylic), or a swatch looks like it is on skin; any text, number, logo or label-like mark appears on a product, palette or paper; a packshot is not on the same pale lilac acrylic, the product is cut off, joined by other products or wider than the middle third (it is cropped to 3:4); a palette or compact shows a mirror with anything in it; a scene has a baked-in frame or band; a photo is a near copy of one in Beauty Bold's (`beauty-bold`) makeup set. Log the result in this niche's section of `docs/systems/editions-photos.md` (the lead adds the section).

### chargers-cables (alternate), template `wamda` — done 2026-12-17, 29 of 29 uploaded to `library-media/editions/chargers-cables-wamda/` (generated by Codex, checked by eye; packshots trimmed and centred at ~70% of a white 1200×1600 (3:4) canvas. Remakes: the two wall chargers first had US flat prongs (Egypt uses the round two-pin Europlug) and `micro-usb-cable` read as USB-C (`-2`); `scene-hero-cap-2` had stamped marks on a plug (`scene-hero-cap-2-r`); `scene-tile-3`, `scene-tile-5`, `scene-story` were cluttered with extra products and plug marks, and `scene-banner` had a slab along one edge (`-2`))

**Save to: `.editions-inbox/16-alternates/chargers-cables-wamda/`** (upload to `library-media/editions/chargers-cables-wamda/` as WebP, without upsert; never shared with Kabl (`kabl`), the niche's primary, or its `chargers-cables` pack)

**29 images:** 18 product packshots (six categories × three) and 11 scenes: the hero's two capsule photos (`scene-hero-wide`, `scene-hero-cap-2`), the six category photos (`scene-tile-1` … `-6`, in category order), the two-tone banner (`scene-banner`), the story (`scene-story`) and the About photo (`scene-hero-tall`). Names are exact: the demo (`packages/store-sections/src/templates/wamda/demo.ts`) already points at them.

Palette for scenes: _copper (#9A3F12), cable graphite (#20262B), PVC grey (#EFF1F0), insulation grey (#DFE3E2), slate (#4F5A5F), with a small touch of charge-lamp amber (#E8A33D)._ Cool grey surfaces (concrete, matte plastic, brushed aluminium, felt desk trays) with copper and graphite cables. Not blue, not white-marble tech, not warm cream or terracotta. Add to every scene: _"Chargers and cables: plain unbranded bricks, plugs, power banks and pads in white, graphite, grey or copper-coloured finishes, no text, numbers, icons, logos or printed specs on any product, plug or screen; no device screens shown lit."_

---

#### Prompt to paste into Codex (one run)

Generate photorealistic images for a chargers and cables online store demo (an Egyptian shop selling wall chargers, car chargers, cables, power banks, wireless chargers, adapters and hubs). Use your image generation tool once per image and save each result as a PNG in the current folder with EXACTLY the file name given (e.g. ./usb-c-wall-charger.png). Never overwrite a file that already exists: skip any image whose file is already in the folder. Do not ask questions; do every image listed, then list the files you saved.

GLOBAL RULES (every image):
- NO people, faces, hands, fingers, feet or any body part, also not reflected.
- NO text, letters, numbers, logos, brand names, icons, labels, wattage marks, price tags or printed lines anywhere: every charger, plug, power bank and pad is plain and unmarked. No phone, tablet or laptop screen is shown lit or with anything on it; avoid devices unless the prompt names one, and then only seen from the back or switched off and plain.
- Generic unbranded products that look like no known maker's design, sharp focus, real materials (matte plastic, braided nylon, rubber, brushed aluminium, metal plug ends), premium quiet magazine look, not CGI, not cluttered.
- One palette for the whole set: copper (#9A3F12), cable graphite (#20262B), PVC grey (#EFF1F0), insulation grey (#DFE3E2) and slate (#4F5A5F), with a small touch of amber (#E8A33D). Cool, even light. Nothing blue, no marble, no warm cream or terracotta.
- Scenes: no baked-in borders, frames, circles or colour bands; the photo fills the whole frame.

PART A — 18 PRODUCT PHOTOS (square 1:1, high resolution):
Studio packshot of ONE product alone on a pure white seamless background (#FFFFFF), whole and centred, filling about 70% of the frame height (shown on a tall 3:4 card, so keep clear air above and below), front view at a slight downward angle, soft even light, one soft natural shadow under it. A cable is neatly coiled or gently looped, its two ends visible. Only this one product, nothing else in the frame. Same camera, light, background and scale for all 18 so they look like one shoot.

Wall chargers
1. usb-c-wall-charger.png: a small plain white wall charger brick with two flat prongs and one oval USB-C port on its face, standing upright.
2. dual-port-wall-charger.png: a plain graphite-grey wall charger brick with two flat prongs and two ports on its face (one small oval, one wide rectangular), standing upright.
3. laptop-usb-c-charger.png: a larger plain white wall charger brick with a long white USB-C cable neatly coiled beside it and joined to it.

Car chargers
4. dual-port-car-charger.png: a short plain graphite car-socket charger (cylindrical plug body) with two ports on its end face (one oval, one rectangular), standing on its end.
5. coiled-cable-car-charger.png: a plain graphite car-socket charger with a fixed black coiled spiral cable ending in a small oval plug.
6. car-mount-wireless-charger.png: a plain graphite round phone mount with a flat circular charging face and a vent clip on its back, seen at a three-quarter angle, no phone in it.

Cables
7. braided-usb-c-cable.png: a copper-coloured braided cable neatly coiled, both small oval metal plug ends visible in front.
8. usb-c-to-lightning-cable.png: a plain white cable gently looped, one end a small oval metal plug, the other a thin flat metal plug tip.
9. micro-usb-cable.png: a plain graphite rubber cable gently looped, one end a wide rectangular metal plug, the other a small trapezoid metal plug.

Power banks
10. slim-power-bank.png: a slim flat plain graphite power bank with rounded corners, standing upright at a slight angle, one small oval port on its edge.
11. power-bank-built-in-cable.png: a plain grey power bank with a short white cable built into its side, the cable's small oval plug tucked along its edge.
12. magnetic-wireless-power-bank.png: a thin square plain copper-coloured power bank with rounded corners and a soft circular ring on its face, standing upright at a slight angle.

Wireless chargers
13. wireless-charging-pad.png: a flat round plain white charging pad with a soft grey top, a short white cable leading away, seen slightly from above.
14. wireless-charging-stand.png: an angled plain graphite charging stand with a flat leaning back and a small front lip, no phone on it.
15. three-device-wireless-stand.png: a plain white charging stand with an upright back, a flat round pad at its base and a small round puck on a short arm, three places, no devices on it.

Adapters and hubs
16. usb-c-hub.png: a small plain aluminium hub with a short graphite cable ending in an oval plug, several plain ports along its side.
17. usb-c-to-usb-a-adapter.png: a tiny plain aluminium adapter with a small oval plug on one end and a wide rectangular socket on the other, lying on its side.
18. four-port-usb-a-hub.png: a slim plain graphite hub bar with four wide rectangular ports in one row and a short cable, lying flat.

PART B — 11 SCENE PHOTOS (editorial, soft cool daylight, gentle shadows, calm and uncluttered):
19. scene-hero-wide.png (16:9 landscape): a very close view of a coil of copper-coloured braided cable on a pale grey matte surface, the braid texture sharp, the coil filling the frame edge to edge (it is shown inside a small rounded pill in a headline, so the middle must read at a small size).
20. scene-hero-cap-2.png (16:9 landscape): a very close view of three cable plug ends lying side by side on graphite felt (one small oval metal plug, one thin flat metal plug tip, one wide rectangular metal plug), the metal catching the light, filling the frame edge to edge.
21. scene-hero-tall.png (4:5 portrait): a pale grey concrete desk corner with a plain white wall charger and a copper-coloured braided cable loosely coiled beside a graphite felt desk tray, in the lower half, calm empty grey wall in the top third.
22. scene-tile-1.png (1:1 square): two plain wall charger bricks (white and graphite) standing on a pale grey concrete shelf, a copper-coloured cable trailing from one, side light.
23. scene-tile-2.png (1:1 square): two plain graphite car-socket chargers and a black coiled cable on a dark grey textured car-seat fabric, seen from above, no car interior details, no dashboard.
24. scene-tile-3.png (1:1 square): several cables neatly coiled in a row (copper braided, white, graphite) in a pale grey felt drawer tray, seen from straight above.
25. scene-tile-4.png (1:1 square): three plain power banks (graphite, grey, copper-coloured) stacked loosely on a brushed aluminium surface, cool side light.
26. scene-tile-5.png (1:1 square): a flat round plain white charging pad and an angled graphite charging stand on a pale grey desk, nothing on them, soft light.
27. scene-tile-6.png (1:1 square): a small aluminium hub, a tiny adapter and a graphite four-port hub bar laid out on graphite felt, seen from straight above.
28. scene-banner.png (4:3 landscape): three plain power banks (graphite, grey, copper-coloured) standing upright in a loose row on a pale concrete surface against a calm insulation-grey wall, the group in the centre with even margins (shown beside a copper panel, cropped to fit), soft even light.
29. scene-story.png (4:3 landscape): coiled cables of different lengths (copper braided, white, graphite) arranged neatly in a grey felt desk tray on a pale grey desk, seen from slightly above, calm and orderly.

---

#### Check by eye before upload (references/photos.md)

Reject or ask again when: any person, hand, finger or face shows (also reflected in metal or a screen); any text, number, wattage mark, icon, logo or label-like mark appears on a brick, plug, power bank, pad or surface; a plug looks like a known maker's own design; a screen shows anything; a packshot's background isn't clean white or the product is cut off or joined by other products; a scene has a baked-in frame or band; a photo is a near copy of one in Kabl's (`kabl`) or the `chargers-cables` pack's set. Log the result in this niche's section of `docs/systems/editions-photos.md` (the lead adds the section).

### phone-cases (alternate), template `ghilaf` — done 2026-12-17, 32 of 32 uploaded to `library-media/editions/phone-cases-ghilaf/` (generated by Codex, checked by eye; every case shows one plain round camera opening; packshots trimmed and centred at ~70% of a white 1200×1600 (3:4) canvas, eleven of them first filled 84–95% of the frame; `scene-hero-wide` ran edge to edge, so the upload is `scene-hero-wide-2`, the cases inside the middle 60%)

**Save to: `.editions-inbox/16-alternates/phone-cases-ghilaf/`** (upload to `library-media/editions/phone-cases-ghilaf/` as WebP, without upsert; never shared with Volt (`volt`), the niche's primary)

**32 images:** 21 product packshots (seven categories × three) and 11 scenes: the hero (`scene-hero-wide`), the seven category photos (`scene-tile-1` … `-7`, in category order), the finder's photo (`scene-finder`), the banner (`scene-banner`) and the About / phone photo (`scene-hero-tall`). Names are exact: the demo (`packages/store-sections/src/templates/ghilaf/demo.ts`) already points at them.

Palette for scenes: _berry (#8A1C7C), bubble-milk pink white (#FDF6FA), candy pink (#F6E3EF), plum grey (#6B4561) and lemon sherbet (#FFE066), with clear and frosted plastic._ Playful, bright, collectible, like a sticker sheet: candy colours on soft pink or lemon paper. Not electric blue, not tech-dark, not grey, not warm cream or terracotta. Add to every scene: _"Phone accessories only: plain generic cases and accessories, no phone inside any case, no screens, no text, logos or brand marks anywhere."_

---

#### Prompt to paste into Codex (one run)

Generate photorealistic images for a phone case and phone accessories online store demo (an Egyptian shop selling cases for large, compact and foldable phones, screen protectors, camera lens protectors, phone straps and charms, and phone grips and stands). Use your image generation tool once per image and save each result as a PNG in the current folder with EXACTLY the file name given (e.g. ./clear-case.png). Never overwrite a file that already exists: skip any image whose file is already in the folder. Do not ask questions; do every image listed, then list the files you saved.

GLOBAL RULES (every image):
- NO people, faces, hands, fingers, feet or any body part, also not reflected. NO mannequins.
- NO text, letters, numbers, logos, brand names, brand-like marks, labels, price tags, packaging or printed lines anywhere. NO apple, bitten-fruit, star, "G" or other logo-like shape on any case.
- NO real phone: cases are shown EMPTY (no phone inside), never a screen, never a recognisable real phone model. Every case back has ONE plain round camera opening near a top corner, never a square camera block with two or three lenses, never a real model's camera layout. Foldable cases are two plain shell halves.
- Generic unbranded products, sharp focus, real materials (clear and frosted polycarbonate, matte silicone, faux leather, tempered glass, acrylic beads, braided cord, brushed metal), premium playful magazine look, not CGI, not cluttered.
- One palette for the whole set: berry (#8A1C7C), bubble-milk pink white (#FDF6FA), candy pink (#F6E3EF), plum grey (#6B4561) and lemon sherbet (#FFE066), with clear and frosted plastic. No electric blue, no black tech look.
- Scenes: no baked-in borders, frames, circles or colour bands; the photo fills the whole frame.

PART A — 21 PRODUCT PHOTOS (square 1:1, high resolution):
Studio packshot of ONE product alone on a pure white seamless background (#FFFFFF), whole and centred, filling about 70% of the frame height, soft even light, one soft natural shadow under it. Cases stand upright, back facing the camera, at a slight three-quarter turn; flat items (glass, lens covers) lie flat seen slightly from above. Only this one product, nothing else in the frame. Same camera, light, background and scale for all 21 so they look like one shoot.

Cases for large phones
1. clear-case.png: an empty crystal-clear tall phone case with slightly raised flexible edges and one round camera opening near the top corner.
2. silicone-case.png: an empty tall matte silicone phone case in berry (#8A1C7C), one round camera opening near the top corner.
3. leather-look-case.png: an empty tall faux-leather phone case in plum, with a neat stitched edge, one round camera opening near the top corner.

Cases for compact phones
4. printed-case.png: an empty shorter phone case printed all over with a simple colourful flower pattern in pink, lemon and berry (no letters), one round camera opening.
5. magnetic-case.png: an empty shorter frosted pale pink phone case with a thin white magnetic ring printed as a plain circle on its back (no marks), one round camera opening.
6. glitter-case.png: an empty shorter clear phone case with fine pink and gold glitter suspended inside, one round camera opening.

Cases for foldable phones
7. foldable-case.png: an empty two-piece matte candy-pink case for a book-style foldable phone, both halves standing side by side slightly open like a book, one round camera opening on one half.
8. clear-foldable-case.png: an empty two-piece crystal-clear case for a book-style foldable phone, the two halves standing side by side.
9. flip-phone-case.png: an empty small two-piece lemon-yellow (#FFE066) case for a flip phone, the two square halves stacked with a small gap, one round opening on the top half.

Screen protectors
10. tempered-glass.png: one plain clear tempered-glass screen protector, a rounded rectangle lying flat, a subtle bevelled edge catching the light, no printing, no stickers, no tabs with text.
11. privacy-glass.png: one plain darkened tempered-glass privacy screen protector, a rounded rectangle lying flat, subtle bevel, no printing.
12. matte-screen-protector.png: one plain frosted matte screen protector, a rounded rectangle lying flat, soft diffuse surface, no printing.

Camera lens protectors
13. clear-lens-protector.png: one small plain clear glass camera lens cover, a single round lens ring lying flat, seen slightly from above.
14. metal-rim-lens-protector.png: one small camera lens cover with a polished pink-gold metal rim around clear glass, a single round ring, lying flat.
15. coloured-lens-protector.png: one small camera lens cover with a berry-coloured ring around clear glass, a single round ring, lying flat.

Straps and charms
16. beaded-strap.png: a short phone wrist strap of round acrylic beads in pink, lemon, white and berry with a small clear loop at one end, laid in a soft curve.
17. crossbody-strap.png: a long braided cord phone crossbody strap in berry and pink with two small metal clips, coiled neatly.
18. phone-charm.png: a small phone charm: a short cord with a few pastel beads and a clear acrylic heart, laid flat.

Grips and stands
19. pop-grip.png: a round folding phone grip in lemon yellow (#FFE066), shown half extended from its flat round base, plain with no print.
20. ring-stand.png: a plain polished pink-gold metal ring phone stand on a small round base, ring half raised.
21. magnetic-grip-stand.png: a round matte berry magnetic phone grip opened into a small stand, plain with no print.

PART B — 11 SCENE PHOTOS (editorial, bright soft daylight, gentle shadows, playful and uncluttered):
22. scene-hero-wide.png (16:9 landscape): a flat lay seen from straight above on pale pink paper (#F6E3EF): empty phone cases in clear, berry silicone, floral print, glitter and lemon yellow arranged in a loose playful scatter with a beaded strap and a lemon grip among them, the group centred with clear even margins on every side (the photo is cropped to 4:3 on phones), a calm empty strip of paper along the bottom edge.
23. scene-hero-tall.png (4:5 portrait): a white wall shelf against a pale pink wall, empty phone cases in candy colours standing upright in a row on it with a ring stand and a coiled crossbody strap, in the lower half; calm empty pink wall in the top third.
24. scene-tile-1.png (3:4 portrait): three empty tall phone cases (clear, berry silicone, plum faux leather) leaning in a fan on lemon-yellow paper, seen from slightly above.
25. scene-tile-2.png (3:4 portrait): three empty shorter phone cases (floral print, frosted pink with a white ring, clear with glitter) standing in a row on candy-pink paper.
26. scene-tile-3.png (3:4 portrait): an empty two-piece candy-pink foldable phone case standing open like a book on white paper, a small lemon flip-phone case beside it.
27. scene-tile-4.png (3:4 portrait): a few plain clear and frosted screen protectors fanned out on pale pink paper, light glinting on the glass edges.
28. scene-tile-5.png (3:4 portrait): small round camera lens covers (clear, pink-gold rim, berry ring) scattered like sweets on lemon paper, seen from straight above.
29. scene-tile-6.png (3:4 portrait): beaded phone straps, a coiled braided crossbody strap and small charms laid out on candy-pink paper, seen from straight above.
30. scene-tile-7.png (3:4 portrait): round folding grips in lemon and berry and a metal ring stand arranged on white paper, seen slightly from above.
31. scene-finder.png (4:5 portrait): empty phone cases in candy colours (lemon, berry, pink, clear) standing upright in a neat row from tall to short on pink paper against a pale pink wall, each with one round camera opening, the row centred with even margins all round (the photo is cropped wider on phones).
32. scene-banner.png (4:3 landscape): beaded phone straps and small charms with a clear acrylic heart laid in soft curves on lemon-yellow paper (#FFE066), seen from straight above, playful and airy.

---

#### Check by eye before upload (references/photos.md)

Reject or ask again when: any person, hand, finger or face shows (also reflected); any text, number, logo, brand-like mark or logo-like shape appears on a case, glass or strap; a phone (or a screen) shows inside a case; a camera opening looks like a real model's multi-lens block; a packshot's background isn't clean white or the product is cut off or joined by other products; a scene has a baked-in frame or band; a photo is a near copy of one in Volt's (`volt`) phone-cases set. Log the result in this niche's section of `docs/systems/editions-photos.md` (the lead adds the section).

### mobiles (alternate), template `ishara` — done 2026-12-17, 25 of 25 uploaded to `library-media/editions/mobiles-ishara/` (generated by Codex, checked by eye; packshots trimmed and centred at ~70% of a white 1200×1600 (3:4) canvas. The first prompt asked for "a small rounded-square or vertical pill of lenses in the top corner", which drew iPhones, so the device rule now says: a round module centred near the top or a flush same-colour band, never a corner block; no watch crown; pebble earbuds cases; Europlug chargers. Remakes: 10 first makes read as Apple devices (`-2`); in the second round a raised camera bar read as a Pixel, a phone was warped and a keyboard sat on the wrong side (`-3`); three products the card screenshot exposed later (`large-screen-phone`, `wireless-earbuds`, `silicone-case`) use `-2`, and their originals were removed from the bucket)

25 images for the theme's demo (`packages/store-sections/src/templates/ishara/demo.ts`): 17 packshots and 8 scenes. Save each one in this folder with exactly the file name given, as PNG at full resolution. Never overwrite a file that is already here. After checking by eye, convert to WebP and upload, without upsert, to `library-media/editions/mobiles-ishara/<name>.webp` (the paths the demo already points at).

Check every image before use (store-templates skill, references/photos.md): no people, hands, fingers or any body part (also none reflected in a screen or glass back); no text, letters, numbers, logos, brand marks, icons or app grids on any device, box, cable or surface; every screen dark (off) or a plain soft gradient with nothing on it; devices generic and unbranded, never a lookalike of a known phone, tablet, watch or earbuds (no recognisable camera-bump layout, no bitten fruit, no famous colour-and-shape combination); packshots on pure white, whole and uncut.

#### Prompt to paste first (one chat for the whole set)

```
Generate photorealistic images for a phone shop's online store demo (an Egyptian shop selling smartphones, tablets, smartwatches and a few phone accessories). Use your image generation tool once per image and save each result as a PNG in the current folder with EXACTLY the file name given (e.g. ./graphite-phone.png). Never overwrite a file that already exists: skip any image whose file is already in the folder. Do not ask questions; do every image listed, then list the files you saved.

GLOBAL RULES (every image):
- NO people, faces, hands, fingers, feet or any body part, not even reflected in a screen, a glass back or metal.
- NO text, letters, numbers, logos, brand names, icons, app grids, clock faces with numerals, labels, stickers or price tags anywhere: devices, boxes, cables and surfaces are plain.
- Every screen is OFF (deep black glass) or shows only a plain soft violet-to-lilac gradient with nothing on it.
- Generic unbranded devices: simple rounded slabs with slightly curved sides and an original, plain camera module: lenses in a full-width horizontal band across the top of the back, or one large round module centred near the top; NEVER a square block or a vertical pill in a corner (that reads as an iPhone); watches never have a rotating crown with a side button (that reads as an Apple Watch); earbuds cases are pebble-shaped, never an AirPods-like flip-top capsule; chargers use the round two-pin Europlug used in Egypt. Never a copy of a known phone, tablet, watch, earbuds or charger design.
- Real glass, aluminium, ceramic, silicone and fabric, true colours, sharp focus, premium quiet magazine look, not CGI, not cluttered, no glossy fantasy glow, no neon.
- One palette for the whole set: titanium violet (#40266F), violet ink (#1A1525), tray lilac grey (#F3F2F6), lilac shelf (#E6E3EE) and lavender (#A995E0), with pale stone, light oak and clean white where the scene needs it.
```

#### Part A: 17 product photos (portrait 3:4, high resolution)

Paste this line once before the list:

```
Studio packshot of ONE product on a pure white seamless background (#FFFFFF, no texture, no vignette, no floor line), no props, centred and fully in view, filling about 70% of the frame height with even margins, soft even light from the front and above with one soft natural shadow under it. Phones and tablets stand upright at a slight three-quarter angle showing the back with its camera module and a sliver of the side; the screen faces away. Same camera, light, background and scale for all 17 so they look like one shoot.
```

1. **graphite-phone.png**: a smartphone with a matte dark graphite-grey glass back, flat aluminium sides in the same grey, and a small rounded-square module with two lenses in the top corner.
2. **tablet-11.png**: an 11 inch tablet with a slim silver-grey aluminium back and a single small lens in one corner, standing upright.
3. **round-watch.png**: a smartwatch with a round dark glass face (screen off) in a brushed silver case and a lilac silicone strap, standing on its side so the face and strap show.
4. **sage-phone.png**: a smartphone with a soft matte sage-green glass back, sage aluminium sides and a short vertical pill of two lenses.
5. **tablet-mini.png**: a small 8 inch tablet with a lavender aluminium back and one small lens, standing upright.
6. **square-watch.png**: a smartwatch with a square dark glass face with rounded corners (screen off) in a matte black case and a woven grey fabric strap.
7. **silver-phone.png**: a smartphone with a frosted silver glass back, polished silver sides and a rounded-square module with three lenses.
8. **tablet-keyboard.png**: a tablet in a slim dark violet cover with an attached plain keyboard (blank keys, no letters), opened like a small laptop and seen from the back three-quarter angle.
9. **compact-phone.png**: a small compact smartphone with a pale ice-blue matte glass back and one rounded module with two lenses.
10. **triple-camera-phone.png**: a smartphone with a deep violet matte glass back (#40266F) and a large rounded-square module with three lenses in the top corner.
11. **large-screen-phone.png**: a large smartphone with a glossy black ceramic back, black sides and a wide pill module with three lenses across the top.
12. **sport-watch.png**: a light sport smartwatch with a dark round face (screen off), a white case and a white perforated silicone strap.
13. **tablet-stylus.png**: a tablet with a light grey back standing upright, a plain white stylus leaning against its side.
14. **metal-watch.png**: a smartwatch with a round dark face (screen off), a polished steel case and a steel link bracelet.
15. **silicone-case.png**: an empty phone case of soft light-lavender silicone, seen from the back with its open camera cut-out, standing upright.
16. **usb-c-charger.png**: a small white wall charger with a two-pin plug and one USB-C port, beside a neatly coiled white USB-C cable.
17. **wireless-earbuds.png**: a small rounded white charging case, open, with two plain white wireless earbuds sitting in it.

#### Part B: 8 scene photos (editorial, natural soft light, gentle shadows, calm and uncluttered)

18. **scene-hero-tall.png** (4:5 portrait): one smartphone with a deep violet back standing upright on a smooth pale stone block, seen at a slight three-quarter angle showing the back and camera module, soft daylight from one side, a plain lilac-grey wall behind; the phone and block in the middle, calm empty space around. Keep the phone inside the central square so a 1:1 crop still holds it whole.
19. **scene-hero-wide.png** (16:9 landscape): five smartphones in different plain finishes (graphite, sage, silver, ice blue, violet) standing upright in a neat row on a light oak shelf, backs facing the camera, soft window light from the left; the row on the right two thirds, a calm empty lilac-grey wall on the left third (space for text).
20. **scene-tile-1.png** (3:4 portrait): three smartphones lying face down in a fan on a pale stone surface, their plain coloured backs (violet, sage, silver) and camera modules showing, soft top light.
21. **scene-tile-2.png** (3:4 portrait): a tablet standing in a simple light oak stand on a pale desk, its screen showing only a plain soft lilac gradient, a stylus lying beside it, soft daylight.
22. **scene-tile-3.png** (3:4 portrait): two smartwatches lying on a folded lilac-grey linen cloth, one with a round face and a silicone strap, one with a square face and a woven strap, both screens dark, soft side light.
23. **scene-tile-4.png** (3:4 portrait): phone accessories laid neatly from above on a pale lilac surface: a lavender silicone case, a coiled white USB-C cable, a small white wall charger and an open white earbuds case, generous space between them.
24. **scene-story.png** (1:1 square): a smartphone lying face down on a smooth pale grey stone surface beside a loosely coiled white charging cable and a closed white earbuds case, soft daylight from the top left, long gentle shadows; the objects in the middle, calm empty space around.
25. **scene-banner.png** (21:9 very wide landscape): a tablet lying on a light oak desk with its screen dark, a smartwatch with a dark face resting beside it, and a small ceramic cup of pens at the far side, soft morning window light; the tablet and watch a little off centre, calm desk space on both sides. Keep the tablet and watch inside the middle half so a narrower 16:9 crop still holds them.

### Second angles (one per product)

One more view of each product, `<slug>-2.png`, with the packshot master prompt and _"show the same product from <angle>"_. Live templates list theirs; for a new niche, pick the angle that shows what the main photo hides (the back of a garment, the side of a shoe, the inside of a bag). A demo product shows one photo today, so these only make the product page richer.

**Dropped:** the 6 extra watch packshots (Saat now uses four categories of four).
