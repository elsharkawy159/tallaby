import { Fragment } from "react";
import Image from "next/image";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { usedCategories } from "@workspace/apps";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { ForwardChevron } from "@/components/marketing/site/direction-icons";
import { JsonLd } from "@/components/marketing/site/json-ld";
import { Container } from "@/components/marketing/site/layout-primitives";
import { SubsiteLocaleLink, SubsiteMobileMenu, SubsiteModeToggle, SubsiteNav } from "@/components/marketing/site/subsite-header.client";
import { appsPath, appsUrl, categoryPath, dashboardUrl } from "@/lib/apps-site/apps-urls.lib";
import { docsUrl } from "@/lib/docs/docs-urls.lib";
import { getCurrentYear } from "@/lib/marketing/clock.server";
import { localizedUrl } from "@/lib/marketing/seo.lib";
import { breadcrumbSchema } from "@/lib/marketing/structured-data.lib";
import { themesUrl } from "@/lib/themes/themes-urls.lib";

/** The app store's header. tallaby.com and the dashboard are other hosts, so their links are absolute. */
export async function AppsHeader() {
  const [locale, t, tCategories] = await Promise.all([getLocale(), getTranslations("apps.nav"), getTranslations("apps.categories")]);
  const links = [{ path: "/all", label: t("all") }];
  const categories = usedCategories().map((category) => ({ path: categoryPath(category), label: tCategories(`${category}.name`) }));
  const labels = { label: t("label"), group: t("categories"), open: t("open"), close: t("close"), login: t("login"), create: t("create") };
  return (
    <header data-print="hide" className="sticky top-0 z-50 border-b border-line bg-(--page)">
      <Container className="flex h-[63px] items-center gap-3 min-[1081px]:gap-6">
        <Link href={appsPath(locale, "/")} aria-label={t("home")} className="flex flex-none items-center gap-2.5 hover:no-underline">
          <Image src="/logo-primary.png" alt="" width={102} height={26} priority className="block h-[26px] w-auto dark:hidden" />
          <Image src="/logo-white.png" alt="" width={102} height={26} className="hidden h-[26px] w-auto dark:block" />
          <span className="border-s border-line-strong ps-2.5 text-[15px] leading-[1.6] font-semibold text-ink-600">{t("brand")}</span>
        </Link>
        <SubsiteNav links={links} group={categories} labels={labels} />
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
          <SubsiteMobileMenu links={links} group={categories} labels={labels} />
        </div>
      </Container>
    </header>
  );
}

/** One quiet row back to tallaby.com, the themes and the docs. */
export async function AppsFooter() {
  const [locale, t, year] = await Promise.all([getLocale(), getTranslations("apps.footer"), getCurrentYear()]);
  const links = [
    { href: localizedUrl(locale, "/"), label: t("site") },
    { href: themesUrl(locale, "/"), label: t("themes") },
    { href: localizedUrl(locale, "/pricing"), label: t("pricing") },
    { href: docsUrl(locale, "/"), label: t("docs") },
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
        </nav>
      </Container>
    </footer>
  );
}

/** The pages above this one, as links and as structured data. `items` ends with the current page, which only the data names: it is the h1 below. */
export async function AppsBreadcrumb({ items }: { items: { name: string; path: string }[] }) {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("apps")]);
  const all = [{ name: t("meta.siteName"), path: "/" }, ...items];
  return (
    <>
      <JsonLd data={breadcrumbSchema(all.map(({ name, path }) => ({ name, url: appsUrl(locale, path) })))} />
      <nav aria-label={t("nav.breadcrumb")} className="flex flex-wrap items-center gap-x-2 text-sm text-ink-500">
        {all.slice(0, -1).map(({ name, path }, index) => (
          <Fragment key={path}>
            {index ? <ForwardChevron /> : null}
            <Link href={appsPath(locale, path)} className="inline-flex min-h-10 items-center underline-offset-4 hover:text-ink-900 hover:underline">
              {name}
            </Link>
          </Fragment>
        ))}
      </nav>
    </>
  );
}
