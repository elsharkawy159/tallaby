import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { DirectionProvider } from "@workspace/ui/components/direction";
import { Toaster } from "@workspace/ui/components/sonner";
import "@workspace/ui/globals.css";
import "../globals.css";
import { FONT_CLASS } from "@/components/fonts";
import { ThemeProvider } from "@/components/theme-provider.client";
import { routing } from "@/i18n/routing";

type Props = Readonly<{ children: React.ReactNode; params: Promise<{ locale: string }> }>;

export const generateStaticParams = () => routing.locales.map((locale) => ({ locale }));

/** Not for search engines, unless a page says so: the landing page and the public ones do. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "meta" });
  return { title: { default: t("title"), template: `%s · ${t("title")}` }, description: t("description"), robots: { index: false, follow: false } };
}

export default async function RootLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  // The hiring team's words are most of the file, and visitors need none of them: the team's layout sends them.
  const { team: _team, ...messages } = await getMessages({ locale });
  const dir = locale === "ar" ? "rtl" : "ltr";
  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <body className={FONT_CLASS}>
        <DirectionProvider dir={dir}>
          <NextIntlClientProvider messages={messages}>
            <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
              {children}
              <Toaster />
            </ThemeProvider>
          </NextIntlClientProvider>
        </DirectionProvider>
      </body>
    </html>
  );
}
