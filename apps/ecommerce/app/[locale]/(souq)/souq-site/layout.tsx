import "@workspace/ui/globals.css";
import "./souq.css";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { getSouqCategoryTree } from "@workspace/lib/souq/server";
import { souqOrigin } from "@workspace/lib/storefront/platform-hosts";
import { SouqDepartmentBar } from "@/components/souq/souq-department-bar";
import { SouqFooter } from "@/components/souq/souq-footer";
import { SouqHeader } from "@/components/souq/souq-header";
import { pickMessages, SOUQ_CLIENT_NAMESPACES } from "@/i18n/client-messages.lib";
import { loadBaseMessages } from "@/i18n/messages";
import { souqDepartments } from "@/lib/souq/souq-departments.lib";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";
import { SOUQ_SITE_NAME, souqSocialMetadata } from "@/lib/souq/souq-meta.lib";

/**
 * Relative metadata URLs resolve on the Souq host, not on tallaby.com (the root
 * layout's base). Souq's own Open Graph and Twitter defaults, so no page shows
 * tallaby.com's share card; each page sets its own on top.
 */
export async function generateMetadata(): Promise<Metadata> {
  const locale: SouqLocale = (await getLocale()) === "en" ? "en" : "ar";
  return {
    metadataBase: new URL(souqOrigin()),
    ...souqSocialMetadata({ locale, title: SOUQ_SITE_NAME[locale] }),
  };
}

/**
 * Tallaby Souq (souq.<root>, F-118c), reached only through lib/souq-routing.ts.
 * No marketing or shop chrome and no session, so its pages stay cacheable.
 * `<html lang dir>` comes from the root layout. The browser gets only the
 * `souq` strings its client components use (SOUQ_CLIENT_NAMESPACES), not all
 * of messages/<locale>.json.
 */
export default async function SouqLayout({ children }: { children: React.ReactNode }) {
  const locale: SouqLocale = (await getLocale()) === "en" ? "en" : "ar";
  const [t, tree, messages] = await Promise.all([
    getTranslations("souq"),
    getSouqCategoryTree(),
    loadBaseMessages(locale),
  ]);
  return (
    <NextIntlClientProvider messages={pickMessages(messages, SOUQ_CLIENT_NAMESPACES)}>
      <div className="souq">
        <SouqHeader locale={locale} />
        <SouqDepartmentBar
          departments={souqDepartments(tree, locale)}
          label={t("header.departments")}
          viewAllTemplate={t("header.viewAll", { name: "{name}" })}
        />
        {children}
        <SouqFooter locale={locale} />
      </div>
    </NextIntlClientProvider>
  );
}
