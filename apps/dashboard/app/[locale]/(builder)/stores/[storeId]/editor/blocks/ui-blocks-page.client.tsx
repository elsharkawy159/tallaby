"use client";

import { StoreUiBlocks } from "@workspace/store-editor/ui-blocks/ui-blocks.client";
import type { UiBlocksPageInitial } from "../code/server/code-editor.data";
import { useIdeAdapter } from "../code/use-ide-adapter.client";

/** UI Blocks for one of the seller's stores: the shared `StoreUiBlocks` on the Code Editor's actions. */
export function UiBlocksPage({ initial }: { initial: UiBlocksPageInitial }) {
  const { adapter, links, editor } = useIdeAdapter(initial.storeId);
  return <StoreUiBlocks initial={{ ...initial, links }} adapter={adapter} editor={editor} />;
}
