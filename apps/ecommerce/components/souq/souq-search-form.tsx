import { SearchIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";

/** A plain GET form to /search: no client code, so it works before hydration. */
export async function SouqSearchForm({ locale }: { locale: SouqLocale }) {
  const t = await getTranslations("souq");
  return (
    <form action={souqHref(locale, "/search")} method="get" role="search" className="relative w-full">
      <label htmlFor="souq-search" className="sr-only">
        {t("search.label")}
      </label>
      <input
        id="souq-search"
        name="q"
        type="search"
        maxLength={64}
        autoComplete="off"
        enterKeyHint="search"
        placeholder={t("search.placeholder")}
        className="h-10 w-full rounded-full border bg-muted/40 ps-4 pe-12 text-sm outline-none transition focus:border-primary focus:bg-background focus:ring-2 focus:ring-primary/20"
      />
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
