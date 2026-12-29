"use client";

import { useTranslations } from "next-intl";
import { Eye, Globe, Store, X } from "lucide-react";
import { SectionCard } from "@/components/seller-ui";
import { storeLogoSrc } from "@/components/stores/store-logo.client";

/**
 * "How customers see you" (Store settings › General): the store's browser tab
 * and its link when shared, drawn from the form's values as the seller types.
 * The same choices as the storefront (store-seo.lib.ts): the tab icon falls
 * back to the logo, and the SEO page's share image wins over the logo.
 */
export function CustomerPreview({
  name,
  description,
  logoUrl,
  faviconUrl,
  shareImageUrl,
  host,
}: {
  name: string;
  description: string;
  logoUrl: string;
  faviconUrl: string | null;
  shareImageUrl: string | null;
  /** The store's public address, without https://. */
  host: string;
}) {
  const t = useTranslations("storeSettings.preview");
  const title = name.trim() || t("noName");
  const logo = storeLogoSrc(logoUrl);
  const tabIcon = storeLogoSrc(faviconUrl) ?? logo;
  const shareImage = storeLogoSrc(shareImageUrl);

  return (
    <SectionCard icon={Eye} title={t("title")} description={t("description")} className="min-[861px]:sticky min-[861px]:top-20">
      <figure className="flex flex-col gap-2">
        <figcaption className="text-xs font-semibold text-(--s-subtle)">{t("tab")}</figcaption>
        <div className="overflow-hidden rounded-(--s-r-row) border border-(--s-line) bg-(--s-fill)">
          <div className="flex px-2 pt-2">
            <div className="flex h-9 min-w-0 max-w-56 items-center gap-2 rounded-t-lg bg-(--s-surface) px-3">
              <PreviewImage src={tabIcon} className="size-4 rounded-[3px] object-contain" icon={Globe} />
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-(--s-text)">{title}</span>
              <X className="size-3 shrink-0 text-(--s-faint)" aria-hidden />
            </div>
          </div>
          <div className="bg-(--s-surface) p-2">
            <div dir="ltr" className="truncate rounded-full bg-(--s-fill) px-3 py-1.5 font-montserrat text-xs text-(--s-muted)">
              {host}
            </div>
          </div>
        </div>
      </figure>

      <figure className="flex flex-col gap-2">
        <figcaption className="text-xs font-semibold text-(--s-subtle)">{t("link")}</figcaption>
        <div className="overflow-hidden rounded-(--s-r-row) border border-(--s-line) bg-(--s-surface)">
          <div className="grid aspect-[1.91/1] place-items-center overflow-hidden bg-(--s-fill)">
            {shareImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shareImage} alt="" className="size-full object-cover" />
            ) : (
              <PreviewImage src={logo} className="size-20 rounded-2xl object-contain" icon={Store} />
            )}
          </div>
          <div className="flex flex-col gap-0.5 border-t border-(--s-line) p-3.5">
            <span dir="ltr" className="truncate font-montserrat text-xs text-(--s-subtle) rtl:text-end">
              {host}
            </span>
            <b className="truncate text-sm text-(--s-ink)">{title}</b>
            {description.trim() && <span className="line-clamp-2 text-xs leading-[1.7] text-(--s-muted)">{description}</span>}
          </div>
        </div>
      </figure>
    </SectionCard>
  );
}

function PreviewImage({ src, className, icon: Icon }: { src: string | undefined; className: string; icon: typeof Globe }) {
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="" className={className} /> : <Icon className={`${className} text-(--s-faint)`} aria-hidden />;
}
