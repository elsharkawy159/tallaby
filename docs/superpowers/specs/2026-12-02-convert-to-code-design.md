# Convert to code: every library section as Liquid (F-121)

Owner, 2026-12-02: "can you convert all of our sections to be liquid? use subagents".

**Goal.** `treeToCode` (`packages/store-sections/src/code/from-tree/`) converts every library section into a readable Liquid file that looks and works the same. Today 140 of 328.

**Not decided here.** Whether templates and the library themselves ship as Liquid to new sellers. Nothing in this work changes `DESIGNS`, `CODE_TEMPLATES` or a stored section by itself (CLAUDE.md rules 12 and 17); the owner decides that afterwards.

## Rules for all of it

1. **Exact or refused.** A section that would lose something gives a blocker, never a worse copy. Proof: `scripts/compare-code.mjs` (looks) and `from-tree.test.tsx` (texts, links, photos).
2. **No seller JavaScript** (rule 9). Behaviour comes from our own runtimes through checked attributes, or from store elements (below). `sanitize-code.ts` stays the only boundary; every new tag or attribute is an allowlist entry with a checked value and has cases in `xss-corpus.test.ts` and `sanitize-code.test.ts`.
3. **One store's data** (rule 5). Liquid reads only what the host loaded for the request's store, in the page's one up-front load (`nodeCodeCatalogQueries` / `collectCatalogQueries`). Rendering never starts a query. Caps stay.
4. **Additive.** Code sections sellers already have keep rendering the same; `LIQUID_API_VERSION` stays 1.
5. The converter stays pure and browser-safe (`import/boundaries.test.ts`).

## Three ways to keep behaviour

| What | How | Files |
|---|---|---|
| Store records (products, categories, posts) | Liquid loops over a list setting that can hold a **source** (newest, best sellers, a category…), not only picked ids | `from-tree/lists.ts` |
| Page parts (header, footer, contact, accordions, social) | HTML with the store's own data from `shop`, `menu`, `routes` | `from-tree/parts.ts` |
| Parts that need our components (video, forms, countdown, search, language switch…) | A **store element**: a Liquid tag with a fixed list of types and checked arguments, drawn by the renderer's own component in that place | `from-tree/interactive.ts` |
