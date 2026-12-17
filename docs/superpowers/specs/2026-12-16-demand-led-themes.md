# Demand-led themes: more, unique, premium templates where our stores are

- **Feature:** ROADMAP.md F-148i (premium themes).
- **Owner's words (2026-12-16):** "Improve templates/themes plans and files, don't make themes/templates similar to each other, make unique templates and very high quality and best UI even if custom theme liquid code, pay more attention to the fashion niches as most of our stores are fashions. also, analyze our stores industries and sort by most used industries niches and focus on it by creating new templates. use subagents to create new themes/stores, Keep doing new themes, use our Claude limits usage."
- **Status:** running. Waves continue until the owner stops them.

## 1. Where our stores are (production, read-only aggregate counts, 2026-12-16)

### 1.1 By industry (`stores.store_category`)

| Industry | Stores | Live | Niche saved |
|---|---|---|---|
| (no category) | 174 | 63 | 0 |
| **Fashion** | **107** | **58** | 34 |
| Beauty & Cosmetics | 64 | 30 | 22 |
| General store | 58 | 15 | 0 |
| Electronics | 46 | 21 | 10 |
| Handmade & Gifts | 46 | 17 | 13 |
| Mobile Accessories | 29 | 13 | 10 |
| Home & Furniture | 29 | 11 | 9 |
| Food & Groceries | 26 | 10 | 8 |
| Shoes & Bags | 17 | 10 | 3 |
| Accessories & Jewelry | 16 | 6 | 4 |
| Kitchen & Appliances | 10 | 5 | 4 |
| Everything else | ≤ 6 each | | |

### 1.2 Saved niches (`stores.settings.niche`, 2+ stores)

tshirts 9 · menswear 9 · skincare 8 · handmade-gifts 6 · crochet-embroidery 5 · perfumes 5 · mobiles 5 · lingerie-sleepwear 5 · chargers-cables 4 · makeup 4 · decor 4 · haircare 4 · phone-cases 4 · sportswear 3 · fashion-jewelry 3 · bedding-textiles 3 · spices-herbs 3 · modest-wear 3 · then 2 each: vitamins, cookware, pc-gaming, fast-food, dresses, grocery, kidswear, earbuds.

### 1.3 What fashion stores really sell (product titles; 55 of the 107 have products)

| Product family | Stores |
|---|---|
| Shirts, polos, jackets, suits (mostly men's and unisex) | **25** |
| T-shirts, hoodies, oversize | **13** |
| Jeans and trousers | 11 |
| Sets and co-ords | 9 |
| Kids' clothes | 9 |
| Pyjamas, home wear, lingerie | 7 |
| Blouses and tops | 6 |
| Abayas, isdals, galabeyas | 5 |
| Sportswear, dresses | 4 each |

### 1.4 What beauty stores really sell (32 of the 64 have products)

| Product family | Stores |
|---|---|
| Perfume, body mist, musk, oud | **11** |
| Natural oils, soap, scrubs | 9 |
| Haircare | 9 |
| Body care | 8 |
| Skincare | 7 |
| Makeup | 5 |

**Reading:**
- Fashion is the biggest industry, and within it casual everyday clothing dominates: men's and unisex shirts, T-shirts and hoodies, jeans, sets and kidswear.
- Beauty is led by perfume, then natural and hair and body care.
- Electronics and mobile accessories (mobiles, chargers, cases) are third.
- "General store" and the 174 uncategorised stores mostly get Tallaby Classic; a premium multi-category theme is a later candidate.

## 2. Owner decision derived from this request (2026-12-16)

**One template per niche, except where demand is proven.** A niche with real demand (§1) may show up to **4 templates**: its current one plus up to 3 *alternates*, each a different design for the same trade. Every other niche keeps one template.

- This relaxes the 2026-11-12 rule ("one template per niche", `docs/systems/one-template-per-niche.md`) only for these niches.
- It is what "focus on it by creating new templates" needs, since every top niche already has its one template.
- The current templates stay as they are (D-1).

**Mechanism (platform task P-1):**
- `NICHE_ALTERNATES` beside `NICHE_TEMPLATES`, with at most 3 per niche, and only for niches listed as high-demand (`HIGH_DEMAND_NICHES`, from §1).
- A template is a primary or an alternate exactly once.
- A niche's gallery tab, and a store whose niche is known, show the primary first, then the alternates.
- Industry tabs show them all.
- The AI builder may offer an alternate the same way it offers a native template.

## 3. Uniqueness and quality bar (every new theme, stricter than before)

1. **Six axes, each different from every template of the same niche and industry:**
   - header and footer pair;
   - hero composition (kit file and its settings);
   - main card style and photo ratio;
   - type pairing;
   - palette family (hue of primary and page);
   - home rhythm (the order and kind of sections).

   The theme's own test imports those siblings and checks every axis.
2. **A signature that only this theme has.** Each theme ships 1–3 bespoke Liquid sections in `templates/<key>/sections/`, written for its trade. This is allowed by the kit (`kit/README.md`: "bespoke sections only (0-3), same shape as a kit section").
   - They follow the kit's rule: everything through settings, bilingual, RTL-safe, no JS (rule 9), no fake facts.
   - They use the platform runtimes when they need behaviour: carousel, hotspots, before/after, steps, count-up, and the motion marks of F-148a.
   - Examples:
     - menswear: a "fabric and fit" detail section with photo hotspots on collar, cuff and fabric, filled from settings;
     - kidswear: an age-group strip that links to categories;
     - streetwear: a lookbook drop strip of the newest products in a horizontal scroll;
     - perfume: a scent-family board of notes as categories.
3. **Fashion bar (most of our stores):**
   - editorial, magazine-grade art direction;
   - garments as clean flat-lays, folded stacks or on wooden hangers along a rail in scenes, never on people, mannequins or body forms;
   - a size-and-fit friendly product card (photo ratio for clothing, colour swatches when the data has them);
   - a home that sells: new arrivals, categories as a strong visual, best sellers, one lookbook-style photo moment;
   - fast on phones, since most fashion shoppers arrive from Instagram and TikTok on a phone.
4. **Everything from before still applies:**
   - mobile first; RTL; ≤ 9 sections; a real products grid and a category carousel;
   - no fake facts and no offers;
   - Codex photos checked by eye and uploaded without overwrite;
   - motion levels (`refined` or `cinematic` for fashion);
   - card screenshots;
   - `frontend-design` and `template-copywriter`.

## 4. Waves (the order follows §1; 2–3 builders at a time, rule 21)

| Wave | Themes |
|---|---|
| **W1 fashion** | Menswear alternate (casual shirts, polos, jackets) · T-shirts/streetwear alternate (oversize, hoodies) · Kidswear alternate (premium) |
| **W2 fashion** | Women's sets and co-ords (alternate of womens-boutique) · Pyjamas and home wear (alternate of lingerie-sleepwear, modest) · Jeans and trousers alternate |
| **W3 beauty** | Perfume alternate (body mist, musk, oud) · Haircare alternate · Natural oils and soap (skincare alternate) |
| **W4 electronics** | Mobiles alternate · Chargers and cables alternate · Phone cases alternate |
| **W5** | Menswear #3 · Modest wear and abayas alternate · Makeup alternate · a premium "general store" theme (decision needed: it has no niche) |

Each wave:
- builders make the theme folders and photos;
- the lead reviews every theme (diff, photos, card shots), registers, re-shoots and commits;
- the log below gets one line per wave.

## 5. Log

- 2026-12-16: analysis from production aggregates (counts only, no store data copied); decision §2; waves planned.
- 2026-12-17: W1 done: `tiraz` (menswear), `sibgha` (tshirts), `burum` (kidswear), all alternates; not deployed.
- 2026-12-17: W2 done: `duha` (lingerie-sleepwear), `siyyan` (womens-boutique), `haffa` (pants-jeans), all alternates; Siyyan and Haffa gained the products-by-category carousel every home needs; not deployed.
- 2026-12-17: W3–W7 (second session): `khusla` (haircare) and `riwaq` (modest-wear) registered with photos; built and waiting for photos: anbar, ghasool, mirah (beauty), ishara, wamda, ghilaf (electronics), hindam, hibr, khuzama, mahd (fashion), buqja, sinnara (handmade). Names are checked against kit/designs (a name inside a common word breaks the Liquid name check: طاقة in بطاقة, تيار in اختيار) and dashboard words (شحن is shipping, جوال is banned); not deployed.
- 2026-12-17: `hindam` (menswear #3), `anbar` (perfumes), `ghasool` (skincare) and `mirah` (makeup) registered with photos; 110 templates; not deployed.
- 2026-12-17: W4 done: `ishara` (mobiles), `wamda` (chargers-cables) and `ghilaf` (phone-cases) registered with photos; 113 templates. Built and waiting for photos: hibr, buqja, sinnara, khuzama, mahd, `razaz` (perfumes #3: young body mists) and `liwan` (menswear #4: traditional galabeyas and Eid wear); not deployed.
