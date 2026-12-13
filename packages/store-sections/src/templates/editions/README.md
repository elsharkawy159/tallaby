# Niche editions

ROADMAP F-90, plan: `docs/systems/niche-editions-plan.md` §4.

An **edition** is a data pack (catalog, photos, copy) for one niche. A **look** is an existing template whose sections read their copy and photos from a content object. `applyEdition(look, edition)` builds the look with the pack. No section design is copied.

| File | What it holds |
|---|---|
| `types.ts` | `Edition`, `EditionCopy`, `EditionPhotos`, `LookContent`, `LookSlot`, `LookDefaults`, `LookJourney` |
| `apply.ts` | `editionTemplate`, `applyEdition`, `isEditionReady`, `lookSlots`, helpers `initialOf`, `copyrightLine`, `primaryHref` |
| `index.ts` | `EDITIONS`, `getEdition`, `editionsForLook`, `editionsForNiche`, `editionReadyLooks` |
| `validate.ts` | `validateEdition`, `sharedPhotos`, `EDITION_MEDIA_HOST` (tests only, not exported from the package) |
| `look-guard.test.ts` | Every converted look still builds its captured output, byte for byte |
| `editions.test.ts` | Every registered pack × look is valid; unit tests with a fixture pack |
| `pilot-fixes.test.ts` | The row rule, looks built without reviews, the replaceable labels, contact strings |
| `packs/<industry>/<niche>.ts` | One pack per niche |

The reference conversion is Hareer's tree look, kept for the tests as `__fixtures__/hareer-tree.fixture.ts` (key `test-hareer-tree`). `fashion-luxe` itself is a Liquid theme on the kit since 2026-12-13 (`templates/kit/README.md`); the `fashion-luxe` rows below describe that tree look.

> **Screenshots:** any change that alters how a look or pack renders (copy, photos, layout, a new pack) must re-shoot the template's gallery card shots in the same change: `node packages/store-sections/scripts/template-shots.mjs --keys <key>` (both languages, desktop and phone; see `../README.md`). The full guide is the `store-templates` skill; pack copy follows the `template-copywriter` skill.

## 1. Convert a look

The rule: **with its default content the look must build exactly what it built before.** Do not bump its version.

1. **Capture first, before you touch the look's file.** From `packages/store-sections`:

   ```
   LOOK_FIXTURE=<key> npx vitest run src/templates/editions/look-guard.test.ts
   ```

   This writes `__fixtures__/<key>.v<version>.json` (the definition and the whole built site). It never overwrites. Check the file is new in `git status`. If you already edited the look, stash your edit, capture, then restore it.

2. **Sort every string and photo of the look into three groups.**
   - *Names the trade or the demo store* (a headline, a finder question, a service list, promises, FAQ, addresses, "Atelier", alt texts): a **slot**. Use the named group if one fits (table below); otherwise a custom slot, `custom.<kebab-name>` for copy and `photos.custom.<kebab-name>` for a photo. It moves into `DEFAULT_CONTENT`.
   - *Derived from the store name* (logo initial, copyright line, "About <store>"): compute it in the look from `c.store.name` with `initialOf` and `copyrightLine`.
   - *Generic shop labels* (New in, Best sellers, View all, Track order, Shipping, FAQ) and all layout patches (`nodes`, `links`, `retouch`): stay in the look.

3. **Write `const DEFAULT_CONTENT: LookDefaults = { ... }`** with the look's current values, copied character for character. Leave out `store` and `photos.tiles`: they come from the look's `demoStore`.

4. **Wrap the sections in `function look(c: LookContent, journey: LookJourney): LookParts`** that returns `{ header, footer, pages }`. Replace each moved value with its slot (`c.hero.title`). Keep the key order inside every `text`, `links` and `nodes` object: key order is part of the bytes. Keep `lib`, `PHOTOS`, the link constants and `DEMO` at module level.

5. **Journey.** The main product section reads `lists: [{ source: journey.primary }]` and links to `primaryHref(journey.primary)`. Each category row reads its place from `journey.rows[n]`. The look's defaults go in `journey: { primary, rows }`; `rows` has one place per category row (an empty list if the look has none). With `categoryRows(lib, …)` (places 1 to N in order), keep the call for the default and declare `rows: [1, 2, 3, 4]`; an edition can then only reorder if you build the rows from `journey.rows` yourself.

6. **Replace `libraryTemplate({...})` with `editionTemplate({...})`**: the same fields, minus `header`, `footer`, `pages`, plus `lib`, `look`, `slots`, `optional`, `journey`, `defaultContent` (and `dark: true` if the page is dark). `productPage` and `productStage` stay as fields.

7. **Declare the slots.** `slots` lists every slot the look reads; `optional` lists slots it uses only when present (read those with a check, as `fashion-luxe` does for `photos.hero.video`). A slot is a path: a leaf (`hero.title`, `trust.2`, `photos.look.dots.0`) or a whole group (`hero`, `about`). `store` and `photos.tiles` are always there and are never declared. The look is run behind a guard: reading a slot that is not declared throws when the module loads, so the list cannot go stale.

8. **Run the guard and the template tests.**

   ```
   npx vitest run src/templates
   npx tsc --noEmit
   ```

   When the guard fails it names the first difference as a JSON path. Fix the look, never the fixture.

### Slot names

The same names in every look. A look uses the ones that fit its sections.

| Slot | Meaning |
|---|---|
| `store.name`, `store.description` | The demo store (always present) |
| `announcement.0..2` | Announcement bar or ticker lines |
| `labels.about`, `labels.search` | The header's about link when it names the trade; the search placeholder |
| `nav.N` (`label`, `href`) | Header links a trade names |
| `hero.alt`, `.eyebrow`, `.title`, `.line`, `.cta` | The hero. A search hero's placeholder is `hero.line` |
| `categories.title` | The categories section title |
| `products.primary.title`, `.line` (`.eyebrow`, `.cta`, `.alt` optional) | The main product section (grid, rows or spotlight) |
| `story.alt`, `.eyebrow`, `.title`, `.text`, `.cta` | The story block on the home page |
| `rows.N.title`, `.line` | Titles of product rows that are not category rows |
| `look.alt`, `.eyebrow`, `.title`, `.text` | Shop the look |
| `trust.0..3` (`title`, `line`) | Promises |
| `help.title`, `.line`, `.points.N` | A help or service block |
| `finder.title`, `.line`, `.options.N` (`label`, `href`) | A finder |
| `reviews.title`, `.items.N` (`quote`, `name`) | Buyer quotes |
| `newsletter.title`, `.line` (`.eyebrow`, `.note` optional) | Newsletter |
| `footer.line` | The footer's line about the store |
| `about.line`, `.alt`, `.eyebrow`, `.title`, `.text`, `.more`, `.cta` | The about page |
| `contact.title`, `.line`, `.heading` | The contact page |
| `faq.line`, `.question`, `.answer` | The FAQ page |
| `photos.hero.wide`, `.tall`, `.video` | Hero photo 16:9, 4:5 for phones, optional background video (its poster is `wide`) |
| `photos.tiles.N` | Category tiles 3:4 (they are the categories' images; always present) |
| `photos.banner` | 21:9 |
| `photos.story` | 4:5 |
| `photos.about` | A third photo block, optional in a pack: fall back to `photos.story` |
| `photos.look.src`, `.dots.N` (`x`, `y`) | The shop-the-look flat lay and its dots |
| `custom.<key>`, `photos.custom.<key>` | Copy or a photo of a section no group above fits |

### Custom slots

For a section no named group fits (comparison table, stats band, installments, branches, marquee phrases, price menu, a second banner):

```ts
// defaultContent
custom: { "compare-title": L("…", "…"), "compare-row-1": L("…", "…") },
photos: { custom: { "banner-2": PHOTOS.bento } },
// slots
slots: ["custom.compare-title", "custom.compare-row-1", "photos.custom.banner-2"],
// in look()
c.custom["compare-title"]!
```

- One flat map: every value is one `{ ar, en }` (or one photo URL). A list is numbered keys (`stat-1`, `stat-2`); a label with a link is a key for the label and a fixed catalog link in the look.
- Keys are kebab-case and start with the section's job (`compare-`, `stats-`, `branches-`), so two looks that show the same kind of section can share keys and a pack writes them once. Before inventing a key, search the other converted looks for one that means the same thing.
- Declare each key as its own slot (`custom.<key>`), never the whole `custom` group. The guard and the pack check treat it like any other slot.
- Say in a comment beside the key what the pack writer must supply (length, what it sits next to).

Map each photo block of the look to the slot with the nearest ratio and say which in a comment. `fashion-luxe`: two-tone band = `banner`, about page = `story`.

### Pitfalls

- **Do not edit `types.ts`, `apply.ts` or `validate.ts`.** They are shared by every conversion running in parallel. A section with no named group uses custom slots (above); if you think a named group is missing, say so in your report.
- **Category names typed by hand** (a header link "Chargers" to `/products?search=…`): use `nav`, never a constant.
- **`lib` corners.** `editionTemplate` passes the look's `lib` to the product page. Every pilot look has `corners` equal to `radius`, so nothing changes; the guard will tell you if yours differs.
- **Optional sections.** If the look drops a section when a slot is absent, check the home still has a break between two product sections.
- **`labels.about` and friends are leaves of an optional group in a pack.** Declare the leaf (`labels.about`), not the group.
- **Demo order matters** where a section shows "the three newest" (the look dots): say so in a comment beside the slot, pack writers need it.
- **Do not edit** `niches.ts`, `match.ts`, `index.ts` or their tests here. Your change is your look's file and its fixture.

## 2. Write a pack

One file per niche: `packs/<industry>/<niche>.ts` exporting `const <NICHE>: Edition`. Register it in `EDITIONS` in `index.ts`. `looks` lists only looks the pack ships on: each must be edition-ready, and `editions.test.ts` validates the pack on every one.

```ts
export const DRESSES: Edition = {
  niche: "dresses",                       // an id from niches.ts
  looks: ["fashion-luxe", "vella"],       // best first
  priceBand: { min: 400, max: 9000 },     // EGP
  productStage: { ratio: "4:5", fit: "contain" },
  demo: demoStore({ name, description, categories: [[id, ar, en, TILES[0]], …], products: [...] }),
  photos: { hero: { wide, tall }, tiles: TILES, banner, story },
  copy: { announcement: [3 lines], hero, categories, products, story, trust: [4 promises], newsletter, about, contact, faq },
};
```

Rules the validator enforces (`validateEdition`):

- 4 to 8 categories, 12 to 24 products, every product in one of the categories, at least 3 products per category, prices inside `priceBand`.
- Every string in Arabic and English, neither empty, Arabic on the Arabic side only. Hero title at most 6 words in each language. No offer or discount words. An email address, a phone number or a social handle is the same string on both sides and needs no Arabic (`L("shop@store.eg", "shop@store.eg")`; direction marks aside).
- Exactly 3 announcement lines and 4 promises (a look shows the first ones it has room for).
- Photos: https, from `images.pexels.com` or `EDITION_MEDIA_HOST`; no photo twice in the pack (the same Pexels id at two widths counts as one) or in another pack. `photos.tiles` has one photo per category, in order; pass the same URL as the category's image in `demoStore`, or leave the image null.
- At most two `extras`, each a library design that is not a promotion; an extra's own links and copy are patched strictly.
- On each look: the pack holds every slot the look declares (the error names them), every page builds, every link goes to a page of the look or a catalog route, and the catalog fills every list the look shows (`journey.primary: "featured"` needs enough featured products). A category row follows the row rule (§3): each category it shows needs at least one full row.

The validator still accepts `images.pexels.com` (for photos already in live templates), but new photos come only from `docs/systems/editions-photos.md` and are uploaded to `EDITION_MEDIA_HOST` (owner, 2026-11-12). Copy rules (register, no promised services, no body or intimate wording, no transliteration): the `template-copywriter` skill.

Also, not checked by code: one ratio per photo slot, white-background packshots, no people or logos, and product order where a look shows the newest products (`fashion-luxe`: the first three products are the look photo's dots).

`productPage.copy` replaces the look's reviews and related titles; set it when the look's own wording does not fit the trade. `journey` changes what the main grid shows and which categories the rows show. `photos.dark` replaces single photos on looks declared `dark` (custom photos key by key). `copy.custom` and `photos.custom` hold the custom keys the pack's looks declare; a missing one is named by the validator. `variants` is for the product page preview and is not drawn yet.

`applyEdition` returns the look's key and version with `edition: "<niche>"`, the pack's `demo` and a new `config()`. A copy, link or list that a section does not hold throws when `config()` runs, as for any library template.

## 3. The row rule, and what is optional in a look

### Category rows

A look built **with an edition** limits every product list that shows one category by its place (a category row or carousel: `source: "category"` with `categoryIndex`) to what that category of the pack holds, in full rows of the list's desktop columns, and never more than the look's own limit. `applyEdition` does it for every look (`categoryListFit` in `apply.ts`): on the built tree and in the section's stored patch. The look's own build keeps its limits. Lists that are not bound to a category (best sellers, newest, featured, related) keep their limit, and the catalog must fill them.

All three looks with category rows show four across:

| Look | Its own rows | A pack of 16 (4 × 4) | A pack of 12 (4 × 3) |
|---|---|---|---|
| `fashion-luxe` | 2 rows of 4 | 4 and 4 | fails: 3 is less than one row of 4 |
| `vella` | 4, 8, 4, 4 | 4, 4, 4, 4 | fails |
| `jewelry-luxe` | four rows of 8 | 4, 4, 4, 4 | fails |

A category of 8 or more fills a row that asks for 8; one of 5 to 7 shows 4. A category with less than one full row still builds (the row shows what it has, so the gallery is not empty) and `validateEdition` names it: `category demo-x has 3 products, and its row (vella-category-row-1) shows 4 across: it needs at least 4 for one full row`. The minimum of 3 products per category is unchanged: it is enough only on a look without category rows.

### Reviews

No look requires `reviews`: a pack must not invent buyer quotes. Without them the section is not built, with everything that belongs to it (photos, the store's reply, cities, "verified buyer").

| Look | Section | Built when the pack has | Without it |
|---|---|---|---|
| `karat` | home, `testimonials-photos` | `reviews` (4 items) and `photos.custom.reviews-1..4` | the shelf is followed by the Instagram bento |
| `zay` | home, `testimonials-chat` | `reviews` (3 items) and `custom.reviews-reply` | the home ends on the best-seller carousel |
| `streetwear` | about page, `testimonials-classic` | `reviews` (3 items) | the page is its header and the story |
| `volt` | home, `testimonials-chat` | `reviews` (3 items) and `custom.reviews-reply` | as before |
| `kabl` | home | `reviews` (3 items) | as before |

In none of them does dropping the section leave two product sections touching. `fashion-luxe`, `vella`, `jewelry-luxe`, `saat` (v4), `zaki` and `arena` have no reviews section.

### Labels a pack may replace

Optional custom slots. Without the key the look shows its own wording (the default), which names its own trade or addresses women:

| Look | Slot | Where | Default |
|---|---|---|---|
| `fashion-luxe`, `fashion-bold` | `labels.shopAll` (kit) | the link to the whole catalog, header and footer | "كل القطع / Shop all" (footer: "All pieces") |
| `fashion-luxe` | `custom.products-noun` | the noun after a category tile's product count | "قطع / pieces" |
| `jewelry-luxe` | `custom.shop-all` | the link to the whole catalog: header, footer, the spotlight's "view all" | "كل القطع / Shop all" |
| `vella` | `custom.categories-cta` | the small link under each category photo | "تسوّقي الآن / Shop now" |
| `vella` | `custom.footer-offers` | the label of the footer's "العروض / Offers" link (it goes to the whole catalog) | the library's "العروض / Offers" |
| `karat` | `custom.reviews-photo-alt` | the alt of each review photo | "المنتج اللي اشترته / The product she bought" |
| `karat` | `custom.reviews-verified` | the line under each reviewer's name | "اشترت من المتجر / Verified buyer" |

A pack on `vella` should set `custom.footer-offers` (for example "كل المنتجات / All products"): an edition shows no offers, and the validator does not catch that label.

## 4. Industry-wide packs (F-139)

Owner, 2026-12-08: a seller of one niche may see and install **any** edition-ready look of their industry with their niche's pack, never another niche's content (a T-shirts seller sees `fashion-luxe`, the dresses look, with the T-shirts catalog, photos and copy).

- **The rule** (`isIndustryLook` in `index.ts`). A pack is shown on a look outside its `looks` when the look serves a niche of the same industry (`NICHE_TEMPLATES` row → `getNiche(...).industry`, `industry.ts`), the pack as that look shows it (`editionForLook`, plus the derivations below) holds every slot the look declares (`packGaps`), and the look builds with it with no dead link and every list filled (`fill.ts`, the same on-look checks as `validateEdition`). The answer is cached per pack and look, so a gallery builds each pair once per server.
- **`looks` keeps its meaning**: the pack's approved, best looks. They come first everywhere (`looksOfPack`, `editionsForNiche`, `editionsForLook`, `editionOptions`, `nicheFirst`); industry looks follow in catalog order. `applyEdition` accepts both and still refuses a look of another industry.
- **Derivations** (`withDerivedSlots`), only on an industry look, only for a slot the look declares and the pack lacks, never over pack content and never in a look's own build:

  | Slot | From | Why it is safe |
  |---|---|---|
  | `nav.N` | the pack's categories in order: the name, linked as `/products?search=<Arabic name>` (the packs' `search()` links); a category the pack's own `nav` already names is skipped | the pack's own data |
  | `labels.search` | "ابحث في المتجر / Search the store" | `streetwear`'s own placeholder, names no trade |
  | `labels.about` | "حكايتنا / Our story" | used by three packs and `jewelry-warm` |
  | `custom.shop-all` | "كل المنتجات / All products" | a link to the whole catalog (§3's advice for `vella`) |
  | `custom.best-label` | "الأكثر طلبًا / Most ordered" | the best-sellers link label of four looks |
  | `products.primary.eyebrow` | what the main section shows on that look: "الأكثر طلبًا", "وصل حديثًا / New in" or "مختاراتنا / Our picks" | a generic shop label (`mafrash`, `rokn`) |
  | `footer.line` | the pack's store description | the pack's own copy |
  | `custom.store-short` | the pack's store name | the pack's own copy |
  | `photos.about` | the pack's story photo | the about page's documented fallback |

  Nothing else is derived: a look photo, a finder, a banner, hero stickers, contact details or any other custom section stay missing, and the pair is not offered until the pack writes them.
- **The content work**: `crossLookGaps()` lists every same-industry pair that is not offered, with its missing slots grouped (`custom.hero-sticker-2`, `photos.look`, `finder`) or, when nothing is missing, what the built look lacks. Writing a look's slots into a pack (`copy.custom`, `photos.custom`, `look`, `finder`) is enough for the pair to appear; it does not need to be added to `looks`.
- **Tests**: `industry.test.ts` validates every offered pair with `validateEdition` (the guarantee), checks the derivations never write over pack content, and checks every gallery function agrees.

## 5. Niche content kit (F-139e)

Spec: [`docs/superpowers/specs/2026-12-09-niche-content-kit.md`](../../../../../docs/superpowers/specs/2026-12-09-niche-content-kit.md). One set of named slots every pack fills once, so a pack works on every look of its industry and on every new look.

- **`kit.ts`**: `KIT_SLOTS` (every kit slot, numbered places expanded: `KIT_COUNTS`) and `isKitSlot(path)` (a kit slot, a part of one such as `trust.0.title`, or a group made only of kit slots such as `hero`, `faq.items`).
- **New kit groups** (optional in the types until every pack fills them): `hero.badges.0..2`, `hero.cta2`, `hero.note`, `slides.0..1`, `banner`, `features` (+ `items.0..3`), `lookbook`, `faq.items.0..4`, `contact.phone|email|address|hours`, `newsletter.interests.0..3`, `categories.eyebrow|line`, `promises`, `labels.shopAll|best`, `storeShort` (top level, since `store` is the demo store's own), photos `slides`, `features`, `lookbook`.
- **The rule**: a look may require only kit slots; a trade-specific section reads optional slots. `kit.test.ts` checks every edition-ready look, except those in `kit-pending.ts` (`KIT_PENDING_LOOKS`, each with the non-kit slots it still requires). That list only shrinks: the test fails when a listed look conforms or its list is stale. Never add a look to it.
- **Kit derivations** (`withKitDerivations` in `industry.ts`, `KIT_DERIVED_SLOTS`): only for a kit slot the look declares in `slots` and the pack lacks, never over pack content, never in a look's own build, and (unlike §4's) on approved looks too.

  | Slot | From |
  |---|---|
  | `photos.slides.0..1` | the pack's `story`, then `banner` photo |
  | `photos.features.0..3` | the pack's tiles in order |
  | `photos.lookbook.0..4` | the pack's tiles in order, then `story` |
  | `labels.shopAll`, `labels.best` | the pack's `custom.shop-all`, `custom.best-label` (or `custom.shelf-best-label`), else `NEUTRAL_LABELS` |
  | `storeShort` | the pack's `custom.store-short`, else its store name |

  The other way round, for looks not converted yet: `custom.shop-all`, `custom.best-label` and `custom.store-short` on an industry look come from the pack's `labels.shopAll`, `labels.best` and `storeShort` when it has them.
- **The validator** checks the kit copy like any copy (both languages, Arabic on the Arabic side only, no offer words), plus `kitCopyProblems`: at most 3 badges of at most 3 words, at most 5 FAQ items with a question and an answer, exactly 4 features, 2 slides and 4 newsletter interests when present. `kitCoverage(pack)` lists the kit slots a pack still has to write (after the derivations).

## 6. Liquid themes (`defineTheme`)

A Liquid theme (`kit/theme.ts`, guide in `../kit/README.md` "Writing a theme") is edition-ready like a tree look: `defineTheme` registers it with `registerEditionLook` (`apply.ts`), the same entry `editionTemplate` uses, so `applyEdition`, `packGaps`, `lookSlots`, `editionsForLook`, `editionReadyLooks` and the industry offers treat both kinds alike. Its `bind` map writes slot values into its sections' settings instead of a `look()` function reading them; its required slots are kit slots only, so `kit.test.ts` holds for it too. `editions.test.ts` validates every registered pack on the fixture theme (`kit/__fixtures__/theme.fixture.ts`).
