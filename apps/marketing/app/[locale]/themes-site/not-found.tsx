import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { Container } from "@/components/marketing/site/layout-primitives";
import { themesPath } from "@/lib/themes/themes-urls.lib";

export default async function ThemesNotFound() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("themes.notFound")]);
  return (
    <main id="main" data-page-state="not-found">
      <Container className="py-20 md:py-28">
        <h1 className="text-[clamp(28px,4vw,40px)] leading-[1.35] font-bold text-ink-900">{t("title")}</h1>
        <p className="mt-2 mb-8 text-[17px] text-pretty text-ink-600">{t("body")}</p>
        <CtaButton asChild>
          <Link href={themesPath(locale, "/themes")}>{t("cta")}</Link>
        </CtaButton>
      </Container>
    </main>
  );
}
