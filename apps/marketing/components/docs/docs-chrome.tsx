import Image from "next/image";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CookieSettingsLink } from "@/components/layout/cookie-settings-link.client";
import { Container } from "@/components/marketing/site/layout-primitives";
import type { DocsMenuArea } from "@/lib/docs/docs-page-data.server";
import { docsPath } from "@/lib/docs/docs-urls.lib";
import { getCurrentYear } from "@/lib/marketing/clock.server";
import { localizedUrl } from "@/lib/marketing/seo.lib";
import { sisterSiteHome } from "@/lib/marketing/sister-sites.lib";
import { DASHBOARD_URL } from "@/lib/marketing/site.lib";
import { DocsLocaleLink, DocsThemeToggle } from "./docs-header-tools.client";
import { DocsDrawer } from "./docs-menu.client";
import { DocsSearchTrigger } from "./docs-search.client";

/** The compact docs header: menu (phones), logo, search, language, theme and the way into the product. */
export async function DocsHeader({ menu }: { menu: DocsMenuArea[] }) {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("docs.nav")]);
  return (
    <header data-print="hide" className="sticky top-0 z-50 border-b border-line bg-(--page)">
      <Container className="flex h-[60px] items-center gap-2 sm:gap-3">
        <DocsDrawer menu={menu} />
        <Link href={docsPath(locale, "/")} aria-label={t("home")} className="flex flex-none items-center gap-2.5">
          <Image src="/logo-primary.png" alt="" width={102} height={26} priority className="block h-[26px] w-auto dark:hidden" />
          <Image src="/logo-white.png" alt="" width={102} height={26} className="hidden h-[26px] w-auto dark:block" />
          <span className="border-s border-line-strong ps-2.5 text-[15px] leading-[1.6] font-semibold text-ink-600">{t("brand")}</span>
        </Link>
        <div className="hidden flex-1 justify-center px-4 md:flex">
          <DocsSearchTrigger variant="bar" className="w-full max-w-[400px]" />
        </div>
        <div className="ms-auto flex flex-none items-center gap-0.5 md:ms-0">
          <DocsSearchTrigger variant="icon" className="md:hidden" />
          <DocsLocaleLink />
          <DocsThemeToggle />
          <a href={DASHBOARD_URL} className="hidden h-10 items-center rounded-lg px-3 text-[13.5px] font-semibold text-ink-600 hover:bg-tint hover:text-ink-900 lg:flex">
            {t("dashboard")}
          </a>
          <a
            href={`${DASHBOARD_URL}signup`}
            className="ms-1 hidden h-9 items-center rounded-full bg-teal-900 px-4 text-[13.5px] font-semibold text-white hover:bg-teal-700 lg:flex dark:bg-tint-strong dark:hover:bg-line-strong"
          >
            {t("create")}
          </a>
        </div>
      </Container>
    </header>
  );
}

/** One quiet row back to tallaby.com, the themes and the apps. */
export async function DocsFooter() {
  const [locale, t, tCookies, year] = await Promise.all([getLocale(), getTranslations("docs.footer"), getTranslations("trackingConsent"), getCurrentYear()]);
  const links = [
    { href: localizedUrl(locale, "/"), label: t("site") },
    { href: sisterSiteHome("themes", locale), label: t("themes") },
    { href: sisterSiteHome("apps", locale), label: t("apps") },
    { href: localizedUrl(locale, "/pricing"), label: t("pricing") },
    { href: localizedUrl(locale, "/contact"), label: t("contact") },
    { href: localizedUrl(locale, "/privacy"), label: t("privacy") },
    { href: localizedUrl(locale, "/terms"), label: t("terms") },
    { href: "/llms.txt", label: t("llms") },
  ];
  return (
    <footer data-print="hide" className="border-t border-line text-[13px] text-ink-500">
      <Container className="flex flex-col gap-3 py-6 md:flex-row md:items-center md:justify-between">
        <span>{t("rights", { year: String(year) })}</span>
        <nav aria-label={t("label")} className="flex flex-wrap gap-x-5 gap-y-1">
          {links.map((link) => (
            <a key={link.href} href={link.href} className="py-1 hover:text-ink-900">
              {link.label}
            </a>
          ))}
          <CookieSettingsLink label={tCookies("settings")} className="py-1 hover:text-ink-900" />
        </nav>
      </Container>
    </footer>
  );
}
