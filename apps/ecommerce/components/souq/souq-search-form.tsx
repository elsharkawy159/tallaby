import { Suspense } from "react";
import { SearchIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { SouqSearchInput, SouqSearchInputField } from "./souq-search-input.client";

/**
 * A plain GET form to /search, so it works before hydration. Only the field is
 * a client component, to show the current `q`.
 */
export async function SouqSearchForm({ locale }: { locale: SouqLocale }) {
  const t = await getTranslations("souq");
  return (
    <form action={souqHref(locale, "/search")} method="get" role="search" className="relative w-full">
      <label htmlFor="souq-search" className="sr-only">
        {t("search.label")}
      </label>
      <Suspense fallback={<SouqSearchInputField placeholder={t("search.placeholder")} />}>
        <SouqSearchInput placeholder={t("search.placeholder")} />
      </Suspense>
      <button
        type="submit"
        aria-label={t("search.submit")}
        className="absolute inset-y-1 end-1 flex w-9 items-center justify-center rounded-full bg-primary text-primary-foreground transition hover:opacity-90"
      >
        <SearchIcon className="size-4" aria-hidden />
      </button>
    </form>
  );
}
