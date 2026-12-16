# Three new niche themes: Tabkha, Sakina, Idda

- **Feature:** ROADMAP.md F-148i (premium themes, owner request 2026-12-16: "build new 3 templates themes" "as per our skills and frontend-design and plans and discussion").
- **Status:** building.
- **Rules:** `CLAUDE.md` rules 9, 12, 17, 19, 21, 22, 23; the `store-templates` skill (one template per niche, photos only from `docs/systems/editions-photos.md`, quality bar, screenshots); `template-copywriter` for every word; `frontend-design` for the look; plan `2026-12-16-premium-themes-and-motion-plan.md` §6 (premium checklist) and §9.1 (motion levels for new templates only).

## 1. Which niches (lead decision)

One template per niche, and every niche already has one, so new themes need new niches. `docs/systems/editions-photos.md` "Wave 14" proposed five popular Egyptian trades that no niche covers. Their photo briefs are already written, and each "needs a template"; flowers shipped as `yasmin` on 2026-12-05. These three are taken now:

| Niche id | Industry | Theme key | Name |
|---|---|---|---|
| `homemade-food` (أكل بيتي) | food | `tabkha` | طبخة / Tabkha |
| `prayer-essentials` (مستلزمات الصلاة) | home | `sakina` | سكينة / Sakina |
| `tools-hardware` (عدد وأدوات) | home | `idda` | عِدّة / Idda |

`home-cleaning` waits; it is the least premium fit. Each niche gets a native row (`status: "ready"`, no `edition`), like `yasmin`, `jouri` and `mihna`: the theme's own content *is* the niche, and its 20 photos are generated with Codex from the existing briefs, checked by eye and uploaded to `library-media/editions/<niche>/`.

All three are Liquid themes on the kit (`defineTheme`, kit `README.md`), set a **motion level** (the first templates to use F-148a), and keep the product page as the library tree (F-143h).

## 2. Design plans (frontend-design pass 1)

### Tabkha: homemade food

- **Subject:** a home cook selling trays of mahshi, béchamel and molokhia to neighbours and offices, ordered a day ahead. The shopper wants to know what is cooking this week, how much one tray feeds and how to order in time.
- **Concept:** the family table on a Friday. Generous, abundant and plain-spoken, with dishes seen from above like a spread on a table.
- **Colour:**
  - page `#FFFBF4` (rice white);
  - ink `#2A2116` (dark tea);
  - molokhia green `#3F5A2A` for buttons, links and the cart count;
  - tomato `#C8402A` for marks only (badges, the step numbers' disc), never body text;
  - saffron `#E8A23A`, a hairline accent;
  - pale vine-leaf band `#E9EEDB` for alt sections.

  Green and tomato, not the cream-and-terracotta default.
- **Type:** Marhey headings (rounded, warm and hand-made, used by no other template) over Mada (plain and very readable for prices and steps).
- **Layout:**
  - hero `heroMosaic` (`collage` or `bento`): the spread of dishes is the first thing seen;
  - header `bar`, footer `brand`;
  - categories as menu rows (`collectionList`, `style: "index"`), read like a menu;
  - products on `centered` cards with 4:5 cover photos of dishes;
  - `steps` "order a day ahead", which really is a sequence;
  - story "from our kitchen", photo-led;
  - newsletter last.
- **Radius:** 18.
- **Motion:** `motionLevel: "refined"`. Dishes unmask (`curtain`), headings blur in, the story photo has parallax.
- **Signature:** the hero spread. Everything after it is quiet.

### Sakina: prayer essentials

- **Subject:** prayer mats, misbahas, lanterns and gift sets, often bought as gifts (Ramadan, Eid, Hajj, a new home). The shopper wants something beautiful, calm and respectful.
- **Concept:** dawn light through an arched window: stillness, space and geometry.
- **Colour:**
  - page `#F8F5EE` (ivory);
  - ink `#18261F` (deep green-black);
  - emerald `#0E4A37` for buttons and dark sections;
  - gold `#B08A3E` for marks and hairlines only, never text on ivory;
  - sand band `#EEE5D3`;
  - line `#DDD3BF`.
- **Type:** Reem Kufi headings (geometric Kufi that echoes the patterns; used by no template) over Vazirmatn (a quiet, even sans).
- **Layout:**
  - header `centered`, footer `columns`;
  - hero `heroSplit` with `image_shape: "arch"`, the arched window, the photo on the start side;
  - categories as a calm rail of round tiles;
  - products on `framed` cards on the product stage;
  - one dark emerald band (`section_tone: "dark"`) for the gift-set story;
  - promises (what the store can honestly say only; no invented facts);
  - generous spacing (`section_space: "large"` on two sections), at most 8 sections.
- **Radius:** 6 on cards; the arch carries the shape.
- **Motion:** `motionLevel: "refined"`, slow. The arch photo opens from its centre (`mask-circle`), headings reveal word by word, the dark band's photo has gentle parallax. Nothing bounces.
- **Signature:** the arch.

### Idda: tools and hardware

- **Subject:** a tools shop selling drills, grinders, hand tools, measuring and storage to tradesmen and DIY homeowners. The shopper wants to find the tool fast, see it clearly and trust the shop.
- **Concept:** the workshop pegboard: everything in its place, labelled by shape, strong and exact.
- **Colour:**
  - page `#F1F1EE` (concrete);
  - ink `#1F2328` (charcoal);
  - safety yellow `#F5B800` for buttons with ink text (contrast checked), the cart count and the marks;
  - steel `#5B636B` for muted text (≥ 4.5:1 on the page);
  - plywood band `#E4D2B4`;
  - line `#D5D6D2`.

  It is a light page, not the near-black-with-one-acid-accent default.
- **Type:** Kufam headings (a heavy, square Kufi with an engineered feel; used by no template) over Zain (a modern sans for specs and prices).
- **Layout:**
  - header `minimal`, footer `line`;
  - hero `heroEditorial` with `layout: "poster"`: a huge trade word over a framed drill photo;
  - categories as a 4-across grid with the name on the photo, like a pegboard;
  - products on `plain` cards, square corners and a tight grid;
  - a showcase (`productsShowcase`) of the four power tools;
  - promises; newsletter.
- **Radius:** 2. Sharp, like steel.
- **Motion:** `motionLevel: "cinematic"`. The hero photo zooms as the page scrolls and the hero copy fades out on exit; tiles wipe up in turn and headings scale in.
- **Signature:** the poster hero's giant word.

## 3. Review against the brief and the generic defaults (frontend-design pass 2)

- **Cream + clay serif (tell 1):** Tabkha's brief palette was terracotta and cream. Changed to rice white with molokhia green and tomato marks, and a rounded display face instead of a serif.
- **Near-black + one bright accent (tell 2):** Idda's brief is charcoal and safety yellow. Kept the brief's colours, but on a light concrete page with plywood bands, so yellow is a working colour, not decoration.
- **Every section fading in:** the levels limit motion to the parts that carry meaning (photos and headings), each theme has one signature moment, and the first screen is never hidden.
- **Numbered markers:** only Tabkha's `steps`, which is a real sequence.
- **All-caps eyebrows, `→` on buttons, middle-dot meta strings:** none. Arabic gets no uppercase or letter-spacing (skill).
- **Distinct from their industry siblings:** header, footer and hero combinations differ from every food or home theme (`themeKitParts`, `niche-templates.test.ts`). Fonts are new to the catalog.

## 4. Build split

| Who | What |
|---|---|
| One agent per theme (3 at once) | Photos (Codex, from the brief, adjusted to the palette above; checked by eye; WebP; uploaded without upsert), the theme folder (`templates/<key>/`: `theme.ts`, `home.ts`, `demo.ts`, `index.ts`, `<key>.test.ts`), copy (`template-copywriter`). No shared registry files. |
| Lead | Shared registries (`NICHES`, `NICHE_TEMPLATES`, `catalog.ts`, `releases.ts`), the `editions-photos.md` status lines, skill counts, review, full checks, card screenshots, ROADMAP and docs, commits. |

## 5. Log

- 2026-12-16: plan written; three builder agents started.
- 2026-12-16: built and registered (813ab65f6). Departures, by the builders, reviewed: Tabkha categories as `rows` (index numbers them; numbers stay for the steps), square packshots on white instead of 4:5 cover; Sakina has 9 sections with a category carousel (home essentials rule), the arch has parallax, not mask-circle (no such kit entrance); Idda's buttons are charcoal and yellow stays an accent in the photos (accent token gap), its hero fades its copy on exit instead of zooming. Kit follow-ups in ROADMAP §7.
