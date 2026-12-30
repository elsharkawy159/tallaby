import { getLocale, getTranslations } from "next-intl/server";
import { Search } from "lucide-react";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { Container } from "@/components/marketing/site/layout-primitives";
import { THEME_SEARCH_MAX } from "@/lib/themes/theme-filters.lib";
import type { ThemeListItem } from "@/lib/themes/themes.types";
import { themesPath } from "@/lib/themes/themes-urls.lib";
import { ThemeWall } from "./theme-wall";

/** The first screen: one line, the search, and the themes themselves going by. */
export async function HomeHero({ rows }: { rows: readonly (readonly ThemeListItem[])[] }) {
  const [locale, t, tList] = await Promise.all([getLocale(), getTranslations("themes.home"), getTranslations("themes.list")]);
  return (
    <section className="overflow-x-clip pt-9 md:pt-14">
      <Container className="text-center">
        <h1 className="text-[clamp(34px,5.6vw,64px)] leading-[1.3] font-bold text-balance text-ink-900 en:leading-[1.08] en:tracking-[-0.03em]">{t("title")}</h1>
        <p className="mx-auto mt-3 max-w-[560px] text-[17px] leading-[1.75] text-pretty text-ink-600">{t("lead")}</p>
        {/* A plain GET form: /themes reads ?q= by itself. */}
        <form action={themesPath(locale, "/themes")} role="search" className="relative mx-auto mt-6 max-w-[560px]">
          <Search aria-hidden className="pointer-events-none absolute start-5 top-1/2 size-5 -translate-y-1/2 text-ink-400 max-[480px]:hidden" />
          <input
            type="search"
            name="q"
            autoComplete="off"
            enterKeyHint="search"
            maxLength={THEME_SEARCH_MAX}
            aria-label={tList("searchLabel")}
            placeholder={tList("searchPlaceholder")}
            className="h-[60px] w-full rounded-full border border-line-strong bg-surface ps-5 pe-[108px] text-base text-ellipsis min-[481px]:ps-[52px] text-ink-900 shadow-soft placeholder:text-ellipsis placeholder:text-ink-500 hover:border-teal-300 focus-visible:rounded-full dark:hover:border-ink-400 [&::-webkit-search-cancel-button]:hidden"
          />
          <CtaButton type="submit" size="sm" className="absolute end-[9px] top-[9px]">
            {t("search")}
          </CtaButton>
        </form>
      </Container>

      <div className="mt-9 md:mt-12">
        <ThemeWall rows={rows} />
      </div>
    </section>
  );
}
