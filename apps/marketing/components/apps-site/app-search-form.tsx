import { getLocale, getTranslations } from "next-intl/server";
import { Search } from "lucide-react";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { THEME_SEARCH_MAX } from "@/lib/themes/theme-filters.lib";
import { appsPath } from "@/lib/apps-site/apps-urls.lib";

/** The home page's search. A plain GET form: /all reads ?q= by itself. */
export async function AppSearchForm() {
  const [locale, t, tList] = await Promise.all([getLocale(), getTranslations("apps.home"), getTranslations("apps.list")]);
  return (
    <form action={appsPath(locale, "/all")} role="search" className="relative max-w-[520px]">
      <Search aria-hidden className="pointer-events-none absolute start-5 top-1/2 size-5 -translate-y-1/2 text-ink-400 max-[480px]:hidden" />
      <input
        type="search"
        name="q"
        autoComplete="off"
        enterKeyHint="search"
        maxLength={THEME_SEARCH_MAX}
        aria-label={tList("searchLabel")}
        placeholder={tList("searchPlaceholder")}
        className="h-[60px] w-full rounded-full border border-line-strong bg-surface ps-5 pe-[108px] text-base text-ellipsis text-ink-900 shadow-soft placeholder:text-ellipsis placeholder:text-ink-500 hover:border-teal-300 focus-visible:rounded-full min-[481px]:ps-[52px] dark:hover:border-ink-400 [&::-webkit-search-cancel-button]:hidden"
      />
      <CtaButton type="submit" size="sm" className="absolute end-[9px] top-[9px]">
        {t("search")}
      </CtaButton>
    </form>
  );
}
