import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { AppSearchForm } from "@/components/apps-site/app-search-form";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { Container } from "@/components/marketing/site/layout-primitives";
import { appsPath } from "@/lib/apps-site/apps-urls.lib";

export default async function AppsNotFound() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("apps.notFound")]);
  return (
    <main id="main" data-page-state="not-found">
      <Container className="py-20 md:py-28">
        <h1 className="text-[clamp(28px,4vw,40px)] leading-[1.35] font-bold text-ink-900">{t("title")}</h1>
        <p className="mt-2 mb-8 text-[17px] text-pretty text-ink-600">{t("body")}</p>
        <AppSearchForm />
        <CtaButton asChild tone="outline" className="mt-5">
          <Link href={appsPath(locale, "/all")}>{t("cta")}</Link>
        </CtaButton>
      </Container>
    </main>
  );
}
