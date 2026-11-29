# Tallaby themes: theme package, code editor and visual builder on one source

- **Feature:** ROADMAP.md F-117 (owner request 2026-11-29).
- **Status:** **APPROVED by the owner 2026-11-29** (D1–D12 in §5, open questions answered in §26). P0 (spikes and spec freeze; no migrations, nothing user-facing) authorized the same day; every later phase needs the owner's go after P0's results.
- **Builds on:** F-101 code sections (`docs/superpowers/specs/2026-11-20-code-sections-design.md`, live since 2026-11-26), the element-tree builder (`docs/website-builder.md`), rule 17 sections, the publish/revision model (`packages/lib/src/store-sites/server.ts`).
- **Reference:** Shopify theme architecture (internal reference only; never named to sellers or shoppers, F-101 §11.8).

---

## 1. Executive summary

Tallaby already has most of a theme engine. It has no **theme**: a versioned set of files a store owns. This plan adds that layer without a rewrite.

- **One theme package, two section kinds (D1).** A theme is a Shopify-style folder of files: `layout/`, `templates/*.json`, `sections/`, `blocks/`, `snippets/`, `assets/`, `config/` and `locales/`. A section in a JSON template is one of three kinds:
  - a **Liquid file** from the theme;
  - an **element tree** (`@tree`), drawn by today's React renderer;
  - a **Tallaby built-in** (`@tallaby/...`), such as the main product, cart or blog.
- **Existing stores are wrapped, not converted (D4).** A one-time migration writes each store's current draft and live site into its own store theme, with the same trees and the same renderer. A golden test proves the HTML is identical. No design is rewritten to Liquid. Conversion is per section and on demand (D12).
- **Theme files are the single source of truth.** The visual builder edits the JSON templates, section groups and `settings_data.json`. The code editor edits every file. Both use the same file store, the same optimistic version check and the same validator.
- **Storage (D5):** text files are stored once as content-addressed blobs in Postgres. A theme version is a manifest `{path → sha256}`. Publish is one transaction that flips a pointer, and rollback flips it back.
- **Theme library (D7):** each store has 1 live theme and up to 10 drafts. Drafts can be installed, duplicated, previewed through a signed link, published and rolled back.
- **Editor (D6):** CodeMirror 6, already in the repo, grows into a browser IDE. It gets a file tree, tabs, search and replace, history with diff and restore, a problems panel, autocomplete and a live preview.
- **No seller JavaScript in the MVP (D2).** Interactivity comes from first-party **Tallaby web components** (`<tallaby-product-form>`, cart drawer, carousel, tabs and so on) and the **`window.Tallaby` SDK** over a versioned REST API. Theme JavaScript comes later, only for reviewed themes, after storefronts move to an isolated domain (§17.3).
- **Cart is themable, checkout is not (D8).** Checkout, payment, auth and orders stay Tallaby pages, styled only by the theme's colours, fonts and logo.
- **Every seller gets code access, with no plan gating (D3).**
- **Tailwind per theme (D10):** at save and publish, the server compiles each theme's own Tailwind CSS.
- **Theme updates (D9):** an update arrives as a new draft theme. A 3-way merge runs per file, and conflicts are reviewed in a diff view.
- **MVP (D11):** sellers and their developers, in the browser, with ZIP import and export and one official Liquid starter theme. The CLI, GitHub sync, the developer portal and the marketplace come later.

The MVP is phases P0 to P6, roughly 21–29 engineer-weeks (§22). Every phase ships behind the `themes_engine` platform switch, and per store, with the legacy render path kept as an instant fallback until cutover is finished.

---

## 2. Current architecture analysis (checked in code 2026-11-29)

### 2.1 What exists and is reused

| Area | Today | File(s) | Fate |
|---|---|---|---|
| Section model | `SectionInstance` with an element tree (`ComponentNode`, 59 rendering types of the 94 allowed, ≤400 nodes, depth 12) | `packages/store-sections/src/config/schema.ts:26-71,126,239`; `src/elements/registry.ts:65,348,1438` | **Reused as `@tree` sections** unchanged |
| Renderer | `renderNode` / `renderElementTree`: hook-free server React; host injects client islands (`ctx.renderAddToCart`, wishlist); 6 client runtimes (carousel, motion, menu sheet, bottom nav, photo tools, motion replay) | `src/elements/render.tsx:645,1228-1247,1269`; `src/render/*-runtime.client.tsx` | **Reused**; the runtimes are also exposed to Liquid through web components |
| Styles | fixed Tailwind v4 classes (picked up by `packages/ui/src/styles/globals.css` `@source`), whitelisted `StyleValues` → one `<style>` per page (`collectPageCss`), `--sf-*` tokens from `designSystemToTokens` | `src/elements/style.ts:20,88,646`; `src/core/theme.ts:75` | Reused for tree sections; the tokens become the standard theme settings |
| Liquid | `code` element: liquidjs 10.30, no fs, `ownPropertyOnly`, `strictFilters`, escape-by-default, 64 KB source, 50 ms, 1e6 memory, 1,000 items, output caps (128 KB / 4,000 tags / depth 128), LRU 500 parsed templates, 16 allowed tags, objects `section/block/product/collection/shop/request/routes/settings/localization` (`LIQUID_API_VERSION = 1`), filters `money*`, `image_url`, `image_tag`, `link_to`, `placeholder_svg_tag`, `t`, `handleize`; one-file format with `{% schema %}`/`{% stylesheet %}`, 21 setting types, 1 level of blocks, presets; allow-list sanitizer; postcss scoper; XSS corpus; DoS benchmarks; kill switch `code_sections` | `packages/store-sections/src/code/*` (13 source and 12 test files) | **Core of the theme engine.** The config, sanitizer, filters and DTOs move into or are shared with `packages/theme-engine` |
| Templates | 84 code templates (Classic + 83 built from 163 of 328 shared library designs via `fromLibrary`/`libraryRef`); 83 niches, 34 packs, 35 edition-ready looks; DB template tables dropped (0109) | `src/templates/catalog.ts:108,154,157`; `src/templates/_library.ts:94`; `src/designs/index.ts:54` | Each becomes a **built-in theme package**, generated from code at install (§9.3) |
| Site config | `siteConfigSchema {schemaVersion, designSystem, header, footer, settings{defaultLocale, locales}, pages[]}`, `validateSiteConfig` (2 MB, 400 KB code per page), `validatePageContent` | `src/config/schema.ts:396`; `src/config/validate.ts:110,262` | Mapped 1:1 into theme files (§15A) |
| Storage | `store_pages.draft_content` jsonb + `draft_version`; `stores.shared_header/shared_footer/chrome_version`; `store_design_systems` (+`version`); `store_site_revisions.snapshot` (whole config); `stores.published_revision_id` | `packages/db/src/drizzle/schema.ts:2695,2781,2799,2832` | Kept as the legacy path, then frozen after cutover (§16) |
| Publish | one transaction: lock store, validate, insert revision max+1, move pointer; restore = copy a revision into drafts; no pruning | `packages/lib/src/store-sites/server.ts:326-391,399,826,847` | Same pattern for theme revisions; rollback becomes a pointer flip |
| Preview | signed token (≤15 min, `draftKey` hash) → Draft Mode + httpOnly `tallaby_store_preview`, `private, no-store`, noindex | `apps/ecommerce/app/api/store-preview/route.ts`; `lib/store-site/preview-token.ts`; `proxy.ts:40-46` | Extended with `themeId` + manifest hash and shareable links (§12) |
| Editor | `packages/store-editor`: `EditorAdapter` contract, zustand + undo, iframe canvas, Layers, Add panel, Drag & Drop (`@dnd-kit`), Content/Style inspector, per-device `breakpointStyles`, Brand panel, CodeMirror 6 Liquid tab (lazy, server preview at 600 ms, no custom autocomplete), schema → Content tab (`code-inspector.client.tsx:140-186`), sortable blocks editor, editor AI agent (14 section ops) | `packages/store-editor/src/**`; `apps/dashboard/app/[locale]/(builder)/stores/[storeId]/editor/**` | **Reused.** The adapter is pointed at theme files; the IDE is a new surface on the same package |
| Caching | `createCachedQuery` over `unstable_cache`, tags `storeTags.site`, broadcast to peers; published site cached 1 h; pages render per request; no full-route cache; per-instance cache (one storefront instance); no Redis | `packages/cache/src/*`; `apps/ecommerce/lib/store-site/published-site.server.ts:9-17` | Same pattern with a new `storeTags.theme` |
| Storefront routes | tree-rendered: home, builder pages, catalog grid, product page (when the site has one); fixed React: cart, checkout, auth, profile, orders, blog, CMS; `PASS_THROUGH` list | `apps/ecommerce/lib/storefront-routing.ts:76-86,157-222`; `app/[locale]/(shop)/storefront/[subdomain]/**` | Theme templates take over home, product, collection, search, page, blog, cart and 404 |
| Commerce | server actions only: `actions/cart.ts`, `wishlist.ts`, `storefront-search.ts`, `products.ts`, `order.ts` | `apps/ecommerce/actions/*` | Logic moves into lib functions behind a new REST v1 for the SDK (§13) |
| Security | CSP from the proxy: enforced `object-src 'none'; base-uri 'self'`; report-only `form-action`/`frame-src`; no `script-src`; `.tallaby.com` session cookie shared with the dashboard; checkout on the store host | `packages/lib/src/security/csp.lib.ts`; `packages/lib/src/storefront/cookie-domain.lib.ts:11-16` | These shape the JavaScript policy (§17.3) |
| Hosting | storefront, dashboard, admin, backend and marketing on Hetzner/Coolify (one instance each); Cloudflare in front (cache rule only for `/_next/image*`); custom domains through Cloudflare for SaaS; shipping and 2 legacy custom domains on Vercel | `docs/plans/hetzner-migration.md` §7.10 | §14 |
| Plans | Free/Pro differ in stores, AI credits, emails and fee; the editor has no plan gate | `packages/lib/src/plans/index.ts` | No gating for themes (D3) |

### 2.2 Gaps compared with a theme system

1. No theme entity: a store has one site, not a library of themes.
2. No files: no layout, snippets, assets or locales; no multi-file editing.
3. Liquid supports only one standalone section: no `render`, `section`/`sections`, `content_for`, `paginate`, `form`; blocks one level deep; no `cart`/`customer`/`collections`/`pages`/`search` objects.
4. No public storefront API or SDK (server actions only).
5. Rollback is "copy into drafts and publish again", not instant.
6. No revision panel inside the editor (it exists only on the Website overview page).
7. No CSS build for seller code beyond scoped `{% stylesheet %}`.

### 2.3 Rules this plan touches

- **Rule 17** ("templates and sections are code-only") **must be amended** at implementation: built-in themes stay sourced from code, but a store's theme becomes seller-owned files. Tree sections are still written with `defineDesign`. Wording in §26 Q5.
- **Rule 9** (no seller JavaScript) **is unchanged for the MVP**. It gains one allow-list: first-party `tallaby-*` custom elements with fixed attributes (§11.2). The later JavaScript phase (P9) needs a new rule text.
- **Rule 5, tenant isolation:** every new query is scoped by `store_id` with an ownership check; the store comes from the host on storefronts.
- **Rule 6:** additive migrations from `0193`.
- **Rule 8:** caching by store and seller.
- **Rule 12:** the default template is unchanged.
- **Rule 13:** ar/en for every string.
- **Rule 20:** AI conversion and generation go through `generateStructured`.

---

## 3. Existing theme and section inventory

| Item | Count | Source |
|---|---|---|
| Code templates (`CODE_TEMPLATES`) | 84 (Classic + 83 library) | `templates/catalog.ts:154` |
| Templates built with `editionTemplate` (edition-ready looks) | 35 | `editions/apply.ts:274` |
| Niches / industries | 83 / 17 | `editions/niches.ts:567` |
| Niche → template rows | 83 (37 `ready`, 46 `own`; 34 name an edition) | `editions/niche-templates.ts:37` |
| Edition packs | 34 (9 industry folders, one look each) | `editions/index.ts:56` |
| Library designs (`DESIGNS`) | 328 in 29 categories (304 files) | `designs/index.ts:54` |
| Designs used by templates | 163 distinct, 762 `lib()` calls; top: `products-category-carousel` 70, `products-grid` 41, `categories-photo-tiles` 17, `hero-halves` 15, `categories-chips` 15 | `templates/**` |
| Classic hand-written designs | 21 | `templates/classic/*` |
| Element types that render | 59 (of 94 allowed) | `elements/registry.ts:65` |
| Client runtimes | 6 | `render/*-runtime.client.tsx`, `motion-replay.client.ts`, `scroll-engine.client.ts` |
| Code section objects / custom filters / tags | 10 / 10 / 16 | `code/liquid-objects.ts:98`, `liquid-filters.ts:211`, `liquid.server.ts:68` |
| Editor agent ops | 14 | `agent/section-ops.ts` |

**Sharing:** templates already share designs, as template-owned copies with a `libraryRef`. Stores hold their own copies (drafts and revisions). A theme migration must therefore wrap **stores**, not templates: a store's copy may differ from any template. The 163 designs are never converted one by one for the migration (D12).

---

## 4. Shopify reference findings

Facts below are from shopify.dev pages read on 2026-11-29 (architecture, JSON templates, section groups, theme blocks schema, settings schema, CLI, Theme Store requirements, the online editor) and the Horizon licence. Inferences are marked.

### 4.1 Documented behaviour

- **Folders:** `assets`, `blocks`, `config`, `layout`, `locales`, `sections`, `snippets`, `templates` (+ `templates/customers`, `templates/metaobject`). No other subfolders. Only `layout/theme.liquid` is required to upload. Files merchants don't edit by hand (`templates/*.json`, groups, `settings_data.json`, locales) keep no comments.
- **JSON templates:** `sections` (map) + `order`, with optional `layout` and `wrapper`. Up to 25 sections per template and 50 blocks per section; up to 1,000 JSON templates; alternates such as `product.alternate.json`. Sections need `presets` to be addable in the editor.
- **Section groups:** `sections/header-group.json`, `footer-group.json` with `type` (`header|footer|aside|custom.<name>`), rendered with `{% sections 'header-group' %}`; same 25/50 limits; header and footer must be groups.
- **Theme blocks:** `blocks/*.liquid`, reusable across sections; a section uses local blocks *or* `@theme` blocks, not both; nesting up to 8 levels (excluding the section); `{% content_for 'blocks' %}` renders children; blocks can't read outer variables; `tag: null` needs the block attributes.
- **Settings:** `settings_schema.json` is categories with settings and `theme_info`; merchant values are in `settings_data.json`; section and block settings live in their own schema.
- **Assets:** `asset_url`; `.liquid` assets can use settings. **Locales:** `locales/*.json`, `t:` keys in schemas.
- **Editor and dev flow:** the online editor ("Customize") and code editor; development themes from the CLI (deleted after 7 days idle), unpublished themes, GitHub branch connection, ZIP upload.
- **CLI:** `theme dev`, `push`, `pull`, `check`, `info`; environments, `.shopifyignore`, CI tokens.
- **Theme Store:** average Lighthouse performance ≥ 60 and accessibility ≥ 90 (home, product, collection; desktop and mobile); required templates `theme.liquid`, `404.json`, `product.json`, `collection.json`, `cart.json`, `search.json`, `gift_card.liquid`, `settings_schema.json`, `settings_data.json`; no Sass or minified code; only the Skeleton theme is an approved base; **themes derived from Dawn or Horizon are not eligible**.
- **Horizon / Dawn licence:** use only for themes that work with Shopify; derived themes may not be distributed. → **Study only, never copy** (as in F-101 §11.1).
- **Not found in the pages read:** a per-store theme cap, per-file version history details.

### 4.2 Assumptions about Shopify internals (not documented, not relied on)

- Inferred: theme files are stored per theme with copy semantics and the editor writes JSON templates directly; Liquid renders on a Ruby (now partly Rust) engine with render-score limits. We do not depend on any of this.

### 4.3 Adopt, simplify, improve, avoid

| | Decision |
|---|---|
| **Adopt** | Folder layout; JSON templates as the source both editors share; section groups; section schema keys and presets (already in F-101); theme blocks with `content_for 'blocks'` and nesting; settings schema/data split; development/unpublished themes; ZIP format; a `check` validator; a CLI later |
| **Simplify** | No `.js.liquid`/`.css.liquid` assets; inline ar/en labels instead of `t:` schema keys (both accepted on import); fewer required templates (§9.2); no metaobject/customer templates in MVP; at most 1 live + 10 drafts |
| **Improve** | Instant rollback (pointer flip); per-file history with restore; 3-way merge on theme updates (Shopify has no built-in merge); built-in RTL and bilingual content; element-tree sections inside the same theme; server-side Tailwind; a validator that blocks publish |
| **Avoid** | Liquid on checkout; arbitrary theme JavaScript before isolation; promising Shopify compatibility; copying Dawn or Horizon; naming Shopify anywhere a seller or shopper can see (F-101 §11.8) |

---

## 5. Approved architectural decisions (owner, 2026-11-29)

| # | Decision | Chosen option |
|---|---|---|
| D1 | Theme model | **Hybrid package:** Shopify-style files; sections are Liquid files, element trees or Tallaby built-ins |
| D2 | Custom JavaScript | **None in the MVP; staged later:** Tallaby web components + SDK now; later isolate storefront cookies and domain with a nonce CSP, then JavaScript only in reviewed, signed themes, then for developers |
| D3 | Code access | **All sellers, no plan gating** |
| D4 | Migration | **Auto-wrap, invisible:** each store's draft and live site become its own store theme with no visual change |
| D5 | Storage | **Postgres + content-addressed blobs;** manifests per version; binary assets in object storage by hash |
| D6 | Editor | **Keep CodeMirror 6,** extended to a full IDE |
| D7 | Theme library | **1 live + up to 10 drafts;** atomic publish; instant rollback; per-file history |
| D8 | Cart/checkout | **Cart themable, checkout fixed** (styled by tokens only) |
| D9 | Theme updates | **3-way merge + review,** delivered as a new draft theme |
| D10 | CSS | **Per-theme Tailwind compiled at save/publish,** plus plain CSS assets and `--sf-*` tokens |
| D11 | MVP scope | **Sellers + developers in the browser;** CLI/GitHub, then developer portal and marketplace later |
| D12 | Liquid conversion | **On demand:** an official Liquid starter theme from scratch; a deterministic "Convert section to Liquid" exporter per section, checked by visual diff |

---

## 6. Proposed system architecture

### 6.1 Components

```text
                    ┌──────────────────────── apps/dashboard ────────────────────────┐
 Seller / developer │  Theme library   Visual builder (store-editor)   Code IDE       │
                    │        │                  │  JSON patches            │ files   │
                    │        └──────────┬───────┴──────────┬───────────────┘         │
                    │          server actions (packages/lib/src/themes/*)             │
                    │      ownership check · sha check · validate · history           │
                    └──────────────────────────┬─────────────────────────────────────┘
                                               │ Drizzle (transactions)
            ┌──────────────────────────────────▼──────────────────────────────────┐
            │ Postgres: theme_blobs · theme_versions · store_themes ·              │
            │           store_theme_revisions · store_theme_file_history           │
            │ Object storage: theme-assets (public, by hash, separate origin)      │
            └──────────────────────────────────┬──────────────────────────────────┘
                                               │ cached by revision id (immutable)
     ┌──────────────────────────── apps/ecommerce (storefront) ────────────────────────────┐
     │ proxy.ts: host → store → locale                                                    │
     │ Theme renderer (packages/theme-engine):                                            │
     │   live revision → manifest → route → template JSON → sections                     │
     │     ├─ Liquid section/blocks/snippets → liquidjs (restricted) → sanitize ──┐       │
     │     ├─ @tree → existing React renderNode ───────────────────────────────────┤ stitch│
     │     └─ @tallaby/* → built-in React sections (main-product, main-cart, …) ───┘       │
     │   layout/theme.liquid → sanitize → HTML AST → React (slots replaced)               │
     │ <head>, SEO, JSON-LD, CSP, pixels: owned by Tallaby                               │
     │ /api/storefront/v1/* (REST) ◄── window.Tallaby SDK ◄── tallaby-* web components   │
     │ cart/checkout · auth · orders: fixed Tallaby pages (checkout styled by tokens)     │
     └────────────────────────────────────────────────────────────────────────────────────┘
```

### 6.2 Request flow (live store)

1. `proxy.ts` resolves the store from the host (unchanged).
2. The page loads `stores.live_theme_revision_id`. While the switch is off, or the store has none, the **legacy path** renders as today.
3. Load the revision manifest and the blobs it needs: in-process LRU keyed by sha, plus `createCachedQuery` keyed by `(sellerId, storeId, revisionId)` with tag `storeTags.theme`.
4. Route → template: `/` → `index`; `/products/[slug]` → `product[.suffix]`; `/products?category=` and `/collections/[handle]` → `collection`; `/search` → `search`; `/[slug]` → `page[.handle]`; `/blog/**` → `blog`/`article`; `/cart` → `cart`; misses → `404`.
5. Collect data: tree sections declare `nodeCatalogQuery` as today. Liquid sections get request-scoped, store-scoped async **drops** with a per-page budget (§10.4).
6. Render every Liquid section and block (async, before React), then the layout. Stitch the results into a React tree with tree and built-in sections in their slots (§10.6).
7. Stream the response. Cache headers stay as today (dynamic). Edge HTML caching is P7.

### 6.3 Edit flow

```text
Visual builder op ──► JSON patch on templates/*.json | sections/*-group.json | config/settings_data.json
Code IDE save     ──► file write (path, content, baseSha)
                         │
                 lib/themes/write.server.ts
                   1. loadOwnStore(storeId, session seller)          (rule 5)
                   2. theme belongs to store; role = draft or live-draft
                   3. path guard + size caps + file-type rules
                   4. baseSha == current sha, else version_conflict
                   5. per-file validate (parse JSON/Liquid, schema)
                   6. upsert blob; update store_themes.manifest; append file history
                   7. async: recompile theme Tailwind (debounced, by input hash)
```

---

## 7. Proposed monorepo structure

```text
packages/
  theme-engine/                 NEW, server-first, no React except stitch
    src/format/                 theme.json, paths, file kinds, size caps, zod schemas
                                (templates, groups, settings_schema/data, locales,
                                section/block schema; reuses code/section-schema.ts)
    src/load/                   manifest → files (blob cache), revision cache
    src/liquid/                 environment (extends code/liquid.server.ts config),
                                in-memory fs (snippets/, blocks/), tags (section,
                                sections, content_for, render, paginate, form-lite),
                                filters (reuses code/liquid-filters.ts + asset_url,
                                stylesheet_tag, t with locale files), drops (§10.3)
    src/render/                 template resolver, section dispatcher (liquid | @tree |
                                @tallaby), layout, error fallbacks
    src/stitch/                 sanitized HTML → htmlparser2 AST → React with slots
    src/check/                  validator ("theme check"): errors vs warnings
    src/merge/                  3-way merge (text diff3 + JSON-aware merge for
                                templates/settings)
    src/zip/                    import/export with guards
    src/css/                    per-theme Tailwind compile + postcss sanitize
    src/wrap/                   legacy SiteConfig ⇄ theme files (both directions)
    src/convert/                tree section → Liquid exporter (P6)
    docs-data/                  objects.json, filters.json, tags.json (our API, used
                                by autocomplete, hover and the docs site)
  storefront-sdk/               NEW: window.Tallaby + tallaby-* web components
                                (plain TS, no framework, ≤ 25 KB gz target)
  store-sections/               unchanged role; src/code/* stays (inline code
                                sections inside @tree keep working) and exports its
                                Liquid config/sanitizer for theme-engine
  store-editor/                 + src/ide/* (file tree, tabs, search, history, diff,
                                problems, preview pane); adapter gains a `theme` group
  db/                           + tables (§8), src/themes/* queries
  lib/                          + src/themes/* services (install, write, publish,
                                rollback, duplicate, import/export, update/merge,
                                preview links), ownership checks
apps/
  dashboard/                    + stores/[storeId]/website/themes (library)
                                + stores/[storeId]/website/themes/[themeId]/code (IDE)
                                editor adapter writes theme files
  ecommerce/                    + lib/store-site/theme/* render path, /api/storefront/v1/*,
                                SDK script route, preview token with themeId
  admin/                        + read-only theme view per store, official theme
                                package registry view, per-store kill switch
  developers/                   FUTURE (developers.tallaby.com)
packages/cli/                   FUTURE (tallaby theme dev|push|pull|check)
```

**Dependencies to add at implementation (none now):**

| Dependency | Licence | Status |
|---|---|---|
| `htmlparser2` | MIT | already transitive via `sanitize-html` |
| `node-diff3` | MIT | new |
| `fflate` (ZIP) | MIT | new |
| `@tailwindcss/node` + `@tailwindcss/oxide` (pinned) | MIT | new |
| `prettier` + `@shopify/prettier-plugin-liquid` | MIT | worker, lazy |
| ~~`@shopify/codemirror-language-client` + `@shopify/theme-language-server-browser`~~ | MIT | dropped after S3; our own completion instead |
| `@codemirror/merge` | MIT | new |

---

## 8. Database schema changes

Migration **`0193_themes.sql`** is hand-written, idempotent and additive only. RLS is on with no policies, since every table is server-only (rule 6). It is mirrored in `schema.ts` and `relations.ts`. It does not run `drizzle-kit generate`.

```sql
-- Immutable text blobs, shared by content (dedupe across themes and stores).
theme_blobs (
  sha256        text PRIMARY KEY CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  bytes         integer NOT NULL CHECK (bytes BETWEEN 0 AND 262144),   -- 256 KB per text file
  content       text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Binary assets (images, fonts) live in object storage; this row records them.
theme_asset_objects (
  sha256        text PRIMARY KEY,
  bytes         integer NOT NULL CHECK (bytes <= 5242880),             -- 5 MB
  mime          text NOT NULL,                                         -- allow-list in code
  storage_path  text NOT NULL,                                         -- theme-assets/<sha>.<ext>
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Installable theme sources (Tallaby built-ins now; developer themes later).
theme_packages (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key           text NOT NULL UNIQUE,                                  -- 'tallaby-classic', 'starter'
  owner_kind    text NOT NULL DEFAULT 'tallaby' CHECK (owner_kind IN ('tallaby','developer')),
  developer_id  uuid NULL,                                             -- FUTURE (marketplace)
  name          jsonb NOT NULL,                                        -- {ar, en}
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active','hidden','retired')),
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Immutable package versions (the merge base for updates).
theme_versions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id    uuid NOT NULL REFERENCES theme_packages(id) ON DELETE RESTRICT,
  version       text NOT NULL,                                         -- semver
  manifest      jsonb NOT NULL,                                        -- {path: {sha, kind}}
  compat        jsonb NOT NULL,                                        -- {platform:1, liquidApi:1, tailwind:'4.x'}
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (package_id, version)
);

-- A store's themes (its library): one live, up to 10 drafts (cap in code).
store_themes (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id           uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  seller_id          uuid NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  name               text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  role               text NOT NULL DEFAULT 'draft' CHECK (role IN ('live','draft')),
  origin             text NOT NULL CHECK (origin IN ('wrapped','package','duplicate','import','update')),
  base_version_id    uuid NULL REFERENCES theme_versions(id) ON DELETE SET NULL,
  manifest           jsonb NOT NULL,                                   -- working tree {path: {sha, kind}}
  manifest_version   integer NOT NULL DEFAULT 1,                       -- bumps on every write
  merge_state        jsonb NULL,                                       -- conflicts during an update
  css_build          jsonb NULL,                                       -- {inputHash, assetSha, error?}
  last_revision_id   uuid NULL,
  created_by         uuid NULL REFERENCES users(id) ON DELETE SET NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  deleted_at         timestamptz NULL
);
CREATE UNIQUE INDEX store_themes_one_live ON store_themes(store_id) WHERE role = 'live' AND deleted_at IS NULL;
CREATE INDEX store_themes_store ON store_themes(store_id) WHERE deleted_at IS NULL;

-- Published, immutable snapshots of a store theme (rollback = pointer flip).
store_theme_revisions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id         uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  store_theme_id   uuid NULL REFERENCES store_themes(id) ON DELETE SET NULL,
  revision_number  integer NOT NULL,
  manifest         jsonb NOT NULL,                                     -- includes compiled CSS asset sha
  theme_name       text NOT NULL,
  message          text NULL CHECK (char_length(message) <= 200),
  published_by     uuid NULL REFERENCES users(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (store_id, revision_number)
);

-- Per-file history of a store theme (append-only; ≤ 50 entries per path, pruned in code).
store_theme_file_history (
  id              bigserial PRIMARY KEY,
  store_theme_id  uuid NOT NULL REFERENCES store_themes(id) ON DELETE CASCADE,
  store_id        uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  path            text NOT NULL,
  sha256          text NULL,                                           -- NULL = deleted
  op              text NOT NULL CHECK (op IN ('put','delete','rename')),
  renamed_from    text NULL,
  source          text NOT NULL CHECK (source IN ('code','visual','agent','import','merge','wrap','restore')),
  actor_id        uuid NULL REFERENCES users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX store_theme_file_history_path ON store_theme_file_history(store_theme_id, path, created_at DESC);

-- New columns.
ALTER TABLE stores      ADD COLUMN IF NOT EXISTS live_theme_revision_id uuid NULL REFERENCES store_theme_revisions(id) ON DELETE SET NULL;
ALTER TABLE store_pages ADD COLUMN IF NOT EXISTS template_suffix text NULL CHECK (template_suffix ~ '^[a-z0-9][a-z0-9_-]{0,49}$');

-- Platform switch row (insert-only, off).
INSERT INTO platform_switches (key, enabled) VALUES ('themes_engine', false) ON CONFLICT DO NOTHING;
```

**Notes:**

- `store_pages` keeps the page **content metadata**: slug, name, SEO, nav, kind, order. `template_suffix` points at `templates/page.<suffix>.json` (or `product.<suffix>.json`). A page's section layout lives in the theme.
- `draft_content`, `shared_header/footer` and `store_design_systems` stay. They become **read-only after a store's cutover** (§16) and are dropped only in a far-later destructive migration with owner approval.
- **Storage per store:** a wrapped theme is about 10–40 text files. Most are shared by sha with other stores that never changed them. Revisions store only manifests (about 2–8 KB).
- **Tenant safety of dedupe:** blobs are read only through a manifest of a theme the store owns. No API takes a sha from the client. A write always uploads the full content, so the "already exists" answer is never visible (no existence oracle).
- **Not used:** `store_site_revisions` and `published_revision_id` stay for the legacy path and for rollback during the transition.
- **Admin:** the existing admin store editor (reason gate) keeps working through the same adapter.

---

## 9. Theme file format specification (Tallaby Theme Format v1)

### 9.1 Layout

```text
theme/
├── theme.json                       manifest (required)
├── layout/theme.liquid              (required)
├── templates/
│   ├── index.json   product.json   collection.json   search.json   page.json
│   ├── cart.json    blog.json      article.json      404.json
│   └── page.<handle>.json  product.<suffix>.json     (alternates)
├── sections/
│   ├── *.liquid                     Liquid sections ({% schema %}, {% stylesheet %})
│   ├── header-group.json  footer-group.json          (required groups)
│   └── *.tree.json                  reusable element-tree section presets (optional)
├── blocks/*.liquid                  theme blocks (nestable)
├── snippets/*.liquid                render-only partials
├── assets/                          css, svg, png, jpg, webp, avif, woff2  (NO js in MVP)
├── config/settings_schema.json      (required)
├── config/settings_data.json        (required)
└── locales/ar.json  en.json         (+ ar.schema.json / en.schema.json optional)
```

### 9.2 Required and optional files

- **Required to publish:** `theme.json`, `layout/theme.liquid`, `templates/index.json`, `product.json`, `collection.json`, `404.json`, `sections/header-group.json`, `footer-group.json`, `config/settings_schema.json`, `config/settings_data.json`, `locales/ar.json`, `locales/en.json`.
- **Optional:** `search`, `page`, `cart`, `blog` and `article` templates. Without them, the built-in default (`@tallaby/main-*` in a default template) renders.

**Caps:**

| Limit | Value |
|---|---|
| Files | ≤ 500 |
| Text file | ≤ 256 KB |
| Text in total | ≤ 5 MB |
| Assets | ≤ 50 MB |
| Templates | ≤ 200 |
| Sections per template or group | ≤ 25 |
| Blocks per section | ≤ 50 |
| Block nesting | ≤ 8 levels |

### 9.3 `theme.json` (manifest)

```json
{
  "format": 1,
  "name": { "ar": "كلاسيك", "en": "Classic" },
  "key": "tallaby-classic",
  "version": "6.0.0",
  "author": "Tallaby",
  "compat": { "platform": 1, "liquidApi": 1, "tailwind": "4.1" },
  "locales": ["ar", "en"],
  "defaultLocale": "ar",
  "contentLocale": "ar",
  "previews": { "desktop": "assets/preview-desktop.webp", "mobile": "assets/preview-mobile.webp" },
  "support": { "url": "https://tallaby.com/help" }
}
```

Built-in themes are **generated from code** (`CODE_TEMPLATES`, rule 17 as amended) by `theme-engine/src/wrap` into a `theme_versions` row. This happens lazily the first time anyone installs that `key@version`, and idempotently, since the row is unique on (package, version). The code stays the source; the database holds immutable snapshots that serve as merge bases.

### 9.4 JSON templates and section groups

```json
{
  "layout": "theme",
  "sections": {
    "hero": { "type": "hero-banner", "settings": { "title": { "ar": "…", "en": "…" } },
              "blocks": { "b1": { "type": "button", "settings": {} } }, "block_order": ["b1"] },
    "t1":   { "type": "@tree", "tree": { "type": "custom-section", "props": { "root": { "type": "section", "children": [] } }, "translations": {} } },
    "main": { "type": "@tallaby/main-product", "settings": { "gallery": "thumbs" } }
  },
  "order": ["hero", "t1", "main"]
}
```

**Section types:**

| Type | Meaning |
|---|---|
| `<name>` | `sections/<name>.liquid` |
| `@tree` | Inline element tree. The same `SectionInstance` shape as today's `content.sections[]`, carrying `libraryRef`, styles and `customCss`, validated by the existing `componentNodeSchema` |
| `@tree:<file>` | A tree from `sections/<file>.tree.json` |
| `@tallaby/<id>` | A built-in React section with a Tallaby-defined schema |

**Built-in sections (MVP):** `main-product`, `main-collection` (grid, filters, sort, paging), `main-search`, `main-cart`, `main-blog`, `main-article`, `main-page`, `store-form`, `not-found`.

- **Localized values:** `{ "ar": …, "en": … }` or a plain string, the same as F-101.
- **Section groups:** `{ "type": "header", "name": "Header", "sections": {…}, "order": [...] }`, rendered by `{% sections 'header-group' %}`.

### 9.5 Section and block schema

The section schema is F-101 §11.3 (Shopify key names, 21 setting types, presets, `max_blocks`), extended with:

- `blocks: [{ "type": "@theme" }]` to accept theme blocks.
- `enabled_on` / `disabled_on` (template and group types).
- `limit`.
- `tag`, `class`.

A theme block file has the same `{% schema %}` format, plus `blocks` for nested children. Static blocks (`{% content_for 'block', type: 'x', id: 'y' %}`) are supported.

**New setting types:**

| Type | What it is |
|---|---|
| `color_scheme` | A preset from `settings_schema` |
| `font_picker` | Tallaby's curated font list, already in the Brand panel |
| `page` | A store page |
| `link_list` | Store navigation |
| `blog` / `article` | Blog content |

`html` and `liquid` setting types stay refused: no raw code inside setting values.

### 9.6 Global settings

- **`config/settings_schema.json`:** the first entry is `theme_info`; then categories of settings. A **Tallaby standard schema** defines the keys the platform understands: `colors.*`, `typography.*`, `spacing.*` (incl. `productStage`), `motion.*`, matching today's `designSystemSchema`. These keys feed `--sf-*` tokens, the checkout styling (D8) and emails. Wrapped themes use exactly this schema, so the current Brand panel keeps working. Custom themes may add any keys; their panel is generated from the schema.
- **`config/settings_data.json`:** `{ "current": { … }, "presets": { "Default": { … } } }`.

### 9.7 Locales

- `locales/<lang>.json` holds theme strings for `{{ 'cart.add' | t }}`.
- A missing key falls back to Tallaby's built-in storefront strings, which is today's `t` filter behaviour, then to the key itself.
- `*.schema.json` files are for schema labels (accepted on import; inline `{ar, en}` preferred).

### 9.8 Presets and assets

- **Presets:** section presets show in the Add panel; theme presets are the named entries in `settings_data.presets`.
- **Asset URLs:** `{{ 'logo.svg' | asset_url }}` → `https://<asset-origin>/theme-assets/<sha>.svg`, immutable, `Cache-Control: max-age=31536000, immutable`.
- **Compiled CSS:** `assets/theme.css` (seller CSS) plus the compiled `__tallaby/theme.tailwind.css`, which is generated, read-only and not in the manifest editable set.

---

## 10. Liquid rendering engine architecture

### 10.1 Placement

The engine renders **inside the current Next.js storefront** (D1), with no new service. The page server component awaits the theme render and returns React. Next.js keeps routing, `<head>`/metadata, SEO, JSON-LD, the CSP, pixels, consent, auth and every fixed page.

### 10.2 Environment

The engine starts from the F-101 `liquid.server.ts` config, which the security review already approved:

| Setting | Theme mode |
|---|---|
| fs | **In-memory read-only fs** over the theme's `snippets/` and `blocks/` only. Path normalize: reject `..`, absolute paths, `\`, NUL, URL schemes; extension forced to `.liquid` |
| Tags added | `render` (isolated scope, no `include`), `section`/`sections`, `content_for 'blocks'`/`'block'`, `paginate` (Tallaby drop pagination only), `form` (only `'product'`, `'newsletter'`, `'contact'`, `'localization'`, each emitting a **Tallaby-controlled slot**, never raw seller `<form>`), `layout none` |
| Still refused | `include`, `javascript` (D2), raw `<script>`/`<form>`/`<iframe>` in output (sanitizer) |
| Limits | parse 256 KB per file; render 50 ms per section and 250 ms per page (cooperative); output caps as F-101 per section, 512 KB per page; `render` depth ≤ 8; snippet calls ≤ 500 per page; list caps 1,000 |
| Caching | parsed templates by sha (LRU 2,000, shared across stores; content-addressed, so safe) |
| Output | `outputEscape: 'escape'`; `raw` only for already-clean HTML fields |

### 10.3 Objects (Liquid API v1 additions; frozen once shipped)

| Object | Contents (DTO, never raw rows) |
|---|---|
| `shop` | name, url, logo, currency, locale, dir, description, social links, policies URLs |
| `settings` | `settings_data.current` of this theme |
| `section` / `block` | id, type, settings, blocks, `attributes` (editor hooks), `location` |
| `template` | name, suffix, directory |
| `request` | locale, page_type, path, host, `design_mode`, `visual_preview_mode` |
| `routes` | root, cart, search, collections, account, login URLs |
| `localization` | language, available_languages, direction |
| `product` | F-101 v1 DTO (Shopify field names, minor units) + `options`, `options_with_values`, `selected_or_first_available_variant`, `description` (sanitized HTML), `media` |
| `collection` | a Tallaby category: title, handle, url, image, description, `products` (paged), `products_count`, `filters`, `sort_options`, `sort_by` |
| `collections` | **lazy drop:** `collections['handle']`, `collections.all` (§10.4) |
| `all_products` | lazy drop by handle, ≤ 20 lookups per page |
| `search` | terms, results (products), results_count, `performed` |
| `paginate` | current_page, pages, items, parts, previous/next (inside `{% paginate %}`) |
| `page` | store page: title, handle, url, seo |
| `blog` / `article` | posts from the existing blog |
| `linklists` | store navigation menus |
| `cart` | **summary only:** `item_count`, `total_price`, `items[] {title, quantity, price, image, url}` (the cart template's `main-cart` stays React) |
| `customer` | **minimal:** `null` or `{ first_name, signed_in: true }`; no email, phone, addresses or orders |
| `page_title`, `page_description`, `canonical_url` | SEO values (Tallaby writes the `<head>`) |

**Never exposed:**

- **Seller data:** seller ids, cost prices, stock counts, other stores' data, wallet or order data, integration secrets.
- **Shopper data:** customer PII beyond the first name.

### 10.4 Data loading: lazy drops with a budget

> **Superseded in part by P0-S1 (§28):** sections render **synchronously** with schema prefetch and a suspend-and-retry loader, not liquidjs async render. Limits count CPU time; drops are proxied.

Tree sections keep pre-collecting their data (`nodeCatalogQuery`). Liquid can't be pre-analyzed reliably (`collections[section.settings.handle]`), so Liquid sections render **async** with liquidjs `Drop` objects backed by a request-scoped loader:

- Every loader call is scoped by the host's `storeId` (rule 5). Handles from other stores resolve to `nil`.
- Batched and de-duplicated per request (DataLoader pattern); results are cached for the request.
- **Budget:** ≤ 20 distinct queries and ≤ 200 product rows per page render. Past the budget a drop returns empty and the page logs `liquid_budget`.
- The heavy shared queries (catalog page, product) reuse the existing cached query functions (`lib/store-site/catalog.server.ts`).

This replaces F-101's "Liquid can't start a query" rule **for theme files only**. Inline code sections keep pre-fetched data.

### 10.5 Rendering pipeline

1. Resolve the template (with fallback to the default for its type).
2. For each section in `order` that isn't `disabled` and passes `enabled_on`:
   - **Liquid section:** render async; clean with `sanitizeCodeHtml` (theme profile: adds `header/main/footer/nav` landmarks and the `tallaby-*` custom elements with fixed attributes, §11.2); wrap in `<section id="tl-section-<id>" data-section-type>`.
   - **Theme block HTML** is cleaned as part of its section.
   - **`@tree`:** delegates to `renderElementTree` with the existing context.
   - **`@tallaby/*`:** a React component.
3. Render the layout with `content_for_layout` and `sections` producing **slot markers** (`<tl-slot data-k="…">`), then clean it.
4. Stitch (§10.6).
5. **CSS:** the page gets `collectPageCss` for tree sections (as today), the theme's compiled CSS and `assets/*.css` through `<link>` (sha URLs), and the `{% stylesheet %}` of the sections in use (deduped per section type, not node-scoped, because theme sections own their class names).

### 10.6 Stitching Liquid HTML with React

The tree renderer uses host client islands (`ctx.renderAddToCart`, wishlist), so the page cannot be flattened to one HTML string.

- Clean Liquid HTML is parsed with `htmlparser2` (already a dependency) into an AST.
- The AST becomes `React.createElement` calls. Attributes are mapped (`class` → `className`, `style` string → object via the sanitized parser), and `<tl-slot>` markers are replaced by the React subtree for that slot.
- **Leaf Liquid sections** with no slots skip the AST and use one `dangerouslySetInnerHTML` wrapper (the F-101 pattern).
- **Spike P0-S2** measures cost: target ≤ 3 ms for a 100 KB layout.

### 10.7 Built-in commerce markup for Liquid

Seller Liquid never emits a raw `<form>`.

- `{% form 'product', product %}…{% endform %}` renders a Tallaby `<tallaby-product-form>` slot. The Liquid inside the tag is rendered as **cleaned presentational content** inside the component (labels, price display).
- The variant picker, quantity and buttons are the component's own markup, styled by attributes and CSS (`::part()` and stable class names).

### 10.8 Errors

| Where | Behaviour |
|---|---|
| A live section fails to parse or render | That section renders nothing; one log line (store, revision, path, error kind, never the template); a counter for monitoring |
| The live layout fails | **Safe layout** (`header-group` → content → `footer-group` in plain landmarks), so a store is never blank |
| A file is missing (template, section, snippet) | Fallback to the type's default template; an unknown section type is skipped; a missing snippet renders empty plus a warning |
| Editor and preview | Error box with path, line and column, and a link into the IDE |
| Publish | The validator blocks errors, so these fallbacks are for bugs and missed cases |

### 10.9 SEO, structured data and images

- **Tallaby owns SEO and structured data:** `<title>`, meta, hreflang (ar/en), canonical and JSON-LD (Product, BreadcrumbList, Organization) are emitted from data, so a theme can't break SEO. Themes may add body-level microdata only.
- **Responsive images:** `image_url: width:` maps to the existing `optimizeStoreImage` / `next/image` loader URLs; `image_tag` writes `srcset`, `sizes`, `width`, `height` and `loading="lazy"` (not on the first image).
- **Pagination:** `paginate` uses the existing catalog paging (`page` query param), and URLs stay the same as today.

---

## 11. Code editor (IDE) architecture

### 11.1 Placement and stack

- **Route:** `apps/dashboard/app/[locale]/(builder)/stores/[storeId]/website/themes/[themeId]/code`.
- **UI:** `packages/store-editor/src/ide/*`, the same adapter style, so admin can reuse it read-only.
- **Editor:** CodeMirror 6 (D6), lazy loaded; one `EditorState` per open tab, kept in memory.
- **Search and format:** a web worker runs search and replace across files, Prettier formatting, and JSON schema checks.

### 11.2 Layout (desktop)

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ ◀ Themes  │ "Classic (copy)" · Draft ▾ │ Search ⌘⇧F │ Preview ▸ │ Save │ Publish │
├────────────┬───────────────────────────────────────────────┬───────────────────┤
│ EXPLORER   │ tabs: theme.liquid ● | hero.liquid | index.json │  PREVIEW          │
│ ▸ layout   │──────────────────────────────────────────────── │  [desktop|mobile]│
│ ▸ templates│  1 <div class="hero">                           │  [ar|en] [page ▾]│
│ ▾ sections │  2   {{ section.settings.title }}  ◄ autocomplete│                  │
│   hero.liq │  …                                              │  live draft      │
│ ▸ blocks   │                                                 │  render (signed  │
│ ▸ snippets │                                                 │  preview iframe) │
│ ▸ assets   │                                                 │                  │
│ ▸ config   ├─────────────────────────────────────────────────┤                  │
│ ▸ locales  │ PROBLEMS 2 · HISTORY · DOCS                     │                  │
│ + New file │  ✖ sections/hero.liquid:12 unknown filter 'foo' │                  │
└────────────┴─────────────────────────────────────────────────┴───────────────────┘
```

**Mobile:** the explorer and preview become sheets; editing works; the problems panel is a bottom sheet.

### 11.3 Functions

| Function | Design |
|---|---|
| File tree | Fixed top folders (format §9.1); create/rename/delete file and sub-name; folders can't be created outside the allowed set; asset upload via a signed URL to a private staging bucket, then server hashing into `theme-assets` |
| Tabs | Multiple; dirty dot; close guard; restore open tabs per theme (localStorage, try/catch) |
| Edit | Liquid, HTML, CSS, JSON modes (`@codemirror/lang-liquid`, `lang-css`, `lang-json`) |
| Autocomplete and hover | **Spike P0-S3:** `@shopify/codemirror-language-client` + `theme-language-server-browser` fed with **our** `docs-data/*.json` (objects, filters, tags, setting types); any Shopify-named text is stripped (F-101 §11.8). Fallback: our own CodeMirror completion source from the same JSON, plus schema-aware completion in JSON templates (section types, setting ids) |
| Formatting | Prettier + `prettier-plugin-liquid` in the worker (`⇧⌥F`) |
| Search across files | Worker over the loaded text files (theme ≤ 5 MB); regex, case, whole word; replace all with a preview |
| Errors | Per-file validation on change (worker: JSON parse/schema; server: Liquid parse on save) → lint gutter + problems panel; full theme check (§12.2) on demand and before publish |
| Save | Explicit `⌘S` (no autosave in code mode); `baseSha` check → conflict dialog with a diff (`@codemirror/merge`): keep mine / take theirs / merge |
| Unsaved changes | Dirty state per tab; `beforeunload` guard; "Save all" |
| Shortcuts | `⌘S`, `⌘P` quick open, `⌘⇧F` search, `⌘F`/`⌘H`, `⌘/` comment, `⌥⇧F` format, `⌘W` close tab, `⌘⇧P` commands |
| File history | From `store_theme_file_history`: list (who, when, source), diff against current, restore (a new `put`, source `restore`) |
| Preview | The signed draft preview iframe (§12.3) refreshed on save, with device and locale toggles and a page picker |
| Docs | Docs pane and hover from `docs-data`; links to the developer docs page (in-dashboard in the MVP, developers.tallaby.com later) |
| AI (P6+) | The editor agent gains file ops: "create a section from a description", "explain this file", "fix this error". Output always goes through the same validator and is shown as a diff to accept (rule 20 cost rules) |

### 11.4 Seller workflow

1. **Website › Themes:** see the live theme and drafts, then **Duplicate live** (or **Add theme** from the gallery).
2. **Customize** opens the visual builder; **Edit code** opens the IDE (both on the draft).
3. Edit, then **Preview** (share a link if needed).
4. **Publish**, after which the old live theme becomes a draft. **Roll back** from Themes › History if needed.

---

## 12. Preview, validation and publishing lifecycle

### 12.1 Lifecycle

```text
Install / duplicate / import / update  →  draft store_theme
        ↓ edits (visual · code · agent)       per-file validation, history, sha checks
Theme check (errors block, warnings inform)
        ↓
Preview (signed link: themeId + manifest hash, private no-store, noindex)
        ↓
Publish (one transaction)  →  store_theme_revisions row + stores.live_theme_revision_id
        ↓
Invalidate storeTags.theme + site + subdomain tags, broadcast to peers
        ↓
Live storefront          ⟲ Rollback = flip pointer to an earlier revision (no rebuild)
```

### 12.2 Theme check (validator, `theme-engine/src/check`)

- **Errors (block publish):**
  - required files missing;
  - JSON syntax or schema;
  - Liquid parse;
  - a refused tag or construct;
  - an unknown filter or tag;
  - a template referencing a missing section type;
  - blocks not allowed by the section schema;
  - over-cap sizes or counts;
  - a referenced snippet or asset missing;
  - the CSS build failed;
  - `settings_data` values invalid for their schema.
- **Warnings:**
  - unknown object paths;
  - missing translation keys;
  - `img` without `width`/`height` or `alt`;
  - large images;
  - unused snippets;
  - deprecated API fields.
- The same checks run in the IDE, at publish and at ZIP import.

### 12.3 Preview

- The existing token gains `themeId` and `manifestHash`.
- **Owner preview:** 15 minutes, auto-renewed while the editor is open.
- **Shareable link:** up to 7 days, revocable, stored hashed; a server-only `theme_preview_links` table is added in the P2 migration.
- A preview always renders a **draft** manifest for its own store only (`wrong_store` check as today) and never sets cacheable headers.

### 12.4 Publish (`lib/themes/publish.server.ts`)

One transaction:

1. Lock the store row.
2. Load the theme and check that it belongs to the store and seller.
3. Run the full theme check.
4. Make sure the CSS build for the current input hash exists (build synchronously if stale, ≤ 10 s, else fail).
5. Insert the revision (number max+1, the manifest including the CSS sha).
6. Set `stores.live_theme_revision_id`; move the `role = 'live'` flag (the old live theme becomes a draft, keeping the 10-draft cap: publishing never deletes, so at the cap the seller must delete a draft before installing a new one).
7. Write an admin audit line when an admin publishes.

After commit: invalidate tags and broadcast. Rule 12 auto-publish and the `requireActiveProductOnFirstPublish` rules apply unchanged (`publishNewStoreIfReady`).

### 12.5 Rollback and recovery

- **Rollback:** pick a revision, then the pointer flips. Instant, because revisions are immutable and include the compiled CSS. "Restore to draft" (open an old revision as a new draft theme) is also offered.
- **Invalid Liquid in live:** §10.8 fallbacks plus an admin alert after N errors per minute per store.
- **Concurrent editing:** a sha per file plus `manifest_version` per theme; the draft watcher (30 s) extends to theme files; the visual builder and IDE open on the same theme show "changed elsewhere, reload".
- **Version history:** every publish is a revision (pruning policy: keep all for 90 days, then the last 50; P2 decision).

---

## 13. Visual builder integration

**One source of truth:** the visual builder is a structured editor over theme files.

| Builder concept | Theme file |
|---|---|
| Page sections, order, hide per device | `templates/<template>.json` (`sections`, `order`, `disabled`, settings) |
| Tree section edits (elements, styles, breakpoints, custom CSS) | the `@tree` instance inside that template JSON |
| Header / footer | `sections/header-group.json`, `footer-group.json` |
| Brand panel (colours, fonts, radius, motion) | `config/settings_data.json` (standard keys, §9.6) |
| Liquid section settings and blocks | the instance in the template JSON (schema from the `.liquid` file) |

**Adapter changes (`EditorAdapter`):**

- `saveDraft(pageId, content, version)`, `saveChrome` and `saveDesignSystem` keep their client signature. In theme mode the host maps them to JSON-file writes (`templates/page.<handle>.json` …) with `baseSha`.
- A new optional `theme` capability group: `listSectionTypes`, `previewSection`, `readFile`, `writeFile`.
- The editor UI changes very little in P2.

**Automatic controls:** a new Liquid section with `{% schema %}` + `presets` appears in **Add › Theme sections** right after save. Its Content tab is generated by the existing `code-inspector` mapping (`propForSetting`), extended with the new setting types (§9.5).

| Builder feature | Plan |
|---|---|
| Drag & Drop, reorder, duplicate, hide | Unchanged (they operate on `order` and instances) |
| Nested blocks | Layers shows the block tree for Liquid sections (`blocks`/`block_order`, nested); Drag & Drop between allowed parents |
| Pickers | image (media library), product/products, collection/collection_list (categories), page, link_list, color, font: existing pickers |
| Responsive settings | Tree sections keep `breakpointStyles`; Liquid sections use settings and CSS (Shopify-like) |
| Dynamic data sources | `@tree` bindings unchanged; Liquid via objects |
| Live preview | Tree sections render in the canvas as today; Liquid sections render on the server (`previewSection`, debounced 400 ms; the F-101 pattern, the canvas only receives server-cleaned HTML) |
| Section library | Add panel lists: library designs (`@tree` presets), theme Liquid sections with presets, `@tallaby/*` built-ins, saved blocks |
| Template switching | Template picker in the top bar (index, product, collection, page.*, cart, 404) |

**Reused as-is:** state store, undo, canvas, overlay, Drag & Drop, inspector, Layers, Brand panel, media picker, agent ops (re-targeted to files).

**New:** template picker, Liquid block tree in Layers, theme-sections Add tab, `previewSection`.

---

## 14. Tallaby Storefront SDK and web components

### 14.1 REST API v1 (store host, same origin)

`apps/ecommerce/app/api/storefront/v1/*` route handlers:

- **Store and auth:** the store comes from the host (never from the body); auth from the existing Supabase cookie; guest cart cookie as today.
- **Logic:** the business logic moves from `actions/cart.ts`, `wishlist.ts`, `storefront-search.ts` and `products.ts` into `packages/lib/src/storefront/*.server.ts` functions, shared by server actions and REST, so the logic isn't duplicated.

| Method | Path | Notes |
|---|---|---|
| GET | `/cart` | cart DTO (prices from server) |
| POST | `/cart/items` | `{variantId \| productId, quantity, customerInputs?}`; stock, min order quantity, bundles, pre-order, store-sells-product checks reused |
| PATCH | `/cart/items/{lineId}` | quantity |
| DELETE | `/cart/items/{lineId}` | |
| DELETE | `/cart` | clear |
| POST | `/cart/coupon` | apply/remove (existing coupon logic) |
| GET | `/products/{handle}` | product DTO (Liquid v1 shape) |
| GET | `/search?q=&limit=` | predictive search, ≤ 10, store-scoped, rate-limited |
| GET | `/collections/{handle}/products?page=&sort=&filter.*=` | paged |
| GET/POST/DELETE | `/wishlist[/{productId}]` | signed-in only |
| GET | `/customer` | `{signedIn, firstName}` |
| POST | `/events` | analytics events → existing pixel/Meta CAPI bridge, allow-listed names |

**Request rules:**

- **CSRF:** writes need `Content-Type: application/json` + `X-Tallaby-Request: 1` + `Origin` = host. Cookies are SameSite=Lax.
- **Rate limits:** per IP and cart, in-process (a shared store when there are replicas).
- **Prices:** inventory, discounts, payment and order validation stay server-side. The API never accepts a price.

### 14.2 `window.Tallaby` (first-party script, `packages/storefront-sdk`)

```ts
Tallaby.cart.get(); Tallaby.cart.add({ variantId, quantity }); Tallaby.cart.update(lineId, qty);
Tallaby.cart.remove(lineId); Tallaby.cart.clear(); Tallaby.cart.applyCoupon(code);
Tallaby.products.get(handle); Tallaby.products.search(q);
Tallaby.wishlist.add(id); Tallaby.wishlist.remove(id); Tallaby.wishlist.list();
Tallaby.customer.get();
Tallaby.money.format(minorUnits);              // store currency + locale
Tallaby.locale; Tallaby.dir;
Tallaby.checkout.go();                         // navigates to /cart/checkout
Tallaby.on('cart:updated' | 'cart:open' | 'variant:change' | 'wishlist:updated', fn);
Tallaby.track(event, payload);                 // allow-listed → pixels/consent
```

- Served from `/_tallaby/sdk.v1.<hash>.js` with a nonce-ready `<script>`, loaded by the host on theme pages only.
- **In the MVP the SDK is used by our web components.** It is documented now so the JavaScript phase (P9) and the CLI dev server use a stable contract.

### 14.3 Web components (declarative interactivity, no seller JS)

| Element | Does |
|---|---|
| `tallaby-product-form` | variant picker (`picker="buttons\|dropdown\|swatches"`), quantity, add to cart, buy now, customer inputs; `variant:change` updates elements marked `data-tl-bind="price\|compare\|sku\|stock\|image"` |
| `tallaby-cart-drawer` / `tallaby-cart-count` / `tallaby-cart-items` | drawer opened by `data-tl-open="cart"`; live count |
| `tallaby-wishlist-button` | `product-id` |
| `tallaby-search` | predictive search box |
| `tallaby-collection-filters` | filters and sort (progressive: plain links without JS) |
| `tallaby-carousel` | the existing carousel runtime (scroll-snap + autoplay) |
| `tallaby-tabs`, `tallaby-modal` (`data-tl-open="<id>"`), `tallaby-countdown`, `tallaby-quantity`, `tallaby-gallery` (zoom), `tallaby-localization` | wrappers of the existing runtimes or small new ones |

- The sanitizer theme profile allows exactly these tag names with listed attributes (no `on*`, URLs checked).
- Styling uses stable class names, CSS custom properties and `::part()`.
- Accessibility (focus trap, ARIA) and RTL are built in.

---

## 15. API endpoint specifications (dashboard)

All are server actions in `apps/dashboard/.../website/themes/**/themes.server.ts` calling `packages/lib/src/themes/*`. Each takes an explicit `storeId` (rule 5), checks `loadOwnStore(storeId, session)`, checks the theme belongs to that store, and validates input with zod.

| Action | Input → output |
|---|---|
| `listThemes` | storeId → themes (role, origin, updated, base version, update available) |
| `installTheme` | storeId, packageKey, version? → new draft (cap 10) |
| `duplicateTheme` / `renameTheme` / `deleteTheme` | storeId, themeId (live theme can't be deleted) |
| `getThemeTree` | storeId, themeId → paths + sha + sizes + kinds |
| `readFiles` | storeId, themeId, paths[] (≤ 50) → contents |
| `writeFile` | storeId, themeId, path, content, baseSha → newSha \| `version_conflict` \| validation issues |
| `createFile` / `renameFile` / `deleteFile` | path rules §9.1; delete of a required file refused |
| `uploadAsset` | → signed URL into the private `theme-uploads` bucket, then `commitAsset(storeId, themeId, path, uploadId)` (hash, mime sniff, size, SVG clean) |
| `searchFiles` | server-side fallback for huge themes |
| `fileHistory` / `restoreFileVersion` | storeId, themeId, path, historyId |
| `checkTheme` | → issues[] |
| `previewSection` | storeId, themeId, template, sectionId, draft instance → html, css, issues (60/min per seller) |
| `createPreviewLink` / `revokePreviewLink` | |
| `publishTheme` | storeId, themeId, message? |
| `listRevisions` / `rollbackTo` / `revisionToDraft` | |
| `exportThemeZip` | → signed download URL (private bucket, 10 min) |
| `importThemeZip` | upload id → new draft or issues |
| `checkThemeUpdate` / `startThemeUpdate` / `resolveConflict` / `finishThemeUpdate` | §15B |

**ZIP import guards:**

- size ≤ 25 MB compressed and ≤ 60 MB uncompressed;
- ≤ 500 entries;
- compression ratio ≤ 100:1 per entry (zip-bomb guard);
- no symlinks, absolute paths, `..`, drive letters or duplicate names after normalization;
- only the allowed folders and extensions;
- every text file decoded as UTF-8;
- the full theme check runs before a draft is created.

Imports are **never** auto-published.

**Future Theme Admin API (P8):** `/api/themes/v1/stores/{storeId}/themes/...`, the same operations over REST with personal access tokens (reuse the OAuth/agent grant tables from 0133, scope `themes:write`), for the CLI and GitHub sync.

## 15A. Existing theme migration strategy (D4, D12)

**Wrap converter** (`theme-engine/src/wrap/legacy-to-theme.ts`), pure and deterministic:

| Legacy | Theme file |
|---|---|
| `designSystem` (store_design_systems) | `config/settings_data.json` `current` (standard keys) |
| (standard) | `config/settings_schema.json` = the Tallaby standard schema |
| `stores.shared_header` (incl. `pageSection` top rows) | `sections/header-group.json` with `@tree` instances in the same order |
| `stores.shared_footer` | `sections/footer-group.json` |
| home page `content.sections[]` | `templates/index.json` (`@tree` instances; ids kept) |
| `kind = 'product'` page | `templates/product.json` (`@tree` instances, product scope) |
| no product page | `templates/product.json` = `@tallaby/main-product` (today's fixed page) |
| other pages (slug X) | `templates/page.<x>.json` + `store_pages.template_suffix = x` |
| catalog grid | `templates/collection.json` + `search.json` = `@tallaby/main-collection` |
| cart, blog, 404 | `templates/cart.json` = `@tallaby/main-cart` (same fixed UI as today); blog/article/404 = built-ins |
| (shell) | `layout/theme.liquid` = the Tallaby standard layout (identical DOM to today's shell) |
| ar/en | `locales/ar.json`, `en.json` (empty: strings stay inline in `@tree` props) |
| section `customCss`, inline `code` nodes, animation, slots, library ref | carried inside the `@tree` instance unchanged |
| page-level `elementStyles`, `elementAttributes`, `injectedChildren` | top-level `"tallaby"` key of that template file (S5) |

**Steps:**

1. **P1:** build the converter **and its inverse** (`theme-to-legacy`, for rollback while both paths exist).
2. **Golden equivalence test:** for all 84 templates × ar/en × home/product/page, render the legacy path and the wrapped theme path and compare normalized HTML. **Must be identical.** This is deterministic, needs no screenshots, and is cheap enough to run in `pnpm test`.
3. **P2 script** `packages/db/scripts/themes-wrap.mjs` (dry run → `--apply`, batches of 50, idempotent by `(store_id, origin='wrapped')`): for each store with a site, create a wrapped store theme from the **draft** (role `live`), and create revision 1 from the **live** snapshot (if published), so live ≠ draft is preserved exactly. It does not change `stores.live_theme_revision_id` yet.
4. **Shadow mode** (switch `themes_engine` on, `stores.settings.themesShadow`): the storefront renders legacy for real, also renders the theme path for 1% of requests, compares hashes and logs mismatches. Exit when there have been 0 mismatches for 7 days.
5. **Cutover per store** (`stores.settings.themesEngine = true` + set `live_theme_revision_id`). The editor adapter switches to theme files for that store, and the legacy columns freeze. Order: test stores → stores with no code sections → all.
6. **Rollback window (60 days):** turning `themesEngine` off for a store runs `theme-to-legacy` on its current theme and revision. This is lossless while the theme has only `@tree` and `@tallaby` sections. Stores that added Liquid files can't be reverted without losing those files, so the dialog warns first.

**Liquid conversion (D12, P6), "Convert section to Liquid":**

- A deterministic exporter maps the 59 element types to Liquid + CSS: styles become a CSS block; bindings become objects; `productList` becomes `{% for product in collection.products %}` / settings `product_list`; carousel → `tallaby-carousel`; add to cart → `tallaby-product-form`.
- It creates `sections/<name>.liquid` with a schema derived from the tree's `props.field` names, and replaces the instance.
- AI (rule 20) only tidies names and labels.
- Each conversion is verified by a Playwright screenshot diff (≤ 0.5% pixels at 390/820/1440, ar and en) inside the converter's test suite for the 163 used designs. Per-seller conversions also show a before/after diff before saving.

**Official Liquid starter theme (P6):**

- Written from scratch (never copying Dawn or Horizon).
- Bilingual and RTL-first, using web components.
- Lighthouse ≥ 60 performance and ≥ 90 accessibility.
- It is the reference for docs and developers. Its design needs owner approval (it doesn't replace the default template, rule 12).

## 15B. Theme updates with seller changes (D9)

1. `checkThemeUpdate` compares the store theme's `base_version_id` with the package's latest version.
2. `startThemeUpdate` creates a **new draft theme** (origin `update`). The live store never changes.
3. Each path is merged three ways: **base** (`base_version_id` manifest) → **ours** (the seller's theme) → **theirs** (the new version).

| Case | Result |
|---|---|
| unchanged by the seller | take theirs |
| unchanged upstream | keep ours |
| changed by both, text | `node-diff3` line merge; overlap → conflict with markers kept out of the file (stored in `merge_state`) |
| changed by both, JSON (templates, groups, settings_data, locales) | key-level merge (sections by id, `order` by a list merge, settings by key); same-key edits → conflict |
| added on one side | taken |
| deleted upstream, edited by the seller | conflict ("keep mine" / "delete") |

4. The **conflict view** (IDE diff, `@codemirror/merge`) offers per file "keep mine", "take new" or edit the merged result. `finishThemeUpdate` refuses while conflicts remain, runs the theme check, then sets `base_version_id` to the new version.
5. The seller previews and publishes the update draft like any other theme. The old live theme stays as a draft for rollback.

---

## 16. Backward compatibility strategy

- **Two render paths behind one switch** until every store is cut over: `themes_engine` (platform) + `stores.settings.themesEngine` (store). A missing row means off, which means today's behaviour.
- **Unchanged contracts:** checkout (`place-order.ts`), wallets, fulfillment, orders, auth, URLs (no route renamed; `/collections/[handle]` is added as an alias of the category query), SEO output, sitemaps, robots, pixels, the CSP, custom domains, the Liquid API v1 of inline code sections.
- **Editor:** in P2 the visual builder looks the same. Only its adapter's storage target changes per store.
- **Agent, MCP, AI builder:** writers of `draft_content`/`saveChrome` go through one store-site service. That service routes to theme files for cut-over stores, so no writer can skip validation or write the frozen columns. A scan test lists the writers, as in `fee-on-delivery.test.ts`.
- **Templates gallery ("apply template"):** for a cut-over store, applying a template **installs it as a new draft theme** instead of overwriting the draft. "Undo template change" becomes "delete that draft". This is a deliberate UX change, noted in §26.
- **Auto-publish (rule 12)** works on the live theme.
- **Data API:** Liquid v1 fields are only added, never renamed; theme `compat.liquidApi` pins the version.
- **Legacy columns:** dropped only after 100% cutover, 60 days, a backup, and owner approval (a destructive migration, rule 4/6).

---

## 17. Security architecture

### 17.1 Threats and controls

| Threat | Controls |
|---|---|
| Cross-tenant access | Store from host (storefront) or explicit `storeId` + `loadOwnStore` (dashboard); theme belongs to store on every call; no sha or path from another store can be read; drops scoped by `storeId`; cache keys and tags include seller + store (rule 8); preview tokens bound to store and theme |
| Server code execution | liquidjs only (no JS evaluation), `ownPropertyOnly`, no fs except the in-memory theme map, refused tags, no `*_exp` filters; DTOs, not ORM rows; no `constructor`/prototype access |
| XSS | Escape by default; render-time allow-list sanitizer is the boundary (F-101 + theme profile); no `on*`, `javascript:`, `<script>`, `<iframe>`, `<form>`, `<object>`, `<base>`, `<meta>`; `tallaby-*` attributes allow-listed; SVG assets served from a **separate origin** (§17.2); the XSS corpus extended to layouts, blocks, snippets, stitching and web-component attributes |
| Template injection | Settings values are data (escaped); `html`/`liquid` setting types refused; seller strings never compiled as templates |
| Path traversal | Path normalizer + allow-listed folders/extensions in write, ZIP import and the Liquid fs |
| Infinite loops, CPU, memory | Per-section and per-page time budgets, `render` depth, snippet call count, list caps, output caps, DoS benchmark suite (F-101 §7.6); **worker-thread hard timeout in P7** |
| Malicious JavaScript | None accepted in the MVP (D2): `{% javascript %}`, `.js` assets and `<script>` refused at save, at import and in the sanitizer |
| Customer data exposure | `customer` is minimal (§10.3); no PII objects; pages with a signed-in shopper stay `private, no-store` |
| Unauthorized API requests | REST v1 CSRF rules, rate limits, store-from-host, server-side price/stock/discount validation, no price input |
| Malicious ZIP | §15 guards; parse in memory; no extraction to disk; theme check before acceptance |
| Asset abuse | 5 MB per asset, 50 MB per theme, mime sniffing, raster re-encode optional, SVG cleaned (no scripts, no external refs) and served with `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'` from the asset origin; per-seller upload rate limit |
| Checkout and payment manipulation | Checkout/payment are fixed pages (D8); theme CSS and Liquid never load there; header/footer code skipped on `PASS_THROUGH` routes (as today) |
| Attacks on the dashboard | The IDE never runs theme code in the dashboard origin; preview runs on the **store host** in an iframe; the visual canvas receives only server-cleaned HTML (F-101 pattern); CodeMirror renders text only |
| Phishing overlays | No forms or inputs from sellers; abuse report link; admin per-store kill switch (`stores.settings.codeSectionsDisabled` extended to themes, which falls back to the safe default theme) |

### 17.2 Asset origin

Theme assets must **not** be served from any `*.tallaby.com` host, because the session cookie is shared there.

- **MVP:** the Supabase Storage public URL (its own origin).
- **Later:** Cloudflare R2 on a separate registrable domain, which also cuts Supabase egress (`docs/egress-audit.md`).
- Owner choice in §26 Q2.

### 17.3 Path to theme JavaScript (P9, after the MVP; D2)

This is for reviewed and signed themes only. Prerequisites, in order:

1. Storefronts on a **separate registrable domain** for subdomain stores (e.g. `*.<storefront-domain>`), so the dashboard session cookie is never sent to a storefront; custom domains already use host-only cookies.
2. Shopper auth split from seller auth (a storefront-only session).
3. Checkout and payment on an isolated origin or with a strict CSP of their own.
4. A nonce `script-src` CSP on storefronts (F-101i), with the fixed integration scripts moved to nonces.
5. A theme review pipeline: static analysis, a dependency allow-list, signed asset hashes pinned in the revision.

Trade-off: JavaScript gives developers full freedom and marketplace-grade themes. It costs this isolation work plus a review process, and it makes the storefront's security depend on reviewed third-party code.

---

## 18. Performance and caching strategy

**Hot path for a live page:**

- revision manifest: cached, immutable;
- blobs: in-process LRU by sha (≤ 64 MB);
- parsed templates: LRU by sha;
- data: the existing cached catalog queries plus request-scoped drops;
- render, then stitch.

**Budgets (P0 benchmark, P4 gate):**

| Metric | Target |
|---|---|
| Liquid page with 15 sections, server render | p50 ≤ 30 ms, p95 ≤ 120 ms |
| Stitch | ≤ 3 ms |
| Wrapped (tree) themes | ≤ +5% vs today |

**Caching rules:**

- **Never cached:** carts, previews or customer-dependent HTML (rule 8).
- **Asset URLs:** content-hashed, so CDN `immutable`; publish needs no asset purge.
- **Per-store invalidation:** publish and rollback invalidate `storeTags.theme(seller, store)` + site + subdomain tags, broadcast to peers (existing mechanism).

**Edge HTML caching (P7, a large win):**

- With the cart count and wishlist loaded by web components through the SDK, anonymous theme pages contain no personal data. They can be cached at Cloudflare per host + locale, with tag purge on publish, product change and stock change.
- Check that the Cloudflare plan supports cache-tag purge, or use URL purge.
- Signed-in or cart-cookie requests bypass the edge cache.

**CSS and JS:**

| Item | Approach |
|---|---|
| Per-theme Tailwind (D10) | v4 `compile` + oxide scanner over in-memory sources; pinned major/minor per theme (`compat.tailwind`); run in a worker; cached by input hash; target ≤ 1 s cold |
| Output | Minified, sanitized with postcss (no `@import` of remote URLs; `url()` only https/relative), ≤ 300 KB |
| Tree sections | Keep the app's global CSS |
| SDK + web components | ≤ 25 KB gzip, loaded with `defer`, each component self-registers when it is used on the page |

**Images:** the existing optimizer, `srcset` from `image_tag`, lazy loading, explicit dimensions (theme check warns), fonts with `font-display: swap`.

**Core Web Vitals:** the starter theme is held to ≥ 60 performance and ≥ 90 accessibility Lighthouse (the Theme Store bar), and a CI-like script measures it on 3 pages × 2 devices before release.

**Monitoring:**

- Log counters per store: `liquid_error`, `liquid_budget`, `layout_fallback`, `css_build_failed`, render ms histogram.
- An admin dashboard tile for the stores with the most errors.
- A per-store kill switch.

**Infrastructure:**

| | Hetzner/Coolify (current storefront) | Vercel (shipping + 2 legacy domains) |
|---|---|---|
| Long-lived process, in-memory LRUs, worker threads | ✅ fits the design | ❌ cold starts, memory lost per instance |
| CPU cost of Liquid + Tailwind compile | flat server cost | per-invocation CPU billing |
| Horizontal scale | needs a shared cache handler + rate-limit store (Valkey/Redis on Hetzner) before a 2nd replica (`hetzner-migration.md` rule) | automatic but cache-cold |
| Recommendation | stay; add Valkey when going to more than one replica (P7) | finish moving the 2 custom domains off Vercel before cutover, or accept the legacy path there |

**Scale estimate (inference):** 5,000 stores × ~30 KB of unique text each is about 150 MB in `theme_blobs`; revisions are manifests only (~5 KB × 50 × 5,000 ≈ 1.25 GB worst case, prunable). Cheap for Postgres.

---

## 19. Testing strategy

| Layer | Tests |
|---|---|
| Unit (`theme-engine`) | format schemas, path normalizer, fs adapter, each tag, filter and drop, budgets, fallbacks, stitch (attribute mapping, slots, entities, RTL), merge (text + JSON), ZIP guards (bomb, traversal, symlink, duplicates), CSS build + sanitize, wrap ⇄ unwrap round trip |
| Golden | legacy vs wrapped HTML identical: 84 templates × ar/en × home/product/page (+ header code top rows, custom CSS, code nodes); a snapshot of the Liquid v1 DTO |
| Security | the F-101 XSS corpus extended (layouts, snippets, blocks, web-component attributes, SVG assets, CSS `url()`), DoS benchmarks for new tags (`render` recursion, `paginate`, drops), tenant tests (theme or sha of store A from store B → refused), CSRF/rate-limit tests for REST v1 |
| Integration (`TEST_DATABASE_URL`) | write with sha conflict, publish transaction, one-live constraint, 10-draft cap, rollback, file history prune, wrap script idempotency |
| Visual (Playwright, existing `template-shots.mjs` style) | starter theme at 390/820/1440 × ar/en; the "Convert to Liquid" exporter for the 163 used designs (≤ 0.5% pixel diff) |
| Performance | render benchmarks in `pnpm test` with budgets; Lighthouse script for the starter theme |
| Manual E2E (no runner yet, rule 15) | recorded in `PLAN.md` §23: install, edit code, preview link, publish, rollback, import/export, update with conflict, on phone and desktop |

All tasks run `pnpm lint`, `pnpm typecheck` and `pnpm test` (rule 15).

---

## 20. Deployment and rollback strategy

1. **Migrations:** `0193` (P1) and the P2 preview-links table are additive. Apply them on staging, then production with owner approval, **before** deploying code that selects the new `stores`/`store_pages` columns (Drizzle selects every column).
2. **Switches:**
   - `themes_engine` (platform) gates every new code path; off means today.
   - `stores.settings.themesShadow`, `themesEngine` and `themesDisabled` are per store; no column needed.
3. **Rollout:** staging → owner's test stores → shadow 1% for 7 days → cutover waves (10 → 100 → all).
4. **Rollback levels:**
   - one store: theme rollback (pointer flip);
   - one store back to legacy (60-day window, §15A step 6);
   - all stores: platform switch off (instant, no deploy);
   - code: redeploy the previous image (Coolify).
5. **Data safety:** export a backup of `store_pages`, `stores` (site columns) and `store_design_systems` to `~/tallaby-backups/` before the wrap `--apply` on production.
6. **Deploy:** one push and deploy at the end of each phase, only when the owner says so (rule 21).

---

## 21. Implementation phases

| Phase | Goal | Apps / packages | DB | Key existing files |
|---|---|---|---|---|
| **P0 Spikes & spec freeze** | Answer the risky unknowns before building (below) | `theme-engine` (spike branch), `store-editor` | — | `store-sections/src/code/liquid.server.ts`, `code-editor.client.tsx` |
| **P1 Engine core + wrap** | `theme-engine`: format, loader, liquid env (fs, `render`, `section(s)`, `content_for`), JSON templates, groups, `@tree`/`@tallaby` dispatch, layout, stitch, fallbacks, check (v1); wrap ⇄ unwrap; golden test; storefront theme path behind the switch (off) | `packages/theme-engine`, `store-sections`, `apps/ecommerce` | `0193` | `apps/ecommerce/.../_components/store-site.tsx`, `published-site.server.ts`, `config/validate.ts` |
| **P2 Theme library + cutover** | `lib/themes/*` (install, write, publish, rollback, duplicate, delete); Themes page; preview links; editor adapter writes theme files; wrap script; shadow mode; cutover waves; template gallery installs as a draft | `packages/lib`, `packages/db`, `apps/dashboard`, `apps/ecommerce`, `apps/admin` (read-only) | preview links table | `packages/lib/src/store-sites/server.ts`, `templates.server.ts`, editor `server/editor.server.ts`, `seller-adapter.client.tsx`, `website-overview.client.tsx` |
| **P3 Code IDE** | File tree, tabs, save/sha conflicts, create/rename/delete, asset upload, search/replace, history/diff/restore, problems panel, formatting, autocomplete (spike result), preview pane, shortcuts, mobile | `packages/store-editor/src/ide`, `apps/dashboard` | `theme-uploads` bucket (private) | `store-editor/src/code/*` |
| **P4 Full Liquid themes** | Theme blocks + nesting, static blocks, settings_schema → generated Brand panel, locales + `t`, assets + `asset_url`, per-theme Tailwind, objects (`collections`, `all_products`, `search`, `paginate`, `page`, `blog`, `linklists`, `cart` summary, `customer` min), drops + budgets, `form` slots, builder support for Liquid sections (Add tab, block tree, `previewSection`, template picker) | `theme-engine`, `store-editor`, `apps/dashboard`, `apps/ecommerce` | `theme-assets` bucket (public, separate origin) | `code/liquid-objects.ts`, `liquid-filters.ts`, `code-inspector.client.tsx`, `brand-panel.client.tsx` |
| **P5 SDK + web components + cart template** | REST v1 (logic moved into `lib/storefront/*`), `window.Tallaby`, the `tallaby-*` components, sanitizer theme profile, `cart.json` + cart drawer, analytics bridge | `packages/storefront-sdk`, `packages/lib`, `apps/ecommerce` | — | `apps/ecommerce/actions/{cart,wishlist,storefront-search,products}.ts`, `render/*-runtime.client.tsx`, `seller-tracking.client.tsx` |
| **P6 Starter, ZIP, updates, convert** | Official Liquid starter theme; ZIP import/export; theme update with 3-way merge + conflict UI; "Convert section to Liquid"; developer docs page (in dashboard) + `docs-data`; AI file ops in the editor agent | `theme-engine`, `apps/dashboard`, `store-sections/src/agent` | — | `agent/section-ops.ts`, `turn.server.ts`, `docs/ai.md` |
| *P7 Hardening (post-MVP)* | Worker-thread hard timeout, nonce `script-src` CSP (F-101i), edge HTML caching, Valkey shared cache + rate limits, revision pruning, monitoring tiles | `apps/ecommerce`, `packages/cache`, `packages/lib/src/security` | — | `csp.lib.ts`, `cached.ts` |
| *P8 Developer platform* | Theme Admin API + tokens, `@tallaby/cli` (`theme dev/push/pull/check`, `.tallabyignore`), GitHub sync (branch ↔ draft theme), developers.tallaby.com | `packages/cli`, `apps/developers`, `apps/backend` | token scopes | `migrations/0133_*` (agent grants) |
| *P9 Isolation + theme JavaScript* | §17.3 prerequisites, then JavaScript in reviewed themes | infra, `apps/ecommerce`, auth | — | `cookie-domain.lib.ts` |
| *P10 Marketplace* | Developer accounts, submissions, review, licences per store, paid themes, revenue share and payouts | new | developer, licence, sales tables | wallet/payout docs |

**P0 spikes (each ends in a short written result):**

| Spike | Question |
|---|---|
| S1 | liquidjs custom fs + async drops + `render` isolation + new tags; limits still hold |
| S2 | Stitch cost and correctness |
| S3 | Shopify language-server packages with our docs JSON (and naming strip) vs our own completion |
| S4 | Tailwind v4 in-memory compile time and size |
| S5 | Wrap golden test on 10 templates (proves D4 early) |
| S6 | Render benchmark |

---

## 22. Estimated complexity and effort

The unit is engineer-weeks for one senior full-stack engineer with AI help, including tests, not including owner review time. These are **estimates**, to be re-estimated after P0.

| Phase | Complexity | Effort |
|---|---|---|
| P0 | M | 1.5–2 |
| P1 | XL | 4–5 |
| P2 | L | 3–4 |
| P3 | L | 3–4 |
| P4 | XL | 4–6 |
| P5 | L | 3–4 |
| P6 | L | 3–4 |
| **MVP (P0–P6)** | | **~21–29** |
| P7 / P8 / P9 / P10 | M / L / XL / XL | 3 / 5–6 / 6–8 / 8–10 |

With 2 engineers in parallel (e.g. P3 next to P4, P5 next to P6), the calendar time for the MVP is about 3.5–4.5 months.

---

## 23. Dependencies and risks

| Risk | Impact | Mitigation |
|---|---|---|
| Wrap is not exactly identical for some store data | Visible change, against D4 | Golden test across templates + shadow compare in production before any cutover; inverse converter |
| Two render paths for months | Bugs, double work | Strict switch, scan tests for writers, cutover deadline, legacy frozen early |
| Async drops cause N+1 or slow pages | Performance | Batching loader, per-page budget, reuse of cached queries, benchmarks as gates |
| Stitching edge cases (entities, SVG, whitespace, React keys) | Hydration or markup bugs | Liquid sections are leaves (no hydration); only layout slots stitch; corpus tests |
| Sanitizer gaps in full-page layouts | XSS → account takeover (shared cookie) | Same allow-list boundary, extended corpus, separate review before switch-on (as F-101f), CSP, kill switch |
| Event-loop stalls from Liquid | Storefront latency | Caps now; worker hard timeout (P7) |
| Tailwind version drift breaks themes | Visual change on upgrade | Pin per theme; compiled CSS stored in revisions; upgrade only via a theme update |
| Merge UX too hard for non-technical sellers | Abandoned updates | Updates arrive as a separate draft; "keep my files" / "take new" per file; JSON-aware merge for templates |
| Editor bundle size | Slow dashboard | Lazy IDE route, worker for heavy tools, CodeMirror (not Monaco) |
| `@shopify/*` packages show Shopify text | Breaks the §11.8 naming rule | Wrap their messages; our docs JSON; drop them if not filterable (S3) |
| Licence contamination | Legal | Never copy Dawn/Horizon; starter written from scratch; review checklist |
| Single storefront instance | Capacity during heavy themes | Benchmarks; Valkey + a 2nd replica in P7 |
| Rule 17 reversal | Process | Amend `CLAUDE.md` rule 17 at P1 start (owner wording, §26 Q5) |
| Vercel-hosted legacy custom domains | Two deploy targets | Move them first, or keep them on the legacy path |

**External dependencies:** owner approvals (migrations, rule text, starter design), a Cloudflare plan check (tag purge), the asset domain choice.

---

## 24. Acceptance criteria per phase

- **P0:** a written result per spike; budgets measured; go/no-go on async drops, stitching and the language server; the format spec in this note frozen as v1.
- **P1:**
  - the golden test passes for 84 templates × 2 locales × 3 page kinds;
  - the theme engine renders a hand-written Liquid test theme with layout, groups, sections, blocks (nested 3+), snippets and fallbacks;
  - the switch-off path is byte-identical to today;
  - lint, typecheck and test are green.
- **P2:**
  - the wrap script dry run reports 0 errors on a production copy;
  - shadow mode shows 0 mismatches for 7 days;
  - a seller can duplicate, edit visually, preview through a shared link, publish and roll back in under 1 s;
  - the 10-draft cap is enforced;
  - the visual builder behaves the same for cut-over stores;
  - no writer can touch frozen legacy columns (scan test).
- **P3:**
  - every §11.3 function works on desktop, and edit/save works on a phone;
  - sha conflicts show a diff;
  - history restore works;
  - the problems panel matches the server check;
  - the IDE route chunk is ≤ 400 KB gz before the language server loads.
- **P4:**
  - a Liquid section with schema + presets appears in the visual builder after save, with generated controls, nested blocks editable and Drag & Drop working;
  - the global settings panel is generated from the schema;
  - the Tailwind build is ≤ 1 s cold;
  - render budgets are met;
  - the tenant isolation tests pass;
  - a security review is done.
- **P5:**
  - every web component works without seller JavaScript, in ar/en and RTL, keyboard accessible;
  - REST v1 CSRF and rate limits are tested;
  - add to cart from a Liquid product page equals the current checkout totals (same server path);
  - the SDK is ≤ 25 KB gz.
- **P6:**
  - the starter theme scores Lighthouse ≥ 60/90 on home/product/collection × mobile/desktop;
  - ZIP round trip (export → import) gives an identical manifest, and the malicious ZIP corpus is rejected;
  - an update with conflicts can be resolved and published;
  - the converter's visual diff is ≤ 0.5% for the 163 used designs;
  - the docs page covers every object, filter and tag in `docs-data`.

---

## 25. MVP scope vs future features

| MVP (P0–P6) | Future |
|---|---|
| Theme library (1 live + 10 drafts), wrapped existing stores, install/duplicate/delete | Marketplace, developer accounts, paid themes, licences, revenue share (P10) |
| Full theme format (§9) with Liquid sections, theme blocks (8 levels), snippets, layout, groups, assets, locales, settings | `templates/customers/*`, metaobjects, gift cards, contextual groups (markets) |
| Code IDE in the browser with history, search, problems, autocomplete, preview | CLI (`dev/push/pull/check`), GitHub sync, Theme Admin API (P8) |
| Visual builder on the same files, auto controls from schema | AI generating whole themes |
| Preview links, atomic publish, instant rollback | Scheduled publishing |
| Per-theme Tailwind, CSS assets | Theme JavaScript after isolation (P9) |
| Tallaby web components + SDK + REST v1; cart template | Checkout extensions (separate design) |
| ZIP import/export, 3-way merge updates, official starter theme, convert-to-Liquid per section | Edge HTML caching, worker timeout, multi-replica (P7) |

---

## 26. Open questions (answered 2026-11-29)

**Owner answers, 2026-11-29:** Q1 carry pages over; Q2 Supabase Storage in the MVP; Q3 lazy async drops with a budget, for theme files only; Q4–Q9 the recommended defaults: "Apply template" installs a draft, «الثيمات», 90 days then last 50, admin code edits behind the reason gate, 10 drafts for every plan. Q5's rule 17 text is applied to `CLAUDE.md` at P1 start.

1. **Store pages and theme switching:** when a seller publishes a different theme, what happens to custom pages (`page.<handle>.json`)?
   - *Recommendation:* installing a theme copies the store's existing `page.*.json` templates into it when missing, so pages keep their sections.
   - *Alternative:* fall back to the new theme's `page.json`.
2. **Theme asset origin:** Supabase Storage public URL in the MVP (recommended), or set up Cloudflare R2 on a new separate domain now?
3. **Liquid data loading:** approve lazy async drops with a per-page budget for **theme files** (§10.4), which relaxes F-101's "Liquid can't start a query" for themes only? *Recommendation:* yes.
4. **Template gallery behaviour after cutover:** "Apply template" installs it as a new draft theme instead of replacing the draft (§16)? *Recommendation:* yes.
5. **Rule 17 amendment text** (applied at P1 start):
   > "Built-in templates and library sections are code-only (`CODE_TEMPLATES`, `DESIGNS`). A store's theme is seller-owned theme files (`store_themes`), wrapped from its site or installed from a built-in or imported theme; element-tree sections inside a theme are still made with `defineDesign`."
6. **Arabic UI naming:**
   - *Recommendation:* «الثيمات» for themes (the library); keep «القوالب» for the gallery of starting designs.
   - *Alternative:* use «القوالب» for both.
7. **Revision retention:** keep all revisions for 90 days, then the last 50 per store?
8. **Admin powers:** admins can view any store theme read-only and use the existing reason-gated editor to fix it. Is admin code editing allowed too? *Recommendation:* yes, with the reason gate and an audit row.
9. **Draft cap applies to Free and Pro alike** (D3 says no gating)? *Recommendation:* yes, 10 for everyone.

---

## 27. Log

- 2026-11-29: plan written after a repo audit (store-sections, store-editor, dashboard, ecommerce, db, cache, hosting) and a read of Shopify's theme docs; owner decisions D1–D12 recorded (§5). Awaiting approval.
- 2026-11-29: owner approved the plan and the §26 defaults; P0 started (spikes in isolated worktrees, results recorded in §28).
- 2026-11-29: P0 finished. S1–S6 all GO; each re-run by the reviewer (S5 359, S2+S4 673, S1 34, S3 19 tests pass). The plan was corrected per §28. No production code, migration or dependency was added to `main`.

## 28. P0 results

### S5 Wrap converter (2026-11-29): GO for D4

- **Round trip:** 186/186 pass (84 templates × ar/en default language + 18 edge cases: `pageSection` header rows, code nodes + custom CSS, `elementStyles`/`elementAttributes`/`injectedChildren`, device-hidden sections, no product page, no shared header, ids `__proto__`/numeric, design-system quirks). Negative controls are caught.
- **Render equivalence:** 6,752/6,752 identical comparisons (every page of every template, both view languages; theme CSS tokens, header, footer, body). The theme side is built only from the theme files. Checked by re-running the suite (359 tests pass, 70 s).
- **Size:** 19–21 files and about 108 KB minified per wrapped store (+5% vs today's JSON). Dedupe between stores is small (5% by file); content addressing pays off between versions of one store.

**Spec corrections adopted:**

1. §9.4: a `@tree` entry carries the whole section instance except `id`, as `{ "type": "@tree", "tree": <instance> }` keyed by id.
2. §15A: page-level `elementStyles`, `elementAttributes` and `injectedChildren` go in a top-level `"tallaby"` key of the template file, not inside an instance.
3. A wrapped header or footer group holds exactly one `@tree` (`pageSection` rows stay inside it); the inverse converter refuses more.
4. §9.3: `theme.json` gains `"contentLocale"`; changing the store's default language rebases the theme files (`rebaseSectionLocale`).
5. Settings use 27 flat ids generated from `designSystemSchema`.
6. The converter targets normalized equality (after `validateSiteConfig`), not raw equality.
7. `collection.json`/`search.json` use `@tallaby/main-collection` with `"card": "auto"`.
8. `order` is the only source of section order; the P1 theme check refuses `__proto__`/`constructor` ids (or `idSchema` is tightened).
9. Blobs are stored minified (canonical JSON) and pretty-printed only in the IDE. Per-section blobs are a P2 option if revision storage grows.

**Not covered:** the future layout/stitch engine and the Next shell (S2 and P1).

### S2 Stitching (2026-11-29): GO, fast path only

Re-run: 673/673 spike tests pass. Versions: htmlparser2 12.0.0, React 19.2.8.

**Benchmark** (104.5 KB layout, 1,610 tags, 30 slots):

| Approach | p50 | p95 |
|---|---|---|
| Full AST → React (the §10.6 design) | 7.9 ms | 21.8 ms |
| **Fast linear scan** over the sanitizer's canonical output | **1.2 ms** | **2.2 ms** |

- **Fast scan:** React elements only on the path to a slot; every other subtree is one `dangerouslySetInnerHTML` slice; falls back to full on unexpected input.
- **The real cost is the sanitizer:** `sanitizeCodeHtml` takes about 35 ms per 100 KB.

**§10.6 now:**

1. Use the fast stitch with fallback to full; sections without slots keep the leaf path.
2. Stitch's own attribute deny list is part of the security boundary. React 19 renders `on*` strings on custom elements, so stitch drops: `on*`, `is`, `children`, `dangerouslySetInnerHTML`, `key`, `ref`, `suppressHydrationWarning`, namespaced attributes, and bad `href`/`src`.
3. It drops `<title>` outside SVG (React 19 would hoist it into `<head>`).
4. Slot markers carry a per-render nonce and are single-use; unknown, duplicate or forged markers are dropped.
5. Markers inside `p`/`a`/`table`/`ul`/`h*` are refused (the browser would move them and break hydration).
6. The theme check warns on markup a browser rebuilds differently: `table > div`, `tr` without `tbody`, nested `a`.
7. Opaque slices must be sanitizer output only (the F-101 contract).

**§10.5 sanitizer theme profile:** allow `tl-slot` with only `data-k`; allow `<title>` only inside SVG; higher size caps for layouts.

**§18, new:** cache sanitized HTML in an LRU keyed by `sha1(raw Liquid output)`. Anonymous pages repeat the same output, so this is about 0.2 ms on a hit. Budget for a cold page with about 50 KB of Liquid output: about 18 ms of sanitizing. This is the main reason for edge HTML caching in P7.

### S4 Per-theme Tailwind (2026-11-29): GO

Pinned to the repo's versions: tailwindcss / @tailwindcss/oxide / @tailwindcss/node 4.1.18, lightningcss 1.30.2.

**How it compiles:**

- The entry point is core `compile(css, { base, loadStylesheet, loadModule })` from `tailwindcss`, with in-memory hooks (`loadModule` refuses everything).
- The scan is `Scanner.scanFiles([{content, extension:'html'}])`, which never touches the disk.
- `optimize` from `@tailwindcss/node` minifies.

| Theme | Liquid | Cold | Warm p50 | CSS min / gz |
|---|---|---|---|---|
| Small (5 sections) | 32 KB | 423 ms | 56 ms | 53 KB / 7.4 KB |
| Large (60 sections) | 401 KB | 505 ms | 126 ms | 105 KB / 12.4 KB |

- **Workers:** compiling in a `worker_threads` worker works (heap 31–57 MB), and `terminate()` stops a build in 33 ms, so a hard timeout is practical.
- **Refused:** `@plugin`, `@config`, `@source`, `source()`, and `@import` of paths, packages or `file:`.
- **postcss pass drops:** `url()` that isn't https or relative, `data:`, `expression()`, `-moz-binding`, and escaped URLs.
- **Liquid in classes:** classes are detected in `{% if %}` branches, string literals and schema `select` values. Interpolated classes (`p-{{ x }}`) are not, so the theme check warns.

**Finding that changes D10:** theme CSS leaks onto the whole page. `@theme` writes to `:root`, and preflight resets every element, so the app's chrome and tree sections would change. **P4 design must:**

- drop preflight from theme builds (the app already ships it);
- rewrite `:root, :host` to the theme wrapper;
- have the theme check refuse `@theme` keys that tree sections use.

A page with both tree and Liquid sections is tested in the golden suite. The postcss pass moves to a lightningcss visitor (saves about 20 ms). Pinning a version per theme uses npm aliases.

### S1 + S6 Liquid theme engine (2026-11-29): GO, synchronous rendering

Re-run: 34/34 tests pass. liquidjs 10.30.1.

**Go/no-go:**

| Item | Verdict |
|---|---|
| In-memory fs + path guard | Go. 20 attack names refused (`..`, absolute, `\`, NUL, schemes, `C:`, `%2e%2e`, full-width letters, `.js`) |
| Isolated `render` | Go, through our own tag: liquidjs `ctx.spawn()` drops registers; junk after the name is rejected. Depth ≤ 8, ≤ 500 calls per page |
| Tags | Go: `section`, `sections`, `content_for 'blocks'/'block'`, `form` (slot, never `<form>`; no nesting) |
| Drops | Go: store-scoped, budgets hold, the request cache works |
| Every F-101 DoS template plus new attacks | Stay under 150 ms (recursion, fan-out, 20-deep blocks, 1,000 handles) |

**Benchmark** (15-section page, about 55 KB HTML, 1,000 warm runs, loaded machine):

| Mode | p50 | p95 |
|---|---|---|
| liquidjs async render | 81.9 ms | 116.8 ms |
| **Sync + suspend-and-retry + schema prefetch** | **16.9 ms** | **24.4 ms** |
| The same + `sanitizeCodeHtml` | 32.2 ms | 46.9 ms |

**§10 now:**

1. **§10.4:** no liquidjs async render. Sections render **synchronously**. Before rendering, every `product`/`collection` setting in the section schemas is prefetched, plus literal handles found by `analyzeSync` run on an unguarded parse. A drop that misses throws `SuspendError`; the loader fetches it, then the section re-renders (≤ 4 retries, then the async fallback). Typical pages need 2 queries.
2. **Limits count CPU, not wall time:** a section clock subtracts loader waits. Section and page limiters are passed through the `Context` constructor so they carry across `render` calls.
3. **Sections render one at a time,** never interleaved (concurrent sections are charged each other's time).
4. **Drops are wrapped in a Proxy** exposing only `liquidMethodMissing`. `ownPropertyOnly` doesn't cover Drop instances: `constructor`, `__proto__` and private fields leaked in the spike. Drops ignore `size`/`first`/`last` as lookups.
5. **Slot markers** use a per-render nonce and are inserted after cleaning (same as S2); wrappers are added after cleaning.
6. **The 512 KB page output cap is enforced:** sections are dropped from the end, then the safe layout is used.
7. **Render depth counts from the section,** so snippet chains get 7 levels.

### S3 Autocomplete (2026-11-29): Option B (our own)

Re-run: 19/19 tests pass.

**Option A** (`@shopify/codemirror-language-client` 0.7.6 + `theme-language-server-browser` 3.0.2):

- It works with our docset.
- Hovers always add a "Shopify Reference" link and 78/91 checks carry shopify.dev links; text only in English. It could be scrubbed only by pattern, which a minor release can break (§11.8 risk).
- Size: 404 KB gz worker + 34 KB gz client.

**Option B** (ours, on `@codemirror/lang-liquid`'s syntax tree, fed by generated `docs-data`):

- Completes object paths, loop and assign variables, `section.settings` from the file's own schema (typed), filters, allowed tags with `end…`, and JSON templates (section types, setting and block ids).
- ar/en hover; a lint that reuses the existing `storeEditor.code.issues.*` messages.
- Can't name Shopify (the generator fails if docs do).
- **8.5 KB gz extra.**
- Production effort: 6–9 days. 155 ar/en doc texts to write; 2–3 new issue keys.

**§11.3 and §7 now:** Option B. The `@shopify/codemirror-language-client` / `theme-language-server-browser` dependency row is dropped. `@shopify/liquid-html-parser` is kept only as an option if lang-liquid's tree proves too loose.

### P0 conclusion (2026-11-29)

All six spikes are GO. The architecture stands, with the changes above.

**Biggest changes:**

- synchronous Liquid with prefetch, not async render;
- fast stitch with nonce slots;
- a cache for sanitized HTML (the HTML cleaner, not Liquid, is the main page cost: about 35 ms per 100 KB);
- the theme's Tailwind build scoped so it can't restyle the app's chrome or tree sections;
- our own autocomplete.

**Re-estimate:** MVP effort unchanged at about 21–29 engineer-weeks. P1 gains 1 week (suspend loader, drop proxy, stitch hardening); P3 loses about 1 week (no language-server integration).

**Next:** P1 (migration `0193`, `packages/theme-engine`, wrap converter as production code, golden tests, storefront theme path behind `themes_engine` off). It needs the owner's go.
