# Theme files on Tallaby Classic: technical design (F-148, steps 1 to 3)

Approved by the owner 2026-12-30: "Build folders, missing pages and product page
on Classic; other themes wait". Comparison and target tree:
[`docs/themes/file-structure.md`](../../themes/file-structure.md). It follows L1 to
L10 of [the premium themes plan](2026-12-16-premium-themes-and-motion-plan.md).

## Goal

A store that starts from Tallaby Classic has every shop page as an editable
Liquid page, built from shared section files and snippets. Classic looks the
same as today. Other templates and existing stores don't change.

## What the code says today

- A page stores a full copy of each section (`code` node: `source`, `css`, schema,
  values). Nothing is shared between pages.
- `store_pages.kind` has a check constraint: only `page` and `product` (0100).
- `store_design_systems` has fixed columns; an unknown top-level key is dropped on save.
- `include`, `render`, `layout`, `section` don't parse in the Liquid engine.
- `{% store_element %}` already draws Tallaby's own React parts inside Liquid.

## Decisions

1. **Switch.** `theme_files`, off by default, needs `code_sections`. Off: no new
   page is created or drawn, and every route draws what it draws today.
2. **Snippets.** `{% render 'name', key: value %}` with an isolated scope. The
   source comes from a map passed with the render, never from a file system.
   Names are literals, so what a section uses is known when it is saved.
   Depth is limited and a cycle is refused. All snippets share the section's
   time, memory and output limits.
3. **Page kinds.** `collection`, `list-collections`, `search`, `cart`, `blog`,
   `article`, `not-found`, `login`, `account`. At most one of each. Never in a
   menu, never at `/<slug>`, never deleted or renamed. One helper answers "is
   this a normal page", in place of today's `kind === "product"` checks.
4. **Main parts stay ours.** New store elements draw the existing components:
   product gallery, price, options, buy box and reviews; catalog filters and
   grid; cart; login and account forms. Liquid places and styles them. A page
   kind only accepts its own main elements.
5. **Fallback.** A page that is missing, empty or fails to draw its main
   element gives today's fixed page. Shoppers can always buy.
6. **Storage.** Shared sections, snippets, settings, words, layout and theme CSS
   are one validated `theme` document per store, copied into each published
   revision. Pages point to a section file by name and hold only their values.

## Database (needs the owner's approval before it runs anywhere)

One additive migration: the wider `kind` check, one row per new kind and store,
and `store_design_systems.theme jsonb` (nullable). Existing rows are untouched.
Drizzle selects every column, so it must be applied **before** the code deploys.

Rejected: storing the files in a hidden page or behind a reserved slug. It needs
no migration, but older code would list them as normal pages, and a seller may
already have a page called `collection`.

Undo: turn the switch off. The column and the wider check can stay.

## Order

1. Snippets in the engine. 2. Page kinds and the helper. 3. Store elements and
the fallback. 4. Classic's files. 5. Migration, saving and publishing.
6. Editors and ZIP. Steps 1 to 4 need no database change.

All six are built (2026-12-30), not deployed. As built:

- `list-collections`, `login` and `account` are allowed by the database but Classic has no such page.
- The layout is fixed and not a file. The header and footer stay element trees, so sellers keep their options.
- Shared files can't be created or deleted in the editor; a ZIP can add them.
- The AI changes a shared section's settings and texts, not its code.

## Never

Seller JavaScript, code on checkout, changes to `place-order.ts`, a changed look
for Classic, or a changed existing store.
