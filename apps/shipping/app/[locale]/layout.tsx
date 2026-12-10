import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Montserrat, Noto_Kufi_Arabic } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@workspace/ui/components/sonner";

import { LOCALES, isLocale } from "@/i18n/config";

import "../globals.css";
import "@workspace/ui/globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  weight: ["400", "500", "600", "700"],
});

const notoKufiArabic = Noto_Kufi_Arabic({
  subsets: ["arabic"],
  variable: "--font-noto-kufi-arabic",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "الشحن | Shipping",
  description: "إدارة الشحن والتوصيل | Shipping and delivery management",
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "any" }],
  },
  robots: { index: false, follow: false },
};

// The app's root layout. `[locale]` is internal: the proxy rewrites every page
// URL to it from the `locale` cookie, so URLs stay unprefixed. It reads only
// this param (no cookie), so each language prerenders its own static shell.
export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export default async function RootLayout({
  children,
  params,
}: Readonly<{ children: React.ReactNode; params: Promise<{ locale: string }> }>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const messages = await getMessages({ locale });

  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} suppressHydrationWarning>
      <head>
        <meta name="robots" content="noindex, nofollow" />
      </head>
      <body
        className={`${
          locale === "ar" ? notoKufiArabic.variable : montserrat.variable
        } bg-background text-foreground`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          <NextIntlClientProvider locale={locale} messages={messages}>
            {children}
          </NextIntlClientProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
