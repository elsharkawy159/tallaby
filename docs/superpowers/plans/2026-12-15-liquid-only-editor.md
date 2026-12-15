# Liquid-only Website Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every section a seller adds in the website editor is a hand-written Liquid kit section; Drag & Drop moves whole sections only; a section is edited through its schema inputs or the AI chat.

**Architecture:** A Liquid library (`templates/kit/library`) lists entries, each a preset (settings + blocks) of one kit section (`KitSection`, composed at build time). The editor gets entry cards from the server, asks the server to build the section (kit code stays out of the browser), and treats every Liquid section as one unit: selection, inspector, Drag & Drop and AI ops all work at section level. Old tree sections keep today's editor. Everything is behind the `liquid_library` platform switch (off).

**Tech Stack:** TypeScript, Next.js 16.5.1 (read `node_modules/next/dist/docs/` before Next code), React, zustand, zod, liquidjs (server), vitest, pnpm workspaces.

**Spec:** `docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` (ROADMAP F-146). Read it and `packages/store-sections/src/templates/kit/README.md` before any task.

## Global Constraints

- Work on `main` in the main worktree; commit only your own files by path (`git commit -- <paths>`); never `git add -A`, `git stash`, `git reset --hard`, branches or worktrees (CLAUDE.md rule 23). No push, no deploy.
- No database migration. `liquid_library` is a code-listed switch; a missing row reads as off.
- No seller or template JavaScript (rule 9): Liquid, HTML, CSS only. Interactive behaviour only through the renderer's existing code actions (`packages/store-sections/src/code/code-actions.ts`).
- A composed kit section: source ≤ 64 KB, CSS ≤ 32 KB (`MAX_CODE_CSS_BYTES`); schema within `MAX_SECTION_SETTINGS` (40), `MAX_BLOCKS` (50), `MAX_BLOCK_TYPES` (10) (`code/section-schema.ts`). `include`/`render`/`section`/`sections` are blocked.
- Every setting label and default in Arabic and English (`bi()` from `kit/snippets/i18n`). Logical CSS (start/end) only; no uppercase or letter-spacing on Arabic; mobile first; `prefers-reduced-motion` respected.
- Copy follows the `template-copywriter` skill: no fake facts, no offers or discounts, no people in photos. Photos come from the existing photo-slot system (`designs/photo-slots.ts`).
- Every UI string in both `ar.json` and `en.json` of `packages/store-editor/src/messages`. Arabic copy says "Drag & Drop", never «السحب والإفلات».
- Never weaken a snapshot or edit a fixture to make a test pass.
- Old tree sections and stores' existing data are never changed.
- Checks after every task (rule 15): `pnpm --filter <pkg> lint`, `pnpm --filter <pkg> typecheck`, `pnpm --filter <pkg> test` for each package touched (`@workspace/store-sections`, `@workspace/store-editor`, `@workspace/lib`, `dashboard`, `@workspace/agent`).
- Agents: at most 3 at once. Every task's diff is reviewed against this plan by the lead before its commit (rule 21).

## Review Focus

- A seller edits a Liquid section's code in the IDE, then opens the inspector: "Switch look" must not appear, and settings inputs must still work on the edited schema.
- An old store (tree sections only) with the switch on: tree sections edit exactly as before; the Add panel shows only Liquid entries; nothing in its draft changes until the seller acts.
- An entry inserted into an empty store (no products, no categories, no logo) and into an English-default store: renders without errors, no empty headings or broken images.
- The AI asks for a setting id, option or block type the section's schema doesn't have, or more blocks than `max_blocks`: refused with a reject code, the draft unchanged.
- A Liquid section with a store element drawn inside (product grid via `{% store_element %}`): clicking it selects the section, never the inner element.

Each line has its test in the owning task (Tasks 2, 4, 6, 7).

---

## Phase A: Foundations

### Task 1: Library model, rule updates

**Files:**
- Create: `packages/store-sections/src/templates/kit/library/types.ts`, `.../library/index.ts`, `.../library/source.ts`, `.../library/entries/seed.ts`, `.../library/library.test.ts`
- Modify: `packages/store-sections/package.json` (export `./liquid-library` → `src/templates/kit/library/index.ts`), `CLAUDE.md` rule 17, `.claude/skills/store-templates/SKILL.md`, `packages/store-sections/src/templates/kit/README.md` (new "Library" section)

**Interfaces:**
- Produces:
  - `type LibraryEntry = { id: string; category: LibraryCategoryId; name: Localized; kit: string; make: () => KitSection; settings?: KitSettings; blocks?: readonly KitBlock[]; keywords: readonly string[] }` (`LibraryCategoryId` from the existing library categories)
  - `type LiquidLibraryCard = { id: string; category: LibraryCategoryId; name: Localized; kit: string; settings: KitSettings; thumbnail: string }` (what the browser gets; no code)
  - `LIQUID_LIBRARY: readonly LibraryEntry[]`, `getLibraryEntry(id: string): LibraryEntry | undefined`, `libraryCards(): LiquidLibraryCard[]`
  - `libraryEntryInstance(entry: LibraryEntry, opts: { id: string; defaultLocale: SiteLocale; industry?: string }): SectionInstance` — composes via `kitSections`, applies preset settings/blocks, resolves photo slots for `industry`, sets `source`
  - `kitSourceHash(file: string): string` — FNV-1a 32-bit, 8 lowercase hex chars
  - `liquidSourceTag(entryId: string, file: string): string` → `liquid:<entryId>@<hash>`; `parseLiquidSource(source: string | undefined): { entryId: string; hash: string } | null`

- [ ] **Step 1: Write the failing tests** in `library.test.ts`:
  - `entry ids are unique and match /^[a-z][a-z0-9-]{1,47}$/`
  - `every entry composes within the limits` (source ≤ 64 KB, CSS ≤ 32 KB, `parseSectionSchema` ok, preset settings ids exist in the schema, block types listed)
  - `entries of one kit share one file` (for each `kit`, `composeSection(make())` is identical across its entries — this is what makes "Switch look" a settings change)
  - `every setting label and text default has ar and en`
  - `libraryEntryInstance sets source to liquid:<id>@<hash of the composed file>` and `parseLiquidSource` round-trips; `parseLiquidSource("hero@3")` → null
  - `renders on an empty store and a full store, ar and en, with no <script>` (use the existing Liquid test renderer that `testLiquidTemplate` uses)
  - `entry ids are pinned`: a sorted `EXPECTED_ENTRIES` array in the test (same pattern as `designs/designs.test.tsx` `EXPECTED`)
- [ ] **Step 2: Run** `pnpm --filter @workspace/store-sections exec vitest run src/templates/kit/library` — Expected: FAIL (module missing)
- [ ] **Step 3: Implement** the types, `source.ts`, `index.ts`, and `entries/seed.ts` registering the existing kit sections as entries (one entry per kit variant; sections with build-time options such as `story(side)` get one `kit` id per option, e.g. `story-media-start`, until their category's task makes the option a runtime `select`). Header, footer and content pages (about/contact/FAQ page) are not entries.
- [ ] **Step 4: Run** the same command — Expected: PASS
- [ ] **Step 5: Update rule 17** to: "Every website section is a Liquid kit section (`templates/kit`, library entries in `templates/kit/library`); element trees stay only to render and edit sections stores already have and templates not yet converted (F-143l). Never add a new `defineDesign`." Mirror it in the store-templates skill and the kit README.
- [ ] **Step 6: Checks and commit** `feat(store-sections): Liquid section library model (F-146a)`

### Task 2: Switch, server build action, Add panel

**Files:**
- Modify: `packages/lib/src/stores/platform-switches.lib.ts` (add `"liquid_library"` with a comment like its neighbours: needs `code_sections` and `code_blocks`; off; no migration)
- Modify: `apps/dashboard/app/[locale]/(builder)/stores/[storeId]/editor/server/editor-initial.data.ts` (read the switch; return `liquidLibrary = codeSections && codeBlocks && switch`; when on, put `libraryCards()` in the initial view)
- Create: `apps/dashboard/app/[locale]/(builder)/stores/[storeId]/editor/server/liquid-library.server.ts` + `.test.ts`
- Modify: `packages/store-editor/src/adapter.types.ts` (optional adapter fn), `packages/store-editor/src/panels/add/section-library.client.tsx`, `packages/store-editor/src/lib/editor-commands.lib.ts`, messages `ar.json`/`en.json`
- Create: `packages/store-sections/scripts/liquid-library-shots.mjs` (modelled on `template-shots.mjs`), output `apps/dashboard/public/liquid-library/<entryId>.webp`

**Interfaces:**
- Consumes: Task 1 `libraryCards`, `getLibraryEntry`, `libraryEntryInstance`
- Produces:
  - Server action `buildLibrarySection(storeId: string, input: { entryId: string }): Promise<EditorResult<{ section: SectionInstance }>>` — `requireStore` (session seller owns the store, rule 5), switch on, entry exists, locale and industry read from the store row (never from the client)
  - Adapter `buildLibrarySection?: (entryId: string) => Promise<EditorResult<{ section: SectionInstance }>>`; absent = switch off
  - `EditorInitial.liquidLibrary?: readonly LiquidLibraryCard[]`
  - Command `addLibrarySection(card: LiquidLibraryCard, place: { pageId: string; index: number })` — inserts through the existing code-section insert path (the one behind `editor-commands.lib.ts:319`) so the canvas draws it from the server

- [ ] **Step 1: Failing tests:** server action — `refuses another seller's store`, `refuses while the switch is off`, `refuses an unknown entry`, `uses the store's default locale and industry`; Add panel — `with liquidLibrary set, lists only Liquid cards grouped by category`, `without it, lists SECTION_PRESETS as today`; command — `inserts at the drop index and selects the new section`
- [ ] **Step 2: Run** the three test files — Expected: FAIL
- [ ] **Step 3: Implement.** Add panel drag and click both call `addLibrarySection`; thumbnails are the shot images (a missing image shows the card name only)
- [ ] **Step 4: Run** — Expected: PASS. Run the shots script for the seed entries and check the images exist
- [ ] **Step 5: Checks and commit** `feat(editor): Liquid library in the Add panel behind liquid_library (F-146b)`

### Task 3: Section-only editing for Liquid sections

**Files:**
- Modify: `packages/store-editor/src/state/editor.store.ts` (`select`), `packages/store-editor/src/canvas/editor-overlay.client.tsx`, `canvas/element-popover.client.tsx`, `canvas/resize-handles.client.tsx`, `dnd/drop-plan.lib.ts`, `inspector/editor-inspector.client.tsx`, `code/code-inspector.client.tsx`, messages
- Create: `packages/store-editor/src/lib/section-only.lib.ts` + `.test.ts`

**Interfaces:**
- Produces:
  - `isSectionOnly(instance: SectionInstance | null | undefined): boolean` — true for every `isLiquidSection` instance (library entries, template Liquid sections, seller code sections, converted sections)
  - `Selection` gains `focusSetting?: string`; `select()` turns any `{ nodeId | part }` inside a section-only instance into `{ target, sectionId, focusSetting? }`
  - `dropPlan` refuses node drops into or out of a section-only instance (section reorder unchanged)

- [ ] **Step 1: Failing tests:** `select with a nodeId inside a Liquid section selects the section`; `select inside a tree section keeps the nodeId`; `a store element drawn in code is not selectable` (Review Focus 5); `drop plan refuses a node drop into a Liquid section`; `section reorder of a Liquid section still works`; inspector — `a selected Liquid section shows its schema inputs, blocks, shell settings and no style panel`; `a tree section with liquidLibrary on shows the "older section" notice and edits as before` (Review Focus 2)
- [ ] **Step 2: Run** — Expected: FAIL
- [ ] **Step 3: Implement.** The overlay shows section handles only (drag, duplicate, hide, delete) on section-only instances; popover and resize handles never open there. The inspector renders the code inspector for a section-level selection of a Liquid section. Code inspector: add any setting types the kit uses that it lacks (`select`, `range`, `color`, `checkbox`, `richtext` — check each against `LOCALIZED_SETTING_TYPES` and the schema parser), each with a test
- [ ] **Step 4: Run** — Expected: PASS
- [ ] **Step 5: Checks and commit** `feat(editor): Liquid sections edit by settings only (F-146c)`

### Task 4: Click a text to its input; Switch look

**Files:**
- Modify: kit sections in `packages/store-sections/src/templates/kit/sections/*.ts` (add `data-setting="<id>"` on the element that shows each text/image setting; blocks: `data-setting="<blockId>.<settingId>"`), `packages/store-sections/src/code/` cleaner allow-list if `data-setting` is stripped, `packages/store-editor/src/canvas/editor-overlay.client.tsx`, `code/code-inspector.client.tsx`
- Create: `packages/store-editor/src/lib/switch-look.lib.ts` + `.test.ts`
- Modify: the 9 Liquid templates' snapshots, deliberately, and re-shoot their card shots (`template-shots.mjs --keys fashion-luxe,loaf,pure,noura,dafa,mihna,jouri,yasmin,khodra`) only if their kit sections changed visibly (data attributes alone must not change the look; check)

**Interfaces:**
- Consumes: Task 1 `parseLiquidSource`, `kitSourceHash`, `LiquidLibraryCard`; Task 3 `focusSetting`
- Produces:
  - `canSwitchLook(section: SectionInstance): boolean` — `parseLiquidSource(section.source)` ok AND `kitSourceHash(current file)` equals its hash
  - `lookOptions(section: SectionInstance, cards: readonly LiquidLibraryCard[]): LiquidLibraryCard[]` — same `kit`, other ids
  - `switchLook(section: SectionInstance, card: LiquidLibraryCard): SectionInstance` — sets the card's preset `settings` keys, keeps every other setting and all blocks, keeps id and shell settings, rewrites `source` to the card's id with the same hash

- [ ] **Step 1: Failing tests:** `canSwitchLook is false after the code was edited` (Review Focus 1); `switchLook keeps the seller's texts and blocks and changes only preset keys`; `the inspector shows Switch look only when canSwitchLook`; `clicking an element with data-setting selects its section and focuses that input`; `the renderer keeps data-setting after cleaning`
- [ ] **Step 2: Run** — Expected: FAIL
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run** — Expected: PASS
- [ ] **Step 5: Checks and commit** `feat(editor): click to edit a setting, Switch look (F-146d)`

### Task 5: AI chat edits Liquid sections through settings

**Files:**
- Modify: `packages/store-sections/src/agent/section-ops.ts`, `agent/model-output.ts`, `agent/prompt.lib.ts`, `agent/kit-catalog.ts` (read `LIQUID_LIBRARY` instead of its own list; keep `pickKitCandidates` and `MAX_KIT_CANDIDATES = 3`), `agent/site-outline.ts` (outline shows a Liquid section's settings ids, types and current values, capped), their tests
- Modify (if needed for the new ops): `apps/dashboard/.../editor/server/editor-agent-turn.server.ts` — no new route, same credits/cap/cost logging

**Interfaces:**
- Consumes: Task 1 `getLibraryEntry`, `libraryEntryInstance`; existing `normalizeCodeNodeProps`, `normalizeBlocks`
- Produces new ops in `sectionOpSchema`:
  - `{ op: "add_library_section", entryId: string, after?: "start" | "end" | id }` (normalised to the existing `add_code_section` for the editor, like `add_kit_section`)
  - `{ op: "set_section_settings", sectionId, values: Record<string, unknown> }` (localized values as `{ ar?, en? }`)
  - `{ op: "add_block", sectionId, type: string, settings?: Record<string, unknown>, at?: number }`, `{ op: "remove_block", sectionId, blockId }`, `{ op: "move_block", sectionId, blockId, to: number }`, `{ op: "set_block_settings", sectionId, blockId, values }`
  - reject codes: `unknown_setting`, `bad_setting_value`, `unknown_block_type`, `too_many_blocks`, `liquid_use_settings` (node ops `set_text`/`set_style`/`set_link`/`set_image`/`remove_node`/`duplicate_node`/`hide_node` on a Liquid section)

- [ ] **Step 1: Failing tests:** each op applies and validates; `unknown setting id → unknown_setting, draft unchanged`; `select value not in options → bad_setting_value`; `block over max_blocks → too_many_blocks` (Review Focus 4); `set_text on a Liquid section → liquid_use_settings`; `the prompt for a Liquid section lists settings ops, not node ops`; `kit catalog candidates come from LIQUID_LIBRARY, at most 3`
- [ ] **Step 2: Run** — Expected: FAIL
- [ ] **Step 3: Implement.** Measure one live turn's cost after (docs/ai.md) and log it in `PLAN.md` §23
- [ ] **Step 4: Run** — Expected: PASS
- [ ] **Step 5: Checks and commit** `feat(agent): AI edits Liquid sections through settings and blocks (F-146e)`

## Phase B: Library categories

### Task 6 (template, run once per category): `<category>` on the kit

Pilot first: **hero**, **products**, **testimonials** (one agent each). Then STOP: the lead shows the owner the pilot in the editor; batches start only after the owner approves.

Then, three at a time, in this order: categories, image-text, features, promotions, newsletter, faq, gallery, video, brands, statistics, rich-text, page-header, contact, about, blog, services, bundles, finder, payment, loyalty, tracking, cart, popups. (headers/footers: covered by the kit chrome and F-143i, no entries; product-page: waits for F-143h.)

**Files (per category `<c>`):**
- Create/modify: `packages/store-sections/src/templates/kit/sections/<c>-*.ts` (new kit sections; reuse and extend existing ones where they fit), `.../kit/library/entries/<c>.ts`, `.../kit/library/library.test.ts` (`EXPECTED_ENTRIES`), `docs/plans/liquid-library/<c>.md` (mapping report)
- Seed entries of this category in `entries/seed.ts` move into `entries/<c>.ts`; a build-time option becomes a runtime `select` setting (one `kit` id), and the old `kit` ids go

**Interfaces:**
- Consumes: Task 1 `LibraryEntry`, `KitSection`, `kitSections`, `bi`, `BASE_CSS`, snippets
- Produces: the category's entries in `LIQUID_LIBRARY`

- [ ] **Step 1: Map.** Read every `packages/store-sections/src/designs/<c>/*.ts` and its preview; write `docs/plans/liquid-library/<c>.md`: a table design id → kit section + entry id, or "dropped: <reason>". Target: no more kit sections than distinct structures; designs that differ by layout/style become entries of one kit section with `layout`/style `select`, `color`, `range` settings
- [ ] **Step 2: Failing tests:** add the entry ids to `EXPECTED_ENTRIES`; per new kit section, a test that each `select` option renders differently (class present) and that an empty-settings render draws nothing broken
- [ ] **Step 3: Run** `pnpm --filter @workspace/store-sections exec vitest run src/templates/kit` — Expected: FAIL
- [ ] **Step 4: Write** the kit sections and entries (copy in both languages per `template-copywriter`; interactive parts only with existing code actions — if one is missing, stop and report it, don't invent JS)
- [ ] **Step 5: Run** — Expected: PASS; then the shots script for the new entries (390 and 1440 px, ar and en) and put the old design's shot beside each in the report
- [ ] **Step 6: Checks and commit** `feat(store-sections): <c> sections in the Liquid library (F-146f)`

## Phase C: Templates and release

### Task 7: Templates on the library

Continue F-143k and F-143l as already planned in ROADMAP (`docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md` §6), with one change: a template's home and pages use library kit sections (and 0–3 bespoke sections). Not detailed here; one task per industry batch, same review loop.

### Task 8: Release

**Files:** `apps/marketing/content/docs/{ar,en}/<website section>/*.md` (adding sections, editing a section with settings, AI chat, Switch look, older sections), `packages/lib/src/docs/docs-links.ts` if a page moves, `packages/lib/src/docs/docs-bundle.generated.json`, `apps/marketing/content/changelog/{ar,en}/<slug>.md` (changelog-entry skill), `ROADMAP.md` (F-146 status, §6 checklist, §7 log)

- [ ] **Step 1:** Docs pages in Arabic and English with new `updated` dates (rule 22); `pnpm --filter @workspace/lib docs:bundle`
- [ ] **Step 2:** Changelog entry (rule 24) — only when the owner turns `liquid_library` on
- [ ] **Step 3:** Checks, commit `docs: Liquid section library (F-146)`; tell the owner the switch is ready to turn on (needs `code_sections` and `code_blocks` on)
