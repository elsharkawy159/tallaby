"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { announceStoreLive } from "@/app/[locale]/(main)/_components/store-live.lib";
import { useRouter } from "@/i18n/navigation";
import { runOnProducts } from "@/lib/products/run-on-products.lib";
import { restoreProductsAction, trashProductsAction } from "../trash/trash.server";
import { useProductStoreId } from "./product-store.client";

/** Delete moves products to Trash (F-35), any number of them, and the toast offers Undo. */
export function useTrashProducts() {
  const t = useTranslations("products.list");
  const router = useRouter();
  const storeId = useProductStoreId();

  const undo = (ids: string[]) => ({
    label: t("undo"),
    onClick: async () => {
      const { results, unsent } = await runOnProducts(ids, (part) => restoreProductsAction(storeId, part));
      const restored = results.reduce((sum, result) => sum + result.count, 0);
      if (restored > 0) toast.success(t("restored", { count: restored }));
      if (unsent.length > 0) toast.error(t("restoreFailed"));
      for (const { live } of results) announceStoreLive(live);
      router.refresh();
    },
  });

  /** The ids that are still in the list because a request failed. `title`: one product, named in the toast. */
  return async (ids: string[], { title, onProgress }: { title?: string; onProgress?: (done: number) => void } = {}) => {
    const { results, unsent } = await runOnProducts(ids, (part) => trashProductsAction(storeId, part), onProgress);
    const trashed = results.flatMap((result) => result.ids);
    const failed = ids.length - trashed.length;
    if (failed > 0) toast.error(title ? t("deleteFailed") : t("bulkDeleteFailed", { count: failed }));
    if (trashed.length > 0) toast.success(title ? t("deleted", { title }) : t("bulkDeleted", { count: trashed.length }), { action: undo(trashed) });
    router.refresh();
    return unsent;
  };
}
