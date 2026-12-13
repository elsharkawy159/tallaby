"use server";

import { createAiMeter, runSiteEdit } from "@workspace/agent/site";
import { aiConfigured } from "@workspace/ai";
import { getStoreForEditor } from "@workspace/lib/store-sites/server";
import { codeFileText, parseFileId } from "@workspace/lib/store-sites/site-files";
import { validatePageContent, type SectionInstance, type SiteLocale } from "@workspace/store-sections";
import { codeSectionNode, type SectionOpName } from "@workspace/store-sections/agent";
import { siteOutline } from "@workspace/store-sections/agent-server";
import { CODE_SERVER_CHECKS } from "@workspace/store-sections/code-server";
import { isAccessError, requireStore } from "@/lib/auth/require-seller.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { CODE_EDITOR_AI_AVAILABLE } from "../../editor-entry.lib";
import { loadCodePreviewStore } from "../../server/code-preview.data";
import { codeEditorAiInputSchema, type CodeEditorAiError, type CodeEditorAiResult } from "./code-editor-ai.dto";

/**
 * The Code Editor's AI (ROADMAP F-142p): change, fix or explain the open code
 * section, on the shared site engine (`runSiteEdit`). It writes nothing: it
 * answers with the proposed file, which the IDE shows as a diff and saves
 * through the normal file save (draft version checked) on Accept.
 *
 * In order: the store belongs to the session seller and can be edited, the AI
 * is on (in code, `editor_agent` and `code_sections`), an AI provider, the
 * burst limit, the input. The file is read from the saved draft of the
 * session's store, never from the client, and must be a code section. Then
 * the daily cap and 1 point (`code_editor_ai`), claimed before the call and
 * given back when nothing applied or the answer came from the cache. The model
 * may only rewrite that section (`update_code_section`); an explanation takes
 * no op and keeps its point (the answer is the product).
 *
 * Cost (docs/ai.md): the engine's one `fast` call, thinking `minimal`, capped
 * inputs, a 10-minute result cache, one retry only when the code fails its
 * checks. Logs ids and counts only, never the message or the code.
 */

const FEATURE = "code_editor_ai";

// Bursts per instance; the daily cap is the real, cross-instance limit.
const burstLimiter = createRateLimiter({ limit: 10, windowMs: 60_000 });

const CHANGE_OPS: readonly SectionOpName[] = ["update_code_section"];

const fail = (error: CodeEditorAiError): CodeEditorAiResult => ({ success: false, error });

export async function codeEditorAiTurn(storeId: string, input: unknown): Promise<CodeEditorAiResult> {
  let sellerId: string;
  let ownStoreId: string;
  try {
    const access = await requireStore(String(storeId ?? ""), { forWrite: true });
    sellerId = access.seller.sellerId;
    ownStoreId = access.store.id;
  } catch (error) {
    if (!isAccessError(error)) throw error;
    return fail(error.code === "store_read_only" ? "readOnly" : "notFound");
  }

  const meter = createAiMeter({ sellerId, storeId: ownStoreId, feature: FEATURE, dailyLimitEnv: "AI_CODE_EDITOR_DAILY_LIMIT" });

  try {
    if (!CODE_EDITOR_AI_AVAILABLE || !(await switchesOn())) return fail("notFound");
    if (!aiConfigured()) return fail("aiUnavailable");
    if (!burstLimiter.check(`code-editor-ai:${sellerId}`)) return fail("rateLimited");
    const parsed = codeEditorAiInputSchema.safeParse(input);
    if (!parsed.success) return fail("invalidInput");
    const turn = parsed.data;
    if (turn.mode === "fix" && !turn.issue) return fail("invalidInput");
    const ref = parseFileId(turn.fileId);
    if (ref?.type !== "page") return fail("invalidInput");
    const { sectionId } = ref;

    // The saved draft of the session's store only: another store's page id finds nothing.
    const [editor, row] = await Promise.all([getStoreForEditor(sellerId, ownStoreId), loadCodePreviewStore(sellerId, ownStoreId, ref.pageId)]);
    const page = editor?.pages.find((p) => p.id === ref.pageId);
    if (!editor || !row || !page) return fail("notFound");
    const pageContent = validatePageContent(page.draftContent ?? { sections: [] }, { serverChecks: CODE_SERVER_CHECKS });
    if (!pageContent.success) return fail("generic");
    const sections = pageContent.data.sections;
    const section = sections.find((s) => s.id === sectionId) ?? null;
    const codeNode = section ? codeSectionNode(section.componentTree) : null;
    if (!section || !codeNode) return fail("notFound");
    // The text the IDE shows: `siteFiles` writes it from the stored draft as it is, not the validated copy.
    const previousFile = codeFileText(storedCodeNode(page.draftContent, sectionId) ?? codeNode);

    const defaultLocale: SiteLocale = editor.store.defaultLocale === "en" ? "en" : "ar";
    const supported = (editor.store.supportedLocales ?? []).filter((l): l is SiteLocale => l === "ar" || l === "en");
    const explain = turn.mode === "explain";

    const opened = await meter.open();
    if (!opened.ok) return fail(opened.error);
    const charged = await meter.charge();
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
      allowedOps: explain ? [] : CHANGE_OPS,
      content: { sections },
      ...(explain && { keepPointWithoutChange: true }),
    });
    if (!outcome.ok) {
      // The usage rows (with the error codes) are written by generateStructured.
      console.error("[code-editor-ai] model call failed", { storeId: ownStoreId, kind: outcome.kind });
      return fail("aiFailed");
    }
    const { result, pointsUsed } = outcome;

    const updated = result.applied.length ? codeSectionNode(result.content.sections.find((s) => s.id === sectionId)?.componentTree) : null;
    const file = updated ? codeFileText(updated) : null;

    console.info("[code-editor-ai] turn", {
      storeId: ownStoreId,
      mode: turn.mode,
      applied: result.applied.length,
      rejected: result.rejected.length,
      calls: meter.calls,
      retried: result.retried,
    });
    return {
      success: true,
      data: {
        reply: result.reply,
        file,
        previousFile,
        creditsUsed: pointsUsed,
        creditsRemaining: await meter.creditsLeft(),
        rejected: result.rejected.map(({ code }) => ({ code })),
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

/** The platform kill switch (a missing row means off) and code sections. */
async function switchesOn(): Promise<boolean> {
  const [agent, code] = await Promise.all([isSwitchOn("editor_agent").catch(() => false), isSwitchOn("code_sections").catch(() => false)]);
  return agent && code;
}

/** A fix turn: the problem the editor found, written by code, then what the seller added. */
function fixMessage(issue: { code: string; message: string; line?: number }, message: string): string {
  const where = issue.line ? `, line ${issue.line}` : "";
  return `Fix this problem in the section's code (${issue.code}${where}): ${issue.message}\n\n${message}`;
}

/** The code element of one section of the stored draft, read the way the Code Editor's files are. */
function storedCodeNode(draftContent: unknown, sectionId: string) {
  const sections = (draftContent as { sections?: unknown } | null)?.sections;
  if (!Array.isArray(sections)) return null;
  const stored = (sections as SectionInstance[]).find((s) => s?.id === sectionId);
  return Array.isArray(stored?.componentTree) ? codeSectionNode(stored.componentTree) : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value != null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}
