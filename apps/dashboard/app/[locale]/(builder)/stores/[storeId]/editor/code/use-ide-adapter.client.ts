"use client";

import { useMemo } from "react";
import { useLocale } from "next-intl";
import type { IdeAdapter } from "@workspace/store-editor/ide/ide-adapter.types";
import { resolveEditorLinks } from "@workspace/store-editor/lib/editor-links.lib";
import { getPathname } from "@/i18n/navigation";
import { useSellerEditorAdapter } from "../seller-adapter.client";
import { addSection, hideSection, loadFiles, moveSection, previewCard, removeSection, replacePart, restorePart, saveFile, savePage, saveValues } from "./server/code-editor.server";

/**
 * What the Code Editor and UI Blocks work with for one of the seller's stores:
 * this folder's actions, the links in the seller's language, and Drag & Drop's
 * own host (`editor`). Publish, preview on the store, the versions check, the
 * code preview and My Blocks are Drag & Drop's, so their checks, messages and
 * redirects are the same.
 */
export function useIdeAdapter(storeId: string) {
  const locale = useLocale();
  const seller = useSellerEditorAdapter(storeId, undefined, true, false, false, true);
  const links = useMemo(
    () => resolveEditorLinks(storeId, { ...seller.links, back: getPathname({ href: `/stores/${encodeURIComponent(storeId)}/website`, locale }) }),
    [storeId, seller.links, locale],
  );
  const adapter = useMemo<IdeAdapter>(
    () => ({
      load: () => loadFiles(storeId),
      versions: () => seller.draftVersions!(),
      saveFile: (input) => saveFile(storeId, input),
      saveValues: (input) => saveValues(storeId, input),
      sections: {
        add: (input) => addSection(storeId, input),
        remove: (input) => removeSection(storeId, input),
        move: (input) => moveSection(storeId, input),
        setHidden: (input) => hideSection(storeId, input),
        savePage: (input) => savePage(storeId, input),
      },
      blocks: seller.blocks!,
      parts: {
        replace: (part, code, version, converted) => replacePart(storeId, { part, code, version, ...(converted && { converted }) }),
        restore: (part, version) => restorePart(storeId, { part, version }),
      },
      previewCode: (input) => seller.code!.preview(input),
      previewCard: (input) => previewCard(storeId, input),
      previewLink: () => seller.previewLink!(),
      publish: () => seller.publish(),
    }),
    [storeId, seller],
  );
  return { adapter, links, editor: seller };
}
