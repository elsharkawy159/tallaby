"use client";

import { useMemo, type ComponentProps } from "react";
import { CodeSitePreview } from "@workspace/store-editor/ide/ide-preview.client";
import { previewCard } from "@/app/[locale]/(builder)/stores/[storeId]/editor/code/server/code-editor.server";
import { previewCodeNode } from "@/app/[locale]/(builder)/stores/[storeId]/editor/server/code-preview.server";

/** Moved to @workspace/store-editor (shared with the admin app); re-exported for the Website pages. */
export { SitePreview, previewRenderContext, type PreviewCatalog, type PreviewDevice } from "@workspace/store-editor/preview/site-preview.client";

/**
 * `SitePreview` of one of the seller's own stores: its code (Liquid) sections,
 * header, footer and product card are drawn too, by the editor's store-checked
 * actions. Template previews have no code and use `SitePreview`.
 */
export function StoreSitePreview({ storeId, ...props }: Omit<ComponentProps<typeof CodeSitePreview>, "adapter"> & { storeId: string }) {
  const adapter = useMemo<ComponentProps<typeof CodeSitePreview>["adapter"]>(
    () => ({ previewCode: (input) => previewCodeNode(storeId, input), previewCard: (input) => previewCard(storeId, input) }),
    [storeId],
  );
  return <CodeSitePreview adapter={adapter} {...props} />;
}
