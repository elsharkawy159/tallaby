# AI Site Agent — Batch D: theme, brand and pages skills — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** From the Edit with AI chat, a seller can:
- change the whole design system
- set the logo, favicon and banners from images they upload in the chat, with crop and resize done by code (no image generation)
- add and rename pages, set page SEO and edit the header menu
- translate the site
- hand off "build me a new site" to the AI Store Builder

Every store change is a confirm card.

**Architecture:**
- New and extended skills in `packages/agent/src/skills/`: `design` gets the whole design system, plus new `brand` and `pages` skills. They are typed tools over existing lib functions; any logic that lives only in a dashboard action moves into `packages/lib` first.
- Image edits are a pure-ish lib module on `sharp`.
- The Edit with AI router gains the routes `brand` and `pages`, plus two code-only cards: translate and builder hand-off.
- Skills register in `createAgentRegistry`, so the agent core, MCP and the chat all get them.

**Tech Stack:** TypeScript, zod 4, sharp (dynamic import, like `shrinkStoredPhoto`), vitest.

**Spec:** `docs/superpowers/specs/2026-12-13-ai-site-agent-design.md` §5.2, §5.4, F-142j–o.

**Rulings (ledger):**
- No `draft` tool kind yet. Store changes stay confirm cards (safe, auditable), and canvas edits already go through the undoable section engine. Revisit only if a surface needs unconfirmed server writes.
- "Build a whole website" in chat is a hand-off card to the AI Store Builder with the brief filled in. It is not a second build pipeline (spec anti-goal: no second engine).
- A whole-site copy rewrite is deferred. A page-wide rewrite already works through the section engine's page scope, and site translation is offered as a card.

## Global Constraints

- **Rule 5.** Tools never take seller or store ids. Media comes in only as a media path that is verified as this store's own. Use the same rule as `ownMediaImages`: `checkMediaPath`, plus a `media_assets` row with this seller, the bucket, and the store or null. Its core moves to `packages/lib/src/media/` so the agent can use it, and the dashboard re-uses it.
- **Writes.**
  - Every write tool has a `preview` confirm card in ar and en (`agent.card.*` keys in the dashboard messages), and `risk: "high"` for replace/remove.
  - In the Edit with AI runtime confirmed writes are free (`chargeWrites: false`); the message pays.
  - Respect `MAX_TOOLS_PER_SKILL = 8` and `MAX_RULE_LINES = 40`.
- **Design system.** It is a draft (live on publish). Save with `saveStoreDesignSystem(..., version)` after merging the current row; values are validated by `designSystemSchema`.
- **Brand.**
  - Logo and favicon go live through `updateStoreSettings` (`storeGeneralSettingsSchema`).
  - Banners go live through the lib function extracted from `saveHeroBanners`: `settings.heroBanners`, at most `MAX_HERO_BANNERS = 8`, the `banner_url` sync and the cache purge, exactly as the action does today. The card says these go live at once.
- **Image edits.** These are code, never AI.
  - Input limits are the same as `shrinkStoredPhoto`: 64 MP, 20 s, 2 at a time.
  - Outputs are WebP, except PNG for favicons and SVG for logos.
  - Each edit writes a new media file through `recordMediaAsset`; the original stays.
  - SVG logos are sanitised: no script, no `on*`, no external refs. Use an existing sanitiser if the repo has one, else a strict allowlist.
- **Pages.**
  - `createStorePage`, `updateStorePage` (name, slug, seo with `pageSeoSchema`, showInNav).
  - Menu edits through `setHeaderDesign` + `saveStoreChrome(..., chromeVersion)`, with caps `MAX_MENU_ITEMS = 12` and `MAX_SUB_LINKS = 20`.
  - Pages reach the live site on Publish; the card says so.
- **Prices** (F-136): new features `agent_brand` = 1 and `agent_pages` = 1 in `AI_CREDIT_COSTS` (per message). Translation keeps `site_translate` per batch, shown first.
- **i18n.** All ar and en. Arabic is short and plain; never "Shopify".
- **Commits** by path only on `main`, checking `git show --stat HEAD`, each ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never touch other sessions' files.
- **Checks:** agent, lib, dashboard tests and typecheck for touched packages; eslint on dashboard files.

## Review Focus

1. **Another store's media path** in a brand tool (made up, or seen in a chat): refused (`not_found`) before any read. Test.
2. **A design change racing an editor save:** a version conflict returns a clear `version_conflict` card error. It never overwrites. Test.
3. **A banner list at 8 and "add one more":** refused with a clear message, not silently trimmed. Test.
4. **A huge or animated image, or an SVG with script:** the limits and the sanitiser refuse it, and nothing is written. Test.
5. **A menu link to a page that doesn't exist, or to an external URL:** only this store's pages or https links are allowed, using the existing chrome-design rules. Test.

---

### Task 1: The whole design system in the `design` skill

**Files:** `packages/agent/src/skills/design.ts` (+ `skills.test.ts`), dashboard messages (`agent.card.design.*`).

**Interfaces:** new write tools, each merging into the current row:
- `set_palette` {primary?, secondary?, background?, foreground?, muted?, border?, accent?} (hex)
- `set_typography` {baseFontSize?, scaleRatio?, headingFontEn?, bodyFontEn?}
- `set_layout` {borderRadius?, containerMaxWidth?, sectionPaddingY?, productStage?: {ratio?, fit?, background?, padding?}}
- `set_motion` {reveal?, hoverZoom?, speed?, intensity?}

Ranges come from `designSystemSchema`. Each card lists before → after per changed key. `get_design_system` returns everything.
- [ ] Failing tests: each tool merges and validates; an out-of-range value → `invalid_input`; a version conflict → error; `get` returns motion and productStage too.
- [ ] Implement. PASS. Commit `feat(agent): the design skill changes the whole design system (F-142j)`.

### Task 2: Image edits by code

**Files:** Create `packages/lib/src/media/image-edit.server.ts` (+ test with small fixture images made in the test with sharp); move the media ownership core into `packages/lib/src/media/own-media.server.ts`, and make `apps/dashboard/.../editor/server/agent-images.server.ts` call it (no behaviour change).

**Interfaces:**
```ts
export type ImageEditOp =
  | { kind: "crop"; ratio: "1:1" | "4:5" | "3:4" | "16:9" | "21:9" | "3:1"; focus?: { x: number; y: number } } // 0..1, default centre
  | { kind: "resize"; maxSide: number } // 64..4096
  | { kind: "trim" }
  | { kind: "favicon" }; // returns 32, 180, 512 PNGs
export function editStoreImage(sellerId: string, storeId: string, mediaPath: string, ops: ImageEditOp[]): Promise<{ ok: true; outputs: { path: string; url: string; width: number; height: number }[] } | { ok: false; error: "not_found" | "too_large" | "unsupported" | "failed" }>;
export function ownMediaAsset(sellerId: string, storeId: string, path: string): Promise<{ path: string; url: string; mimeType: string } | null>;
export function sanitizeLogoSvg(svg: string): string | null;
```
- [ ] Failing tests:
  - crop to 1:1 from a 300×200 image gives 200×200
  - focus moves the crop
  - favicon gives 3 sizes
  - another store's path → `not_found`
  - SVG with `<script>` or `onload` → null
  - an oversized image → `too_large`
- [ ] Implement. PASS (lib + dashboard editor folder). Commit `feat(lib): image edits by code for brand images (F-142k)`.

### Task 3: The `brand` skill

**Files:**
- Create: `packages/agent/src/skills/brand.ts`, and register it in `registry.ts` (deps: the image editor and media resolver, injected like `ProductsSkillDeps`)
- Extract `setStoreHeroBanners(sellerId, storeId, srcs)` into `packages/lib/src/stores/hero-banners.server.ts`, and make the dashboard `saveHeroBanners` action call it (same behaviour, cache purge included)
- `AI_CREDIT_COSTS.agent_brand = 1`, messages

**Interfaces** (write tools; input takes `mediaPath` from the turn's uploads or the store's media):
- `set_logo` {mediaPath, trim?: boolean}
- `set_favicon` {mediaPath?}: default is the current logo; builds the favicon set and sets `faviconUrl` to the 180 px or 32 px file per the existing setting's expectation
- `set_banner` {mediaPath, position?: number (0-based), action: "add" | "replace" | "remove", crop?: ratio}

Each card shows the before and after image (urls) and says it goes live now.
- [ ] Failing tests:
  - logo set through `updateStoreSettings` with the edited URL
  - favicon from logo
  - banner add/replace/remove, with the cap refused at 8
  - foreign media → `not_found`
  - the dashboard action still passes its existing tests
- [ ] Implement. PASS. Commit `feat(agent): the brand skill sets logo, favicon and banners from chat images (F-142l)`.

### Task 4: The `pages` skill

**Files:** Create `packages/agent/src/skills/pages.ts`, register it, add `AI_CREDIT_COSTS.agent_pages = 1` and messages.

**Interfaces** (write tools):
- `add_page` {name: {ar?, en?}, slug?}
- `rename_page` {pageId, name?, slug?}
- `set_page_seo` {pageId, title?, description?, keywords?}
- `set_menu` {items: {label: {ar?, en?}, href: string, children?: …}[]}: replaces the header menu; links must be this store's pages or https

A read tool `list_pages`.
- [ ] Failing tests:
  - each tool calls the lib function with the merged values
  - an unknown page id → `not_found`
  - a foreign or javascript link → `invalid_input`
  - menu caps are enforced
  - a version conflict on the chrome → error
- [ ] Implement. PASS. Commit `feat(agent): the pages skill adds pages, page SEO and the header menu (F-142m)`.

### Task 5: The chat wires it all

**Files:** `EDITOR/ai/server/edit-with-ai.lib.ts` (`routeByCode` + router schema and prompt gain `brand` and `pages`; `outOfReach` no longer sends "pages" requests away), `edit-with-ai-turn.server.ts` (`StoreRoute` adds `brand` and `pages`; image attachments go to the brand turn as media paths in `stateSummary`), new code-only cards: `translate_site` (price shown from `siteTranslateBatchCount`; confirm runs the existing `translateSiteWithAi`) and `open_builder` (link to `/ai-builder` with the message as the brief param, if the builder accepts one; else a plain link), the messages and cards UI in `edit-with-ai-messages.client.tsx` (via `renderExtra`), and tests.

- [ ] Failing tests:
  - "make this our logo" with a photo routes to `brand`
  - "add an About page" routes to `pages`
  - "translate my site to English" gives the translate card with the batch price
  - "build me a new store for perfumes" gives the builder card
  - existing routes are unchanged
- [ ] Implement. PASS (dashboard editor folder + typecheck + eslint). Commit `feat(dashboard): Edit with AI uses the brand and pages skills, translate and builder cards (F-142n, F-142o)`.

### Task 6: Records

ROADMAP F-142 j–o ticks and log (with the rulings), `docs/ai.md` (new skills and prices), PLAN §23. Commit `docs: F-142 batch D records`.
