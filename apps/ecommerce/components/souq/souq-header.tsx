import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { SouqLanguageLink } from "./souq-language-link.client";
import { SouqSearchForm } from "./souq-search-form";

/** Sticky header: wordmark, search (on its own row on phones) and the language link. */
export async function SouqHeader({ locale }: { locale: SouqLocale }) {
  const t = await getTranslations("souq");
  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href={souqHref(locale, "/")} className="text-xl font-bold text-primary" aria-label={t("header.home")}>
          {t("brand")}
        </Link>
        <div className="order-last w-full md:order-none md:max-w-xl md:flex-1">
          <SouqSearchForm locale={locale} />
        </div>
        <SouqLanguageLink label={t("header.language")} ariaLabel={t("header.languageLabel")} />
      </div>
    </header>
  );
}
