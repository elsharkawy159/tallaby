import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CtaBand } from "@/components/marketing/site/cta-band";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { ForwardArrow } from "@/components/marketing/site/direction-icons";
import { Container } from "@/components/marketing/site/layout-primitives";
import { collectionPath } from "@/lib/themes/theme-collections";
import type { HomeShowcase } from "@/lib/themes/theme-showcase.lib";
import type { ThemeListItem } from "@/lib/themes/themes.types";
import { dashboardUrl, themesPath } from "@/lib/themes/themes-urls.lib";
import { getThemeTag, RAIL, ThemeCardRow, ThemeSectionHeading, ThemeStill } from "./theme-cards";

type Showcase = HomeShowcase<ThemeListItem>;

const SECTION = "pt-20 md:pt-28";
const FOCUS = "outline-none focus-visible:ring-[3px] focus-visible:ring-teal-500 focus-visible:ring-offset-4 focus-visible:ring-offset-(--page)";

/** Every industry as a wide picture with its name; the last place is the whole list. */
export async function HomeIndustries({ industries }: Pick<Showcase, "industries">) {
  const [locale, t, tIndustries] = await Promise.all([getLocale(), getTranslations("themes.home"), getTranslations("themes.industries")]);
  return (
    <section className={SECTION}>
      <Container>
        <ThemeSectionHeading title={t("industriesTitle")} />
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 md:gap-x-6 md:gap-y-9 min-[1081px]:grid-cols-4">
          {industries.map(({ id, code, cover }) => (
            <li key={id}>
              <Link href={themesPath(locale, collectionPath(id))} prefetch={false} className={`group block rounded-[14px] hover:no-underline ${FOCUS}`}>
                <ThemeStill
                  theme={cover}
                  sizes="(min-width: 1081px) 310px, (min-width: 768px) 32vw, 46vw"
                  className="aspect-[4/3] rounded-[14px] border border-line transition-shadow duration-200 group-hover:shadow-raise"
                />
                <span className="block pt-2.5 text-[15px] leading-[1.6] font-bold text-ink-900 underline-offset-4 group-hover:underline md:text-[17px]">{tIndustries(code)}</span>
              </Link>
            </li>
          ))}
          <li>
            <Link
              href={themesPath(locale, "/themes")}
              className={`flex aspect-[4/3] items-end justify-between gap-3 rounded-[14px] bg-teal-900 p-4 text-[17px] leading-[1.4] font-bold text-white hover:bg-teal-800 hover:text-white hover:no-underline md:p-6 md:text-[22px] ${FOCUS}`}
            >
              {t("industriesAll")}
              <ForwardArrow className="size-5 flex-none md:size-6" />
            </Link>
          </li>
        </ul>
      </Container>
    </section>
  );
}

/** Our picks, large: the list page's card, three across. */
export async function HomeTop({ themes }: { themes: readonly ThemeListItem[] }) {
  const t = await getTranslations("themes.home");
  return (
    <section className={SECTION}>
      <Container>
        <ThemeSectionHeading title={t("topTitle")} href="/themes" label={t("topAll")} />
        <ThemeCardRow themes={themes} />
      </Container>
    </section>
  );
}

/** A smaller, still card for the rows that lead to a collection. */
async function ThemeTile({ theme, sizes, frame }: { theme: ThemeListItem; sizes: string; frame: string }) {
  const [locale, tag] = await Promise.all([getLocale(), getThemeTag()]);
  return (
    <Link href={themesPath(locale, `/themes/${theme.id}`)} prefetch={false} className={`group block rounded-[14px] hover:no-underline ${FOCUS}`}>
      <ThemeStill theme={theme} sizes={sizes} className={`rounded-[14px] border border-line transition-shadow duration-200 group-hover:shadow-raise ${frame}`} />
      <span className="block truncate pt-2.5 text-[15px] leading-[1.5] font-bold text-ink-900 underline-offset-4 group-hover:underline">{theme.name}</span>
      <span className="block truncate text-[13.5px] text-ink-500">{tag(theme)}</span>
    </Link>
  );
}

/** The latest five on a tinted band across the page. */
export async function HomeLatest({ themes }: { themes: readonly ThemeListItem[] }) {
  const t = await getTranslations("themes.home");
  return (
    <section className="mt-20 bg-tint py-14 [--page:var(--tint)] md:mt-28 md:py-20">
      <Container>
        <ThemeSectionHeading title={t("newTitle")} href={collectionPath("new")} label={t("newAll")} />
        <ul className={`${RAIL} min-[900px]:mx-0 min-[900px]:grid min-[900px]:grid-cols-5 min-[900px]:gap-6 min-[900px]:overflow-visible min-[900px]:px-0`}>
          {themes.map((theme) => (
            <li key={theme.id} className="w-[40vw] max-w-[260px] min-w-[130px] min-[900px]:w-auto min-[900px]:max-w-none min-[900px]:min-w-0">
              <ThemeTile theme={theme} sizes="(min-width: 900px) 250px, 40vw" frame="aspect-[3/4]" />
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

/** One row per style: its name, what it looks like, and four themes that have it. */
export async function HomeStyles({ styles }: Pick<Showcase, "styles">) {
  const [locale, t, tStyles, tNotes] = await Promise.all([getLocale(), getTranslations("themes.home"), getTranslations("themes.styles"), getTranslations("themes.styleNotes")]);
  return (
    <section className={SECTION}>
      <Container>
        <ThemeSectionHeading title={t("stylesTitle")} />
        {styles.map(({ id, style, total, themes }) => (
          <div key={id} className="grid gap-x-12 gap-y-4 border-t border-line py-8 min-[1081px]:grid-cols-[250px_minmax(0,1fr)] min-[1081px]:py-10">
            <div className="min-[1081px]:flex min-[1081px]:flex-col min-[1081px]:items-start">
              <h3 className="text-[24px] leading-[1.4] font-bold text-ink-900 md:text-[28px]">{tStyles(style)}</h3>
              <p className="mt-1 text-[15.5px] leading-[1.75] text-pretty text-ink-600">{tNotes(style)}</p>
              <Link
                href={themesPath(locale, collectionPath(id))}
                prefetch={false}
                className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-ink-brand underline-offset-4 hover:underline"
              >
                {t("styleAll", { count: total })}
                <ForwardArrow />
              </Link>
            </div>
            <ul className={`${RAIL} min-w-0 min-[641px]:mx-0 min-[641px]:grid min-[641px]:grid-cols-4 min-[641px]:gap-5 min-[641px]:overflow-visible min-[641px]:px-0`}>
              {themes.map((theme) => (
                <li key={theme.id} className="w-[40vw] min-w-[130px] min-[641px]:w-auto min-[641px]:min-w-0">
                  <ThemeTile theme={theme} sizes="(min-width: 1081px) 245px, (min-width: 641px) 23vw, 40vw" frame="aspect-square" />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Container>
    </section>
  );
}

const POINTS = ["free", "keep", "change"] as const;

/** Why picking one now is safe. */
export async function HomePoints() {
  const t = await getTranslations("themes.home");
  return (
    <section className="pt-12 pb-16 md:pt-16 md:pb-24">
      <Container>
        <ThemeSectionHeading title={t("pointsTitle")} />
        <dl className="grid gap-x-12 gap-y-7 md:grid-cols-3">
          {POINTS.map((point) => (
            <div key={point}>
              <dt className="text-lg leading-[1.6] font-bold text-ink-900">{t(`points.${point}.title`)}</dt>
              <dd className="mt-1 max-w-[380px] text-[16px] leading-[1.75] text-pretty text-ink-600">{t(`points.${point}.body`)}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}

export async function HomeCta() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("themes.home")]);
  return (
    <CtaBand
      title={t("ctaTitle")}
      body={t("ctaBody")}
      action={
        <CtaButton asChild size="lg">
          <a href={dashboardUrl(locale, "signup")}>{t("cta")}</a>
        </CtaButton>
      }
    />
  );
}
