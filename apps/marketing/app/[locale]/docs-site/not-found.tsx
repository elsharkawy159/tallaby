import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { DocsSearchTrigger } from "@/components/docs/docs-search.client";
import { Container } from "@/components/marketing/site/layout-primitives";
import { docsPath } from "@/lib/docs/docs-urls.lib";

export default async function DocsNotFound() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("docs.notFound")]);
  return (
    <main id="main" data-page-state="not-found">
      <Container className="max-w-[1120px] py-16 md:py-24">
        <h1 className="text-[28px] leading-[1.35] font-bold text-ink-900">{t("title")}</h1>
        <p className="mt-2 text-ink-600">{t("body")}</p>
        <DocsSearchTrigger variant="bar" className="mt-6 h-12 w-full max-w-[560px] text-base" />
        <Link href={docsPath(locale, "/")} className="mt-5 inline-block font-semibold text-ink-brand underline underline-offset-4">
          {t("home")}
        </Link>
      </Container>
    </main>
  );
}
