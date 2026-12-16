# Five more niche themes: Nazafa, Mawja, Khayt, Alwan, Safi

- **Feature:** ROADMAP.md F-148i (owner, 2026-12-16: "can you build more 5 themes", after Tabkha, Sakina and Idda).
- **Status:** building.
- **Same rules and method as** `2026-12-16-three-new-niche-themes.md`:
  - one template per niche, so new niches;
  - native rows;
  - 20 Codex photos per niche, checked by eye and uploaded without overwrite;
  - Liquid kit themes (`defineTheme`) with a motion level;
  - `store-templates`, `template-copywriter` and `frontend-design`;
  - the premium checklist (plan §6.1).

## 1. Which niches (lead pick, checked against `NICHES` keywords on 2026-12-16)

| Niche id | Industry | Theme key | Name | Why it is new |
|---|---|---|---|---|
| `home-cleaning` (منظفات) | home | `nazafa` | نضافة / Nazafa | Wave 14 proposal; the photo brief is in `editions-photos.md` |
| `swimwear` (مايوهات وبوركيني) | fashion | `mawja` | موجة / Mawja | No niche lists swimwear, burkini or مايوه |
| `fabrics-sewing` (أقمشة ومستلزمات خياطة) | handmade | `khayt` | خيط / Khayt | Fabric by the metre and sewing supplies: no niche (crochet lists yarn only) |
| `art-supplies` (أدوات رسم وفنون) | books | `alwan` | ألوان / Alwan | Paints, canvases and brushes: no niche (stationery is office and school) |
| `water-filters` (فلاتر مياه) | kitchen | `safi` | صافي / Safi | Water filters and cartridges: no niche |

The four niches without a brief get one written by their builder into the inbox folder. The lead adds it to `editions-photos.md`.

## 2. Design plans (frontend-design pass 1)

### Nazafa: home cleaning
- **Subject:** a shop selling plain household cleaners, mops and laundry care, often in bulk and family sizes. The shopper wants to restock fast and trust what they buy.
- **Concept:** a sunny Saturday-morning clean. Light, ordered and fresh, but not clinical.
- **Colour:**
  - page `#F7FBFB` (a hint of aqua);
  - ink `#0F2E36`;
  - deep teal `#0B6E79` for buttons;
  - mint band `#DFF3EC`;
  - line `#CFE3E3`;
  - lemon `#F4E04D` for photos and marks only.
- **Type:** Rubik headings (round and friendly; until now used only in fashion) over Mada.
- **Layout:**
  - header `centered`, footer `line`;
  - hero `heroSlideshow`: three rooms (laundry, kitchen, floors), the only slideshow hero in home;
  - categories as a grid;
  - products on `centered` cards;
  - a quick reorder row of best sellers;
  - promises; newsletter.
- **Radius:** 14.
- **Motion:** `refined`.
- **Signature:** the room-by-room slideshow.

### Mawja: swimwear
- **Subject:** swimsuits, burkinis, cover-ups and beach bags for summer on the North Coast (الساحل) and in Hurghada.
- **Concept:** Sahel at noon: white walls, sea blue and hot sand. Photos are flat-lays and beach still lifes only.
- **Colour:**
  - page `#F2F6F7` (sea salt);
  - ink `#0B2540` (navy);
  - sea blue `#0A5C8C` for buttons;
  - sand band `#EDE3D1`;
  - line `#D3DEE3`;
  - coral `#FF7A59` for marks only.
- **Type:** Lemonada headings (a breezy rounded display, never used in fashion) over Almarai.
- **Layout:**
  - header `minimal`, footer `columns` (a pair no fashion theme uses);
  - hero `heroFull` at screen height: the sea;
  - categories as a rail of round tiles;
  - products on `plain` cards with 3:4 flat-lays;
  - a beach-bag story; newsletter.
- **Radius:** 22.
- **Motion:** `cinematic`: the sea photo zooms as you scroll and the copy fades on exit.
- **Signature:** the sea.
- **Photos:** modest and non-suggestive; garments as neat flat-lays or folded only; no body shapes.

### Khayt: fabrics and sewing
- **Subject:** a fabric shop selling cotton, linen, chiffon and lining by the metre, plus threads, scissors, zips and patterns, for home sewers and tailors.
- **Concept:** the pattern book: swatches pinned in a grid, chalk marks and a measuring tape.
- **Colour:**
  - page `#FAF8F5`;
  - ink `#1E1B2E` (indigo ink);
  - tailor's-chalk blue `#2E3A87` for buttons;
  - lavender band `#E8E4F1`;
  - line `#DCD7E6`;
  - pin red `#D64545` for marks only.
- **Type:** Markazi Text headings (an editorial serif Naskh, never used) over Almarai.
- **Layout:**
  - header `bar`, footer `columns`;
  - hero `heroMosaic` `bento`: a grid of fabric swatches;
  - categories as a `collectionList`;
  - products on `overlay` or `framed` cards (whichever no handmade sibling uses);
  - a "how to order by the metre" `steps` band (a real sequence);
  - newsletter.
- **Radius:** 4.
- **Motion:** `refined`.
- **Signature:** the swatch bento.

### Alwan: art supplies
- **Subject:** paints, brushes, canvases, sketchbooks and markers for students, hobbyists and artists.
- **Concept:** the studio table: wet paint, a big confident brushstroke of colour, lots of white.
- **Colour:**
  - page `#FFFFFF`;
  - ink `#232136` (violet-black);
  - cobalt `#2346D8` for buttons;
  - paper band `#F1EEE7`;
  - line `#E2DFD8`;
  - cadmium yellow `#F2C230` for marks only.
- **Type:** Aref Ruqaa headings (a hand-made Ruqaa script, never used; an artist's hand) over Tajawal.
- **Layout:**
  - header `centered`, footer `line`;
  - hero `heroEditorial` (`beside` or `inline`): huge script type beside one photo;
  - categories as a 4-across grid;
  - products on `centered` cards;
  - story with highlight text (fills in on scroll);
  - showcase or carousel; newsletter.
- **Radius:** 10.
- **Motion:** `cinematic`.
- **Signature:** the script headline.

### Safi: water filters
- **Subject:** jug filters, tap filters, under-sink systems and spare cartridges. The shopper wants clean water at home and the right spare part.
- **Concept:** clear water, precise and calm, with no health claims.
- **Colour:**
  - page `#F5F9FC`;
  - ink `#0E1B2B`;
  - deep water blue `#0F5FA8` for buttons;
  - pale blue band `#E3EEF6`;
  - line `#D2DEE8`;
  - aqua `#3BC2E0` for marks only.
- **Type:** IBM Plex Sans Arabic for both (engineered and exact; not used in kitchen).
- **Layout:**
  - header `minimal`, footer `line`;
  - hero `heroSplit`: a glass of water at the window, the photo on the end side;
  - categories as a grid;
  - products on `plain` cards;
  - a spare-cartridges carousel;
  - promises (no health or purity claims); newsletter.
- **Radius:** 8.
- **Motion:** `calm`.
- **Signature:** the stillness of the water photo.
- **Copy:** no health claims or "removes X%", no certifications, no figures.

## 3. Review against the defaults (pass 2)

- **Cream + clay:** none. Only Khayt has a warm-white page, and it carries indigo and lavender.
- **Near-black + acid accent:** none. Inks are tinted (teal, navy, indigo, violet, water).
- **Motion everywhere:** levels differ on purpose (calm, refined, cinematic), and each theme has one signature.
- **Numbered markers:** only Khayt's steps, a real sequence.
- **All caps or `→`:** none.
- **Distinct from siblings:** each header, footer and hero combination is unused in its industry (checked against the industry list on 2026-12-16), and the industry test (`*-themes.test.ts`) enforces it. Markazi Text and Aref Ruqaa are new to the catalog; Rubik, Lemonada and IBM Plex are new to their industries.

## 4. Build split

At most three agents at once (rule 21): Nazafa, Mawja and Khayt first, then Alwan and Safi. Each builder gets the common brief (`brief-common.md`) plus a brief-writing step for niches without a photo brief. The lead does the registries, the `editions-photos.md` sections, screenshots, review and commits.

## 5. Log

- 2026-12-16: plan written.
- 2026-12-16: built and registered (026e607f8). Departures, reviewed: Khayt's hero is a collage (bento is Fokhar's), and Markazi Text is new to handmade, not to the catalog (Dafa uses it); Nazafa's niche is named «منظفات البيت» («منظفات» is a grocery keyword) and has 22 photos (two more slideshow scenes); Mawja's hero is a split (the full hero's scrim darkened the sea); Alwan's story uses words + parallax (no highlight-text section yet); Safi's category grid is portrait (kit last-tile bug). Kit follow-ups in ROADMAP §7.
