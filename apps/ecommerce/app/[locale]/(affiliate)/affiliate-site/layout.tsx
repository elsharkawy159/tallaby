import "./affiliate.css";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { affiliateOrigin } from "@workspace/lib/storefront/platform-hosts";
import { AFFILIATE_CLIENT_NAMESPACES, pickMessages } from "@/i18n/client-messages.lib";
import { loadBaseMessages } from "@/i18n/messages";
import { souqFontVariables } from "../../(souq)/souq-site/souq-fonts";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("affiliatePortal");
  return { metadataBase: new URL(affiliateOrigin()), title: `${t("title")} | Tallaby`, robots: { index: false, follow: false } };
}

/** affiliate.<root> (F-199), reached only through lib/affiliate-routing.ts. No shop chrome, one screen. */
export default async function AffiliateLayout({ children }: { children: React.ReactNode }) {
  const locale = (await getLocale()) === "en" ? "en" : "ar";
  const [t, messages] = await Promise.all([getTranslations("affiliatePortal"), loadBaseMessages(locale)]);
  return (
    <NextIntlClientProvider messages={pickMessages(messages, AFFILIATE_CLIENT_NAMESPACES)}>
      <div className={`affiliate ${souqFontVariables(locale)}`}>
        <header className="border-b border-(--a-line) bg-white">
          <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
            <b className="text-lg text-(--a-ink)">{locale === "ar" ? "طلبي" : "Tallaby"}</b>
            {/* A full load: the other language has its own strings and direction. */}
            <a href={locale === "ar" ? "/en" : "/"} lang={locale === "ar" ? "en" : "ar"} className="rounded-md px-2 py-2 text-sm font-semibold text-(--a-brand) hover:underline">
              {t("language")}
            </a>
          </div>
        </header>
        <main className="mx-auto max-w-3xl px-4 py-8">{children}</main>
      </div>
    </NextIntlClientProvider>
  );
}
