import "./souq.css";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { getSouqCategoryTree } from "@workspace/lib/souq/server";
import { souqOrigin } from "@workspace/lib/storefront/platform-hosts";
import { SouqBottomNav } from "@/components/souq/souq-bottom-nav.client";
import { SouqDepartmentBar } from "@/components/souq/souq-department-bar";
import { SouqDrawer } from "@/components/souq/souq-drawer";
import { SouqFooter } from "@/components/souq/souq-footer";
import { SouqHeader } from "@/components/souq/souq-header";
import { SouqHowItWorks } from "@/components/souq/souq-how-it-works";
import { pickMessages, SOUQ_CLIENT_NAMESPACES } from "@/i18n/client-messages.lib";
import { loadBaseMessages } from "@/i18n/messages";
import { souqDepartments, souqDrawerDepartments } from "@/lib/souq/souq-departments.lib";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";
import { SOUQ_SITE_NAME, souqSocialMetadata } from "@/lib/souq/souq-meta.lib";
import { souqFontVariables } from "./souq-fonts";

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
  const [t, tNav, tree, messages] = await Promise.all([
    getTranslations("souq"),
    getTranslations("nav"),
    getSouqCategoryTree(),
    loadBaseMessages(locale),
  ]);
  const departments = souqDepartments(tree, locale);
  return (
    <NextIntlClientProvider messages={pickMessages(messages, SOUQ_CLIENT_NAMESPACES)}>
      <div className={`souq ${souqFontVariables(locale)}`}>
        {/* Keyboard users skip the header, the department row and its menus. */}
        <a
          href="#souq-main"
          // not-sr-only resets padding to 0, so the padding is set with focus: after it.
          className="sr-only rounded-lg bg-(--souq-panel) text-sm font-bold text-(--souq-brand) shadow-lg focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:px-4 focus:py-2.5 focus:outline-2 focus:outline-offset-2 focus:outline-(--souq-deal)"
        >
          {tNav("skip")}
        </a>
        <header className="sticky top-0 z-40">
          <SouqHeader locale={locale} departments={departments} />
          <SouqDepartmentBar
            departments={departments}
            locale={locale}
            labels={{
              nav: t("header.departments"),
              all: t("header.allDepartments"),
              deals: t("header.deals"),
              more: t("header.more"),
              viewAll: (name) => t("header.viewAll", { name }),
            }}
          />
        </header>
        <div id="souq-main" tabIndex={-1} className="outline-none">
          {children}
        </div>
        <SouqFooter locale={locale} departments={departments} />
        <SouqBottomNav
          labels={{
            nav: t("nav.label"),
            home: t("nav.home"),
            categories: t("nav.categories"),
            deals: t("nav.deals"),
            stores: t("nav.stores"),
          }}
        />
        <SouqDrawer departments={souqDrawerDepartments(departments)} locale={locale} />
        <SouqHowItWorks locale={locale} />
      </div>
    </NextIntlClientProvider>
  );
}
