import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { docsOrigin } from "@workspace/lib/storefront/platform-hosts";
import { DocsFooter, DocsHeader } from "@/components/docs/docs-chrome";
import { DocsSearchProvider } from "@/components/docs/docs-search.client";
import { MarketingThemeProvider } from "@/components/marketing/site/theme-provider.client";
import { DOCS_CLIENT_NAMESPACES, pickMessages } from "@/i18n/client-messages.lib";
import { loadAllMessages } from "@/i18n/messages";
import { getDocsMenu } from "@/lib/docs/docs-page-data.server";
// tallaby.com's tokens, light and dark, then the docs' own reading styles.
import "../(marketing)/marketing.css";
import "./docs.css";

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

// docs.tallaby.com (ROADMAP.md F-123). Only the docs host reaches these pages:
// proxy.ts rewrites it here and answers 404 for this path on any other host.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "docs.meta" });
  return {
    metadataBase: new URL(docsOrigin()),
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

/** No signup dialog, visitor prices, Meta Pixel or WhatsApp button here: the docs are for reading. */
export default async function DocsLayout({ children, params }: Props) {
  const { locale } = await params;
  const [t, menu, messages] = await Promise.all([getTranslations("docs.page"), getDocsMenu(locale), loadAllMessages(locale)]);
  return (
    <NextIntlClientProvider messages={pickMessages(messages, DOCS_CLIENT_NAMESPACES)}>
      <MarketingThemeProvider>
        <DocsSearchProvider>
          <a href="#main" className="absolute -top-[60px] start-3 z-[200] rounded-[10px] bg-teal-900 px-3.5 py-2 text-white focus:top-3">
            {t("skip")}
          </a>
          <div className="flex min-h-dvh flex-col">
            <DocsHeader menu={menu} />
            <div className="flex-1">{children}</div>
            <DocsFooter />
          </div>
        </DocsSearchProvider>
      </MarketingThemeProvider>
    </NextIntlClientProvider>
  );
}
