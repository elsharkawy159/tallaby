import type { Metadata } from "next";
import { Montserrat, Noto_Kufi_Arabic } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { loadBaseMessages } from "@/i18n/messages";
import { pickMessages, ROOT_CLIENT_NAMESPACES } from "@/i18n/client-messages.lib";
import { DirectionProvider } from "@workspace/ui/components/direction";
import { ANIMATIONS_INIT_SCRIPT } from "@workspace/motion/init-script";
import { notFound } from "next/navigation";
import { GoogleAnalytics } from "@/components/layout/google-analytics";
import { TrackingConsentBanner } from "@/components/layout/tracking-consent-banner.client";
import { routing } from "@/i18n/routing";
import { languageDir } from "@workspace/lib/i18n/store-languages";
import { isRenderableLocale } from "@/i18n/request-locale.lib";
import { usesArabicScript } from "@/lib/arabic-script.lib";
import { BASE_URL } from "@/lib/constants";

// Not preloaded: a store shows its own fonts, and these two are ~155 KB. A page that uses them still
// downloads them; Souq, whose text they are, preloads them itself ((souq)/souq-site/souq-fonts.ts).
const montserrat = Montserrat({
  preload: false,
  subsets: ["latin"],
  variable: "--font-montserrat",
  weight: ["400", "500", "600", "700", "800"],
});

const notoKufiArabic = Noto_Kufi_Arabic({
  preload: false,
  subsets: ["arabic"],
  variable: "--font-noto-kufi-arabic",
  weight: ["400", "500", "600", "700", "800"],
});

// This is the app's root layout, which makes `[locale]` a root param — the
// segment `i18n/request.ts` reads via `next/root-params`. Enumerating the
// locales here is what makes every nested page eligible for static rendering.
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

// Resolves relative OG/Twitter image paths ("/og-image.jpg") against the real
// origin instead of Next's localhost fallback. Titles and descriptions come
// from the group layouts.
export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL || "http://localhost:3000"),
  // public/, not app/favicon.ico: Next.js would add that one to every store's page, before the store's own.
  icons: { icon: "/favicon.ico" },
};

type RootLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

/**
 * Shared shell only. Styles and providers live in the route groups:
 * (shop) holds seller storefronts and the customer pages they use (checkout,
 * auth, orders, profile), (souq) is Tallaby Souq, (template-preview) the
 * template previews. tallaby.com itself is apps/marketing. Each group imports
 * its own CSS.
 */
export default async function RootLayout({
  children,
  params,
}: RootLayoutProps) {
  const { locale } = await params;
  // Arabic and English, or another store language (ROADMAP.md F-144a): the
  // proxy only routes a store's ready languages here. Not prerendered per
  // language (generateStaticParams lists ar/en only); rendered on demand.
  if (!isRenderableLocale(locale)) {
    notFound();
  }

  // Only the cookie banner's strings: each route group sends its own
  // (BaseMessagesProvider, or Souq's pick), so no page carries all of them twice.
  const messages = pickMessages(await loadBaseMessages(locale), ROOT_CLIENT_NAMESPACES);
  const direction = languageDir(locale);

  return (
    // Smooth in-page scrolling everywhere; Next turns it off during route changes.
    // suppressHydrationWarning: the head script adds `js-animations` to the class before React hydrates.
    <html
      lang={locale}
      dir={direction}
      className="scroll-smooth motion-reduce:scroll-auto"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        {/* Scroll animations (@workspace/motion): on before the first paint; without JS nothing is ever hidden. */}
        <script dangerouslySetInnerHTML={{ __html: ANIMATIONS_INIT_SCRIPT }} />
      </head>
      {/* No Kufi variable in English: the shop's body font picks Kufi whenever it is set. Every Arabic-script store language gets it (F-144a). */}
      <body
        className={`${
          usesArabicScript(locale) ? `${notoKufiArabic.variable} ${montserrat.variable}` : montserrat.variable
        } antialiased`}
      >
        {/* Tallaby's GA4 skips seller storefronts (P5-05) and waits for the banner's
            Accept (F-70a); the banner too is tallaby.com only. Tallaby's Meta Pixel is
            mounted only in the tallaby.com layouts, never here: this layout also
            wraps every storefront (docs/meta-pixel.md). */}
        <GoogleAnalytics />
        <NextIntlClientProvider messages={messages}>
          <TrackingConsentBanner />
          <DirectionProvider dir={direction}>{children}</DirectionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
