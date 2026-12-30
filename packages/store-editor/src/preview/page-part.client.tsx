"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { pageKindOf, type PageKind } from "@workspace/store-sections";
import type { RenderContext } from "@workspace/store-sections/render";

/**
 * A theme's shop page in the editors (ROADMAP F-148): the parts only the store
 * can fill (the shopper's cart, the filters, a post) are named boxes here.
 */
export function useShopPage(kind: PageKind | undefined): Pick<RenderContext, "templatePage" | "renderPagePart"> {
  const t = useTranslations("storeEditor.canvas.pageParts");
  return useMemo(() => {
    const templatePage = pageKindOf(kind);
    if (templatePage === "page") return {};
    return {
      templatePage,
      renderPagePart: (type) => (
        <div className="grid min-h-60 place-items-center rounded-(--sf-radius,12px) border border-dashed border-(--sf-line) p-6 text-center text-sm text-(--sf-muted)">{t.has(type) ? t(type as "cart") : type}</div>
      ),
    };
  }, [kind, t]);
}
