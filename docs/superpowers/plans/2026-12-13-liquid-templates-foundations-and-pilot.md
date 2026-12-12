# Liquid templates: foundations and pilot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the shared Liquid section kit and theme builder, then rebuild three niche templates (`fashion-luxe`, `pure`, `loaf`) on it as the pilot the owner reviews before any batch.

**Architecture:** Kit sections are TypeScript functions that compose a self-contained Liquid file (markup + `{% stylesheet %}` + `{% schema %}`) at build time, because the renderer blocks `render`/`include` and caps a section at 64 KB. A theme is tokens + a home composition + a `bind` map from the niche content kit slots to section settings, built by `defineTheme`, which reuses `liquidSection`/`placeLiquid` from `templates/_liquid.ts`.

**Tech Stack:** TypeScript, liquidjs (via `code/liquid.server.ts`), vitest, `packages/store-sections`. Pilot preview: `apps/ecommerce` dev server and `scripts/template-shots.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md` (owner-approved 2026-12-13).

## Global Constraints

- Liquid, HTML and CSS only; no JavaScript, no `{% javascript %}`, no `include`/`render`/`section`/`sections` tags (CLAUDE.md rule 9).
- A section's file is at most 64 KB including CSS.
- Logical CSS properties only (start/end); no uppercase or letter-spacing on Arabic; every string both Arabic and English; Arabic is the default locale (rule 13).
- No fake facts, no offers or "% off" copy, no people/faces/hands in photos, no stock photos not already in `docs/systems/editions-photos.md`.
- Home: one hero first, categories second, at most 9 sections, one real products grid (4 across desktop, 2 on phone), a photo-led break between product sections, newsletter or a light section last.
- Checked at 390, 768, 1280 and 1440 px in `ar` and `en`; no sideways overflow; contrast at least 4.5 (`testLiquidTemplate`).
- No migration; stores keep their own copies; never edit a store's site (spec §2).
- Work on `main` in the main worktree; commit your own files by path only; never `git add -A`/`git stash`/`reset --hard`; max 3 agents at once; the lead reviews every diff and re-runs the checks (rules 21, 23).
- Run `pnpm --filter @workspace/store-sections test`, `typecheck` and `pnpm lint` after each task.
- Tallaby Classic is untouched in this plan.

## Review Focus

1. A store with no products or no categories yet: every kit section renders an empty state or hides, never broken markup (test in Tasks 3-4).
2. A very long Arabic store or product name (60+ characters) and a missing logo: header, cards and footer wrap without overflow (Tasks 2, 4).
3. A seller clearing a setting (empty text, no image, no link): the block disappears cleanly with no stray punctuation or empty button (Tasks 3-5).
4. A product with many options, out of stock, or a previous price: the card and product page show it correctly in `ar` and `en` (Tasks 4-5).
5. A kit section grown past 64 KB or using a blocked tag: caught by a test, not at publish time (Task 1).
6. A niche with no pack: the theme shows its own demo content; a niche with a pack: slots fill settings, nothing leaks from another niche (Task 7).

---

### Task 1: Kit composition API, base CSS, and rule updates

**Files:**
- Create: `packages/store-sections/src/templates/kit/compose.ts`, `kit/styles/base.ts`, `kit/compose.test.ts`, `kit/README.md`
- Modify: `CLAUDE.md` (rule 17 text), `.claude/skills/store-templates/SKILL.md`, `docs/template-rules.md`

**Interfaces:**
- Produces:
  - `type KitSection = { markup: string; css: string; schema: SectionSchemaInput }` where `SectionSchemaInput` is the JSON the existing `code/section-schema.ts` validates.
  - `composeSection(section: KitSection): string` returns the section file (`markup`, `{% stylesheet %}`, `{% schema %}`); throws if over 64 KB or if `splitSectionFile` / `normalizeCodeNodeProps` report issues.
  - `BASE_CSS: string` (reset, type scale, buttons, container, reveal-free motion rules) reading only existing `--sf-*` tokens from `templates/noura/styles.ts`.
  - `kitSections(key: string): (id: string, section: KitSection, settings?: Record<string, string>) => SectionInstance`, a thin wrapper over `liquidSection(key)`.

- [ ] **Step 1: Write failing tests** in `kit/compose.test.ts`: `composeSection` of a tiny section round-trips through `splitSectionFile`; a 65 KB section throws `/64 KB/`; markup containing `{% render 'x' %}` or `{% javascript %}` throws; `kitSections("t")("a", s)` returns an instance with id `t-a` and one `code` node.
- [ ] **Step 2:** Run `pnpm --filter @workspace/store-sections exec vitest run src/templates/kit/compose.test.ts`. Expect FAIL (module missing).
- [ ] **Step 3:** Implement `compose.ts` and `styles/base.ts`. Reuse `joinSectionFile`/`splitSectionFile` from `code/section-file.ts` and `normalizeCodeNodeProps` from `code/code-node.ts`; copy the base token usage from `noura/styles.ts` rather than inventing variables.
- [ ] **Step 4:** Spike check recorded in `kit/README.md`: can `.liquid`/`.css` files be imported as raw text in vitest, Next (dashboard and ecommerce) and the AI builder bundle? If all three work, record "switch to real files" as a follow-up decision for the owner; otherwise record "TS strings stay". Do not switch in this task.
- [ ] **Step 5:** Update rule 17 in `CLAUDE.md`, the store-templates skill and `docs/template-rules.md`: niche templates are Liquid themes on `templates/kit`; trees remain for Tallaby Classic until its conversion; the spec link. Keep edits to the affected paragraphs.
- [ ] **Step 6:** Run tests, `typecheck`, `lint`. Expect PASS. Commit by path: `feat(store-sections): Liquid kit composition API (spec 2026-12-13)`.

### Task 2: Liquid header and footer

**Files:**
- Create: `kit/sections/header.ts`, `kit/sections/footer.ts`, `kit/sections/chrome.test.ts`
- Modify: `kit/compose.ts` only if a helper is missing

**Interfaces:**
- Consumes: `composeSection`, `kitSections` (Task 1).
- Produces: `headerSection(variant: "bar" | "centered" | "minimal"): KitSection` and `footerSection(variant: "columns" | "line" | "brand"): KitSection`; `placeChrome(config: SiteConfig, chrome: { header: SectionInstance; footer: SectionInstance }): SiteConfig` setting `config.header`/`config.footer` (both are `sectionInstanceSchema` slots).

- [ ] **Step 1:** Spike first: read how the storefront draws `config.header`/`footer` and which seller settings feed them (logo, burger menu, account/theme/language/app buttons, drop-down items, F-134 footer columns, F-36 app button, per `config/schema.ts` comments and `store_element` types `search`, `account_button`, `language_switch`, `theme_switch`, `app_button`). Write down in `kit/README.md` which of these a code header can reach through `store_element` and `menu`/`shop` objects. If a seller-facing feature cannot be reached from Liquid, stop and report it to the lead with the exact gap; do not drop it silently.
- [ ] **Step 2: Failing tests** in `chrome.test.ts`: each variant renders with `renderCodeHtml` (pattern in `noura.test.ts`) in `ar` and `en` with `storeContext`; asserts the shop name, the menu links, the search/cart/account elements, `dir` from `shop.dir`, a logo-less store, and a 70-character Arabic name (no overflow class assumptions; assert the name is inside a wrapping element).
- [ ] **Step 3:** Implement both sections with settings for logo text, links, announcement text, and socials/payments toggles; CSS mobile first with a burger-free pattern that works without JS (details/summary or checkbox hack is allowed only if it passes the sanitizer; otherwise a visible compact menu).
- [ ] **Step 4:** Run tests/typecheck/lint, PASS. Commit.

### Task 3: Home kit sections, part 1: hero and collections

**Files:**
- Create: `kit/sections/hero-split.ts`, `hero-full.ts`, `hero-editorial.ts`, `collection-grid.ts`, `collection-rail.ts`, `kit/sections/hero-collections.test.ts`

**Interfaces:**
- Consumes: Task 1 API.
- Produces: `heroSplit(opts?: { mediaSide?: "start" | "end" })`, `heroFull()`, `heroEditorial()`, `collectionGrid(opts?: { columns?: 3 | 4 })`, `collectionRail()`; each returns `KitSection`. Schema settings (all optional, empty hides the part): `heading`, `line`, `button`, `link`, `image`, `image_alt`, `image_tall` where a mobile crop exists; collections use a `collection_list` setting.

- [ ] **Step 1: Failing tests:** for each section, renders in `ar` and `en`; with all settings empty renders without the button or image markup; with 0 categories renders the empty state or nothing; `composeSection` size under 24 KB.
- [ ] **Step 2:** Implement with the `frontend-design:frontend-design` skill for the visual language (large display type, asymmetric split, quiet cards, soft reveal using only the library's reveal classes already allowed; honour `prefers-reduced-motion`).
- [ ] **Step 3:** Run tests/typecheck/lint, PASS. Commit.

### Task 4: Home kit sections, part 2: products, story, promises, newsletter

**Files:**
- Create: `kit/sections/products-grid.ts`, `products-rail.ts`, `story.ts`, `promises.ts`, `newsletter.ts`, `kit/snippets/product-card.ts`, `kit/sections/home-body.test.ts`

**Interfaces:**
- Produces: `productsGrid(opts?: { cardStyle?: "plain" | "framed" | "overlay" })`, `productsRail()`, `story(opts?: { mediaSide })`, `promises()`, `newsletter()` returning `KitSection`; `productCard(opts): string` is a build-time partial that returns Liquid markup spliced into the grid (no `render` tag). Card shows title, price (`money`), previous price in `<s>`, an options hint when `product.has_options`, and an out-of-stock mark when `available` is false. The newsletter uses `{% store_element 'form' %}` with the `newsletter` form id.

- [ ] **Step 1: Failing tests:** the grid renders 4 across at 1280 and 2 on phone (assert the CSS grid rule text in the section's `css`), shows `<s>` for a `compare_at_price`, "Choose options" (`ar`: "اختر الخيارات") for `has_options` (same strings `noura.test.ts` pins), and the out-of-stock mark; empty product list gives the empty state; newsletter requires a `newsletter` form via `templateFormNeeds`.
- [ ] **Step 2:** Implement; the grid must satisfy `templates/products-grid.test.ts` (read it first, since it detects a products grid by section id and shape).
- [ ] **Step 3:** Run tests/typecheck/lint, PASS. Commit.

### Task 5: Liquid product page and content pages

**Files:**
- Create: `kit/sections/product-page.ts`, `about.ts`, `contact.ts`, `faq.ts`, `kit/sections/pages.test.ts`

**Interfaces:**
- Produces: `productPage(opts?: { gallery: "end" | "start" | "below"; thumbs: "side" | "below" })`, `aboutPage()`, `contactPage()`, `faqPage()` returning `KitSection`; the contact page uses the `contact` form element.

- [ ] **Step 1: Spike:** confirm a code section can carry a product page (page kind `product`, the `product` object, variant/option selection and add-to-cart through the `code-actions.ts` attributes `CODE_ACTION_ATTR`/`CODE_PRODUCT_ATTR`). Record what works and what does not in `kit/README.md`; if option selection, gallery, reviews or questions cannot be done in Liquid, report to the lead before writing the section, because it decides whether the product page stays a library tree for now (allowed in the pilot, as `noura` does).
- [ ] **Step 2: Failing tests:** product page renders the title, price, previous price, options, add-to-cart action, gallery images and an unavailable state in `ar` and `en`; about/contact/faq render with and without settings; FAQ uses `blocks` with a question/answer pair.
- [ ] **Step 3:** Implement; run tests/typecheck/lint, PASS. Commit.

### Task 6: `defineTheme`, the `bind` map and edition support

**Files:**
- Create: `templates/kit/theme.ts`, `kit/bind.ts`, `kit/theme.test.ts`
- Modify: `templates/editions/apply.ts`, `templates/editions/editions.test.ts` (extend, never weaken)

**Interfaces:**
- Consumes: Tasks 1-5, `libraryTemplate`, `placeLiquid`, `LookDefaults`, `Edition`, the kit slots in `editions/kit.ts`.
- Produces:
  - `type ThemeSpec = { key: string; version: number; name: Localized; description: Localized; category: string; style: readonly TemplateStyle[]; sortOrder: number; changelog: string; palette: readonly string[]; colors; fonts; radius: number; containerMaxWidth?: number; productStage?; header: KitSection; footer: KitSection; home: ThemeSection[]; pages: LiquidPage[]; demo: TemplateDemo; bind: Bind }`.
  - `type Bind = Record<string /* "sectionId.setting" */, string /* kit slot, e.g. "hero.title" */>`.
  - `defineTheme(spec: ThemeSpec): TemplateDefinition` (a template whose config places the Liquid header, footer, home and pages; `isLiquidConfig` is true).
  - `applyEdition(template, pack)` returns a template with the pack's slot values written into the section settings named by `bind`, and `isEditionReady(key)` is true for a theme whose every required slot is bound.

- [ ] **Step 1: Failing tests** in `theme.test.ts`: `defineTheme` output passes `testLiquidTemplate` (pattern in `noura.test.ts`) using a small fixture theme; `applyEdition(theme, pack)` puts the pack's hero title and first category photo into the bound settings and leaves unbound settings untouched; a pack missing a required slot throws the same error text `missingSlots` already produces; applying two different packs gives no shared strings.
- [ ] **Step 2:** Implement; reuse `missingSlots`, `packGaps` and the validation helpers instead of copying them. Extend `editions.test.ts` so every registered pack × Liquid theme pair is validated like the tree looks.
- [ ] **Step 3:** Run the full `store-sections` tests, `typecheck`, `lint`. Commit.

### Task 7: AI builder and gallery accept Liquid templates

**Files:**
- Modify: `packages/store-sections/src/templates/catalog.ts` (`isLiquidTemplate` use), `packages/store-editor/src/lib/template-shortlist.lib.ts:201`, `apps/dashboard/app/[locale]/(main)/ai-builder/builder-chat.server.ts:154`, and the AI builder code that writes texts and photos into a template (find it from those two call sites)
- Test: next to each modified file

**Interfaces:**
- Consumes: `applyEdition`, `bind` (Task 6).
- Produces: the AI store builder can pick and fill a Liquid theme by writing its content into `bind`-mapped settings; `isLiquidTemplate` stays but is no longer used to exclude themes from the builder.

- [ ] **Step 1:** Read the two exclusion sites and the builder's content-writing path; write the findings (what it writes into trees today, what Liquid settings equivalent exists) at the top of the PR notes in `kit/README.md`. If the builder cannot fill Liquid settings without a larger change, stop and report to the lead with the file list.
- [ ] **Step 2: Failing tests:** the shortlist includes a Liquid theme once it is edition-ready; the builder fills the hero title, a category photo and the store name for a Liquid theme and leaves no demo-store name in the result (`templateFormNeeds` / seller-name checks as in `testLiquidTemplate`).
- [ ] **Step 3:** Implement the minimum; keep behaviour for tree templates unchanged until they are replaced (rule 3).
- [ ] **Step 4:** Run `store-sections`, `store-editor` and `dashboard` tests, `typecheck`, `lint`. Commit.

### Task 8: Pilot 1, `fashion-luxe` (niche `dresses`, industry fashion)

**Files:**
- Create: `templates/fashion-luxe/theme.ts`, `home.ts`, `sections/<bespoke>.ts` (one or two), `demo.ts`, `fashion-luxe.test.ts`
- Modify: `templates/fashion-luxe/index.ts` (becomes `defineTheme(...)`), `templates/editions/niche-templates.ts` only if the row changes (it should not), `apps/ecommerce/public/template-previews/fashion-luxe.*` and `preview-shots.generated.ts` (regenerated)
- Delete: `templates/editions/__fixtures__/fashion-luxe.v*.json` and the tree-only code, in the same commit

**Interfaces:**
- Consumes: `defineTheme`, kit sections, the `dresses` pack.
- Produces: `FASHION_LUXE: TemplateDefinition` keyed `fashion-luxe`, category `fashion`, `edition` support for the `dresses` pack; same key so existing installs resolve.

- [ ] **Step 1:** Read the old `fashion-luxe/index.ts` and the `dresses` pack for the section order, the demo catalog and the slots it fills. Write a one-line concept and the design system (palette, fonts, radius, motion) in `theme.ts` comments, chosen with the `frontend-design:frontend-design` skill: editorial, large serif display, generous whitespace.
- [ ] **Step 2: Failing tests** in `fashion-luxe.test.ts`: `testLiquidTemplate(FASHION_LUXE)`; the home has at most 9 sections with a hero first and categories second; `applyEdition(FASHION_LUXE, dresses)` leaves no `Atelier`-style demo-store text and no other niche's words; the template files pass `no-discounts.test.ts` and `bilingual.test.ts`.
- [ ] **Step 3:** Implement; start `pnpm --filter ecommerce dev` and check `/template-preview/fashion-luxe?edition=dresses` at 390/768/1280/1440 in `ar` and `en` (Chrome tools or Playwright); fix overflow and contrast.
- [ ] **Step 4:** Re-shoot cards: `node packages/store-sections/scripts/template-shots.mjs --keys fashion-luxe`; look at the four images before committing.
- [ ] **Step 5:** Run all `store-sections` tests, `typecheck`, `lint`; commit by path with the shots.

### Task 9: Pilot 2, `pure` (niche `skincare`, beauty)

Same files and steps as Task 8 for `templates/pure/` and the `skincare` pack (it has a different home order and hero kit section from Task 8: calm, soft, product-first). Acceptance: the same tests; a `pure` home that is not `fashion-luxe` with other colours (different hero section, different grid card style). Re-shoot `--keys pure`; commit by path.

### Task 10: Pilot 3, `loaf` (niche `bakery`, food)

Same files and steps as Task 8 for `templates/loaf/` and the `bakery` pack: warm, photo-led, large rounded cards. Acceptance as Task 9. Re-shoot `--keys loaf`; commit by path.

### Task 11: Owner review and records

**Files:**
- Modify: `ROADMAP.md` (new F-141x entry: request, status "Pilot built, not deployed", checklist, §7 log, §5 intake), `PLAN.md` log if the plan requires it, `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md` (status line)

- [ ] **Step 1:** Run the whole store-sections, store-editor, dashboard and ecommerce test suites, `typecheck` and `lint`; list any failures with output.
- [ ] **Step 2:** Add the ROADMAP entries (no docs page and no changelog entry yet: nothing is live; rules 22 and 24 apply at release).
- [ ] **Step 3:** Open the three previews for the owner (links and the card shots), list what changed for sellers (settings-based editing), and stop. The batches plan starts only after the owner approves the pilot.
- [ ] **Step 4:** Commit the records by path.

---

**Spec coverage:** kit and folder structure (Tasks 1-5), niche packs via `bind` (6), AI builder dependency found in the code (7), pilot trio and approval gate (8-11), rule/skill/docs updates (1, 11), screenshots and tests per template (8-10). Not in this plan: batches 2-4, the six native themes, Classic, and retiring the remaining trees (separate plans after the pilot).
