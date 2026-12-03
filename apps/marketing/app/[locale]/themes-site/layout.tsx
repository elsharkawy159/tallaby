import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { themesOrigin } from "@workspace/lib/storefront/platform-hosts";
import { MarketingThemeProvider } from "@/components/marketing/site/theme-provider.client";
import { ThemesFooter, ThemesHeader } from "@/components/themes/themes-chrome";
import { THEMES_CLIENT_NAMESPACES, pickMessages } from "@/i18n/client-messages.lib";
import { loadAllMessages } from "@/i18n/messages";
// tallaby.com's tokens, light and dark.
import "../(marketing)/marketing.css";

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

// themes.tallaby.com (ROADMAP.md F-122). Only the themes host reaches these
// pages: proxy.ts rewrites it here and answers 404 for this path on any other host.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "themes.meta" });
  return {
    metadataBase: new URL(themesOrigin()),
    title: { default: t("title"), template: t("titleTemplate") },
    description: t("description"),
    applicationName: t("siteName"),
    icons: { icon: "/favicon.ico", apple: "/logo-mark.png" },
  };
}

// The browser bar follows the theme, as on tallaby.com.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0e171a" },
  ],
};

/** A plain page colour, not tallaby.com's fog: the screenshots are the colour here. */
export default async function ThemesLayout({ children, params }: Props) {
  const { locale } = await params;
  const [t, messages] = await Promise.all([getTranslations("themes.nav"), loadAllMessages(locale)]);
  return (
    <NextIntlClientProvider messages={pickMessages(messages, THEMES_CLIENT_NAMESPACES)}>
      <MarketingThemeProvider>
        <a href="#main" className="absolute -top-[60px] start-3 z-[200] rounded-[10px] bg-teal-900 px-3.5 py-2 text-white focus:top-3">
          {t("skip")}
        </a>
        <div className="flex min-h-dvh flex-col">
          <ThemesHeader />
          <div className="flex-1">{children}</div>
          <ThemesFooter />
        </div>
      </MarketingThemeProvider>
    </NextIntlClientProvider>
  );
}
