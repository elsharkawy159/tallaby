"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { announceStoreLive } from "@/app/[locale]/(main)/_components/store-live.lib";
import { EyeOff, ExternalLink, LoaderCircle, Rocket } from "lucide-react";
import { SellerButton } from "@/components/seller-ui";
import { setProductPublished } from "@/actions/products";
import { useProductStoreId } from "@/app/[locale]/(main)/stores/[storeId]/products/_components/product-store.client";

export type EditProductStatus = "draft" | "pending" | "active" | "rejected";

/**
 * Header actions on the edit page, beside Save: Publish / Unpublish (the same
 * action as the list's switch) and Preview, which opens the product on the
 * seller's own store and only works while the product is published.
 */
export function EditProductActions({
  productId,
  status,
  previewUrl,
}: {
  productId: string;
  status: EditProductStatus;
  /** The product page on the seller's store; null when no store shows it. */
  previewUrl: string | null;
}) {
  const router = useRouter();
  const t = useTranslations("productForm.page");
  const tPublish = useTranslations("products.publish");
  const tToast = useTranslations("toast");
  const productStoreId = useProductStoreId();
  const [current, setCurrent] = useState(status);
  const [isPending, startTransition] = useTransition();

  const published = current === "active";
  const canToggle = current !== "rejected";
  const canPreview = published && Boolean(previewUrl);
  const previewTitle = !published ? t("previewNeedsPublish") : !previewUrl ? t("previewNoStore") : t("previewOnStoreHint");

  const toggle = () => {
    if (!canToggle || isPending) return;
    const next = !published;
    startTransition(async () => {
      const result = await setProductPublished(productStoreId, productId, next);
      if (!result.success) {
        toast.error(result.error || tToast("failedToUpdateProductStatus"));
        return;
      }
      setCurrent(next ? "active" : "draft");
      toast.success(next ? tToast("productPublished") : tToast("productUnpublished"));
      if ("live" in result) announceStoreLive(result.live);
      router.refresh();
    });
  };

  return (
    <>
      {/* Wrapper keeps the hint on hover while the button is disabled. */}
      <span title={previewTitle} className="inline-flex">
        {canPreview ? (
          <SellerButton asChild variant="outline">
            <a href={previewUrl!} target="_blank" rel="noopener noreferrer" data-phone-icon>
              <ExternalLink />
              <span className="max-[600px]:sr-only">{t("previewOnStore")}</span>
            </a>
          </SellerButton>
        ) : (
          <SellerButton type="button" variant="outline" disabled data-phone-icon>
            <ExternalLink />
            <span className="max-[600px]:sr-only">{t("previewOnStore")}</span>
          </SellerButton>
        )}
      </span>
      <span title={canToggle ? undefined : tPublish("onlyToggleable")} className="inline-flex">
        <SellerButton
          type="button"
          variant="outline"
          onClick={toggle}
          disabled={!canToggle || isPending}
          aria-busy={isPending}
        >
          {isPending ? <LoaderCircle className="animate-spin" /> : published ? <EyeOff /> : <Rocket />}
          {published ? tPublish("unpublish") : tPublish("publish")}
        </SellerButton>
      </span>
    </>
  );
}
