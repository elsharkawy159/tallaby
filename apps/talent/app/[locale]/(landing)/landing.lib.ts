import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { talentOrigin } from "@workspace/lib/storefront/platform-hosts";
import { localePath, type AppLocale } from "@/i18n/routing";

const pageUrl = (locale: AppLocale) => `${talentOrigin()}${localePath("/join", locale)}`;

/** The page in each language, for hreflang and the sitemap. */
export const landingLanguages = () => ({ ar: pageUrl("ar"), en: pageUrl("en"), "x-default": pageUrl("ar") });

/** `/` shows the same page until the marketplace has enough services (home.data.ts), so both name /join as the original. */
export async function landingMetadata(locale: AppLocale): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "join" });
  const title = t("metaTitle");
  const description = t("metaDescription");
  const image = { url: `${talentOrigin()}/join/share.${locale}.png`, width: 1200, height: 630, alt: t("hero.title") };
  return {
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: pageUrl(locale), languages: landingLanguages() },
    openGraph: { type: "website", url: pageUrl(locale), title, description, images: [image], locale: locale === "ar" ? "ar_EG" : "en_US" },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}
