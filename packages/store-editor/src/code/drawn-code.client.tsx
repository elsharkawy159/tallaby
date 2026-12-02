"use client";

import type { DataRecord, RenderContext } from "@workspace/store-sections/render";
import { drawCodePieces } from "@workspace/store-sections/code-elements";
import type { DrawnCodeView } from "../adapter.types";

/**
 * The host's drawing of one `code` element, as every preview of the editor
 * shows it. Its HTML was cleaned on the server by the live store's cleaner and
 * is never built or changed here. Store elements (`{% store_element %}`) are
 * drawn in their place with the preview's own context: a form or a video as
 * the canvas draws the Drag & Drop one.
 */
export function DrawnCodeNode({ nodeId, code, ctx, scope }: { nodeId: string; code: DrawnCodeView; ctx: RenderContext; scope?: DataRecord }) {
  if (code.tree) {
    return (
      <div data-node-id={nodeId} data-node-type="code" className="code-node">
        {drawCodePieces(code.tree, nodeId, ctx, scope)}
      </div>
    );
  }
  return <div data-node-id={nodeId} data-node-type="code" className="code-node" dangerouslySetInnerHTML={{ __html: code.html }} />;
}

/** A drawing with nothing to show. */
export const isEmptyCode = (code: DrawnCodeView | null | undefined): boolean => !code || (!code.html.trim() && !code.tree);
