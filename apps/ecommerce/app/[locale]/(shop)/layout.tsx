import type { Metadata } from "next";
import "./shop.css";
import "./globals.css";
import { Providers } from "./providers";
import NextTopLoader from "nextjs-toploader";
import { getTranslations } from "next-intl/server";
import { Toaster } from "@workspace/ui/components/sonner";
import { routing } from "@/i18n/routing";
import { requestStoreMetadata } from "@/lib/store-seo/shared-page-metadata.server";
import { BASE_URL } from "@/lib/constants";
import { buildLanguageAlternates, localizedUrl } from "@/lib/metadata";
import { contentParams } from "@/lib/content-params";
import { SHOP_CLIENT_NAMESPACES } from "@/i18n/client-messages.lib";
import { BaseMessagesProvider } from "@/components/layout/base-messages-provider";

const ROBOTS: Metadata["robots"] = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    "max-video-preview": -1,
    "max-image-preview": "large",
    "max-snippet": -1,
  },
};
const MANIFEST = "/manifest.webmanifest";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  // On a store host nothing here names Tallaby: checkout, sign-in, orders and the account speak for the store.
  const store = await requestStoreMetadata(locale);
  if (store) return { ...store, robots: ROBOTS, manifest: MANIFEST };
  const t = await getTranslations({ locale, namespace: "metadata" });
  const contentValues = contentParams(locale);

  return {
    title: {
      default: t("titleDefault"),
      template: "%s | Tallaby.com",
    },
    description: t("description", contentValues),
    keywords: t("keywords")
      .split(",")
      .map((keyword) => keyword.trim()),
    authors: [{ name: "Tallaby.com" }],
    creator: "Tallaby.com",
    publisher: "Tallaby.com",
    robots: ROBOTS,
    openGraph: {
      type: "website",
      locale: locale === "ar" ? "ar_EG" : "en_US",
      url:
        locale === routing.defaultLocale ? BASE_URL : `${BASE_URL}/${locale}`,
      siteName: t("siteName"),
      title: t("ogTitle"),
      description: t("ogDescription", contentValues),
    },
    twitter: {
      card: "summary_large_image",
      site: "@usetallaby",
      creator: "@usetallaby",
      title: t("twitterTitle"),
      description: t("twitterDescription", contentValues),
    },
    icons: {
      icon: "/favicon.ico",
      apple: [{ url: "/logo/logo.png", sizes: "180x180" }],
    },
    manifest: MANIFEST,
    alternates: {
      canonical:
        locale === routing.defaultLocale ? BASE_URL : `${BASE_URL}/${locale}`,
      // ar is the unprefixed default locale; en lives under /en.
      languages: buildLanguageAlternates({
        en: localizedUrl("en", ""),
        ar: localizedUrl("ar", ""),
      }),
    },
    category: "ecommerce",
  };
}

/**
 * Seller storefronts and the customer pages they share (checkout, auth,
 * orders, profile, policies): this was the app's root layout before the
 * marketing pages moved in.
 */
export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <BaseMessagesProvider namespaces={SHOP_CLIENT_NAMESPACES}>
      <NextTopLoader
        // Storefronts: the Top loader app's custom colour (--sf-loader), else the store's brand colour
        // (StorefrontShell puts both on <body>, or hides the bar when the app is off); elsewhere the UI accent.
        color="var(--sf-loader, var(--sf-brand, var(--accent)))"
        crawlSpeed={200}
        height={3}
        showSpinner={false}
        easing="ease"
        speed={200}
      />
      <Providers>{children}</Providers>
      <Toaster />
    </BaseMessagesProvider>
  );
}
