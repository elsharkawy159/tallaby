import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Search } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { Container } from "@/components/marketing/site/layout-primitives";
import { TemplateThumb } from "@/components/marketing/templates/template-thumb";
import { templateFrameSrc } from "@/lib/marketing/templates.lib";
import { THEME_SEARCH_MAX } from "@/lib/themes/theme-filters.lib";
import type { ThemeListItem } from "@/lib/themes/themes.types";
import { themesPath } from "@/lib/themes/themes-urls.lib";
import { getThemeTag, RAIL } from "./theme-cards";

/** The first screen: one line, the search, and five real themes as large as the screen allows. */
export async function HomeHero({ themes }: { themes: readonly ThemeListItem[] }) {
  const [locale, t, tList, tag] = await Promise.all([getLocale(), getTranslations("themes.home"), getTranslations("themes.list"), getThemeTag()]);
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

      <Container className="mt-9 md:mt-12 min-[900px]:max-w-none min-[900px]:px-0">
        <ul
          className={cn(
            RAIL,
            // The middle one largest, the rest smaller towards the sides, all on one line.
            "min-[900px]:mx-0 min-[900px]:grid min-[900px]:grid-cols-[1fr_1.14fr_1.34fr_1.14fr_1fr] min-[900px]:items-end min-[900px]:gap-5 min-[900px]:overflow-visible min-[900px]:px-6",
          )}
        >
          {themes.map((theme, index) => (
            <li key={theme.id} className="w-[64vw] max-w-[300px] min-[900px]:w-auto min-[900px]:max-w-none">
              <Link
                href={themesPath(locale, `/themes/${theme.id}`)}
                aria-label={tList("viewNamed", { name: theme.name })}
                className="tpl-shot-trigger block rounded-[18px] outline-none hover:no-underline focus-visible:ring-[3px] focus-visible:ring-teal-500 focus-visible:ring-offset-4 focus-visible:ring-offset-(--page)"
              >
                <TemplateThumb
                  shot={theme.shot}
                  liveSrc={templateFrameSrc(locale, theme.id, undefined, true, theme.edition)}
                  sizes="(min-width: 900px) 22vw, 300px"
                  eager={index < 3}
                  className="rounded-[18px] border border-line bg-tint shadow-raise min-[900px]:aspect-[5/7]"
                />
                <span className="flex items-baseline justify-between gap-3 px-1 pt-3 text-sm">
                  <span className="truncate font-bold text-ink-900">{theme.name}</span>
                  <span className="truncate text-ink-500">{tag(theme)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
