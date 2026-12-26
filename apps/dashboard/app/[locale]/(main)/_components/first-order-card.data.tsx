import { ChartNoAxesColumn } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { IconTile, SellerCard } from "@/components/seller-ui";
import { ShareStoreLinkButton } from "@/components/stores/share-store-link.client";
import { getLiveSelectedStoreUrl } from "@/lib/stores/store-link.server";

/**
 * The home before the first real order (F-145a, D4): one small card instead of
 * empty metric blocks. "Share your store link" only while the selected store is
 * live; otherwise the card says nothing more.
 */
export async function FirstOrderCardData() {
  const [t, url] = await Promise.all([getTranslations("home.firstOrder"), getLiveSelectedStoreUrl().catch(() => null)]);
  return (
    <SellerCard className="flex items-center gap-3.5 p-5 max-[600px]:flex-col max-[600px]:items-start max-[600px]:p-4">
      <IconTile icon={ChartNoAxesColumn} tone="primary" className="size-11 shrink-0 rounded-(--s-r-field) [&_svg]:size-5" />
      <div className="min-w-0 flex-1">
        <b className="block text-pretty text-(length:--s-fs-sub) font-bold leading-normal text-(--s-ink)">{t("title")}</b>
        {url && <p className="mt-0.5 text-pretty text-[13px] leading-[1.6] text-(--s-muted)">{t("body")}</p>}
      </div>
      {url && <ShareStoreLinkButton url={url} className="max-[600px]:w-full" />}
    </SellerCard>
  );
}
