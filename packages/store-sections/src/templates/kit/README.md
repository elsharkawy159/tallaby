# Liquid kit

Shared Liquid sections for niche themes (spec: `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`).

## Folder structure

```
templates/kit/
  compose.ts      KitSection, composeSection, kitSections (settings and blocks)
  theme.ts        ThemeSpec, defineTheme, themeLib: a Liquid theme as a template and an edition-ready look
  bind.ts         Bind, optional, firstOf and the kit's default binds (heroBinds, storyBinds, ...)
  styles/base.ts  BASE_CSS (reset, type scale, buttons, container)
  sections/       one file per kit section (header, footer, hero-split, hero-full,
                  hero-editorial, hero-slideshow, hero-mosaic, collection-grid (also the rail), collection-list, products-grid
                  (also the rail), products-feature, products-showcase, story, promises, steps, newsletter, about-page, contact-page, faq-page)
  snippets/       shared markup and CSS strings that sections splice in
                  (chrome, icons, i18n, hero-parts, slides-parts, collection-parts, product-card, product-parts)
  library/        the Liquid section library of the website editor's Add panel (see "Library")
  __fixtures__/   theme.fixture.ts: a small complete theme for tests (never registered)
  index.ts        public API
```

## The rule

A kit section takes **everything** through its schema settings. A template
changes a section with settings and tokens (`--sf-*`), never by forking it.
If a template needs something a section can't do, add a setting to the kit
section, with a test.

## Library

Every website section is a Liquid kit section (`templates/kit`, library entries in `templates/kit/library`);
element trees stay only to render and edit sections stores already have and templates not yet converted
(F-143l). Never add a new `defineDesign` (`CLAUDE.md` rule 17; ROADMAP F-146, spec
`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md`).

```
library/
  types.ts         LibraryEntry (id, category, name, kit, make, settings?, blocks?, keywords), LiquidLibraryCard
  source.ts        kitSourceHash (FNV-1a 32-bit, 8 hex), codeFileHash, liquidSourceTag, parseLiquidSource
  index.ts         LIQUID_LIBRARY, getLibraryEntry, libraryCards, libraryEntryInstance
  entries/seed.ts  the kit's existing body sections, one entry per build-time variant
  library.test.ts  the guards, and EXPECTED_ENTRIES (the pinned ids)
```

Import it as `@workspace/store-sections/liquid-library`.

- **Kit section and entry.** A kit section is the code; a library entry is a preset of it (Shopify's
  "section + presets"): the settings and blocks that make one look. Entries with the same `kit` must compose
  to the same file (a test checks it), so switching between them is a settings change. Categories are the
  library's (`LibraryCategoryId`); header, footer and the about, contact and FAQ pages are not entries.
- **Seed.** `entries/seed.ts` lists the existing kit sections. A build-time option (`story({ mediaSide })`,
  `collectionGrid({ columns, label })`) is one
  `kit` id per option (`story-media-start`, `collection-grid-4`) until its category's task (F-146f) makes the
  option a runtime `select`, moves the entries to `entries/<category>.ts` and retires those `kit` ids. Seed
  presets set links only (`/products`); copy is the kit's own defaults.
- **Photos.** No seed preset has a photo: every kit section draws well without one. A preset setting or block
  setting may hold a photo slot (`stock:photo:0`, `designs/photo-slots.ts`); `libraryEntryInstance` resolves
  it for the store's industry. The category tasks add slots where a look needs a photo.
- **Insert.** `libraryEntryInstance(entry, { id, defaultLocale, industry })` returns one `custom-section` with a
  full copy of the composed file (stores keep their own copies; a kit fix reaches new inserts only), the
  preset's settings and blocks, and `source: "liquid:<entry id>@<hash>"`. `libraryRef` is never used (it is
  template-only). Kit text settings hold both languages, so nothing is swapped for an English store.
- **The hash.** It is `codeFileHash` of the code element as stored: `joinSectionFile` of its `source`, `css`
  and normalized `schema`. That is not byte-for-byte `composeSection`'s output (the stored schema orders its
  keys differently), but re-joining a stored section is stable, so the editor recomputes it from the draft and
  offers "Switch look" only while it still matches (a seller who edited the code loses the switch, never their
  settings). `SectionInstance.source` accepts both `<design>@<version>` and this form (`config/schema.ts`).
- **Cards.** `libraryCards()` is what the browser gets: id, category, name, kit, preset settings and a
  thumbnail path (`/liquid-library/<id>.webp` in the dashboard's `public/`), never code. The category tasks
  shoot the pictures; until a file exists the Add panel draws the card's category icon and name instead.
- **Card pictures.** `packages/store-sections/scripts/liquid-library-shots.mjs` shoots each entry alone at
  1440 and 390 px (Arabic; `--locales ar,en` adds English shots for reviews) and writes
  `apps/dashboard/public/liquid-library/<id>.webp` (the card) and `<id>.mobile.webp`. It needs the
  storefront app running (`pnpm --filter ecommerce dev`): it draws the entry at
  `/dev-library/section/<entry id>` with Tallaby Classic's demo store. Run it from the repo root:
  `PLAYWRIGHT_DIR=<installed playwright-core> node packages/store-sections/scripts/liquid-library-shots.mjs
  [--ids a,b] [--base http://localhost:3000]` (default: every entry; `--list` prints them). Re-shoot an
  entry whenever its look changes, in the same change.
- **In the editor** (F-146b). With the `liquid_library` platform switch on (it needs `code_sections` and
  `code_blocks`), Add › Sections lists these cards only, for every store. A click or a drop asks the server
  action `buildLibrarySection` (dashboard, `editor/server/liquid-library.server.ts`) to build the entry in the
  store's language and industry, binds the store's newsletter form when it has one, and inserts it like a
  code section; the canvas draws it from the server.
- **Keywords** come from the editor agent's `KIT_CATALOG` (`agent/kit-catalog.ts`) for now, so search and
  the AI read the same words.
- **Guards** (`library.test.ts`): ids unique and pinned; every entry composes within 64 KB / 32 KB CSS with a
  valid schema whose ids cover the preset; labels and text defaults in Arabic and English; the source tag;
  renders on an empty and a full store in both languages with no `<script>`, empty heading or empty `src`.

## Section style (background, space, width)

`composeSection` adds three settings under a "Section style" header to every body section
(`section-style.ts`): `section_tone` (`default` | `alt` | `dark`), `section_space` (`default` | `none` |
`small` | `medium` | `large`) and `section_width` (`default` | `boxed` | `full`). At their defaults the
section draws byte for byte what it drew before; otherwise its markup is wrapped in `<div class="sx …">`
whose scoped CSS re-points the `--sf-*` tokens (dark: ink background, paper text, a light brand tint) and
sets the content container's padding and width. Space and width act on `.wrap`; a section whose
container is elsewhere sets `style` on its `KitSection` (`collection-grid`, `products-showcase`,
`text-marquee`), heroes take the background only, and the header, footer and popups set `style: false`.
Tallaby Classic composes with `kitSections(key, { sectionStyle: false })` to keep its captured v11 build.
Never add a section-level setting with these ids. `section-style.test.ts` guards it.

## Section motion (F-148a)

`composeSection` adds a "Motion" group after Section style (`section-motion.ts`): `motion_entrance` (`none` |
`rise` | `fade` | `blur` | `scale` | `reveal` | `words`) and, on a section that declares it, `motion_scroll`
(`none` | `parallax` | `zoom` | `fade-exit`). Both default to `none`, and at `none` the section draws byte for byte
what it drew before (owner, 2026-12-16: motion levels are for new themes only). Otherwise the markup is wrapped (inside
the Section style wrapper) in `<div data-tl-motion="2" class="mo">` (`display: contents`) and its marks print the
platform's `data-reveal` / `data-sf-*` attributes; the runtime and `MOTION_CSS` do the rest, no JS of ours.

- **Marks** (`snippets/motion-parts.ts`) are build-time placeholders a section writes in its markup: `MO.head`,
  `MO.text`, `MO.media`, `MO.item` inside an opening tag (`<h2 class="x"${MO.head}>`), `moWords("s.heading")` as a
  heading's text (one `<span data-w>` per word, split on spaces, never letters; more than 24 words show whole),
  `MO.frame` on a photo box and `MO.scroll` on the `<img>` directly inside it (parallax, zoom), `MO.track` on the
  section's tag and `MO.copy` on its copy (fade-exit). `ENTRANCE_REVEALS` maps an entrance to each role's reveal.
- **Which settings.** Entrance only when the markup marks a part that can reveal (`words` only with a `moWords`
  heading); `motion_scroll` only with `KitSection.motion.scroll` and the matching marks. Declare `zoom` only on a
  full-bleed photo section. Header, footer and popups set `motion: false`; the marquee and strip sections have no
  marks (they already move).
- **Load-time keyframes.** A kit section's own on-load rise (`hr-rise`, `cg-rise`/`cl-rise`, `nl-rise`) is turned off
  inside `.mo` with a `moCss(...)` rule, so the reveals take over and the copy is on screen at first paint.
- **Without motion** (`kitSections(key, { sectionStyle: false })`, Tallaby Classic, or `{ sectionMotion: false }`)
  every mark and motion-only rule is removed, so the composed file is the one it was before F-148a.
- **Theme levels.** `ThemeSpec.motionLevel` (`calm` | `refined` | `cinematic`, `MOTION_LEVEL_RULES`) writes both
  settings on every kit body section of the theme's pages (not the chrome, not library designs) unless `home.ts` set
  one. No registered theme sets it yet. `section-motion.test.ts` guards all of this.

## Sharing is build-time only

The renderer blocks `include`, `render`, `section` and `sections`, and caps a
section file at 64 KB (`code/liquid.server.ts`). So a kit section is a
TypeScript object `{ markup, css, schema }`; `composeSection` joins it into
one file (markup, `{% stylesheet %}`, `{% schema %}`) and throws on a blocked
tag, a schema error, a file over 64 KB, or a stylesheet over 32 KB
(`MAX_CODE_CSS_BYTES` in `code/code-node.ts`). Shared CSS and markup are shared
by string composition (`BASE_CSS`, `snippets/`), not by Liquid tags.

The base styles are kept as `styles/base.ts` (a TS string), not `base.css` as the spec
says, because TS strings stay (see the spike below).

## Writing a theme (`defineTheme`)

A theme is **tokens + a home composition + content + binds**. `defineTheme(spec)` (`theme.ts`) returns a
`TemplateDefinition` whose config is Liquid (`isLiquidConfig` is true): the kit header and footer (placed with
`placeChrome`), the home and content pages from kit sections (placed with `placeLiquid`), library designs
between them, and the product page as a library tree (`libraryTemplate`, see "Product page" below). It also
registers the theme as an **edition-ready look**, so niche packs apply to it through the same path as the tree
looks: `applyEdition`, `packGaps`, `lookSlots`, `editionsForLook`, `editionReadyLooks` and the industry offers
(F-139) need nothing else.

### Folder

```
templates/<key>/
  index.ts       export const <KEY> = defineTheme({ ...THEME, key, version, name, ..., home: HOME, pages: PAGES, demo, content: CONTENT, bind: BIND })
  theme.ts       tokens: palette, colors, fonts, radius, containerMaxWidth, productStage, motion, productPage, card
  home.ts        HOME (ordered sections and their non-copy settings), PAGES, BIND
  sections/      bespoke sections only (0-3), same shape as a kit section (`KitSection`)
  demo.ts        the demo store (demoStore(...)) and CONTENT: the theme's own copy and photos, in kit slots
  <key>.test.ts  testLiquidTemplate(<KEY>) + the theme's own checks
```

Copy never lives in `home.ts`. It lives in `CONTENT` (a `LookDefaults`, the same shape a niche pack's copy has,
so the `template-copywriter` rules and the pack checks read it the same way), and reaches a section only through
a bind. `home.ts` holds structure and the settings that are true for every store: links, toggles, variants,
list sources, the `form` kind.

### How binds work

`bind` maps a section setting to a kit slot (`editions/kit.ts`):

| Key | Means |
|---|---|
| `"hero.heading": "hero.title"` | setting `heading` of the section placed as `kitSections(key)("hero", ...)` |
| `"faq.question.2.answer": optional("faq.items.2.answer")` | setting `answer` of the 3rd `question` block |
| `"feature.image": "photos.tiles.0"` | a photo slot into an `image_picker` setting |
| `"about.image": firstOf("photos.about", "photos.story")` | the first slot the content has; the last is the one required |

- **One path.** The theme's own build is its `content` written through the binds, exactly as a pack's is, so the
  two never drift. `store` and `photos.tiles` come from `demo`, as for tree looks.
- **Required and optional.** A plain slot is required: the theme's `lookSlots`, checked by `packGaps` and by
  `applyEdition` with the same message `missingSlots` gives (`edition "x" lacks slot "hero.title" for look "<key>"`).
  A required slot must be a kit slot. `optional(slot)` is not required; when the content lacks it, a text
  setting is emptied (the part hides), a photo or link setting is removed, and a block with none of its slots
  is dropped. Use it for numbered places a pack may not fill (FAQ items, nav links) and for the footer line.
- **Blocks.** Binding any setting of a block type makes the binds the only source of that type's blocks; their
  ids are `<type>-<n>` (`kitBlockId`), so builds are stable.
- **Defaults to compose, not rewrite.** `heroBinds(id, { tall })`, `collectionBinds`, `productsBinds`,
  `storyBinds`, `bannerBinds` (a `story` used as a banner), `promisesBinds`, `stepsBinds` (the routine, `features`), `newsletterBinds`, `headerBinds`
  (announcement), `navBinds` (header link blocks from `nav`, optional), `footerBinds`, `aboutBinds`,
  `contactBinds` (heading and line only: the address and hours are the seller's facts, never a pack's),
  `faqBinds`. Spread the ones you place and override single keys after the spread.

`defineTheme` checks the whole map when the module loads and throws a message naming the bind:

- `bind "hero.titel": section "hero" has no setting "titel"`; `no Liquid section "banner" (it has ...)`;
  `section "faq" has no block "answer"`;
- a photo slot into a non-`image_picker` setting, copy into a photo or link setting, a link (`*.href`) into a
  non-`url` setting;
- a required slot outside the kit;
- `its default content lacks slot "..."`;
- copy or a photo written in `home.ts`: on a bound setting (`write its copy in content, not in home.ts`), or on
  an unbound one (`it would show with every niche pack`). A setting the theme writes whose words name no trade
  (a menu label) goes in `neutral: ["header.categories_label"]`;
- copy or a photo patched into a library design (see "What else a theme must know");
- a section not placed with `kitSections(<key>)`, two Liquid sections with one id, a theme defined twice.

### A minimal theme

```ts
// templates/sand/index.ts
const section = kitSections("sand");
export const SAND = defineTheme({
  key: "sand", version: 1, name: L("رمل", "Sand"), description: L("...", "..."),
  category: "fashion", style: ["minimal"], sortOrder: 2100, changelog: "Sand v1.",
  palette: ["#1f2a37", "#fbf8f3"], colors: { primary: "#1f2a37", foreground: "#1f2a37", background: "#fbf8f3", secondary: "#efe7da", muted: "#4a5563", accent: "#c9a46c", border: "#d9d0c3" },
  fonts: { heading: "Reem Kufi", body: "Noto Sans Arabic" }, radius: 4,
  header: section("header", headerSection("bar"), { show_wishlist: true }),
  footer: footerSection("columns"),
  home: [
    section("hero", heroSplit(), { link: "/products" }),
    section("collections", collectionGrid(), { link: "/products" }),
    section("products", productsGrid(), { link: "/products?sort=newest" }),
    themeLib("sand", 4)("products-category-carousel", { nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
    section("story", story(), { link: "/about" }),
    themeLib("sand", 4)("products-grid"),
    section("promises", promises()),
    section("newsletter", newsletter(), { form: "newsletter" }),
  ],
  pages: [
    { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
    { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), themeLib("sand", 4)("contact-form", { form: "contact" })] },
    { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
  ],
  demo: DEMO,          // demoStore({ name, description, categories (with their photos), products })
  content: CONTENT,    // LookDefaults: hero, categories, products.primary, story, trust, promises, newsletter, about, contact, faq, footer, photos
  bind: {
    ...headerBinds(), ...heroBinds(), ...collectionBinds(), ...productsBinds(), ...storyBinds(),
    ...promisesBinds(), ...newsletterBinds(), ...footerBinds(), ...aboutBinds(), ...contactBinds(), ...faqBinds(),
  },
});
```

`kit/__fixtures__/theme.fixture.ts` is the same theme with a banner and nav links, and passes
`testLiquidTemplate(theme, { released: false })`; copy it to start. The first released theme is `templates/fashion-luxe/`
(Hareer, the dresses niche): the folder above in full, with optional binds for the slots a pack may lack. The second is
`templates/pure/` (Pure, skincare): another header, footer, hero, category list and card (`bar`, `columns`, `split`, the rail,
`shelf`), the promises before the products and the numbered `steps` routine; its test reuses `kit/home.test-lib.ts`
(the products a section shows, a section's title), the shared "the home does not repeat itself" helpers. The third is
`templates/loaf/` (Loaf, bakery): the remaining header, footer and hero (`minimal`, `line`, `full`), category tiles with the
name on the photo (`collectionGrid({ label: "on" })`), `framed` cards on the product stage, and a how-to-order `steps` band
whose four generic steps it writes itself (`neutral`), since a pack's `features` list what it offers, not a sequence.

A theme's Arabic name is checked as a plain substring of every kit section's code (`testLiquidTemplate`), so no kit
schema label may contain a word that is a theme's name: the editorial hero's «هيرو تحريري» held «حرير» (Hareer) and is
now «هيرو بعنوان كبير».

### What else a theme must know

- **Library designs between kit sections** keep their generic library copy. `defineTheme` refuses a patch that
  writes copy or a photo into one (`text`, `photo`, `person`, a string `nodes.<label>.props` value:
  `library design "products-grid": its text patch "وصل حديثًا" is copy that would show with every niche pack`),
  unless the target is in `neutral`: `"<design>.text.<Arabic key>"`, `"<design>.photo.<n>"`,
  `"<design>.nodes.<label>.<prop>"` (the design by its id after the key). List only generic shop labels
  ("All products"). Links, lists, styles and toggles are layout and free. A pack's catalogue fits their category
  rows (`fitCategoryLists`); three across is safe, since a pack category holds at least three products. Known gap (plan task 9):
  the `products-category-carousel` row sizes its cards for 4 on a computer and 3 on a tablet whatever `style.columns`
  says (`RAIL_CLASS`, `elements/render.tsx`), so a category of three leaves the 4th place empty on a computer.
- **`themeLib(key, radius)`** is the default `lib`: library designs with the theme's corners, and a product page
  whose buy box makes no generic delivery or call-back promise.
- **The journey** sets what the section placed as `products` shows: its `items` source (limit kept) and its
  `link` (`primaryHref`: `newest` -> `/products?sort=newest`, `best-sellers` -> `/products?sort=popularity`,
  `featured` -> `/products`). The theme's own default is `primary` (default `newest`); a pack's `journey.primary`
  wins, else what the pack's own approved look shows (its heading was written for it: skincare's "Best sellers"
  shows best sellers), else the theme's. Other product sections keep their `items`. A pack's **extras** go after the section placed as `products` and before the one placed as
  `newsletter`; its **product stage**, **product page copy** and **card style** apply as on a tree look; its
  `photos.dark` applies when the theme sets `dark: true`.
- **Links a pack sends through a bind** (`navBinds`) are checked like tree links: `validateEdition` reports one
  that goes to no page or catalogue route (`editions/fill.ts` `deadLinks` reads code `url` settings).
- **Bespoke sections** in `<key>/sections/` follow the kit's rule (everything through settings) and are bound
  like kit sections. Copy written into their markup is not bindable: keep it to words true for every niche.

## AI builder and Liquid themes

### What the builder writes today (findings, 2026-12-13)

The two builder flows pick a template, install it, then write into its drafts:

| Step | Where | Tree template | Liquid section |
|---|---|---|---|
| Template list | v1 `withShortlist` (`ai-builder/builder-chat.server.ts`); v2 `scoreTemplates` (`store-editor/.../template-shortlist.lib.ts`) | offered | was never offered (`!isLiquidTemplate`) |
| Store name, description, logo, contact | `applySettings` (store row) | header/footer read the store | `shop.name`, `shop.logo`, `shop.*` read the store |
| Install | `applyTemplate` → `applyStoreTemplate` with `editionId` (`installTarget`: the niche's pack when it is on the template) → `codeTemplateConfig` (`applyEdition`) → `templateEssentials` → `prepareTemplateForStore` | pack copy and photos in the tree; role `storeName` texts get the store's name | pack copy and photos in the bound settings (`bind`); kept: header, hero, collections, products and the library grids |
| Site copy (model) | `collectCopySlots` / `applyCopyValues` (`builder-copy.lib.ts`) | rewrites text nodes | **nothing**: a `code` node has no text slot |
| v2 stock photos | `assignStockPhotos` (`builder-checks.lib.ts`) | swaps hero/about `image` nodes | nothing (the pack's photos stay) |
| v2 empty sections, leftover text | `hideEmptyDataSections`, `leftoverTemplateText` | tree nodes | nothing needed: kit sections draw nothing with no products or categories |
| v2 brand colours | `brandColors` (design system) | yes | yes (`--sf-*` tokens) |

So the only path that fills a Liquid theme's copy is the niche pack through `applyEdition` and the theme's `bind`
map; no prompt or new content generation is needed. One gap: a pack's copy often names its demo shop
(`dresses`: "دانتيلا: فساتين لكل مناسبة…" in the footer line and About text). On a tree look the site copy step
rewrites it; on a Liquid theme nothing would.

### What changed (plan task 7)

- `builderOffers(template, nicheId)` (`editions/index.ts`): a tree template always; a Liquid template only when it
  takes packs and the niche's pack is on it (`editionOnLook`). The six hand-written Liquid templates take no packs
  and stay out. `builderTemplates()` is the pool before the niche is known (tree templates + edition-ready
  Liquid themes + Tallaby Classic).
- **Tallaby Classic (2026-12-15).** Liquid since v11 (F-143l, hand-built, not `defineTheme`), it takes no packs, but
  the builder offers it exactly as it did the v10 tree: `BUILDER_AS_IS_TEMPLATES` (`editions/index.ts`, Classic
  only) lists the Liquid templates installed as is, with their own content, and `builderNeedsPack(template)` (a
  Liquid template not on that list) is what `builderOffers`, `builderTemplates` and the v2 shortlist's `liquid` mark
  read. So Classic is offered with or without a pack, ranked as the any-store default, never marked `liquid` and never
  given an edition (`installTarget` installs it plain, no shop name swap, like seeding: `starter-site.lib.test.ts`).
  A new store's seeding still adds its niche's hero through `classic/niche-content.ts`; the builder install never
  did. The other hand-written Liquid templates are unchanged (out). Never add a template whose copy names one trade.
- v2 shortlist: the default pool is `builderTemplates()`, a Liquid theme that needs a pack is marked `liquid`, and `rank` drops a
  `liquid` entry with no edition when the niche's pack is on another template of the pool (so "show 3 more" too);
  with no pack for the store it falls back to every template (F-143m, below). A Liquid theme with an edition carries
  its `editionId`, which `installTarget` installs.
- v1 shortlist: `builderChoices(CODE_TEMPLATES, state.nicheId)`, the same rule as v2 (F-143m, below): with the
  niche's pack on a template of the pool, `builderOffers` (a Liquid theme only with that pack); with none, every
  template of `builderTemplates()`. A v1 build never sets `nicheId`, so it gets the fallback: Liquid themes install
  with no edition (`installTarget`), with their own demo content and demo shop name (`themeShopName`).
- **The shop name swap.** A pack's copy names its demo shop ("دانتيلا: فساتين لكل مناسبة…"); on a Liquid theme no
  site copy step rewrites it, so the install writes the store's name in its place, but **only in the settings the
  theme binds to a slot that names the shop**, `SHOP_NAME_SLOTS` (`editions/kit.ts`): `footer.line`, `about.text`,
  `storeShort`, `custom.store-short`, `labels.about`, `lookbook.handle`. `shopNameTargets(themeKey)` (`kit/theme.ts`)
  lists those settings from the theme's `bind` map (section instance id, setting, block id; a `firstOf` bind counts
  only when every slot it reads names the shop). `themeShopName(key, editionId)` (`editions/index.ts`) returns
  `{ demo, targets }`: the pack's demo shop name with an edition, else the theme's own, and undefined for every tree
  template, hand-written Liquid template and theme that binds no such slot (unchanged for them).
  `prepareTemplateForStore(config, { shopName })` swaps the name, as a whole word, in those target settings and
  nowhere else (tree texts and every other setting are untouched; idempotent; the input is not changed). The wiring
  is `installStoreDetails(key, editionId, store)` in `packages/lib/src/store-sites/templates.server.ts`
  (`template-install.test.ts`); it also applies to a gallery install of a pack on a Liquid theme.
- **What the pack guard means** (`editions/shop-name.test.ts`). A demo shop name used as an ordinary word anywhere
  else ("فستان سهرة دانتيلا", sportswear's «تمرين» in its hero) is **safe**: it is never swapped. What the guard
  catches is a pack naming its demo shop **as a brand** outside the shop-name slots: on a Liquid install that brand
  would stay in the store (the swap does not reach it). The test names the pack, slot and word. Its `KNOWN` list
  (18 packs, 59 entries when it was written) is informational: those uses are words or brand leaks for the pack
  authors to review; it only shrinks (a test fails while an entry no longer matches) and is never added to.
- **Builder fallback (ROADMAP F-143m, decided 2026-12-15).** v2 shortlist (`rank` in `template-shortlist.lib.ts`):
  when the store niche's pack is on a template of the pool (`editionOnLook`, approved or F-139 industry look), a
  Liquid theme is offered only with that pack, as before. When it is on none (the niche is unknown, has no pack, or
  its pack is on no template of the pool), the list falls back to every template of the pool whatever its kind
  (Liquid themes and remaining trees alike) by the same score, so the industry's own templates lead. A Liquid theme
  offered this way has no `editionId` and installs with its own demo content, exactly like a gallery install with no
  edition (the site copy step writes nothing into it). The rule is read on the pool before the excludes, so "show 3
  more" keeps it. Hand-written Liquid templates stay out (`builderTemplates`), except Tallaby Classic (above). v1 follows the same rule (`builderChoices`).
- Gallery, apply/undo, preview (`/template-preview/<key>?edition=<niche>`), `templatesForIndustry`,
  `relevanceRank`, `editionsForLook`, the card screenshots: none of them excludes Liquid templates; nothing to change.
- `look-guard.test.ts` guards converted **tree** looks only (`guardedLooks`): a Liquid theme was never a tree
  look and needs no fixture (lead's ruling). Never capture one for it.

Tests: `kit/builder.test.ts`, `editions/look-guard.test.ts`, `store-editor/.../template-shortlist.lib.test.ts`,
`ai-builder/builder-chat-shortlist.server.test.ts`.

## Spike: raw `.liquid` / `.css` imports (2026-12-13)

- vitest: `import x from "./a.liquid?raw"` works (checked).
- Next (dashboard, ecommerce): no raw loader or `turbopack.rules` is configured in either `next.config`; not tried.
- AI builder bundle: not tried.

Decision: **TS strings stay.** Switching to real files is a follow-up for the
owner, only if all three bundlers are shown to work.

## Header and footer

`sections/header.ts` (`bar`, `centered`, `minimal`), `sections/footer.ts`
(`columns`, `line`, `brand`) and `placeChrome(config, { header, footer })`.
Shared strings live in `snippets/` (`chrome.ts`, `icons.ts`, `i18n.ts`).

**The mark.** The storefront draws a header or footer around its tree
(`drawChrome` in `config/header.ts`): logo, burger menu, drop-downs, tools,
announcement bar, footer columns. A header that is one `code` element **and**
has `props.codePart === true` (`CODE_PART_PROP`) is drawn alone, and a code
footer gets only the Tallaby credit, plus the tools its source does not draw
itself. `placeChrome` sets the mark; without it the storefront would add a
second logo and menu.

### Spike (2026-12-13): what a code header or footer reaches

| Feature | Reachable from Liquid? | How |
|---|---|---|
| Logo | yes | `shop.logo` (image or null), else `shop.name` |
| Menu links | yes, flat | `menu.links` (store pages, home first); the section's own `link` blocks replace them |
| Burger menu | no platform burger for code | `<details>`/`<summary>` panel, no JS (`input` and `form` are removed by the cleaner) |
| Drop-down items | seller's F-134 settings: **no**; the look: yes | `props.chromeDesign` is not in the Liquid scope. The kit offers a categories drop-down from a `collection_list` setting |
| Footer columns (F-134) | seller's settings: **no**; the look: yes | Same: pages, contact, social, payments columns from `menu`/`shop` |
| Social links | yes | `shop.social` (platform, url, name, icon) |
| Payment methods | yes | `shop.payment_methods` (image, icon, name) |
| Contact | yes | `shop.phone`, `phone_url`, `email`, `email_url`, `whatsapp_url` |
| Search | yes | `{% store_element 'search' %}` (icon button when no placeholder) |
| Account | yes | `{% store_element 'account_button' %}` |
| Language switch | yes | `{% store_element 'language_switch' %}` (nothing in a one-language store) |
| Theme switch | yes | `{% store_element 'theme_switch' %}`; `codePartDraws` makes the storefront load the dark theme |
| App button (F-36) | yes | `{% store_element 'app_button' %}`; the storefront skips its own once the source has the tag |
| Cart count | yes | `<span data-tl-cart-count></span>` (empty until the runtime writes it) and `routes.cart_url` |
| Wishlist | yes | `<a href="{{ home }}/profile/wishlist">`, `home` from `routes.root_url` |
| Announcement bar | yes, twice | the section's own `announcement` setting; the seller's F-134 bar (`chromeDesign.bar.mode = "on"`) is still drawn above a code header |
| Sticky header | **no** | the section sits in its own wrapper, so `position: sticky` cannot stick across the page |
| Active menu link | no | `menu.links[].active` is always false (header is drawn once per site) |

Gaps to know about: the seller's **Header & footer page settings** (drop-down
items with brands, footer columns, phone menu groups, logo size, colours,
sticky) do not apply to a code header or footer; ROADMAP F-134d already lists
"drop-downs kept when converting to code". The kit gives sellers the same
layouts through its own settings and blocks instead. Brands are not in the
Liquid objects, so a brands drop-down is not possible.

Every element in `store_element` is printed once per section, so the burger
panel repeats only links; tools sit in `.hd__util` (a strip under the bar under
600px, in the bar row from 600px) and `.hd__tools` (search, cart, burger).

## Hero and collections

**Hero (F-146f).** Five hero kit sections, one file each, every look a runtime setting (`library/entries/hero.ts` lists
the 18 library entries): `heroSplit` (`media_side`, `frame`, `tone`, `image_shape` fill/arch/stage, `accent_shape`,
`tag_*`, `eyebrow_style`, `highlight` blocks), `heroFull` (`media` image/video, `align`, `height` screen/banner/auto,
`frame`, `tone`, `search`, a countdown `strip_*`), `heroEditorial` (`layout` below/beside/inline/poster, `tone`,
`chip` blocks), `heroSlideshow` (`slide` blocks on the carousel contract, `CODE_CAROUSEL_ATTRS` in
`code/code-actions.ts`, markup in `snippets/slides-parts.ts`) and `heroMosaic` (`layout` ticket/collage/bento/word, `tile`
blocks, the featured product). Every hero reads `eyebrow`, `button2`, `link2` and `button2_style` (empty by default, so a
theme that binds none draws the markup it drew before). The old build options still set a default
(`heroSplit({ mediaSide })`, `heroEditorial({ media })`) but no longer change the file; themes pass the setting
(`media_side`, `layout`) in `home.ts`. A banner's height comes from the screen's width, never `aspect-ratio` with a
minimum height (that widens the section past the screen). The renderer rejects `:has()`.

`heroSplit({ mediaSide })`, `heroFull()`, `heroEditorial({ media })`, `collectionGrid({ columns })`
and `collectionRail()` (round tiles: a snap-scrolling row on a phone, one centred row from 700px, each tile up to 200px,
wrapping only when too many to stay readable). The three heroes share `snippets/hero-parts.ts` (settings, text,
picture, base CSS) and differ in composition: text and photo side by side, a full-bleed
photo under a dark scrim, or oversized type with a small framed photo (`media: "below"`, the
default: under the heading; `"beside"`: beside the whole text column from 768px, so the first screen
holds heading, line, button and photo). `collectionGrid({ columns: 4 })` is 2 across until 1000px,
then 4 (never 3 + 1); `label: "on"` (plan task 10) sets each name on a paper tag over the bottom of its photo
instead of under it (rounded with the theme's corners, wrapping inside the tile), the default `below` is unchanged.
Since F-146f these are runtime settings of one composed file (`layout`, `columns`, `shape`, `label`, `align`, `tone`,
`head`, `cta`, `show_count`, `numbers`; `docs/plans/liquid-library/categories.md`): the options set their defaults,
and `collectionRail()` is `collectionGrid({ layout: "rail", shape: "circle", count: 8 })`. `collectionList()` lists
the categories as ruled rows (`style`: `rows`, `index`, `big`; `lead`: the first one's photo or a big tile). `themeKitParts(key)` names a theme's header, footer and hero variants for the
niche distinctness check (`niche-templates.test.ts`).

Settings (all optional): `heading`, `line`, `button`, `link`, `image`, `image_tall` (phone crop, served
as its own `<img>` under 700px), `image_alt`; collections take a `categories` `collection_list`.
An empty part is not drawn (no button without both text and link, no `<img>` without an image),
a hero with nothing set draws nothing, and a collection with 0 categories draws nothing.
`link` has no default: a cleared URL setting is restored to its default by the platform, so a
default would make the button impossible to hide. A theme binds the link.

### Settings that have no default (theme authors: bind them)

The platform resets a cleared `url` setting to its default, so a `url` setting with a
default can never be hidden. These have none, and the part they gate shows **only when the
theme (or the seller) sets them**:

- `link` of `heroSplit`, `heroFull`, `heroEditorial`: the hero button needs `button` text and `link`.
- `link` of `collectionGrid`, `collectionRail`: the "view all" anchor needs `button` text and `link`.
- `image`, `image_tall` (pickers, no default): no `<img>` without them.
- Header and footer: `announcement_link` and each link block's `url` also have none (their text hides with them).

Tests: `sections/hero-collections.test.ts` ("link binding") renders every new section bound and unbound.

### Contrast of the full hero

White text sits over a scrim that never drops below alpha 0.64 (`SCRIM_MIN_ALPHA`; 0.84 at the
bottom). Worst case, a pure white photo: the blended background is about #67 65 63, about 5.6:1
against white text (needs 4.5). The test pins the alpha and computes the ratio with `contrastRatio`.

Under 700px the full hero is shorter (`clamp(420px, 72svh, 620px)`, plan task 10), so on a phone its button sits above the
platform's fixed bottom bar on the first screen.

The hero photo is `loading="eager"` with `decoding="async"`: the cleaner does not keep
`fetchpriority`, so that is as far as markup can go for the LCP image. Collection images are lazy.

With a phone crop the hero draws two `<img>`, one per side of 700px (CSS hides the other), never a
`<source>`: the host resizes only `<img>` (`withCopies` in `code/sanitize-code.ts`), so a `<source>` served
the phone crop at full size, and `testLiquidTemplate` refuses it. Each `<img>` is `1px` wide in `sizes`
where it is hidden, so a device fetches only the smallest copy of the other crop.
Reveals are plain CSS keyframes inside `prefers-reduced-motion: no-preference`.

## Products, story, promises, newsletter

`productsGrid()` (also the rail: `productsRail()` is `productsGrid({ layout: "rail", count: 8 })`), `productsFeature()`,
`productsShowcase()`, `story({ mediaSide })`, `promises()`, `steps()` and `newsletter()`. The product card is
`snippets/product-card.ts`, a build-time partial (`productCard` markup, `productCardCss`) that every product
section splices in, so the card is written once and no `render` tag is used. Since F-146f the card's look is a
runtime setting (`card_style`: `plain`, `framed`, `overlay`, `shelf`, `centered`; the CSS ships every look), with
`photo_ratio`, `show_sale`, `show_rating` and `wishlist` (all off by default); `productsGrid({ cardStyle })` still
sets the default, but a theme passes `card_style` as a setting. Library presets: `library/entries/products.ts`,
mapping in `docs/plans/liquid-library/products.md`.

- **Card.** Photo (lazy, with `sizes`), title (two lines, then cut), price through `money`, the previous
  price in `<s>` only when `product.on_sale`, a "Sold out" mark when `product.available` is false, and
  one action under the card: "Choose options" when `product.has_options`, else "Add to cart"
  (`data-tl-action="add-to-cart"`). The `actions` setting (`show` | `hide`) removes the button.
  Overlay text sits on a scrim that never drops below `SCRIM_MIN_ALPHA` (the hero-full floor).
- **Shelf card** (plan task 9). A soft panel in `--sf-shelf` with the photo on the site's product stage inside it
  (`--sf-stage-ratio`, `-fit`, `-bg`, `-pad`, so white packshots show whole; cover on a 1:1 frame without a stage),
  centred words and a filled pill button.
- **Framed card** (plan task 10). A paper card with a hairline border; its photo reads the site's product stage like the
  shelf card (`--sf-stage-*`), falling back to the 4:5 cover frame every card has without a stage.
- **Grid.** `layout` `grid` (2 across on a phone, `columns` from 900px, 5 and 6 from 1200px), `rail` (snap-scrolls
  sideways, `columns` cards fit on a computer) or `grid-rail` (a rail on phones). The `items` `product_list` defaults
  to the newest 4 and can be raised to 12. Quick links (`links`: link blocks or the categories), an eyebrow, a
  centred heading, a shelf band, "View all" at the head or foot, the heading from the first category. No products
  draws nothing (no empty heading).
- **Feature.** One big product (`featured`) with four small ones (`feature`, `bento`), or one `deal`: the product's
  own prices and `-x%`, a countdown (`store_element 'countdown'`) while `ends_at` is set; nothing without a product.
- **Showcase.** A panel (`plain`, `shelf`, `brand`, `photo` under the hero's scrim floor, or `none`) beside cards or
  slim rows (72px photo, name, price, cart action).
- **Story.** Eyebrow, heading, text, button (needs text and link), photo. Every part hides on its own; with
  no photo the words are centred, with no words the photo stands alone, with neither nothing is drawn.
- **Promises.** Four slots (`icon_n`, `title_n`, `line_n`); the fourth is empty by default. A slot with no title
  and no line is skipped, none at all draws nothing. Icons: truck, box, shield, chat, refresh, heart.
- **Steps** (plan task 9). A heading (eyebrow, heading, line, each optional), an optional wide photo, then up to four
  numbered steps (`title_n`, `line_n`) in an `<ol>`: the numbers are a CSS counter, Arabic-Indic on an Arabic page. Use it
  only for content that is a sequence (a routine, how to order). A step with no title and no line is skipped, none at all
  draws nothing. 1 across on a phone, 2 from 600px, 4 from 1000px; it sits on a `--sf-shelf` band. `stepsBinds()` binds
  the kit's `features` slots; the photo is the theme's to bind (Pure: `optional("photos.banner")`).
- **Newsletter.** The store's form (`form`, hidden without a usable one), with runtime settings since F-146f:
  `layout` (`stack`, today's centred column; `split`, `strip`, `big`, `photo`, `banner`, `letter`), `tone` (`tint`
  default, `brand`, `shelf`, `page`), `frame` (`band` default, `card`, `ruled`), `media_side`, `form_layout`, `icon`,
  `eyebrow`, `note`, `signature` (the letter's sign-off; the store's name follows), `image` and `topic` blocks. Presets:
  `library/entries/newsletter.ts`, mapping in `docs/plans/liquid-library/newsletter.md`; no preset promises an offer.
- **Newsletter.** `{% store_element 'form', form: s.form, layout: 'inline' %}`. The `form` setting has no
  default (a `form` setting cannot have one). A theme sets it to the **kind** `newsletter`
  (`section("newsletter", file, { form: "newsletter" })`); `templateFormNeeds` then reports `newsletter`
  (it reads code `form` settings that hold a kind, besides `storeForm` nodes) and
  `prepareTemplateForStore` swaps the kind for the store's own form id. A store whose form does not exist
  yet, or a section with no `form`, hides the whole section.

### What a theme must declare (`testLiquidTemplate` and the products-grid rule)

- `testLiquidTemplate(theme, { homeEssentials })`: the default list is
  `["hero", "collections", "products", "products-category-carousel", "products-grid"]`. The kit grid
  must be placed with the id `products` (instance `<key>-products`), and the two library designs
  `products-category-carousel` and `products-grid` must be on the home too, or the theme passes its own
  `homeEssentials`. A section is kept on apply when its schema has a list setting (`liquidListsRecords`), so the kit
  grid, rail and collections are kept.
- `templates/products-grid.test.ts` looks for a `productList` **tree node** with a limit of at least 4 and
  3 or more columns. A Liquid code section is not one, so the kit grid does **not** satisfy it: the home
  needs the library `products-grid` design (as Noura does).
- `testLiquidTemplate` counts `data-tl-action="add-to-cart"` on the Liquid home: it expects
  `min(4, products)`. One kit product section with its default 4 products gives exactly 4. A second
  product section (the rail) on the same home must set `actions: "hide"`, or keep the total at 4.
- `testLiquidTemplate` expects `templateFormNeeds(site)` to equal `["contact", "newsletter"]`
  (sorted): a theme using `newsletter()` plus a library contact form reports exactly that.
- Exactly one `<h1>` on the whole home: the hero's. Every kit product, story, promises and newsletter heading is an `h2`.
- A Liquid header and footer are rendered and checked with each page's Liquid sections (not as library chrome);
  a kit `form` setting that gets the store's form id counts like a library form's `formId`; a text setting is
  in both languages or empty in both (an empty kit setting hides its part); a category name is matched
  HTML-escaped (`Shirts &amp; polos`).
- The contact page is the kit `contactPage()` with no `form` plus the library `contact-form` (form `contact`):
  `testLiquidTemplate` expects the page's sections `["contact", "contact-form"]`.

## Content pages

`aboutPage()`, `contactPage()` and `faqPage()` (`sections/about-page.ts`, `contact-page.ts`, `faq-page.ts`),
sharing `snippets/page-parts.ts` (head, paragraph splitter, frame CSS). All settings are optional; a cleared
part disappears and a page with nothing left draws nothing. The title is the page's only `h1`.

- **About.** `heading`, `line`, `text` (one paragraph per line; the first is set larger), `image`, `image_alt`;
  blocks `value` (`title`, `text`: ruled rows) and `stat` (`figure`, `label`: big numbers; a figure is enough).
- **Contact.** `heading`, `line`, `address`, `hours`, `form`. Phone, email and WhatsApp come from `shop.*`
  (a detail the store lacks is skipped). `form` works like the newsletter's: the theme sets the kind
  `contact`, `templateFormNeeds` reports `contact`, `prepareTemplateForStore` binds the store's form id,
  and without a usable form the form column is hidden.
- **FAQ.** `heading`, `line` and `question` blocks (`question`, `answer`) drawn as native `<details>` and
  `<summary>` (opens with no script). A block missing its question or answer is skipped; with none left the
  whole section is hidden. The title column stays in view on computers (`position: sticky`, a vertical
  offset, not a left/right property).

## Product page (spike, 2026-12-13)

**Decision: no Liquid product page for now.** It stays a library tree (`productPageSpec` in
`templates/_product-page.ts`, the `product-main` design), as Noura does. A code section can show a product but
cannot sell one: a customer would lose features the platform sells today.

| Feature | Reachable from Liquid? | How / gap |
|---|---|---|
| Title, price, previous price, discount percent | yes | `product.title`, `price`, `compare_at_price`, `on_sale`, `discount_percent` (`code/liquid-objects.ts` `LiquidProduct`) |
| Gallery images | yes, as a plain list | `product.images`, `featured_image`. Thumbs that swap the big photo need script; CSS-only would need `input`/`:target` hacks (`input` and `form` are removed by the cleaner) |
| Availability | yes | `product.available`, variants' `available` |
| Rating and review count | yes (numbers only) | `rating`, `review_count`. **The review list, review form and photos are not in any Liquid object** |
| Questions and answers | **no** | no object, no store element |
| Variants | partly | `product.variants` holds only `id`, `title`, `price`, `available`. **No option names or values** (size, colour), no picker, no way to pick one |
| Add to cart / buy now / wishlist | yes, for a simple product | `data-tl-action` + `data-tl-product` (`code/code-actions.ts`); the host (`code-actions.client.tsx`) always adds **quantity 1** |
| Product with options (`has_options`) | **no** | `codeProductStep` returns `product-page`: on its own page the button only scrolls to the top, so a Liquid page could never add a product with options |
| Quantity selector, minimum order (`min_order_quantity`) | **no** | not in the product object; the action sends quantity 1 |
| Customer requirements (`products.customer_fields`) and uploads | **no** | not in the object, no store element; they are priced into the cart line |
| Pre-order (`preorder_enabled`, `preorder_ships_in_days`) | **no** | not in the object (the page could not show "ships in N days") |
| Digital products | **no** | not in the object |
| Bundles (`is_bundle`, items) | **no** | not in the object |
| Quantity offers, size chart, low-stock badge, live views, countdown on the product | **no** | tree product elements only |
| Sticky buy bar, perks, shipping, related products | no (sticky) / partly | a section cannot stick across the page (own wrapper); related could be a `product_list` but not "the same category as this product" |
| JSON-LD, breadcrumbs, `og:` tags | host | drawn by the platform's page, not by the section |

Because option selection, quantity and customer fields cannot be done in Liquid, a partial product page would
break buying for any product that has options, which most stores have. To unblock it the platform would need
(1) option groups on the Liquid `product` object, (2) a `product_buy` store element (options, quantity,
customer fields, pre-order, bundles, digital, add to cart) drawn by the same component as the tree page, and
(3) a `product_reviews` element. Until then the product page stays a library tree.
