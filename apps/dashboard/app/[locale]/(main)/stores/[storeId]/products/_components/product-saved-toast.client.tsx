"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { fetchSetupNextStep } from "@/app/[locale]/(main)/_components/setup-next-step.client";
import { getProductViewUrl } from "./product-view-url.server";
import { productNextActions } from "./product-next-actions.lib";

/*
 * The product-saved toast with a "View" action that opens the product on the
 * live store in a new tab. Adding a product ends in a full page load (to clear
 * the form), which would drop a toast, so that one is handed to the next page
 * through sessionStorage and shown by <PendingProductSavedToast /> (in the
 * Products layout).
 */

const PENDING_KEY = "tallaby:product-created-toast";

/** Success toast; with "View" when the product has a live page. */
export async function showProductSavedToast(
  message: string,
  { storeId, productId, viewLabel }: { storeId: string; productId: string; viewLabel: string },
) {
  const url = await getProductViewUrl(storeId, productId).catch(() => null);
  toast.success(
    message,
    url
      ? {
          duration: 6000,
          action: { label: viewLabel, onClick: () => window.open(url, "_blank", "noopener,noreferrer") },
        }
      : undefined,
  );
}

/** Before a full page load: the next Products page shows the "product added" toast. false when storage is unavailable. */
export function queueProductCreatedToast(storeId: string, productId: string): boolean {
  try {
    window.sessionStorage.setItem(PENDING_KEY, JSON.stringify({ storeId, productId }));
    return true;
  } catch {
    return false;
  }
}

function takePendingToast(): { storeId: string; productId: string } | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(PENDING_KEY);
    const value = JSON.parse(raw) as { storeId?: unknown; productId?: unknown };
    return typeof value.storeId === "string" && typeof value.productId === "string"
      ? { storeId: value.storeId, productId: value.productId }
      : null;
  } catch {
    return null;
  }
}

/**
 * "Product added", with what to do next (F-145f): "View" on the live store,
 * "Add another", and "Set delivery prices" while that is the next setup step.
 */
async function showProductCreatedToast(
  { storeId, productId }: { storeId: string; productId: string },
  labels: { message: string; view: string; addAnother: string; setDeliveryPrices: string },
) {
  const [url, next] = await Promise.all([getProductViewUrl(storeId, productId).catch(() => null), fetchSetupNextStep()]);
  const { addHref, deliveryHref } = productNextActions(storeId, next);
  const id = toast.success(labels.message, {
    duration: 10000,
    description: (
      <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
        <Link href={addHref} className="font-semibold underline underline-offset-2" onClick={() => toast.dismiss(id)}>
          {labels.addAnother}
        </Link>
        {deliveryHref && (
          <Link href={deliveryHref} className="font-semibold underline underline-offset-2" onClick={() => toast.dismiss(id)}>
            {labels.setDeliveryPrices}
          </Link>
        )}
      </span>
    ),
    action: url ? { label: labels.view, onClick: () => window.open(url, "_blank", "noopener,noreferrer") } : undefined,
  });
}

/** Shows the toast queued by queueProductCreatedToast, once. */
export function PendingProductSavedToast() {
  const t = useTranslations("toast");
  useEffect(() => {
    const pending = takePendingToast();
    if (!pending) return;
    void showProductCreatedToast(pending, {
      message: t("productCreatedSuccessfully"),
      view: t("viewOnStore"),
      addAnother: t("addAnother"),
      setDeliveryPrices: t("setDeliveryPrices"),
    });
  }, [t]);
  return null;
}
