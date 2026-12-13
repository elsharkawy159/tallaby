"use client";

import { StoreIde } from "@workspace/store-editor/ide/ide.client";
import type { CodeEditorInitial } from "./server/code-editor.data";
import { useIdeAdapter } from "./use-ide-adapter.client";

/**
 * The Code Editor for one of the seller's stores: the shared `StoreIde` on this
 * page's actions. `aiEnabled` (checked on the server) adds the AI panel.
 */
export function CodeEditor({ initial, aiEnabled = false }: { initial: CodeEditorInitial; aiEnabled?: boolean }) {
  const { adapter, links } = useIdeAdapter(initial.storeId, { ai: aiEnabled });
  return <StoreIde initial={{ ...initial, links }} adapter={adapter} />;
}
