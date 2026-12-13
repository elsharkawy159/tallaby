# Liquid niche templates: redesign of the ~85 niche templates

Status: approved by the owner 2026-12-13; foundations and the three pilot themes built 2026-12-13 (not deployed), see ROADMAP F-143. Owner request (2026-12-13): "Redesign all ~85 niche templates to be built with Liquid", trendy, Shopify-style, clean folder structure and clean code.

## 1. Intent

Tallaby's niche templates are element trees (`defineDesign`, 28.5k lines in 84 `templates/<key>/index.ts` files). Only six are written natively in Liquid (`noura`, `dafa`, `mihna`, `jouri`, `yasmin`, `khodra`), and each of those is 60-77 KB of its own copy of hero, grid, footer and styles, with no niche-pack support.

The owner wants every niche template to be a Liquid theme that:
- looks current and polished, like a good Shopify theme (editorial type, generous whitespace, real product grids, mobile first, RTL-safe);
- is clean, editable code a developer can read, and fits themes.tallaby.com and later premium themes;
- still gives every seller their own niche's photos and copy (F-139 niche content kit).

## 2. Goals, non-goals, anti-goals

Goals
1. Each of the 83 niche templates (and the 84 `CODE_TEMPLATES` minus Tallaby Classic, minus the six already native, which get a design pass last) is rebuilt as a Liquid theme with its own look: its own palette, type, radius, home order and at least one bespoke section.
2. One shared, well-built Liquid section kit, so no template re-implements a header, hero, grid or footer.
3. Niche packs keep working: a store's niche still picks the photos and copy.
4. Same quality bar as today (store-templates skill): no fake facts, no offers, no people in photos, a real products grid on the home page, at most 9 home sections, 390/768/1280/1440 px checked in ar and en.

Non-goals
- Tallaby Classic (`DEFAULT_TEMPLATE`) is converted last as a faithful Liquid copy with the same look; a redesign of it needs a separate owner approval (CLAUDE.md rule 12).
- No migration, no change to any store's own site (stores keep their own copies; a code change never alters them).
- No JavaScript from sellers or templates (rule 9): Liquid, HTML and CSS only.
- Landing themes (F-132) and premium themes (F-122g) are separate work.

Anti-goals (a failure even if tests pass)
- 85 near-identical themes with different colours.
- Copy-pasted section code per template (the `noura` pattern at 85x).
- Losing niche-pack content, or the seller's ability to edit settings in the builder.

## 3. Constraints (read from the code)

- A Liquid section is one `code` node: Liquid + `{% schema %}` + `{% stylesheet %}`, built by `liquidSection()` (`templates/_liquid.ts`); rendered server-side by liquidjs under parse/render/memory limits; HTML cleaned, CSS scoped; never on checkout.
- **No runtime sharing (checked in `code/liquid.server.ts`):** `include`, `render`, `section` and `sections` are blocked in code sections, there is no file system, and a section's source is capped at 64 KB. So "the kit" is shared at build time only: kit sections, snippets and CSS are TypeScript functions that compose a section's final file string (as `noura` does with `${styles}`), and every stored section is self-contained. Fixing a kit section changes future installs, never existing stores.
- Templates still must satisfy `testLiquidTemplate`, `products-grid.test.ts`, `template-rules.test.ts`, `no-discounts.test.ts`, `niche-templates.test.ts` and the snapshot/field tests.
- Niche packs fill the content kit (`editions/kit.ts`); today's Liquid templates declare no `edition`.
- `.claude/skills/store-templates` and `CLAUDE.md` rule 17 say "templates are written as trees". Approving this design replaces that rule for niche templates with "niche templates are Liquid themes on the shared kit"; the skill, `docs/template-rules.md` and rule 17 are updated in the first commit of the pilot.
- Agent limits (rule 21): at most 3 subagents at once; every result is reviewed by me against `git diff` and the checks re-run before a commit on `main`; no worktrees, no branches (rule 23).

## 4. Approaches considered

A. Hand-write each of 85 as a standalone Liquid theme (the `noura` pattern). Best per-theme freedom, but about 5 MB of duplicated code, inconsistent quality, and every future fix touches 85 files. Rejected.

B. Shared Liquid section kit + a small theme folder per niche (recommended). Each template is tokens + a home composition + settings mapped from the niche content kit + one to three bespoke sections. Real per-niche identity, one place to fix a hero, small reviewable diffs.

C. Auto-convert the existing trees with `code/from-tree` and polish. Fast, but keeps the old design, which is the opposite of the request. Used only as a reference to carry over each niche's section order and demo catalog.

Chosen: B. (How it is built is my call; the owner chose the scope: all 85 niche templates in Liquid.)

## 5. Design

Folder structure (inside `packages/store-sections/src/templates/`):

```
kit/                      shared Liquid sections, written once
  sections/               header, footer, announcement, hero-split, hero-full, hero-editorial,
                          collection-grid, products-grid, products-rail, story, promises,
                          gallery, faq, contact, newsletter, product-page, ...
  snippets/               product-card, price, rating, button, section-heading
  styles/                 base.css (reset, tokens, type scale, motion), per-section css
<key>/
  index.ts                the TemplateDefinition (name, niche, demo, pages)
  theme.ts                tokens: palette, fonts, radius, container, product stage, motion
  home.ts                 ordered home sections and each one's settings
  sections/               bespoke sections only (0-3), same file shape as the kit
  demo.ts                 demo store and catalog (as today)
  <key>.test.ts           testLiquidTemplate(...) + the template's own checks
```

Rules for the code:
- Kit sections take everything through schema settings (text, images, links, lists), so a template changes a section by settings and tokens, not by forking it.
- A bespoke section exists only when no kit section can do it. Two templates never share a bespoke section; if two want it, it moves to the kit.
- Every kit section has settings for both languages, logical CSS properties only (start/end), no uppercase or letter-spacing on Arabic, a mobile layout first, and respects `prefers-reduced-motion`.
- Section source stays in TypeScript modules exporting the file string (it works today in every runtime). The pilot's first task checks whether real `.liquid` and `.css` files can be imported in Next, vitest and the dashboard bundle; if yes, the kit switches to real files, which is nicer for developers.

Niche content: a template declares a `bind` map from content-kit slots (`editions/kit.ts`) to section settings, and `applyEdition` fills them. A pack that fills the kit works on any new theme of its industry, so no pack is rewritten. Niches with no pack yet keep their demo content until their pack is built (F-139f), exactly as today.

Design direction (applied with the `frontend-design` skill per theme): each theme gets a one-line concept and a distinct system (type pairing, colour, shape, rhythm) chosen from its niche, for example editorial serif for fashion, dense and clear for electronics, warm and soft for kids. Themes of one industry must differ in home order and hero, not only colour. Trends used: large display type, asymmetric splits, tight product grids with quiet cards, soft motion on reveal.

Snippets (`product-card`, `price`, `button`, `section-heading`) are build-time partials the kit functions splice into a section's Liquid; they are not `{% render %}` calls. Each kit section must stay well under 64 KB with its CSS.

Calls made while writing this (builder check, 2026-12-13): packs already fill the kit slots in `editions/kit.ts` (not tree field names), so `bind` is a small adapter from slots to section settings, not a pack migration; the in-scope list is every distinct template in `NICHE_TEMPLATES` (counted from the code at plan time, Tallaby Classic excluded, the six native themes included in the final design pass); tree-specific guards (`look-guard` fixtures, tree snapshots) are retired with their tree in the same commit, and every guard that is about content (no offers, no fake facts, products grid, bilingual, kit slots) stays and must pass for the new theme.

## 6. Rollout

0. Foundations: kit core (header, footer, hero-split, products-grid, collection-grid, story, newsletter, product page), tokens and base CSS, `.liquid` file-loading check, `bind` + edition support for Liquid templates, rule/skill/doc updates.
1. Pilot (3 templates, one each from fashion, beauty, food): built, shot, and shown to the owner in the browser. Batches start only after the owner approves the pilot.
2. Batches by industry (about 6-10 templates each, up to 3 agents at once, each agent one industry). Per template: build, run the checks (`pnpm lint`, `typecheck`, `test` filtered), re-shoot card screenshots (ar/en, desktop/phone), review the diff, commit by path on `main`.
3. The six native Liquid themes get their design pass and move onto the kit.
4. Retire each tree template as its Liquid replacement ships. The template key stays so install records keep resolving; the old tree is deleted in the same commit.
5. Docs in the same change as each batch (rule 22), one changelog entry per released batch (rule 24), ROADMAP entry (rule 19).

No push or deploy: one push at the end, when the owner says so. This is many sessions of work; the owner can stop after any batch with the repo consistent.

## 7. Acceptance criteria (per template)

- Builds as Liquid, passes `testLiquidTemplate` and all template tests with no snapshot weakened; no fixture edited to pass.
- Home: one hero, categories next, at most 9 sections, a real products grid (4 across desktop, 2 on phone), a photo-led break between product sections, newsletter or a light section last.
- Checked at 390, 768, 1280, 1440 px in ar and en, no sideways overflow; contrast per `design-system.md`.
- Niche packs of its industry still validate against it.
- Card screenshots re-shot and committed with it.

## 8. Calls for the owner to check

**Approved by the owner 2026-12-13:** all templates become Liquid code; settings-based editing replaces per-element editing; every seller who picks a template gets the Liquid version.

- Tallaby Classic (owner: "all of our templates") is converted last, as a faithful Liquid copy that looks the same; any redesign of it needs a separate approval (rule 12). This replaces the "Classic out of scope" non-goal above.
- Old tree versions are deleted once their Liquid replacement ships (stores keep their copies).
- `.liquid` real files vs TS strings is decided by the pilot, not now.
- The pilot trio is fashion, beauty and food; change it if you prefer others.
