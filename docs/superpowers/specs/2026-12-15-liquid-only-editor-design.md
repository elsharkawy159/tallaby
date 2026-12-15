# Liquid-only website editor: every section in Liquid, editing by settings and AI

Status: approach approved by the owner 2026-12-15 ("okay, agreed, go ahead, make it like shopify"). ROADMAP F-146. Extends F-143 (templates as Liquid themes on the kit).

Owner request (2026-12-15): "make all sections on website editor to be in liquid", "I don't need to make a converter, I need everything to be in Liquid", "drag/drop editor just to drag/drop the sections, but editing sections will be from inputs or AI chat", "make it like shopify". Use subagents.

## 1. Intent

Today the website editor offers 328 library sections (`DESIGNS`, `packages/store-sections/src/designs/<category>/<id>.ts`). All of them are element trees, and the seller edits them element by element: select a heading, restyle it, drag it inside the section. Only 9 templates and the 16 kit sections (`templates/kit/sections`) are Liquid.

The owner wants the Shopify model:
- **Every section is a Liquid section** with a `{% schema %}`: settings and blocks. Liquid is the source, written by hand on the kit. It is not converted from a tree at run time or at build time.
- **Drag & Drop moves whole sections only**: add one from the library, reorder, duplicate, hide, delete. No selecting, styling or moving elements inside a section.
- **A section is edited through its settings inputs** (the inspector built from its schema: text, image, link, colour, select, range, product/collection lists, blocks) **or through the AI chat**.

Why (my reading): one simple editing model sellers already know from Shopify, a library the AI chat can edit safely through settings, and one codebase (the kit) instead of two renderers.

## 2. Goals, non-goals, anti-goals

Goals
1. A Liquid section library: the Add panel shows only Liquid sections, grouped by today's library categories (hero, products, categories, testimonials, FAQ, ...).
2. The library is about 50–70 kit sections, not 328 files: designs that differ only in layout or style become one kit section with `layout`/style settings and blocks (e.g. 14 testimonial designs → one or two "Testimonials" sections with a layout select). Every look a seller can pick today has an equivalent (same content, comparable layout), unless listed as dropped in the batch's report.
3. The editor, for Liquid sections: section-level Drag & Drop, the schema inspector, and the AI chat. No element selection, no style panel, no element drag inside a Liquid section.
4. The AI chat in the editor can add, move, remove sections and change a section's settings and blocks (through the schema, validated), and still edit its code where the seller allows code editing (F-121 code blocks).
5. Templates: F-143k/l finish on the same kit, so every template is Liquid and only uses library sections.

Non-goals
- **No change to any store's data.** Stores that already have tree sections keep them, and keep the current element editor *for those sections only* (owner's option (c), my call 2026-12-15, until a separately approved migration). A tree section shows a "Replace with a new section" hint in the inspector.
- No converter: `treeToCode` stays only for the existing "Convert to code" action on old tree sections; it is not used to write the library.
- Product page, cart/checkout/account chrome: stay as F-143h/F-143i decide (owner items). The product page stays a tree until F-143h ships its Liquid product page; then it moves too.
- No seller JavaScript (rule 9). Liquid, HTML, CSS only, server-rendered.
- Removing the tree renderer: not in this project (old stores still need it).

Anti-goals (a failure even if tests pass)
- 328 near-duplicate Liquid files (the generated-code path).
- A section that needs code editing for an everyday change (colour, text, image, layout, number of columns).
- Breaking an existing store's site or its editing.
- Losing niche-pack content in templates (F-139) or the photo slots of library sections.

## 3. Constraints (read from the code)

- A Liquid section is one `code` node (`templates/_liquid.ts`, `liquidSection()`); rendered by liquidjs in `code/liquid.server.ts`; `include`/`render`/`section`/`sections` are blocked, source ≤ 64 KB, CSS ≤ 32 KB (`MAX_CODE_CSS_BYTES`). The kit shares code at build time only (`composeSection`, snippets, `BASE_CSS`), see `templates/kit/README.md`.
- Schema limits: `MAX_SECTION_SETTINGS`, `MAX_BLOCKS`, `MAX_BLOCK_TYPES` (`code/section-schema.ts`). A kit section must fit them.
- The inspector for Liquid sections exists: `packages/store-editor/src/code/code-inspector.client.tsx` (settings, blocks: add/move/remove). Setting types it lacks are added there, with tests.
- The Add panel reads `DESIGNS` through `panels/add/section-library.client.tsx` and `lib/editor-library.lib.ts` (`instantiateDesign`, presets, "switch design").
- Library designs are photo-slot aware (`designs/photo-slots.ts`, `stock-photos.ts`) and copy follows `template-copywriter`; design ids are pinned in `designs/designs.test.tsx` `EXPECTED` and field names in `library-fields.test.ts`. Those guards are about trees; the new library gets its own guards (ids, settings ids, schema validity, both languages, size).
- CLAUDE.md rule 17 says "Every website section ... is built as an element tree with `defineDesign`". This project replaces that with: "Every website section is a Liquid kit section; trees stay only to render and edit sections stores already have". Updated in the first commit (with `.claude/skills/store-templates`).
- Rule 21/23: at most 3 subagents at once, each result reviewed against `git diff` with the checks re-run, one commit per approved task on `main`, no branches or worktrees, no push.

## 4. Approaches considered

1. **Rebuild the library on the kit (chosen by the owner).** About 50–70 hand-written kit sections with layout/style settings and blocks, grouped by category. Clean settings for sellers and the AI; fewer, more flexible sections. Biggest job.
2. Generate Liquid files once from the 328 trees with `treeToCode`, commit them as the source, then tidy. Keeps every look, but 328 near-duplicates with text/image-only settings; colours and layouts only by code. Rejected (anti-goal, and the owner said "I don't need a converter").
3. Generate once and stop. Fastest, permanent machine code. Rejected.

## 5. Design

### 5.1 Library structure

```
packages/store-sections/src/templates/kit/
  sections/<id>.ts          one kit section (KitSection: markup, css, schema), as today
  library/
    index.ts                LIQUID_LIBRARY: ordered entries for the Add panel
    entries/<category>.ts   per category: entries = { id, category, name (ar/en), kit section id,
                            preset settings + blocks, photo slots, thumbnail }
```

- A **kit section** is the code (one file per section type). A **library entry** is a preset of it: the settings and blocks that make one look ("Testimonials — cards", "Testimonials — quote slider"). So the Add panel can still show many looks while the code stays 50–70 sections. This is Shopify's "section + presets".
- Entry ids are stable and pinned by a test (like `EXPECTED` today). Each entry has copy in both languages (template-copywriter rules) and photo slots resolved by the store's industry, as library designs do now.
- Adding an entry inserts one `custom-section` whose root is the composed `code` node (a full **copy**, via `liquidSection()`, as stores keep their own copies, rule 17; a later kit fix reaches new inserts, never existing stores) with the preset's settings and blocks. The section's `source` is set to `liquid:<entryId>@<kitVersion>` (`config/schema.ts:263`, "never affects rendering"). `libraryRef` is **not** used: it is template-only and rebuilds `componentTree` from a tree (`schema.ts:266`).
- "Switch look" in the inspector: change to another entry of the same kit section, keeping the seller's text/image/link settings and blocks, changing only layout/style settings (same rule as `isDesignProp` today). Offered only while the section's code still matches the kit version named in `source` (hash check); a section whose code the seller edited in the IDE has no "Switch look".

### 5.2 Mapping 328 designs to kit sections

Per category, one subagent:
1. Reads every design in the category (and its preview shot), groups designs by structure, and proposes the kit sections and their settings (a small mapping table in the batch report: design id → kit section + preset, or "dropped, because ...").
2. Writes the kit sections (reusing existing kit sections where they fit: header, footer, heroes, collection grid/rail, products grid/rail, story, promises, steps, newsletter, about/contact/FAQ pages), then the entries.
3. Tests: schema valid and within limits, settings in both languages, ≤ 64 KB / 32 KB, renders with an empty store and a full store, RTL and LTR, no `<script>`, entry ids pinned.
4. Screenshots: each entry at 390 and 1440 px, ar and en, against the old design's shot, for my review.

Interactive designs (sliders, popups, tabs, accordions, countdowns, video): use the code actions the renderer already supports for code sections (`code/code-actions.ts`: slides, steps, ...). A design that needs something code sections can't do yet is listed, and the renderer gains the action first (its own task, tests), never seller JS.

Categories and order (by use): hero, products, categories, image-text, testimonials, features, promotions, newsletter, faq, gallery, video, brands, statistics, rich-text, page-header, contact, about, blog, services, bundles, finder, payment, loyalty, tracking, cart, popups, headers, footers. Product-page designs wait for F-143h.

### 5.3 Editor

- **Which sections:** every Liquid section (`isLiquidSection`, `templates/_liquid.ts:29`): library entries, Liquid template sections, the seller's own F-121 code sections and "Convert to code" output. Store elements drawn inside code (`code/drawn-code.client.tsx`) are no longer selectable on the canvas; their options move to the section's settings. This is the owner's "editing sections will be from inputs or AI chat". Tree sections keep today's behaviour.
- **Liquid sections:** clicking a section in the canvas selects the *section* (not an element); the inspector shows its schema inputs and blocks, the section shell settings that exist today (colours, width, padding, animation, hidden), and "Switch look". The canvas shows section handles only: drag to reorder, duplicate, hide, delete. The style panel, element popover, resize handles and in-section drop targets are off for Liquid sections.
- **Inline text:** clicking a text inside a Liquid section focuses its setting input in the inspector (the section's markup carries `data-setting` ids, which the kit adds). No on-canvas element editing.
- **Add panel:** while the `liquid_library` platform switch is on (global, every seller, old and new; it needs `code_sections` and `code_blocks` on, like `liquid_templates`, `platform-switches.lib.ts:28`), it lists `LIQUID_LIBRARY` only, for every store, including old stores. Tree designs leave the Add panel (they stay in code to render old stores and for templates not yet converted, until F-143l). With the switch off, the Add panel is unchanged.
- **Old tree sections** (existing stores): unchanged editor behaviour, plus an inspector notice "This is an older section. Replace it with a new one to edit it with settings." Nothing is converted automatically.
- **Code editing:** the IDE (F-121) stays for sellers who open code; it is not needed for everyday edits.

### 5.4 AI chat

New tools on the **existing** editor agent (F-142x, streaming, behind `editor_agent`, `ai-chat/ai-chat.types.ts`), using its ops and undo markers, credits and cost logging: add an entry, move/remove/duplicate a section, set settings, add/move/remove blocks. Every change is validated against the section's schema (types, options, ranges, block limits) before it reaches the draft; an invalid change is refused with a message. No new AI path. Rule 20 applies as it does to the agent today (capped inputs, daily cap, cost measured and logged). Code edits by AI stay as they are today (F-121/F-142).

### 5.5 Templates

When a kit section the 9 existing Liquid templates use changes (new settings, `data-setting` marks, layouts), those templates move to the changed section in the same commit, with snapshots updated deliberately and card shots re-shot (rule 17), so templates and the library never drift. F-143k (the ~80 niche templates by industry) and F-143l (six native themes, Classic as a faithful copy, retire trees) continue, now using only library kit sections. A template may still have 0–3 bespoke sections (F-143 rule). Order: library categories first (hero, products, categories, ...), then template batches, so templates build on the finished library.

## 6. Rollout

0. Foundations: rule 17 + skill update; `LIQUID_LIBRARY` structure, entry type, insert and switch-look; Add panel reading it behind the `liquid_library` platform switch (off); editor section-only mode for Liquid sections; `data-setting` focus; tests.
1. Pilot categories: hero, products, testimonials. Shown to the owner in the editor before the batches.
2. Batches: the other categories, up to 3 agents at once, one category each; review, checks, commit per category.
3. AI chat schema tools.
4. Template batches (F-143k, F-143l).
5. Turn the switch on (owner), docs pages ar/en (rule 22) with `docs:bundle`, changelog entry (rule 24), ROADMAP.

No migration (no schema change is planned; if one turns out to be needed it is stopped and asked, rule 4). No push or deploy until the owner says so.

## 7. Acceptance criteria

- The Add panel (switch on) shows only Liquid entries; each inserts a working section on an empty and a full store, ar and en, 390–1440 px, no sideways overflow.
- Everyday edits (text, image, link, colours, layout, columns, items) work from inputs with no code.
- A Liquid section can't be edited element by element; an old tree section edits exactly as before.
- The AI chat can make the same edits through settings, and an invalid change is refused with a message.
- All existing tests pass; no snapshot weakened to pass; new library guards in place.
- Every dropped look is listed with a reason in its batch report and in ROADMAP.

## 8. Calls made (owner can override)

- Existing stores: option (c), keep the old element editor for old tree sections; no conversion.
- About 50–70 kit sections with presets as library entries, rather than one file per old design.
- Behind a platform switch until the library is complete.
- Product-page sections wait for F-143h.
- Pilot categories: hero, products, testimonials.
- Added after the builder check: inserted sections are copies, tagged by `source` (not `libraryRef`); section-only editing applies to every Liquid section, including sellers' own code sections; the `liquid_library` switch is global and makes the Add panel Liquid-only for old stores too; the AI work extends the existing editor agent; templates follow kit changes in the same commit.
