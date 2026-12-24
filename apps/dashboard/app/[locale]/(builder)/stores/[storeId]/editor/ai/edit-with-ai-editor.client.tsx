"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { useLocale } from "next-intl";
import { streamAiTurn } from "@workspace/store-editor/ai-chat";
import type { EditorAssistantApi, EditorInitial } from "@workspace/store-editor/editor.client";
import { AI_POINTS_ADDED_EVENT, askForAiPoints } from "@/lib/billing/ai-points.lib";
import { createClient } from "@/supabase/client";
import { SellerEditor } from "../seller-editor.client";
import { translateSiteWithAi } from "../server/ai-translate.server";
import { cancelEditWithAiAction, confirmEditWithAiAction, createEditWithAiUploads } from "./server/edit-with-ai.server";
import type { EditWithAiError, EditWithAiUpload } from "./server/edit-with-ai.dto";
import { chatErrorKey, type TranslateOutcome } from "./edit-with-ai-messages.client";
import { afterStoreChange, chatStorageKey, createChatStorage, createEditWithAiChat, type EditWithAiChat } from "./edit-with-ai-chat.lib";
import { EditWithAiPanel } from "./edit-with-ai-panel.client";
import { turnContextOf } from "./edit-with-ai-page.lib";

/**
 * The website editor in its AI layout (owner request 2026-11-26, F-83c): the
 * seller's editor (same top bar, same canvas, same save and publish) with the
 * "Edit with AI" chat as its assistant panel. A turn streams over the
 * same-origin SSE route (`/api/stores/<id>/ai/chat`, ROADMAP F-142w); a site
 * turn's ops are applied to the editor's drafts at once, as one undo step;
 * autosave saves them. Uploads, Confirm and Cancel stay server actions.
 */

async function uploadToSignedUrl(upload: EditWithAiUpload, file: File) {
  const { error } = await createClient()
    .storage.from(upload.bucket)
    .uploadToSignedUrl(upload.path, upload.token, file, { contentType: file.type || undefined });
  if (error) throw error;
}

/**
 * The translate card's button: the editor saves its pending edits, the
 * editor's own AI translation (`translateSiteWithAi`, which checks the store,
 * its gate and the credits again) writes the drafts' missing language, and the
 * editor reloads to show it, as after "Fill missing translations" (the chat is
 * kept in the browser). A failed save translates nothing.
 */
async function translateSite(storeId: string, editor: EditorAssistantApi | null, onCredits: (remaining: number) => void): Promise<TranslateOutcome> {
  if (!editor || !(await editor.flush().catch(() => false))) return { ok: false, error: "draftChanged" };
  const result = await translateSiteWithAi(storeId);
  if (!result.success) {
    if (result.error === "aiNoCredits") void askForAiPoints();
    return { ok: false, error: result.error === "versionConflict" ? "draftChanged" : (chatErrorKey(result.error) as EditWithAiError) };
  }
  if (result.data.creditsRemaining !== null) onCredits(result.data.creditsRemaining);
  const reloading = result.data.applied > 0;
  if (reloading) window.setTimeout(() => window.location.reload(), 1200);
  return { ok: true, translated: result.data.translated, left: result.data.left, reloading };
}

/** A browser storage, or null when it is blocked (reading the property itself can throw). */
function safeStorage(kind: "localStorage" | "sessionStorage"): Storage | null {
  try {
    return window[kind];
  } catch {
    return null;
  }
}

/** The chat for one store, kept in this browser for the signed-in account. It reads the editor through `apiRef` when a turn runs. */
function useEditWithAiChat(storeId: string, accountId: string | undefined, uiLocale: "ar" | "en", apiRef: RefObject<EditorAssistantApi | null>, onCredits: (remaining: number) => void): EditWithAiChat {
  const [chat] = useState<EditWithAiChat>(() =>
    createEditWithAiChat({
      uiLocale,
      stream: (body, handlers, signal) => streamAiTurn(`/api/stores/${encodeURIComponent(storeId)}/ai/chat`, body, handlers, signal),
      actions: {
        uploads: (input) => createEditWithAiUploads(storeId, input),
        confirm: (actionId) => confirmEditWithAiAction(storeId, actionId),
        cancel: (actionId) => cancelEditWithAiAction(storeId, actionId),
      },
      uploadFile: uploadToSignedUrl,
      storage: typeof window === "undefined" ? null : createChatStorage({ local: safeStorage("localStorage"), session: safeStorage("sessionStorage"), storeId, ...(accountId && { accountId }) }),
      storageKey: chatStorageKey(storeId),
      context: () => (apiRef.current ? turnContextOf(apiRef.current) : {}),
      hasTarget: (pageId, target) => apiRef.current?.hasTarget(pageId, target) ?? false,
      // Without the editor (never while the panel is shown) nothing is sent and nothing is applied.
      flush: () => apiRef.current?.flush() ?? Promise.resolve(false),
      applySiteTurn: (changes) =>
        apiRef.current?.applyTurn(
          { pageId: changes.pageId, target: changes.target, contentLocale: changes.contentLocale },
          { ops: changes.ops, applied: changes.applied, previews: changes.previews },
        ) ?? { applied: [], undoMarker: null, stale: true },
      canUndo: (marker) => apiRef.current?.canUndo(marker) ?? false,
      undo: (marker) => apiRef.current?.undo(marker),
      canGoBack: (marker) => apiRef.current?.canGoBack(marker) ?? false,
      goBack: (marker) => apiRef.current?.goBack(marker),
      onStoreChanged: (_tool, skill) => void afterStoreChange(apiRef.current, skill, () => window.location.reload()),
      onCredits,
      objectUrl: typeof URL !== "undefined" && "createObjectURL" in URL ? { create: (file) => URL.createObjectURL(file), revoke: (url) => URL.revokeObjectURL(url) } : undefined,
    }),
  );
  return chat;
}

export function EditWithAiEditor({
  initial,
  codeSections,
  codeBlocks,
  editorAgent,
  initialCredits,
  accountId,
}: {
  initial: EditorInitial;
  codeSections: boolean;
  /** The Code Editor is on: the top bar's switch offers it here too. */
  codeBlocks: boolean;
  editorAgent: boolean;
  /** AI credits left when the page loaded; null when credits don't apply. */
  initialCredits: number | null;
  /** The signed-in user's id: the chat is then kept in this browser for them alone; without it, only in this tab. */
  accountId?: string;
}) {
  const uiLocale = useLocale() === "en" ? "en" : "ar";
  const storeId = initial.storeId;
  const apiRef = useRef<EditorAssistantApi | null>(null);
  const [credits, setCredits] = useState(initialCredits);
  // Credits only show where they apply: a fresh number never turns the chip on.
  const onCredits = useCallback((remaining: number) => {
    setCredits((current) => (current === null ? null : remaining));
    if (remaining === 0) void askForAiPoints();
  }, []);
  // Points bought in the pop-up show on the chip at once.
  useEffect(() => {
    const onAdded = (event: Event) => onCredits((event as CustomEvent<number>).detail);
    window.addEventListener(AI_POINTS_ADDED_EVENT, onAdded);
    return () => window.removeEventListener(AI_POINTS_ADDED_EVENT, onAdded);
  }, [onCredits]);
  const chat = useEditWithAiChat(storeId, accountId, uiLocale, apiRef, onCredits);
  const assistant = useCallback(
    (api: EditorAssistantApi) => (
      <EditWithAiPanel api={api} apiRef={apiRef} chat={chat} storeId={storeId} credits={credits} onTranslateSite={() => translateSite(storeId, apiRef.current, onCredits)} />
    ),
    [chat, storeId, credits, onCredits],
  );
  return <SellerEditor initial={initial} codeSections={codeSections} codeBlocks={codeBlocks} editorAgent={editorAgent} aiEditor assistant={assistant} />;
}
