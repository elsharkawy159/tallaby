import { getPathname } from "@/i18n/navigation";
import { defaultEditorLinks, type EditorLinkOverrides, type EditorLinks } from "@workspace/store-editor/lib/editor-links.lib";
import { aiEditorHref, blocksEditorHref, codeEditorHref, manualEditorHref, UI_BLOCKS_AVAILABLE } from "./editor-entry.lib";

/**
 * The seller editor's links. The editor package renders them as plain links, so
 * each one carries the seller's language here: without the `/en` prefix, leaving
 * the editor turned an English dashboard Arabic. `aiEditor` and `codeBlocks` are
 * the switches that put the other editors in the top bar. Pure.
 */
export function sellerEditorLinks(
  storeId: string,
  locale: string,
  { aiEditor, codeBlocks }: { aiEditor: boolean; codeBlocks: boolean },
): EditorLinkOverrides {
  const localize = (href: string) => getPathname({ href, locale });
  return {
    ...localizeAll(defaultEditorLinks(storeId), localize),
    aiEditor: aiEditor ? localize(aiEditorHref(storeId)) : null,
    manualEditor: aiEditor || codeBlocks ? localize(manualEditorHref(storeId)) : null,
    // UI Blocks is hidden for now (owner, 2026-12-15, F-146g).
    blocksEditor: codeBlocks && UI_BLOCKS_AVAILABLE ? localize(blocksEditorHref(storeId)) : null,
    codeEditor: codeBlocks ? localize(codeEditorHref(storeId)) : null,
  };
}

/** Only absolute paths: a relative link already stays under the page's own language. */
function localizeAll(links: EditorLinks, localize: (href: string) => string): EditorLinkOverrides {
  return Object.fromEntries(
    Object.entries(links).map(([key, value]) => [key, typeof value === "string" && value.startsWith("/") ? localize(value) : value]),
  );
}
