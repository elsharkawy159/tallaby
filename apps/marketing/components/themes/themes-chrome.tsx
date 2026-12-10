import Image from "next/image";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { CookieSettingsLink } from "@/components/layout/cookie-settings-link.client";
import { Container } from "@/components/marketing/site/layout-primitives";
import { SubsiteLocaleLink, SubsiteMobileMenu, SubsiteModeToggle, SubsiteNav } from "@/components/marketing/site/subsite-header.client";
import { docsUrl } from "@/lib/docs/docs-urls.lib";
import { getCurrentYear } from "@/lib/marketing/clock.server";
import { localizedUrl } from "@/lib/marketing/seo.lib";
import { sisterSiteHome } from "@/lib/marketing/sister-sites.lib";
import { dashboardUrl, themesPath } from "@/lib/themes/themes-urls.lib";
import { getThemeIndustries } from "@/lib/themes/themes.server";

/** The theme store's header. tallaby.com and the dashboard are other hosts, so their links are absolute. */
export async function ThemesHeader() {
  const locale = await getLocale();
  const [t, tIndustries, used] = await Promise.all([getTranslations("themes.nav"), getTranslations("themes.industries"), getThemeIndustries(locale)]);
  const links = [
    { path: "/themes", label: t("all") },
    { path: "/collections/new", label: t("new") },
  ];
  const industries = used.map(({ code, path }) => ({ path, label: tIndustries(code) }));
  const labels = { label: t("label"), group: t("industries"), open: t("open"), close: t("close"), login: t("login"), create: t("create") };
  return (
    <header data-print="hide" className="sticky top-0 z-50 border-b border-line bg-(--page)">
      <Container className="flex h-[63px] items-center gap-3 min-[1081px]:gap-6">
        <Link href={themesPath(locale, "/")} aria-label={t("home")} className="flex flex-none items-center gap-2.5 hover:no-underline">
          <Image src="/logo-primary.png" alt="" width={102} height={26} priority className="block h-[26px] w-auto dark:hidden" />
          <Image src="/logo-white.png" alt="" width={102} height={26} className="hidden h-[26px] w-auto dark:block" />
          <span className="border-s border-line-strong ps-2.5 text-[15px] leading-[1.6] font-semibold text-ink-600">{t("brand")}</span>
        </Link>
        <SubsiteNav links={links} group={industries} labels={labels} />
        <div className="ms-auto flex flex-none items-center gap-0.5">
          <SubsiteLocaleLink label={t("switchLabel")} ariaLabel={t("switchAria")} />
          <SubsiteModeToggle label={t("mode")} />
          <a
            href={dashboardUrl(locale, "login")}
            className="hidden h-10 items-center rounded-lg px-3 text-[14.5px] font-semibold text-ink-600 hover:bg-tint hover:text-ink-900 hover:no-underline min-[1081px]:flex"
          >
            {t("login")}
          </a>
          <CtaButton asChild size="sm" className="ms-2 hidden min-[1081px]:inline-flex">
            <a href={dashboardUrl(locale, "signup")}>{t("create")}</a>
          </CtaButton>
          <SubsiteMobileMenu links={links} group={industries} labels={labels} />
        </div>
      </Container>
    </header>
  );
}

/** One quiet row back to tallaby.com, the docs and the apps. */
export async function ThemesFooter() {
  const [locale, t, tCookies, year] = await Promise.all([getLocale(), getTranslations("themes.footer"), getTranslations("trackingConsent"), getCurrentYear()]);
  const links = [
    { href: localizedUrl(locale, "/"), label: t("site") },
    { href: localizedUrl(locale, "/pricing"), label: t("pricing") },
    { href: docsUrl(locale, "/"), label: t("docs") },
    { href: sisterSiteHome("apps", locale), label: t("apps") },
    { href: localizedUrl(locale, "/contact"), label: t("contact") },
    { href: localizedUrl(locale, "/privacy"), label: t("privacy") },
    { href: localizedUrl(locale, "/terms"), label: t("terms") },
  ];
  return (
    <footer data-print="hide" className="border-t border-line text-sm text-ink-600">
      <Container className="flex flex-col gap-3 py-7 md:flex-row md:items-center md:justify-between">
        <span>{t("rights", { year: String(year) })}</span>
        <nav aria-label={t("label")} className="flex flex-wrap gap-x-5">
          {links.map((link) => (
            <a key={link.href} href={link.href} className="inline-flex min-h-10 items-center hover:text-ink-900">
              {link.label}
            </a>
          ))}
          <CookieSettingsLink label={tCookies("settings")} className="inline-flex min-h-10 items-center hover:text-ink-900" />
        </nav>
      </Container>
    </footer>
  );
}
