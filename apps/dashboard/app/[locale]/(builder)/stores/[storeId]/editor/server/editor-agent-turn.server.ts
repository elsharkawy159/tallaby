import { chargeSiteTurn, createAiMeter, escalatedRunOptions, escalationOffer, runSiteEdit, shouldEscalate, SITE_SURFACES, type Emit } from "@workspace/agent/site";
import { aiConfigured } from "@workspace/ai";
import { and, db, eq, isNull, stores } from "@workspace/db";
import type { EditorAgentTurnView } from "@workspace/store-editor";
import type { EditorErrorKey, EditorResult } from "@workspace/store-editor/editor.dto";
import { contentWithThemeFiles, validatePageContent, type SectionInstance, type SiteLocale } from "@workspace/store-sections";
import { buildAgentContent } from "@workspace/store-sections/agent-server";
import { CODE_SERVER_CHECKS } from "@workspace/store-sections/code-server";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { turnText, withTurnLog, type LoggedTurn } from "@/lib/ai-messages/log-turn.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { createSharedRateLimiter } from "@workspace/redis";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { DRAG_DROP_AI_AVAILABLE } from "../editor-entry.lib";
import { loadCodePreviewStore, previewTheme } from "./code-preview.data";
import { photoReply } from "./agent-photos.lib";
import { agentLookCheck } from "./agent-look.server";
import { createAgentRenderCache, renderAgentCodePreviews } from "./agent-previews.server";
import { editorAgentInputSchema } from "./editor-agent.dto";
import { mediaImageCheck, mediaPathsIn, ownMediaImages } from "./agent-images.server";
import { photoCard, photoCategories } from "./agent-photos.server";

const SURFACE = SITE_SURFACES.sidebar;

/**
 * The website editor's AI agent (ROADMAP F-83c "Design agent in the editor",
 * F-101g/j "AI writes code sections"): one chat turn about a section or the
 * page. It returns validated ops the editor applies to its drafts; it writes
 * nothing to the database (drafts are saved and published by the normal,
 * fully validated paths).
 *
 * In order: the store belongs to the session seller and can be edited, AI is
 * set up, the burst limit, the input caps, the sent section validates (it is
 * the seller's unsaved draft, never trusted), the daily cap, then 1 AI credit
 * (F-57), claimed before the call and given back when no op applied (or the
 * answer came from the result cache). Code ops only while the `code_sections`
 * switch is on; otherwise the prompt doesn't offer them and they are refused.
 *
 * Cost (docs/ai.md): one `fast` call with thinking `minimal`, capped inputs
 * (`prompt.lib.ts`), no catalog in the prompt, a 10-minute result cache, and
 * one retry only when a code op fails its checks. Logs ids and counts only.
 */

// Bursts only; the daily cap is the real, cross-instance limit.
const burstLimiter = createSharedRateLimiter({ name: "ai-editor-agent", limit: 10, windowMs: 60_000 });

const fail = (error: EditorErrorKey): EditorResult<EditorAgentTurnView> => ({ success: false, error });

async function loadStoreLocales(sellerId: string, storeId: string): Promise<{ defaultLocale: SiteLocale; locales: SiteLocale[] } | null> {
  const [row] = await db
    .select({ defaultLocale: stores.defaultLocale, supportedLocales: stores.supportedLocales })
    .from(stores)
    .where(and(eq(stores.id, storeId), eq(stores.sellerId, sellerId), isNull(stores.deletedAt)))
    .limit(1);
  if (!row) return null;
  const known = (v: string): v is SiteLocale => v === "ar" || v === "en";
  const locales = (row.supportedLocales ?? []).filter(known);
  const defaultLocale = known(row.defaultLocale) ? row.defaultLocale : "ar";
  return { defaultLocale, locales: locales.length ? locales : [defaultLocale] };
}

/** The turn, saved in the AI message log (0225). */
export async function runEditorAgentSurface(storeId: string, input: unknown, emit: Emit, abortSignal?: AbortSignal): Promise<EditorResult<EditorAgentTurnView>> {
  return withTurnLog(SURFACE.feature, input, (log) => runTurn(storeId, input, emit, abortSignal, log), (view) => turnText(view.reply, view.applied));
}

async function runTurn(storeId: string, input: unknown, emit: Emit, abortSignal: AbortSignal | undefined, log: LoggedTurn): Promise<EditorResult<EditorAgentTurnView>> {
  let sellerId: string;
  let ownStoreId: string;
  let permissions: Parameters<typeof photoCard>[0]["permissions"];
  try {
    const access = await requireStoreOrStaff(String(storeId ?? ""), "website.manage", { forWrite: true });
    sellerId = access.seller.sellerId;
    ownStoreId = access.store.id;
    permissions = access.actor.permissions;
  } catch (error) {
    if (!isAccessError(error)) throw error;
    return fail(error.code === "store_read_only" ? "readOnly" : "notFound");
  }

  const meter = createAiMeter({ sellerId, storeId: ownStoreId, feature: SURFACE.feature, dailyLimitEnv: SURFACE.dailyLimitEnv, ...(abortSignal && { abortSignal }) });
  Object.assign(log, { sellerId, storeId: ownStoreId, model: () => meter.modelId } satisfies LoggedTurn);

  try {
    // The platform kill switch (F-83c): a missing row means off.
    if (!DRAG_DROP_AI_AVAILABLE || !(await isSwitchOn("editor_agent").catch(() => false))) return fail("notFound");
    if (!aiConfigured()) return fail("aiUnavailable");
    if (!(await burstLimiter.consume(`agent:${sellerId}`)).ok) return fail("rateLimited");
    const parsed = editorAgentInputSchema.safeParse(input);
    if (!parsed.success) return fail("invalidInput");
    const turn = parsed.data;
    emit({ type: "step", key: "reading" });

    const [allowCode, row, locales] = await Promise.all([
      isSwitchOn("code_sections").catch(() => false),
      loadCodePreviewStore(sellerId, ownStoreId, turn.pageId),
      loadStoreLocales(sellerId, ownStoreId),
    ]);
    if (!row || !locales) return fail("notFound");

    // The seller's own unsaved draft: validated exactly like a draft save before anything reads it.
    const theme = previewTheme(row);
    let section: SectionInstance | null = null;
    if (turn.section !== undefined) {
      const checked = validatePageContent({ sections: [turn.section] }, { serverChecks: CODE_SERVER_CHECKS, ...(theme && { theme }) });
      if (!checked.success) return fail("invalidContent");
      section = contentWithThemeFiles(checked.data, theme).sections[0] ?? null;
    }
    const content = buildAgentContent({ target: turn.target, section, outlineIds: turn.outline.map((s) => s.id) });
    if (!content) return fail("invalidInput");
    // set_image: besides the section's own photos, only the store's media the seller linked in the message.
    const mediaPaths = mediaPathsIn(turn.message);
    const media = mediaPaths.length ? await ownMediaImages(sellerId, ownStoreId, mediaPaths) : [];
    // A section that lists the store's categories: their photos can be changed from the chat (F-142).
    const categories = section ? await photoCategories(sellerId, ownStoreId, [section]) : [];

    const opened = await meter.open();
    if (!opened.ok) return fail(opened.error);
    // "Try with the stronger AI" (F-142i): only with the smart tier set up and code on; else a normal turn at the normal price.
    const escalated = shouldEscalate(turn.escalate, allowCode);
    const charged = await chargeSiteTurn(meter, escalated);
    if (!charged.ok) return fail(charged.error);

    // A turn that changed nothing, or came back from the cache, is free (settled by the runner).
    // One cache per turn: the look check's render is reused for the final previews.
    const renderCache = createAgentRenderCache();
    const outcome = await runSiteEdit(meter, opened.remaining, {
      message: turn.message,
      uiLocale: turn.uiLocale,
      contentLocale: turn.contentLocale,
      target: turn.target,
      section,
      outline: turn.outline,
      history: turn.history,
      store: { name: row.name, defaultLocale: locales.defaultLocale, locales: locales.locales, colors: asRecord(row.colors), typography: asRecord(row.typography) },
      allowCode,
      theme,
      content,
      images: media.map(({ src, label }) => ({ src, label })),
      allowImage: mediaImageCheck(media),
      photos: true,
      categories,
      // The code it writes is drawn and checked for looks; problems join the one retry (F-142h).
      checkRendered: agentLookCheck(sellerId, ownStoreId, row, turn.contentLocale, locales.defaultLocale, renderCache),
      ...escalatedRunOptions(escalated),
    }, undefined, emit);
    if (!outcome.ok) {
      // The usage rows (with the error codes) are written by generateStructured.
      console.error("[editor-agent] model call failed", { storeId: ownStoreId, kind: outcome.kind });
      return fail("aiFailed");
    }
    const { result, pointsUsed } = outcome;
    // Stopped after the model answered: the editor applies nothing, so the point goes back.
    if (abortSignal?.aborted) {
      await meter.refund();
      return fail("stopped");
    }

    // Places the seller wants a photo in: real photos to tap, under the reply.
    const photos = result.photoAsks.length
      ? await photoCard({ sellerId, storeId: ownStoreId, asks: result.photoAsks, part: turn.target.kind, pageId: turn.pageId ?? null, attached: media, permissions })
      : null;
    // Nothing to tap (this role may not change them) and nothing changed: the message is free.
    const creditsUsed = photos || !result.photoAsks.length || result.applied.length ? pointsUsed : 0;
    if (creditsUsed !== pointsUsed) await meter.refund();
    const previews = result.codeNodes.length
      ? await renderAgentCodePreviews(sellerId, ownStoreId, row, turn.contentLocale, locales.defaultLocale, result.codeNodes, renderCache).catch(() => ({}))
      : {};
    if (abortSignal?.aborted) {
      await meter.refund();
      return fail("stopped");
    }

    console.info("[editor-agent] turn", {
      storeId: ownStoreId,
      applied: result.applied.length,
      rejected: result.rejected.length,
      calls: meter.calls,
      retried: result.retried,
      code: allowCode,
      escalated,
      photos: photos?.places.length ?? 0,
    });
    const escalate = escalationOffer(result, { allowCode, escalated });
    return {
      success: true,
      data: {
        reply: photoReply(result, photos, turn.message, turn.uiLocale),
        ops: result.ops,
        applied: result.summary,
        rejected: result.rejected.map(({ index, code }) => ({ index, code })),
        previews,
        creditsUsed,
        ...(escalate && !photos && { escalate }),
        ...(photos && { photos }),
      },
    };
  } catch (error) {
    await meter.refund();
    if (isAccessError(error)) return fail(error.code === "store_read_only" ? "readOnly" : "notFound");
    // Ids only: never the request, the section or the code.
    console.error("[editor-agent] failed", { storeId: ownStoreId });
    return fail("generic");
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value != null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}
