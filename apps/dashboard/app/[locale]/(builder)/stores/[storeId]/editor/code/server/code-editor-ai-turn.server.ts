import { chargeSiteTurn, createAiMeter, escalatedRunOptions, escalationOffer, runSiteEdit, shouldEscalate, SITE_SURFACES, type Emit } from "@workspace/agent/site";
import { aiConfigured } from "@workspace/ai";
import { codeSection } from "@workspace/lib/store-sites/blocks";
import { getStoreForEditor } from "@workspace/lib/store-sites/server";
import { codeFileText, parseFileId } from "@workspace/lib/store-sites/site-files";
import { contentWithThemeFiles, validatePageContent, type SectionInstance, type SiteLocale, type ThemeFiles } from "@workspace/store-sections";
import { codeSectionNode, MAX_CODE_PROMPT_BYTES, type SectionOpName } from "@workspace/store-sections/agent";
import { siteOutline } from "@workspace/store-sections/agent-server";
import { CHROME_PARTS } from "@workspace/store-sections/config";
import { CODE_SERVER_CHECKS } from "@workspace/store-sections/code-server";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { turnText, withTurnLog, type LoggedTurn } from "@/lib/ai-messages/log-turn.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { createSharedRateLimiter } from "@workspace/redis";
import { agentLookCheck } from "../../server/agent-look.server";
import { loadCodePreviewStore } from "../../server/code-preview.data";
import { codeEditorAiSwitchedOn } from "./code-editor-ai-gate.server";
import { codeEditorAiInputSchema, type CodeEditorAiError, type CodeEditorAiResult } from "./code-editor-ai.dto";
import { fixMessage } from "./code-editor-ai.lib";

/**
 * The Code Editor's AI (ROADMAP F-142p): change, fix or explain the open code
 * section, on the shared site engine (`runSiteEdit`). It writes nothing: it
 * answers with the proposed file, which the IDE shows as a diff and saves
 * through the normal file save (draft version checked) on Accept.
 *
 * In order: the store belongs to the session seller and can be edited, the AI
 * is on (in code, the website builder for this seller, and the `editor_agent`,
 * `code_sections` and `code_blocks` switches, like the Code Editor page), an AI provider, the
 * burst limit, the input. The file is read from the saved draft of the
 * session's store, never from the client, and must be a code section (a fix
 * may send the seller's unsaved text as `draft`: the model reads it, but the
 * op applies to the saved section with every check). Then
 * the daily cap and 1 point (`code_editor_ai`), claimed before the call and
 * given back when the file did not change or the answer came from the cache. The model
 * may only change that section (`update_code_section`, or `patch_code_section`
 * except on a draft fix); an explanation takes
 * no op and keeps its point (the answer is the product).
 *
 * Cost (docs/ai.md): the engine's one `fast` call, thinking `minimal`, capped
 * inputs, a 10-minute result cache, one retry only when the code fails its
 * checks. Logs ids and counts only, never the message or the code.
 */

const SURFACE = SITE_SURFACES.code_editor;

// Bursts only; the daily cap is the real, cross-instance limit.
const burstLimiter = createSharedRateLimiter({ name: "ai-code-editor", limit: 10, windowMs: 60_000 });

const CHANGE_OPS: readonly SectionOpName[] = SURFACE.allowedOps ?? [];

/** The id a theme's shared section goes to the model under. */
const SHARED_FILE = "theme-file";
/** A theme's shared section (F-148) as a page of its own code, which the model can change like any code section. */
function sharedFileContent(theme: ThemeFiles | null | undefined, name: string): { sections: SectionInstance[] } | undefined {
  const file = theme && Object.hasOwn(theme.sections, name) ? theme.sections[name] : undefined;
  if (!file) return undefined;
  const props = { apiVersion: 1, name, source: file.source, css: file.css ?? "", schema: file.schema, settings: {}, blocks: [] };
  let made = 0;
  return { sections: [{ ...codeSection(props, () => `${SHARED_FILE}-${++made}`), id: SHARED_FILE }] };
}

const fail = (error: CodeEditorAiError): CodeEditorAiResult => ({ success: false, error });

/** The turn, saved in the AI message log (0225): the reply, then the file it proposed. */
export async function runCodeEditorAiSurface(storeId: string, input: unknown, emit: Emit, abortSignal?: AbortSignal): Promise<CodeEditorAiResult> {
  return withTurnLog(SURFACE.feature, input, (log) => runTurn(storeId, input, emit, abortSignal, log), (view) => [turnText(view.reply, []), view.file].filter(Boolean).join("\n\n"));
}

async function runTurn(storeId: string, input: unknown, emit: Emit, abortSignal: AbortSignal | undefined, log: LoggedTurn): Promise<CodeEditorAiResult> {
  let sellerId: string;
  let ownStoreId: string;
  try {
    const access = await requireStoreOrStaff(String(storeId ?? ""), "website.manage", { forWrite: true });
    sellerId = access.seller.sellerId;
    ownStoreId = access.store.id;
  } catch (error) {
    if (!isAccessError(error)) throw error;
    return fail(error.code === "store_read_only" ? "readOnly" : "notFound");
  }

  const meter = createAiMeter({ sellerId, storeId: ownStoreId, feature: SURFACE.feature, dailyLimitEnv: SURFACE.dailyLimitEnv, ...(abortSignal && { abortSignal }) });
  Object.assign(log, { sellerId, storeId: ownStoreId, model: () => meter.modelId } satisfies LoggedTurn);

  try {
    if (!(await codeEditorAiSwitchedOn(sellerId))) return fail("notFound");
    if (!aiConfigured()) return fail("aiUnavailable");
    if (!(await burstLimiter.consume(`code-editor-ai:${sellerId}`)).ok) return fail("rateLimited");
    const parsed = codeEditorAiInputSchema.safeParse(input);
    if (!parsed.success) return fail("invalidInput");
    const turn = parsed.data;
    // The prompt's cap on a code file, so a fix costs no more than its point; the dto caps characters only.
    if (turn.draft !== undefined && Buffer.byteLength(turn.draft, "utf8") > MAX_CODE_PROMPT_BYTES) return fail("invalidInput");
    const ref = parseFileId(turn.fileId);
    const shared = ref?.type === "section" && !CHROME_PARTS.some((part) => part === ref.name) ? ref.name : null;
    if (ref?.type !== "page" && shared === null) return fail("invalidInput");
    const pageId = ref?.type === "page" ? ref.pageId : undefined;
    const sectionId = ref?.type === "page" ? ref.sectionId : SHARED_FILE;
    emit({ type: "step", key: "reading" });

    // The saved draft of the session's store only: another store's page id finds nothing.
    const [editor, row] = await Promise.all([getStoreForEditor(sellerId, ownStoreId), loadCodePreviewStore(sellerId, ownStoreId, pageId)]);
    const draftContent = shared === null ? editor?.pages.find((p) => p.id === pageId)?.draftContent : sharedFileContent(editor?.theme, shared);
    if (!editor || !row || draftContent === undefined) return fail("notFound");
    const pageContent = validatePageContent(draftContent ?? { sections: [] }, { serverChecks: CODE_SERVER_CHECKS, ...(editor.theme && { theme: editor.theme }) });
    if (!pageContent.success) return fail("generic");
    const { sections } = contentWithThemeFiles(pageContent.data, editor.theme);
    const section = sections.find((s) => s.id === sectionId) ?? null;
    const codeNode = section ? codeSectionNode(section.componentTree) : null;
    if (!section || !codeNode) return fail("notFound");
    // From the validated section, the same normalised content the engine reads, so the two files differ only by the change.
    // A fix on unsaved code: the model reads the seller's draft and the diff starts from it; the op still
    // applies to the saved, valid section and goes through every check, so the returned file is a checked one.
    const draft = turn.mode === "fix" ? turn.draft : undefined;
    const previousFile = draft ?? codeFileText(codeNode);

    const defaultLocale: SiteLocale = editor.store.defaultLocale === "en" ? "en" : "ar";
    const supported = (editor.store.supportedLocales ?? []).filter((l): l is SiteLocale => l === "ar" || l === "en");
    const explain = turn.mode === "explain";

    const opened = await meter.open();
    if (!opened.ok) return fail(opened.error);
    // "Try with the stronger AI" (F-142i): change and fix only, with the smart tier set up; else a normal turn at the normal price.
    const escalated = shouldEscalate(turn.escalate, !explain);
    const charged = await chargeSiteTurn(meter, escalated);
    if (!charged.ok) return fail(charged.error);

    // Settled by the runner: a change that applied nothing, or came back from the cache, is free.
    const outcome = await runSiteEdit(meter, opened.remaining, {
      message: turn.mode === "fix" && turn.issue ? fixMessage(turn.issue, turn.message) : turn.message,
      uiLocale: turn.uiLocale,
      contentLocale: defaultLocale,
      target: { kind: "page", sectionId },
      section,
      outline: siteOutline(sections, defaultLocale).map(({ id, name, kind }) => ({ id, name, kind })),
      history: turn.history,
      store: { name: row.name, defaultLocale, locales: supported.length ? supported : [defaultLocale], colors: asRecord(row.colors), typography: asRecord(row.typography) },
      allowCode: true,
      theme: editor.theme,
      // A draft fix has no patch: the model's "find" texts come from the draft but would apply to the saved file.
      allowedOps: explain ? [] : draft !== undefined ? CHANGE_OPS.filter((op) => op !== "patch_code_section") : CHANGE_OPS,
      content: { sections },
      ...(explain && { keepPointWithoutChange: true }),
      ...(draft !== undefined && { currentFile: draft }),
      // The code it writes is drawn and checked for looks; problems join the one retry (F-142h).
      checkRendered: agentLookCheck(sellerId, ownStoreId, row, defaultLocale, defaultLocale),
      ...escalatedRunOptions(escalated),
    }, undefined, emit);
    if (!outcome.ok) {
      // The usage rows (with the error codes) are written by generateStructured.
      console.error("[code-editor-ai] model call failed", { storeId: ownStoreId, kind: outcome.kind });
      return fail("aiFailed");
    }
    const { result, pointsUsed } = outcome;
    // Stopped after the model answered: the IDE shows nothing, so the point goes back.
    if (abortSignal?.aborted) {
      await meter.refund();
      return fail("stopped");
    }

    const updated = result.applied.length ? codeSectionNode(result.content.sections.find((s) => s.id === sectionId)?.componentTree) : null;
    const text = updated ? codeFileText(updated) : null;
    // Only values changed (they are not in the file, and Accept saves the file only): nothing to show, so it is free.
    // On a draft fix, an op without a file rebuilds the SAVED file: proposing it would undo the seller's unsaved edits.
    const keptSavedFile = draft !== undefined && text === codeFileText(codeNode);
    const file = text !== null && text !== previousFile && !keptSavedFile ? text : null;
    let creditsUsed = pointsUsed;
    if (file === null && !explain && creditsUsed > 0) {
      await meter.refund();
      creditsUsed = 0;
    }

    console.info("[code-editor-ai] turn", {
      storeId: ownStoreId,
      mode: turn.mode,
      applied: result.applied.length,
      rejected: result.rejected.length,
      calls: meter.calls,
      retried: result.retried,
      escalated,
    });
    const escalate = file === null ? escalationOffer(result, { allowCode: !explain, escalated }) : undefined;
    const creditsRemaining = await meter.creditsLeft();
    if (abortSignal?.aborted) {
      await meter.refund();
      return fail("stopped");
    }
    return {
      success: true,
      data: {
        reply: result.reply,
        file,
        previousFile,
        creditsUsed,
        creditsRemaining,
        rejected: result.rejected.map(({ code }) => ({ code })),
        ...(escalate && { escalate }),
      },
    };
  } catch (error) {
    await meter.refund();
    if (isAccessError(error)) return fail(error.code === "store_read_only" ? "readOnly" : "notFound");
    // Ids only: never the message or the code.
    console.error("[code-editor-ai] failed", { storeId: ownStoreId });
    return fail("generic");
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value != null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}
