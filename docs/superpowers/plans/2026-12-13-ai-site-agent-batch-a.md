# AI Site Agent — Batch A: one shared engine on three editor pages — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One reusable server engine (`@workspace/agent/site`) runs every AI website edit, and the three editor pages use it: Edit with AI (`/editor/ai`), Drag & Drop (the editor's AI sidebar) and the Code Editor (`/editor/code`, new AI panel).

**Architecture:** The two dashboard actions repeat the same setup: billing, plan, daily cap, point claim and refund, model wrapper with call and cache counting. That moves into `createAiMeter` in `packages/agent/src/site/`. `runSiteEdit` wraps the section engine (`runEditorAgentTurn`) with that meter. Each page keeps only its own auth, switch, input and view code. The Code Editor gets a new action and panel that may only rewrite the open code section (`allowedOps: ["update_code_section"]`).

**Tech Stack:** TypeScript, Next.js 16.5 server actions, vitest, zod 4, `@workspace/ai` (`generateStructured`), `@workspace/lib/billing`.

**Spec:** `docs/superpowers/specs/2026-12-13-ai-site-agent-design.md` (F-142, §5.1, §5.5, §7). This batch covers F-142c–e and F-142p.

**Deviation from the spec, by design:** §5.1 says to port the section ops into `packages/agent` skills as `draft` tools. This batch wraps the section engine behind `runSiteEdit` instead, so `section-ops.ts` and `turn.server.ts` stay where they are and every existing test keeps passing (rule 3). The `draft` tool kind arrives in Batch D with the server-side apply, where it's first needed.

## Global Constraints

- Server code takes `sellerId`/`storeId` only from `requireStore` (rule 5). No meter or engine input carries an id from the client.
- Every model call goes through `generateStructured` with tier `fast`, `thinkingLevel: "minimal"`, `cacheMs: 600_000` (rule 20, docs/ai.md).
- Prices come from `aiCreditCost(feature)` (`AI_CREDIT_COSTS`). New feature: `code_editor_ai: 1`.
- Points are claimed before the main model call and refunded when nothing applied, on failure, or when every call came from the cache.
- Daily cap: env `<FEATURE>_DAILY_LIMIT` per surface, default 60 model calls, ×10 on an active Pro plan. If the cap can't be read, it fails closed ("generic").
- Logs carry ids and counts only, never the message, the code or files.
- Every string a seller reads goes in both `ar.json` and `en.json` (rule 13). Arabic copy follows the memory rules: "Drag & Drop" in Latin letters, short plain words, never "Shopify".
- The AI stays off for sellers. Add `CODE_EDITOR_AI_AVAILABLE = false` next to `EDIT_WITH_AI_AVAILABLE` and `DRAG_DROP_AI_AVAILABLE` in `editor/editor-entry.lib.ts`. All three turn on only in F-142u after the eval.
- Commit by path only (rule 23), one commit per task on `main`, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Checks per task: `pnpm --filter <pkg> lint`, `typecheck`, `test` for each touched package (rule 15).

Paths: `EDITOR = apps/dashboard/app/[locale]/(builder)/stores/[storeId]/editor`.

## Review Focus

1. **A refund must happen on every failure path after a claim:** a model error, a thrown preview render, or an exception in the view mapping. Test: the meter's `settle` is called in a `finally`; there is a test where the model throws after the claim and the refund fake is called once.
2. **A double refund or refund-after-settle must not return points twice.** Test: `refund()` called twice calls the refund fake once.
3. **The Code Editor turn must not touch other sections.** The model may answer with `remove_section` or `add_code_section`. Test: with `allowedOps: ["update_code_section"]`, those ops are rejected with code `op_not_allowed`, and the content is unchanged except the target.
4. **A cached result is free, but a partly cached one is not.** Test: 2 calls with 1 cached keeps the charge; 2 of 2 cached refunds.
5. **Before the USD switch (`usdLive: false`), nothing is claimed** and `creditsLeft` is null. Test in meter.

---

### Task 1: `createAiMeter`, the shared metering

**Files:**
- Create: `packages/agent/src/site/meter.server.ts`
- Create: `packages/agent/src/site/meter.server.test.ts`
- Create: `packages/agent/src/site/index.ts` (exports Tasks 1 and 3)
- Modify: `packages/agent/package.json` (add export `"./site": { "types": "./src/site/index.ts", "default": "./src/site/index.ts" }`)

**Interfaces:**
- Produces:
```ts
export type AiMeterError = "generic" | "aiDailyLimit" | "aiNoCredits";
export type AiMeterDeps = { // defaults are the real functions; tests pass fakes
  getBillingState: () => Promise<{ usdLive: boolean }>;
  isProSeller: (sellerId: string) => Promise<boolean>; // sellers.plan row + isProActive
  checkDailyCap: (sellerId: string, feature: string, limit: number) => Promise<{ allowed: boolean; remaining: number }>;
  claimAiCredits: (sellerId: string, feature: string, points: number) => Promise<{ ok: true; reference: string } | { ok: false }>;
  refundAiCredit: (sellerId: string, reference: string) => Promise<unknown>;
  getAiCreditStatus: (sellerId: string) => Promise<{ total: number }>;
  logAiUsage: typeof import("@workspace/ai").logAiUsage;
  generateStructured: typeof import("@workspace/ai").generateStructured;
};
export type AiMeterInit = { sellerId: string; storeId: string; feature: string; dailyLimitEnv: string; defaultDailyLimit?: number; proMultiplier?: number };
export type AiMeter = {
  /** Billing, plan and daily cap. Call once, before any model call. */
  open(): Promise<{ ok: true; remaining: number } | { ok: false; error: AiMeterError }>;
  readonly usdLive: boolean;          // valid after open()
  /** Claims `points` of `feature` (default: init.feature, aiCreditCost of it). No-op before the USD switch or at 0 points. Logs a "blocked/no_credits" usage row on refusal. */
  charge(points?: number, feature?: string): Promise<{ ok: true } | { ok: false; error: AiMeterError }>;
  /** generateStructured with feature/refId/sellerId/tier "fast"/thinking "minimal"/cacheMs 600000 filled in; counts calls and cached calls. */
  model<T>(args: { schema: import("zod").ZodType<T>; system: string; text: string; maxOutputTokens: number; feature?: string }): Promise<T>;
  readonly calls: number;
  readonly cachedCalls: number;
  /** Gives the claimed points back once (idempotent). */
  refund(): Promise<void>;
  /** Refunds when !changed or every call was cached; returns the points kept. */
  settle(result: { changed: boolean }): Promise<number>;
  creditsLeft(): Promise<number | null>; // null before the USD switch or on read failure
};
export function createAiMeter(init: AiMeterInit, deps?: Partial<AiMeterDeps>): AiMeter;
```

- [ ] **Step 1: Write the failing tests** in `meter.server.test.ts`, with fakes for every dep:
  - `open` returns `{ok:false,error:"aiDailyLimit"}` and logs `status:"blocked", errorCode:"daily_limit"` when the cap fake says `allowed:false`.
  - Limit is `Number(process.env[dailyLimitEnv])` when it's an integer ≥ 0, else 60; ×10 when `isProSeller` is true and `usdLive`.
  - `open` returns `generic` when `checkDailyCap` throws.
  - `charge()` before the USD switch does not call `claimAiCredits`; `creditsLeft()` is `null`.
  - `charge()` live calls `claimAiCredits(seller, feature, aiCreditCost(feature))`; on `{ok:false}` it returns `aiNoCredits` and logs `errorCode:"no_credits"`.
  - `refund()` twice calls `refundAiCredit` once.
  - `settle({changed:false})` refunds and returns 0; `settle({changed:true})` with 2 calls / 1 cached returns the price; with 2/2 cached it refunds and returns 0.
  - `model()` passes `tier:"fast"`, `thinkingLevel:"minimal"`, `cacheMs:600000`, `feature`, `refId: storeId`, `sellerId` to `generateStructured`.
- [ ] **Step 2: Run, expect FAIL** — `pnpm --filter @workspace/agent test -- meter` → "Cannot find module './meter.server'".
- [ ] **Step 3: Implement** `createAiMeter` in `meter.server.ts` (`import "server-only"` only if the package already uses it elsewhere; follow `services.server.ts`). The default `isProSeller` reads `sellers.plan/planExpiresAt/planGraceUntil` and calls `isProActive` from `@workspace/lib/billing`, exactly as `editor-agent.server.ts` does today.
- [ ] **Step 4: Run, expect PASS**, then `pnpm --filter @workspace/agent typecheck lint`.
- [ ] **Step 5: Commit** `feat(agent): createAiMeter, the shared cap, points and model wrapper for AI site edits (F-142c)`.

### Task 2: `allowedOps` in the section engine

**Files:**
- Modify: `packages/store-sections/src/agent/section-ops.ts` (option and reject code)
- Modify: `packages/store-sections/src/agent/turn.server.ts` (pass through)
- Modify: `packages/store-sections/src/agent/prompt.lib.ts` (offer only the allowed ops)
- Test: `section-ops.test.ts`, `turn.server.test.ts`, `prompt.lib.test.ts`

**Interfaces:**
- Produces: `ApplySectionOpsOptions.allowedOps?: readonly SectionOpName[]` (undefined = all, as today); `"op_not_allowed"` added to `SECTION_OP_REJECT_CODES`; `EditorAgentTurnRequest.allowedOps?: readonly SectionOpName[]`; the system prompt lists only allowed ops (`buildEditorAgentSystemPrompt` takes `allowedOps`).

- [ ] **Step 1: Failing tests:**
  - `applySectionOps` with `allowedOps: ["update_code_section"]` rejects a `remove_section` op with `code: "op_not_allowed"` and leaves content deep-equal.
  - The prompt built with `allowedOps: ["update_code_section"]` does not contain `"remove_section"` or `"add_code_section"`, and contains `"update_code_section"`.
  - `runEditorAgentTurn` passes `allowedOps` (fake model returns one allowed and one disallowed op → 1 applied, 1 rejected `op_not_allowed`).
  - The existing tests stay green (no `allowedOps` = today's behaviour).
- [ ] **Step 2: Run, expect FAIL** — `pnpm --filter @workspace/store-sections test -- agent`.
- [ ] **Step 3: Implement.** Check `allowedOps` first in the op loop, before any other check. In the prompt, filter the op catalogue lines by name. Keep `allowCode` behaviour as is (both must allow a code op).
- [ ] **Step 4: Run, expect PASS** plus `typecheck`/`lint` for store-sections. Run `pnpm --filter @workspace/store-editor typecheck`, since it re-exports `SectionOpRejectCode`. Add the new code to the editor's reject-message map in ar/en if there is one (`grep -rn "op_not_allowed\|unknown_section" packages/store-editor/src apps/dashboard/messages`).
- [ ] **Step 5: Commit** `feat(store-sections): allowedOps limits which section ops an AI turn may apply (F-142c)`.

### Task 3: `runSiteEdit`, the shared site-edit runner

**Files:**
- Create: `packages/agent/src/site/site-edit.server.ts`
- Create: `packages/agent/src/site/site-edit.server.test.ts`
- Modify: `packages/agent/src/site/index.ts`

**Interfaces:**
- Consumes: `AiMeter` (Task 1); `runEditorAgentTurn`, `EditorAgentTurnRequest`, `EditorAgentTurnResult`, `editorAgentModelOutputSchema`, `editorAgentModelOutputWithSuggestionsSchema` from `@workspace/store-sections/agent-server`; `allowedOps` (Task 2).
- Produces:
```ts
export const SITE_EDIT_MAX_OUTPUT_TOKENS = 12_000;
export type SiteEditInput = Omit<EditorAgentTurnRequest, "maxModelCalls"> & { suggestions?: boolean };
export type SiteEditOutcome =
  | { ok: true; result: EditorAgentTurnResult; pointsUsed: number }
  | { ok: false; error: "aiFailed" };
/** Calls the engine with meter.model, maxModelCalls = max(1, remaining - meter.calls); settles the meter on success (changed = applied.length > 0) and refunds on a throw. */
export function runSiteEdit(meter: AiMeter, remaining: number, input: SiteEditInput): Promise<SiteEditOutcome>;
```
- [ ] **Step 1: Failing tests** with a fake meter and a fake engine (inject the engine through an optional 4th param `deps = { runEditorAgentTurn }`):
  - success with 1 applied → `settle({changed:true})` called, `pointsUsed` from settle.
  - engine throws → `refund()` called once, returns `{ok:false,error:"aiFailed"}`.
  - `suggestions: true` uses `editorAgentModelOutputWithSuggestionsSchema`.
  - `maxModelCalls` = `max(1, remaining - meter.calls)`.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run, expect PASS** plus typecheck/lint.
- [ ] **Step 5: Commit** `feat(agent): runSiteEdit runs the section engine on the shared meter (F-142c)`.

### Task 4: Drag & Drop sidebar on the shared engine

**Files:**
- Modify: `EDITOR/server/editor-agent.server.ts`
- Test: existing tests that cover `editorAgentTurn` (find with `grep -rln "editorAgentTurn" apps/dashboard --include=*.test.ts`); add `EDITOR/server/editor-agent.server.test.ts` if none exists.

**Interfaces:**
- Consumes: `createAiMeter` (feature `EDITOR_AGENT_FEATURE`, `dailyLimitEnv: "AI_EDITOR_AGENT_DAILY_LIMIT"`), `runSiteEdit`.
- Produces: `editorAgentTurn(storeId, input)` — same signature, same results and error keys as today.

- [ ] **Step 1: Write or extend the test** with module mocks of `@workspace/agent/site`:
  - order of refusals unchanged: switch off → `notFound`; aiConfigured false → `aiUnavailable`; meter `open` refusal → its key; `charge` refusal → `aiNoCredits`; `runSiteEdit` `aiFailed` → `aiFailed`.
  - success maps `result.ops/summary/rejected` and `pointsUsed` → `creditsUsed`.
- [ ] **Step 2: Run, expect FAIL** (the file still calls the old functions).
- [ ] **Step 3: Rewrite the body** to use the meter and the runner. Keep the auth, switch, burst limiter, input parse, section validation, media and preview code exactly as they are. Delete the now-unused local cap and credit code.
- [ ] **Step 4: Run** `pnpm --filter dashboard test -- editor-agent` and `typecheck`, `lint`. Expect PASS.
- [ ] **Step 5: Commit** `refactor(dashboard): the Drag & Drop AI sidebar runs on the shared site engine (F-142e)`.

### Task 5: Edit with AI on the shared engine

**Files:**
- Modify: `EDITOR/ai/server/edit-with-ai.server.ts`
- Test: `EDITOR/ai/server/edit-with-ai.server.test.ts` (existing, 626 lines). Update its mocks; keep every assertion's meaning.

**Interfaces:**
- Consumes: `createAiMeter` (feature `EDIT_WITH_AI_FEATURE`, `dailyLimitEnv: "AI_EDIT_WITH_AI_DAILY_LIMIT"`), `runSiteEdit`. Router and advice calls use `meter.model(...)`. The store route uses `meter.charge(aiCreditCost("agent_<skill>"), "agent_<skill>")` and `meter.refund()`.
- Produces: unchanged exports (`editWithAiTurn`, `createEditWithAiUploads`, `editWithAiImportFile`, `confirmEditWithAiAction`, `cancelEditWithAiAction`) and unchanged views.

- [ ] **Step 1:** Change the test's mocks to `@workspace/agent/site`, keeping the scenarios: import card, help links, router failure, advice free, store route charge and refund, site charge, no-op refund, all-cached refund, and the `EDIT_WITH_AI_AVAILABLE` off case. Run, expect FAIL.
- [ ] **Step 2: Rewrite the metering parts** (lines that read billing, plan, cap, claim, refund and wrap `generateStructured`). Routing, targets, pages, uploads, help and confirm code stay untouched. `storeTurn` takes the meter instead of `usdLive`.
- [ ] **Step 3: Run** `pnpm --filter dashboard test -- edit-with-ai` plus typecheck and lint. Expect PASS.
- [ ] **Step 4: Commit** `refactor(dashboard): Edit with AI runs on the shared site engine (F-142e)`.

### Task 6: Code Editor AI action

**Files:**
- Create: `EDITOR/code/server/code-editor-ai.server.ts` (`"use server"`)
- Create: `EDITOR/code/server/code-editor-ai.dto.ts`
- Create: `EDITOR/code/server/code-editor-ai.server.test.ts`
- Modify: `EDITOR/editor-entry.lib.ts` (add `export const CODE_EDITOR_AI_AVAILABLE = false;`, with a comment like its neighbours)
- Modify: `packages/lib/src/billing/ai-credit-costs.lib.ts` (`code_editor_ai: 1`) and its test

**Interfaces:**
- Consumes: Tasks 1–3. The Code Editor's existing loader of a page's drafts and its code section (from `code-editor.server.ts`; reuse its read of `store_pages` by `pageId` for the session's store, never a client-sent file body as the truth).
- Produces:
```ts
// dto
export const codeEditorAiInputSchema = z.object({
  /** A Code Editor file id; only `page:<pageId>:<sectionId>` (pageFileId / parseFileId in packages/lib/src/store-sites/site-files.lib.ts) is accepted in this batch. */
  fileId: z.string().min(1).max(200),
  message: z.string().trim().min(1).max(2000),
  mode: z.enum(["change", "explain", "fix"]),
  issue: z.object({ code: z.string().max(64), message: z.string().max(500), line: z.number().int().min(1).optional() }).optional(),
  uiLocale: z.enum(["ar", "en"]),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(2000) })).max(6).default([]),
});
export type CodeEditorAiView = { reply: string; file: string | null; previousFile: string; creditsUsed: number; creditsRemaining: number | null; rejected: { code: string }[] };
// action
export async function codeEditorAiTurn(storeId: string, input: unknown): Promise<{ success: true; data: CodeEditorAiView } | { success: false; error: "notFound" | "readOnly" | "aiUnavailable" | "rateLimited" | "invalidInput" | "aiDailyLimit" | "aiNoCredits" | "aiFailed" | "generic" }>;
```
- Behaviour:
  - Order: `requireStore(storeId, {forWrite:true})`; `CODE_EDITOR_AI_AVAILABLE && isSwitchOn("editor_agent") && isSwitchOn("code_sections")`, else `notFound`; `aiConfigured`; burst 10/min; parse.
  - `parseFileId(fileId)` must give a page section, else `invalidInput`. Load that page's saved draft for the session store. Find the section; it must be a code section (single root `section` holding a `code` node), else `notFound`.
  - Meter: feature `code_editor_ai`, env `AI_CODE_EDITOR_DAILY_LIMIT`.
  - `runSiteEdit` with target `{kind:"page", sectionId}`, `content` the page with that section, `allowCode: true`, `allowedOps: ["update_code_section"]`.
  - For `explain`, no op is allowed (`allowedOps: []`); it answers in `reply` and `settle({changed:true})` keeps the point. An explanation is the product.
  - For `fix`, the message is prefixed by code with the issue's code, line and text.
  - `file` = `joinSectionFile` of the updated code node, or null when nothing applied. `previousFile` = the saved one.
  - Writes nothing: the client shows a diff and saves through the existing code editor save (draft_version) on Accept.
- [ ] **Step 1: Failing tests:**
  - switch off → `notFound`
  - a non-code section → `notFound`
  - `explain` passes `allowedOps: []` and keeps the point
  - `change` with an applied `update_code_section` returns the new `file` and `creditsUsed: 1`
  - nothing applied → refund, `file: null`
  - another store's page id → `notFound`, since the load is scoped by session store
  - `AI_CREDIT_COSTS.code_editor_ai === 1`
- [ ] **Step 2: Run, expect FAIL.** **Step 3: Implement.** **Step 4: Run, expect PASS** with dashboard + lib typecheck/lint/test.
- [ ] **Step 5: Commit** `feat(dashboard): Code Editor AI action on the shared site engine (F-142p)`.

### Task 7: Code Editor AI panel

**Files:**
- Create: `packages/store-editor/src/ide/ide-ai-panel.client.tsx`, `packages/store-editor/src/ide/ide-ai.lib.ts` (+ `ide-ai.lib.test.ts`)
- Modify: `packages/store-editor/src/ide/ide-adapter.types.ts` (optional `ai`), `ide/ide.client.tsx` (an `<aside>` after `<main>` on desktop; a `PhoneTab` sheet on phones), the IDE phrases (the IDE's own i18n source, wherever `phrases` come from)
- Modify: `EDITOR/code/use-ide-adapter.client.ts` (add `ai.turn` → `codeEditorAiTurn` only when the page passes `aiEnabled`), `EDITOR/code/page.tsx` / `code-editor.data.ts` (compute `aiEnabled` on the server: `CODE_EDITOR_AI_AVAILABLE && editor_agent && code_sections && aiConfigured()`), `apps/dashboard/messages/{ar,en}.json`

Existing pieces to reuse: `IdeCompare({ kind, newer, mine, phrases })` (read-only MergeView; `newer` = current text, `mine` = AI text); `ide.setText(id, text)` puts text in the buffer without saving; the issues come from `ide.setIssues` (preview check), so "Ask AI to fix" reads the open file's current issues.

**Interfaces:**
- Consumes: `codeEditorAiTurn` (Task 6) through a new optional adapter method `ai?: { turn(input: CodeEditorAiInput): Promise<Result<CodeEditorAiView>> }` on the IDE adapter, passed only when `CODE_EDITOR_AI_AVAILABLE` and the switches are on (server decides; the client never sees the flag value otherwise).
- Behaviour:
  - A side panel "AI" with a message box, three quick actions (Explain, Fix this issue on a lint diagnostic, Change), the reply, and the points used.
  - When `file` comes back, open the existing compare view (`ide-compare.client.tsx`) with previous and new. Accept puts the new source into the editor buffer as one undo step, and the normal save path saves it. Reject discards.
  - A lint diagnostic gets an "Ask AI to fix" action that sends `mode:"fix"` with that issue.
  - No panel at all when the adapter has no `ai`.
- [ ] **Step 1: Failing tests** (`ide.store.test.ts` style): applying an AI result sets the buffer to `file` and marks it dirty, rejecting leaves the buffer; the panel is not rendered without `adapter.ai`.
- [ ] **Step 2: Run, expect FAIL.** **Step 3: Implement**, with strings in ar and en (keys under the IDE's existing namespace). **Step 4: Run** store-editor and dashboard test/typecheck/lint. Expect PASS.
- [ ] **Step 5: Commit** `feat(store-editor): AI panel in the Code Editor with diff accept or reject (F-142p)`.

### Task 8: Records

**Files:** `ROADMAP.md` (F-142 status, §6 checklist ticks for c–e and p, §7 log entry: no migration, AI off for sellers), `docs/ai.md` (a short "Site agent" section: the meter, the runner, the three surfaces, features `editor_agent`/`edit_with_ai`/`code_editor_ai` and their caps and prices), `PLAN.md` §23 log line.

- [ ] **Step 1:** Write the entries. No public docs page and no changelog yet, because the feature isn't live (rules 22 and 24).
- [ ] **Step 2: Commit** `docs: F-142 batch A records`.
