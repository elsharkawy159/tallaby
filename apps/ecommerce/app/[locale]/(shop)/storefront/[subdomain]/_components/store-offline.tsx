import { getTranslations } from "next-intl/server";
import { BASE_URL } from "@/lib/constants";
import { DASHBOARD_URL } from "@/lib/marketing/site.lib";
import { storeOfflineReason, type Storefront } from "@/lib/storefront.server";
import { PoweredByTallaby } from "./powered-by-tallaby";
import { StoreLogo } from "./store-logo";

const CTA = "mt-8 inline-flex h-11 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground";

/**
 * What visitors see on every page of an offline store, checkout included.
 * Offline because the seller's trial ended without a top-up: "expired", with a
 * sign-in for the owner (owner, 2026-12-29, F-190). Not published, or switched
 * off by the seller: a neutral "check back later".
 */
export async function StoreOffline({
  store,
  locale,
}: {
  store: Pick<Storefront, "displayName" | "logoUrl" | "siteStatus">;
  locale: string;
}) {
  const t = await getTranslations("storefront");
  const expired = storeOfflineReason(store) === "expired";

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-10 text-center">
      <StoreLogo name={store.displayName} logoUrl={store.logoUrl} size={72} className="mb-4" />
      <p className="mb-6 text-lg font-semibold">{store.displayName}</p>
      <h1 className="text-2xl font-bold md:text-3xl">{t(expired ? "expiredTitle" : "offlineTitle")}</h1>
      <p className="mt-2 max-w-md text-muted-foreground">{expired ? t("expiredBody") : t("offlineBody", { store: store.displayName })}</p>
      {expired ? (
        <>
          <a href={`${DASHBOARD_URL}${locale === "en" ? "en/" : ""}login`} className={CTA}>
            {t("expiredCta")}
          </a>
          <PoweredByTallaby label={t("expiredPoweredBy")} className="mt-10 text-muted-foreground" />
        </>
      ) : (
        <a href={BASE_URL || "https://www.tallaby.com"} className={CTA}>
          {t("offlineCta")}
        </a>
      )}
    </div>
  );
}
