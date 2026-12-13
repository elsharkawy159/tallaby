# AI Site Agent — Batch B: built to grow, smooth to use — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every AI turn on the three editor pages streams like a Claude chat (reply text as it's written, step lines, Stop, Undo, diff card) through one shared `<AiChat>` component. Surfaces are declared once in a registry that a contract test guards.

**Architecture:**
- `packages/ai` gains `streamStructured`, `generateStructured` with streaming and an `AbortSignal`. Logging, cache and the model chain stay the same.
- `@workspace/agent/site` gains typed events (`AgentEvent`) and a surface registry (`defineSurface`). The meter and the runner take `emit` and `abortSignal`.
- Each dashboard action's body moves into a core function that emits events. The server action calls it with a no-op emit, which is today's behaviour. A new same-origin SSE route calls it with a stream writer.
- `packages/store-editor` gets `streamAiTurn` (fetch plus SSE parser) and `<AiChat>`. Each page passes its transport, its result renderer and its apply function.

**Tech Stack:** AI SDK 7.0.138 (`streamText` + `Output.object` partial output), Next.js 16.5 route handlers (`ReadableStream`, `text/event-stream`), zustand vanilla store (as `createAgentChat`), next-intl, vitest.

**Spec:** `docs/superpowers/specs/2026-12-13-ai-site-agent-design.md` §5.7, F-142v–x (+ F-142p UI).

**Ruling carried from Batch A:** the `draft` tool kind and the one-entry `runAgentTurn(surface, …)` over store-data skills arrive in Batch D with the server-side apply. This batch makes the three site surfaces declarative (`defineSurface`) and evented; the store-data skills already have a registry with a start-up contract check (`packages/agent/src/registry.ts`).

## Global Constraints

- Rule 5: ids only from `requireStore` in the route and the actions. The SSE route also requires same origin (`Sec-Fetch-Site: same-origin`, else `Origin` equals `requestOrigin(request)`, as in `api/notifications/read/route.ts`). It caps the body at 64 KB and validates it with the same zod schema as the action.
- Rule 20: streaming changes nothing in cost. The same `feature`, tier `fast`, thinking `minimal`, `cacheMs` and `ai_usage_logs` row per attempt. A cache hit emits the whole reply at once.
- Abort: when the client aborts (Stop, Esc, closed tab), the model call aborts through `AbortSignal`, no next model in the chain is tried, and the points are refunded when nothing applied.
- Events (exact names): `step` {key: `"reading" | "routing" | "writing" | "checking" | "fixing" | "proposing"`}, `reply_delta` {text}, `result` {view}, `error` {error}. `result` carries the same view object the server action returns today, so the clients apply it with the existing code.
- SSE wire format: `event: <type>\ndata: <json>\n\n`, with a `: ping` comment every 15 s. Response headers: `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no`. `export const maxDuration = 60`.
- The AI stays off for sellers: the route answers 404 whenever the surface's action would answer `notFound` (the same flags and switches).
- i18n: every string in both ar and en (store-editor messages for `<AiChat>`, dashboard messages for page bits). Arabic is short and plain; "Drag & Drop" stays in Latin letters; never "Shopify".
- Commits: by path only, one or more per task on `main`, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never touch other sessions' uncommitted files.
- Checks per task: test, typecheck and eslint of each touched package.

Paths: `EDITOR = apps/dashboard/app/[locale]/(builder)/stores/[storeId]/editor`.

## Review Focus

1. **Aborting mid-turn after the point was claimed:** the refund runs and no ops are sent. Test in the route or core task: abort after charge → the refund fake is called once and there is no `result` event.
2. **A partial reply that shrinks or repeats** (the model rewrote the start): the client must not show garbage. Test: `reply_delta` sends only the growth past what was already sent; a non-prefix partial sends nothing until the final `result`, which always carries the full reply.
3. **The SSE stream cut without `result`** (network drop, 60 s limit): the chat ends the pending state with a "generic" error and keeps the user message. Test in the `streamAiTurn` / store tests.
4. **Cross-site POST to the stream route:** answered 403 before any auth or AI work. Test.
5. **A late answer after Stop or a newer turn** is ignored, as today's `turnSeq` logic does. Test in the `<AiChat>` store.

---

### Task 1: `streamStructured` and abort in `packages/ai`

**Files:** Modify `packages/ai/src/generate.server.ts` (+ test), `packages/ai/src/index.ts`.

**Interfaces:**
- Produces:
```ts
export type StreamStructuredOptions<S extends z.ZodType> = GenerateStructuredOptions<S> & {
  /** Called with each partial object (deep partial); not on a cache hit. */
  onPartial?: (partial: unknown) => void
}
export function streamStructured<S extends z.ZodType>(options: StreamStructuredOptions<S>): Promise<{ object: z.infer<S>; usage: CallUsage; modelId: string; cached?: boolean }>
// GenerateStructuredOptions gains: abortSignal?: AbortSignal
```
- Behaviour:
  - It shares `callOnce`'s logging, the chain, the busy retry, the budget and the cache with `generateStructured`. The call uses `streamText({ ..., output: Output.object({ schema }) })`, iterates `partialOutputStream` into `onPartial`, then awaits the final output and usage.
  - When `abortSignal` is aborted, it throws at once (an `AbortError`), logs status `error` with `errorCode` `AbortError`, and tries no other model.
  - `generateStructured` passes `abortSignal` to `generateText`.
- [ ] **Step 1: Failing tests** with the existing model seam (the AI SDK mock model the current tests use):
  - `streamStructured` returns the same object as `generateStructured` for the same mock.
  - `onPartial` is called at least twice with growing `reply`.
  - It writes one `ok` usage row with cost.
  - A pre-aborted signal throws and calls the model factory for one model only.
  - A cache hit calls no model and no `onPartial`.
- [ ] **Step 2: Run, expect FAIL.** `pnpm --filter @workspace/ai test`.
- [ ] **Step 3: Implement.** Refactor `callOnce` into one function with a `stream` flag rather than copying it.
- [ ] **Step 4: Run, expect PASS**, plus typecheck.
- [ ] **Step 5: Commit** `feat(ai): streamStructured and abort for AI calls (F-142w)`.

### Task 2: Events, surfaces, and a streaming meter and runner

**Files:**
- Create: `packages/agent/src/site/events.ts`, `packages/agent/src/site/surfaces.ts`, `packages/agent/src/site/surfaces.test.ts`
- Modify: `meter.server.ts`, `site-edit.server.ts` (+ tests), `index.ts`

**Interfaces:**
- Produces:
```ts
// events.ts
export type AgentStepKey = "reading" | "routing" | "writing" | "checking" | "fixing" | "proposing";
export type AgentEvent<TView = unknown> =
  | { type: "step"; key: AgentStepKey }
  | { type: "reply_delta"; text: string }
  | { type: "result"; view: TView }
  | { type: "error"; error: string };
export type Emit = (event: AgentEvent) => void;
export const noEmit: Emit;
/** Turns growing partial replies into deltas: returns only the new tail, "" when the partial isn't an extension of what was sent. */
export function createReplyDeltas(): (partialReply: string | undefined) => string;

// surfaces.ts
export type SiteSurfaceId = "sidebar" | "chat" | "code_editor";
export type SiteSurface = { id: SiteSurfaceId; feature: string; dailyLimitEnv: string; allowedOps?: readonly SectionOpName[]; streams: boolean };
export function defineSurface(s: SiteSurface): SiteSurface; // validates, returns frozen
export const SITE_SURFACES: Readonly<Record<SiteSurfaceId, SiteSurface>>;
// sidebar: editor_agent / AI_EDITOR_AGENT_DAILY_LIMIT; chat: edit_with_ai / AI_EDIT_WITH_AI_DAILY_LIMIT; code_editor: code_editor_ai / AI_CODE_EDITOR_DAILY_LIMIT, allowedOps ["update_code_section"]
```
- Meter changes:
  - `AiMeterInit` gains `abortSignal?: AbortSignal`.
  - `model()` gains `onPartial?: (partial: unknown) => void` and calls `streamStructured` (with `abortSignal`) instead of `generateStructured`. Cost and cache are the same.
- Runner change: `runSiteEdit(meter, remaining, input, deps?, emit = noEmit)`.
  - It emits `step: "writing"` before the engine, `step: "checking"` when the first model answer is back, and `step: "fixing"` on attempt 2.
  - It streams `reply_delta` from the partial object's `reply` through `createReplyDeltas`.
- [ ] **Step 1: Failing tests:**
  - `createReplyDeltas`: "He" → "He", "Hello" → "llo", "Hi" (not a prefix) → "", undefined → "".
  - Contract test: every surface's `feature` is a key of `AI_CREDIT_COSTS`, the env matches `/^AI_[A-Z_]+_DAILY_LIMIT$/`, and ids are unique. `defineSurface` throws on a bad env name.
  - The meter's `model` passes `abortSignal` and `onPartial` to `streamStructured`.
  - `runSiteEdit` emits steps in order and the deltas join to the final reply.
- [ ] **Step 2: Run, expect FAIL.** **Step 3: Implement.** **Step 4: PASS** with agent tests and typecheck.
- [ ] **Step 5: Commit** `feat(agent): AI turn events, the site surface registry, streaming meter and runner (F-142v)`.

### Task 3: Core functions behind the three actions

**Files:**
- Create: `EDITOR/server/editor-agent-turn.server.ts`, `EDITOR/ai/server/edit-with-ai-turn.server.ts`, `EDITOR/code/server/code-editor-ai-turn.server.ts` (no `"use server"`)
- Modify: the three `"use server"` actions (they become thin wrappers), their tests

**Interfaces:**
- Produces, per surface:
  - `runEditorAgentSurface(storeId: string, input: unknown, emit: Emit, abortSignal?: AbortSignal): Promise<EditorResult<EditorAgentTurnView>>`
  - `runEditWithAiSurface(storeId, input, emit, abortSignal?): Promise<EditWithAiResult<EditWithAiTurnView>>`
  - `runCodeEditorAiSurface(storeId, input, emit, abortSignal?): Promise<CodeEditorAiResult>`

  Each one reads its feature, env and allowedOps from `SITE_SURFACES[id]`, so no surface hardcodes those strings anymore. It emits `step: "reading"` after access checks, `"routing"` around the Edit with AI router call, and `"proposing"` before the store-data turn. Edit with AI's advice call streams its `reply` too. The action is `export async function x(storeId, input) { return runXSurface(storeId, input, noEmit) }`.
- [ ] **Step 1:** Move the existing tests to the core functions where they assert behaviour, and keep one test per action proving it delegates. Add one test per core function asserting the emitted step order on a success path. Run, expect FAIL.
- [ ] **Step 2: Move the bodies.** Behaviour, error keys and views stay identical; only `emit` calls and the surface registry reads are added. **Step 3: PASS** with the editor folder suite, typecheck and eslint.
- [ ] **Step 4: Commit** `refactor(dashboard): AI editor actions run evented core functions on the surface registry (F-142v)`.

### Task 4: The SSE route and the client stream

**Files:**
- Create: `apps/dashboard/app/api/stores/[storeId]/ai/[surface]/route.ts` (+ `route.test.ts`), `apps/dashboard/lib/http/same-origin.server.ts` (extract `isSameOriginRequest` from `api/notifications/read/route.ts` and reuse it there)
- Create: `packages/store-editor/src/lib/ai-stream.lib.ts` (+ test)

**Interfaces:**
- Route: `POST` with path `surface` in `sidebar | chat | code_editor`, else 404.
  - Order: same origin (403), then content-length ≤ 65 536 (413), then JSON parse (400).
  - Then it calls the core function with `emit` writing SSE frames and `request.signal`.
  - The core's own result goes out as `result` (success view) or `error` (error key), then the stream closes.
  - A thrown error sends `error: "generic"`.
  - `notFound` from the core before any event → plain 404 response, not a stream.
- Client:
```ts
export type AiStreamHandlers<TView> = { onStep(key: string): void; onDelta(text: string): void; onResult(view: TView): void; onError(error: string): void };
/** POSTs JSON, parses SSE frames, calls handlers; resolves when the stream ends; a stream that ends without result/error calls onError("generic"); abort → onError("stopped"). */
export function streamAiTurn<TView>(url: string, body: unknown, handlers: AiStreamHandlers<TView>, signal?: AbortSignal): Promise<void>;
```
- [ ] **Step 1: Failing tests:**
  - route: cross-site → 403; big body → 413; unknown surface → 404; frames in order for a fake core; abort calls the core with an aborted signal.
  - client: frames split across chunks parse correctly; ping comments are ignored; a cut stream → `onError("generic")`; abort → `onError("stopped")`.
- [ ] **Step 2: FAIL. Step 3: Implement. Step 4: PASS** with dashboard and store-editor checks.
- [ ] **Step 5: Commit** `feat: streaming AI turns over a same-origin SSE route (F-142w)`.

### Task 5: `<AiChat>`, the shared chat

**Files:**
- Create in `packages/store-editor/src/ai-chat/`:
  - `ai-chat.store.ts` (+ test): zustand vanilla store
  - `ai-chat.client.tsx`
  - `ai-chat-message.client.tsx`
  - `ai-chat-composer.client.tsx`
  - `ai-chat.types.ts`
  - `index.ts`
- Modify: the store-editor package exports and `src/messages/{ar,en}.json` (namespace `storeEditor.aiChat`).

**Interfaces:**
```ts
export type AiChatTransport<TView> = (input: { message: string; history: { role: "user" | "assistant"; text: string }[]; extra?: unknown }, handlers: AiStreamHandlers<TView>, signal: AbortSignal) => Promise<void>;
export type AiChatResult<TView> = { text: string; undoMarker?: unknown; creditsUsed?: number; suggestions?: string[] };
export type AiChatConfig<TView> = {
  transport: AiChatTransport<TView>;
  /** Applies a view (ops, cards…) and returns what the message shows; may be async. */
  onResult: (view: TView) => Promise<AiChatResult<TView>> | AiChatResult<TView>;
  canUndo?: (marker: unknown) => boolean; undo?: (marker: unknown) => void;
  beforeTurn?: () => Promise<void>; historyTurns?: number; // default 6
  persistKey?: string; // sessionStorage, optional
};
export function createAiChatStore<TView>(config: AiChatConfig<TView>): AiChatStore<TView>;
export function AiChat<TView>(props: { store: AiChatStore<TView>; renderExtra?: (view: TView) => React.ReactNode; composerSlot?: React.ReactNode; emptyState?: React.ReactNode; suggestions?: string[]; creditsHref: string; readOnly?: boolean }): React.ReactElement;
```
- Behaviour:
  - Message kinds: `user`, `assistant` (streaming text, current step, final result, view), `error`, `notice:"stopped"`.
  - While streaming:
    - The assistant bubble shows the text as it grows.
    - A step line ("Reading your page…", "Writing…", "Checking…", "Fixing…", "Routing…", "Getting the change ready…"), with a soft pulse.
    - Stop button, and Esc to stop.
  - At the end: "Done", the applied lines from `renderExtra`, points used, and an Undo chip when `canUndo(marker)`.
  - Composer: Enter sends, Shift+Enter makes a new line (reuse `composerKeyAction`). Suggestion chips. Auto-scroll that stops when the user scrolls up. RTL safe, with `dir` from the locale.
  - Late results are ignored by a turn sequence number.
- [ ] **Step 1: Failing store tests:**
  - a delta sequence builds the text
  - `result` calls `onResult` once and stores the marker
  - stop aborts and adds `notice:"stopped"`
  - a late result after a newer turn is dropped
  - a cut stream ends pending with an error
  - history is capped at `historyTurns`
- [ ] **Step 2: FAIL. Step 3: Implement** (component plus strings). **Step 4: PASS** with store-editor test, typecheck and lint.
- [ ] **Step 5: Commit** `feat(store-editor): AiChat, the shared streaming AI chat (F-142x)`.

### Task 6: Code Editor AI panel on `<AiChat>`

**Files:** `packages/store-editor/src/ide/ide-ai-panel.client.tsx` (new), `ide/ide-adapter.types.ts` (optional `ai?: { transport: AiChatTransport<CodeEditorAiView> }` plus a type for the view), `ide/ide.client.tsx` (an `<aside>` after `<main>` on desktop, a `PhoneTab` sheet on phones), `EDITOR/code/use-ide-adapter.client.ts`, `EDITOR/code/page.tsx` / `code-editor.data.ts` (server-computed `aiEnabled` = the same gate as `runCodeEditorAiSurface`), messages ar/en.

**Behaviour:**
- The transport posts to `/api/stores/<id>/ai/code_editor` with `{ fileId: open file, mode, issue?, message, uiLocale, history }`.
- Mode buttons: Change, Explain, and "Fix this problem" when the open file has issues. Issues also get an "Ask AI to fix" action.
- The result `file` shows a diff card: `IdeCompare({ kind: "liquid", newer: previousFile, mine: file })`, with Accept and Reject. Accept calls `ide.setText(fileId, file)`, which makes the buffer dirty, and the normal save then saves it. Reject drops it.
- No panel when the adapter has no `ai`.
- [ ] **Step 1: Failing tests** (`ide.store`/panel style): Accept sets the buffer and marks it dirty; Reject leaves the buffer as it was; no `ai` → no panel. **Step 2–4.**
- [ ] **Step 5: Commit** `feat(store-editor): Code Editor AI panel with diff accept or reject (F-142p)`.

### Task 7: Drag & Drop sidebar on `<AiChat>`

**Files:** `packages/store-editor/src/inspector/agent-dock.client.tsx`, `lib/editor-agent-chat.lib.ts` (replaced by an `AiChatConfig` built from the editor: transport → `/api/stores/<id>/ai/sidebar` with today's input, `onResult` → `applyAgentTurn`, `canUndo`/`undo` as today), the adapter (`agent.turn` becomes `agent.transport`; keep the server action as the non-streaming fallback), tests.

**Behaviour:** today's features stay: the @mention chip, the 3 suggestions, the ✓ applied lines, the "skipped" lines (`agentRejectKey`), the stale note, the credits link on `aiNoCredits`, the fold-open panel. Streaming, steps, Stop and Undo come from `<AiChat>`.
- [ ] **Step 1:** Port the `editor-agent-chat` tests to the new config (same scenarios). FAIL. **Step 2–3:** implement and PASS.
- [ ] **Step 4: Commit** `refactor(store-editor): the Drag & Drop AI sidebar runs on AiChat with streaming (F-142x)`.

### Task 8: Edit with AI on `<AiChat>`

**Files:** `EDITOR/ai/edit-with-ai-panel.client.tsx`, `edit-with-ai-messages.client.tsx`, `edit-with-ai-composer.client.tsx`, `edit-with-ai-chat.lib.ts`, `edit-with-ai-editor.client.tsx`, tests.

**Behaviour:**
- `<AiChat>` with these slots:
  - `composerSlot`: the attachment chips and uploads, kept from `Composer`
  - `renderExtra`: confirm cards, import card, links, follow-ups and site-change lines, kept from `edit-with-ai-messages`
  - `emptyState`: `EmptyIntro`
- `persistKey`: sessionStorage, as today. `beforeTurn` = `api.flush()`.
- The transport posts to `/api/stores/<id>/ai/chat`, with attachments already uploaded as today.
- Confirm and cancel stay server actions.
- Delete code that `<AiChat>` now does: bubbles, TypingDots, key handling, the late-answer guard and scrolling.
- [ ] **Step 1:** Port `edit-with-ai-chat.lib` tests to the new config. FAIL. **Step 2–3:** implement and PASS (dashboard editor folder suite, typecheck, eslint).
- [ ] **Step 4: Commit** `refactor(dashboard): Edit with AI runs on AiChat with streaming (F-142x)`.

### Task 9: Records

`ROADMAP.md` (F-142 v–x and p status, §6 ticks, §7 log), `docs/ai.md` (streaming, events, surfaces, the route), `PLAN.md` §23. No public docs and no changelog, since the AI is still off for sellers. Commit `docs: F-142 batch B records`.
