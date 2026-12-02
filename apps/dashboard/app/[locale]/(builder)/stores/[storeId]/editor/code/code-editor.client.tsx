"use client";

import { useMemo } from "react";
import { useLocale } from "next-intl";
import { StoreIde } from "@workspace/store-editor/ide/ide.client";
import type { IdeAdapter } from "@workspace/store-editor/ide/ide-adapter.types";
import { resolveEditorLinks } from "@workspace/store-editor/lib/editor-links.lib";
import { getPathname } from "@/i18n/navigation";
import { useSellerEditorAdapter } from "../seller-adapter.client";
import { addSection, hideSection, loadFiles, moveSection, previewCard, removeSection, replacePart, restorePart, saveFile, savePage } from "./server/code-editor.server";
import type { CodeEditorInitial } from "./server/code-editor.data";

/**
 * The Code Editor for one of the seller's stores: the shared `StoreIde` on this
 * page's actions. Publish, preview on the store, the versions check, the code
 * preview and My Blocks are Drag & Drop's own (`useSellerEditorAdapter`), so
 * their checks, messages and redirects are the same.
 */
export function CodeEditor({ initial }: { initial: CodeEditorInitial }) {
  const { storeId } = initial;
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
      sections: {
        add: (input) => addSection(storeId, input),
        remove: (input) => removeSection(storeId, input),
        move: (input) => moveSection(storeId, input),
        setHidden: (input) => hideSection(storeId, input),
        savePage: (input) => savePage(storeId, input),
      },
      blocks: seller.blocks!,
      parts: {
        replace: (part, code, version) => replacePart(storeId, { part, code, version }),
        restore: (part, version) => restorePart(storeId, { part, version }),
      },
      previewCode: (input) => seller.code!.preview(input),
      previewCard: (input) => previewCard(storeId, input),
      previewLink: () => seller.previewLink!(),
      publish: () => seller.publish(),
    }),
    [storeId, seller],
  );
  return <StoreIde initial={{ ...initial, links }} adapter={adapter} />;
}
