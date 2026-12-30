"use client";

import { useMemo } from "react";
import { streamAiTurn } from "@workspace/store-editor/ai-chat";
import type { IdeAdapter, IdeAiExtra, IdeAiView } from "@workspace/store-editor/ide/ide-adapter.types";
import { resolveEditorLinks } from "@workspace/store-editor/lib/editor-links.lib";
import { contentWithoutThemeFiles } from "@workspace/store-sections";
import { useSellerEditorAdapter } from "../seller-adapter.client";
import { addSection, changeFile, exportTheme, hideSection, importTheme, loadFiles, moveSection, previewCard, removeSection, replacePart, restorePart, saveFile, savePage, saveValues, undoImport } from "./server/code-editor.server";

/**
 * What the Code Editor and UI Blocks work with for one of the seller's stores:
 * this folder's actions, the links in the seller's language, and Drag & Drop's
 * own host (`editor`). Publish, preview on the store, the versions check, the
 * code preview and My Blocks are Drag & Drop's, so their checks, messages and
 * redirects are the same. With `ai` (checked on the server, as the turn checks
 * it again) the Code Editor gets its AI panel over the same-origin stream route.
 */
export function useIdeAdapter(storeId: string, { ai = false }: { ai?: boolean } = {}) {
  const seller = useSellerEditorAdapter(storeId, undefined, true, false, false, true);
  const links = useMemo(() => resolveEditorLinks(storeId, seller.links), [storeId, seller.links]);
  const adapter = useMemo<IdeAdapter>(
    () => ({
      load: () => loadFiles(storeId),
      versions: () => seller.draftVersions!(),
      saveFile: (input) => saveFile(storeId, input),
      saveValues: (input) => saveValues(storeId, input),
      changeThemeFile: (input) => changeFile(storeId, input),
      sections: {
        add: (input) => addSection(storeId, input),
        remove: (input) => removeSection(storeId, input),
        move: (input) => moveSection(storeId, input),
        setHidden: (input) => hideSection(storeId, input),
        // Without the shared files' code, which the store has: a page of them is many times bigger with it.
        savePage: (input) => savePage(storeId, { ...input, content: contentWithoutThemeFiles(input.content) }),
      },
      blocks: seller.blocks!,
      parts: {
        replace: (part, code, version, converted) => replacePart(storeId, { part, code, version, ...(converted && { converted }) }),
        restore: (part, version) => restorePart(storeId, { part, version }),
      },
      theme: {
        export: () => exportTheme(storeId),
        import: (input) => importTheme(storeId, input),
        undo: () => undoImport(storeId),
      },
      previewCode: (input) => seller.code!.preview(input),
      previewCard: (input) => previewCard(storeId, input),
      previewLink: () => seller.previewLink!(),
      publish: () => seller.publish(),
      ...(ai && {
        ai: {
          transport: ({ message, history, extra }, handlers, signal) =>
            streamAiTurn<IdeAiView>(`/api/stores/${encodeURIComponent(storeId)}/ai/code_editor`, { message, history, ...(extra as IdeAiExtra) }, handlers, signal),
        },
      }),
    }),
    [storeId, seller, ai],
  );
  return { adapter, links, editor: seller };
}
