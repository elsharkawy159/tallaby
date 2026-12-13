# AI Site Agent — Batch C: better Liquid — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** AI-written Liquid gets smaller, cheaper and better looking:
- small edits become patches instead of whole files
- new sections start from the shared kit when one fits
- the rendered result is checked, and problems are fixed in the one retry

**Architecture:** All of it lives in the section engine (`packages/store-sections/src/agent/`), so every surface (Drag & Drop, Edit with AI, Code Editor) gets it at once:
- a new op `patch_code_section`
- a kit catalog plus a new op `add_kit_section`, with candidates picked by code
- a host hook `checkRendered` whose issues join the retry text

The dashboard implements `checkRendered` once, in a shared server helper, with `renderAgentCodePreviews` plus pure look checks.

**Tech Stack:** TypeScript, zod 4, vitest, liquidjs (existing engine).

**Spec:** `docs/superpowers/specs/2026-12-13-ai-site-agent-design.md` §5.2 (`liquid` skill), §5.3, F-142f–i.

**Rulings (recorded in the ledger):**
- `set_section_settings` is dropped. `update_code_section` with no `file` already changes values only (`section-ops.ts`); the prompt now says to prefer it for value changes.
- No vision look check. No headless browser can run on the server (`template-shots.mjs` is a local tool), so the look check is code on the rendered HTML and CSS.
- Escalation to `smart` (F-142i) moves to Batch E with path pricing ("this needs N points"). One `gemini-3.6-flash` call at 12k output costs about $0.045, which is far over 1 point.

## Global Constraints

- Every new op goes through the same builder (`serverCodeProps`), validation and caps as `update_code_section`. `MAX_CODE_OPS_PER_TURN` (3) counts `patch_code_section` and `add_kit_section`.
- Rule 9 is unchanged: no JS, same sanitiser and CSS scope.
- Rule 20: the kit catalog never goes into the prompt whole. Code picks at most 3 candidates from the message (keywords in ar and en), and only those appear, one short line each. A patch must make the model's output smaller than a whole file.
- Caps:
  - `patch_code_section.edits`: 1–10 items; each `find` 1–2000 chars; each `replace` 0–8000 chars
  - total patch size ≤ `MAX_AGENT_FILE_BYTES`
- `checkRendered` issues are capped at 10 issues and 2 KB of text in the retry, inside the existing `MAX_RETRY_ISSUES_BYTES` budget.
- No migration. No seller-visible strings except new reject codes, which go in the store-editor ar and en maps.
- Commits by path only on `main`, checking `git show --stat HEAD`, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never touch other sessions' files.
- Checks: store-sections agent tests and typecheck; the dashboard editor folder suite and typecheck when the dashboard is touched; store-editor typecheck when reject codes change.

## Review Focus

1. **A patch `find` that occurs twice or not at all:** reject the op (`patch_ambiguous` / `patch_no_match`), never apply it partly. Test both.
2. **Patches that overlap or depend on each other:** apply them in order on the running text, each `find` matched against the text after the previous edits. Test two edits in sequence.
3. **A kit id the model invents:** reject with `kit_not_found`. Only ids offered this turn are allowed. Test.
4. **`checkRendered` throwing or timing out** (store data missing): the turn continues without look issues, and the host logs ids only. Test.
5. **Look checks producing false alarms** on valid kit output: the kit's own sections must pass the look checks cleanly. Test with every kit factory.

---

### Task 1: `patch_code_section`

**Files:** `section-ops.ts`, `model-output.ts` (an `editsJson` field on the flat op row), `prompt.lib.ts` (the op line, plus "prefer patch for small changes, update without file for value changes, a whole file only for big rewrites"), tests; store-editor messages (reject codes); `packages/agent/src/site/surfaces.ts` (add `patch_code_section` to the `code_editor` surface's `allowedOps`) and the dashboard Code Editor core, which reads the list from the surface.

**Interfaces:**
- Op schema: `{ op: "patch_code_section", sectionId, edits: { find: string; replace: string }[], name?, settings?, blocks? }`
- New reject codes: `patch_no_match`, `patch_ambiguous`. The resulting file then goes through the same path as `update_code_section` with `file`.
- [ ] Failing tests:
  - a single edit changes one line, and seller values are kept
  - a `find` that is missing → `patch_no_match`
  - a `find` that appears twice → `patch_ambiguous`
  - sequential edits apply in order
  - the patched file fails the checks → `invalid_code`, and the retry gets the issues
  - the prompt offers the op only when allowed
  - the Code Editor surface allows it
- [ ] Implement. PASS. Commit `feat(store-sections): patch_code_section, small AI edits to Liquid sections (F-142f)`.

### Task 2: Kit catalog and `add_kit_section`

**Files:** Create `packages/store-sections/src/agent/kit-catalog.ts` (+ test). Modify `section-ops.ts`, `model-output.ts` (a `kit` field), `prompt.lib.ts`, `turn.server.ts` (pick candidates and pass them), tests, store-editor messages.

**Interfaces:**
```ts
export type KitCatalogEntry = { id: string; purpose: { ar: string; en: string }; keywords: readonly string[]; make: () => KitSection };
export const KIT_CATALOG: readonly KitCatalogEntry[]; // hero-split, hero-full, hero-editorial, collection-grid, collection-rail, products-grid, products-rail, story, promises, steps, newsletter, faq (faqPage), about (aboutPage), contact (contactPage) — not header/footer
export function pickKitCandidates(message: string, max?: number /* 3 */): KitCatalogEntry[]; // keyword match, ar+en, deterministic order
```
- Op: `{ op: "add_kit_section", after?, kit: string, name?, settings?, blocks? }`.
  - It builds the file with `composeSection(entry.make())`. Settings and blocks merge like `add_code_section`. It is offered only for the ids picked this turn (`EditorAgentTurnRequest.kitCandidates?: string[]`, filled by the engine from the message when `allowCode`).
  - Reject codes: `kit_not_found` for an id not offered this turn.
  - It counts as a code op.
- The prompt gives one line per candidate: `kit id — purpose`. When there are no candidates, the op isn't offered at all.
- [ ] Failing tests:
  - "add a FAQ" / "ضيف أسئلة شائعة" picks `faq`
  - an unrelated message picks none
  - the op adds a valid code section with the kit file
  - an invented id → `kit_not_found`
  - the prompt contains at most 3 kit lines
  - every catalog entry composes without errors
- [ ] Implement. PASS. Commit `feat(store-sections): AI adds kit sections picked by code for the request (F-142g)`.

### Task 3: Look check feeding the retry

**Files:**
- Create: `packages/store-sections/src/agent/look-checks.ts` (+ test), pure functions
- Modify: `turn.server.ts` (the hook), and its test
- Create: `apps/dashboard/app/[locale]/(builder)/stores/[storeId]/editor/server/agent-look.server.ts` (+ test)
- Modify: the three core functions (pass `checkRendered`)

**Interfaces:**
```ts
// look-checks.ts
export type LookIssue = { code: "look_empty" | "look_hardcoded_color" | "look_raw_image" | "look_missing_alt"; message: string };
export function lookChecks(input: { html: string; css: string; hasTree: boolean }): LookIssue[];
// empty: no html and no tree; hardcoded colour: hex/rgb/hsl in css outside var() fallbacks (suggest var(--sf-*)); raw image: <img src> not produced by image_url (an absolute http(s) URL not on the store's image CDN host passed in, or a data: URL); missing alt: <img> without alt.
// turn.server.ts
EditorAgentTurnRequest.checkRendered?: (nodes: EditorAgentCodeNode[]) => Promise<AgentIssue[]>;
```
- The engine calls `checkRendered` after attempt 1 when the applied ops wrote code nodes and attempt 2 is still allowed (`maxModelCalls ≥ 2`). Its issues, capped, start the same retry as a failed code op. A throw or a timeout over 3 s is ignored. Attempt 2's answer is kept only if it has no more issues than attempt 1.
- The dashboard `agentLookCheck(sellerId, storeId, row, contentLocale, defaultLocale)` returns the hook. It renders with `renderAgentCodePreviews` and maps `lookChecks` to `AgentIssue`s.
- [ ] Failing tests:
  - `lookChecks` on each case
  - every `KIT_CATALOG` entry, rendered with a demo env (or its composed CSS and markup), has no look issues
  - the engine retries with the look issues
  - a hook that throws doesn't fail the turn
  - each core passes the hook
- [ ] Implement. PASS. Commit `feat: the AI checks how its Liquid renders and fixes problems in its retry (F-142h)`.

### Task 4: Records

Write the ROADMAP F-142 f–h ticks and log (with the rulings above), the `docs/ai.md` site agent ops, and the PLAN §23 entry. Commit `docs: F-142 batch C records`.
