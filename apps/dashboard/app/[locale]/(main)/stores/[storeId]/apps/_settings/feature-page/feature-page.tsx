import { getLocale, getTranslations } from "next-intl/server";
import { ArrowUpRight, MapPin } from "lucide-react";
import type { AppFeaturePage } from "@workspace/apps";
import { getPathname, Link } from "@/i18n/navigation";
import { SectionCard, SellerButton } from "@/components/seller-ui";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { isRouteHandlerHref } from "@/lib/stores/open-store.lib";
import { featurePageLinkHref } from "./feature-page.lib";

/**
 * The screen of an app whose feature has its own dashboard page (owner,
 * 2026-11-27): where the page is, what to do there, and a button to open it.
 * An account-level page opens for this store (the open-store route selects it
 * first); the page it opens checks the store against the session.
 */
export async function FeaturePageApp({ storeId, page }: { storeId: string; page: AppFeaturePage }) {
  const [t, locale, { selected }] = await Promise.all([getTranslations("featurePageApp"), getLocale(), getSellerStores()]);
  const href = featurePageLinkHref(page, storeId, selected?.id ?? null, (path) => getPathname({ href: path, locale }));
  const label = (
    <>
      <ArrowUpRight aria-hidden />
      {t("open")}
    </>
  );
  return (
    <SectionCard icon={MapPin} title={t("title")} description={t(`pages.${page}.where`)}>
      <p className="text-[13.5px] leading-[1.7] text-(--s-body)">{t(`pages.${page}.how`)}</p>
      <div>
        <SellerButton asChild size="sm" variant="solid">
          {/* A route handler: a plain link (no locale prefix, no prefetch that would switch the store). */}
          {isRouteHandlerHref(href) ? <a href={href}>{label}</a> : <Link href={href}>{label}</Link>}
        </SellerButton>
      </div>
    </SectionCard>
  );
}
