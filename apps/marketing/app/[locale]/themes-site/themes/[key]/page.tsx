import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { themeDemoSrc } from "@workspace/lib/store-sites/theme-demo";
import { Container } from "@/components/marketing/site/layout-primitives";
import { ThemeCardRow, ThemeSectionHeading } from "@/components/themes/theme-cards";
import { ThemeDemo } from "@/components/themes/theme-demo.client";
import { ThemeContents, ThemeFactsList, ThemePictures } from "@/components/themes/theme-details";
import { ThemeReviews } from "@/components/themes/theme-reviews";
import { ThemeStars } from "@/components/themes/theme-stars";
import { ThemesBreadcrumb } from "@/components/themes/themes-breadcrumb";
import { collectionPath, similarThemes } from "@/lib/themes/theme-collections";
import { INDUSTRY_COLLECTIONS } from "@/lib/themes/theme-industries";
import { themePageTitle, themesMetadata } from "@/lib/themes/themes-seo.lib";
import { stageColor } from "@/lib/themes/theme-stage.lib";
import { getThemeReviews } from "@/lib/themes/theme-reviews.server";
import { getThemes } from "@/lib/themes/themes.server";
// Not a hook: renamed so the hooks rule doesn't take it for one.
import { useThemeHref as themeUseHref } from "@/lib/themes/themes-urls.lib";

type Props = { params: Promise<{ locale: string; key: string }> };

const SIMILAR = 6;

// Static HTML; the build fails if this page would render per request.
export const ensureStatic = "navigation";

export async function generateStaticParams({ params }: { params: { locale: string } }) {
  return (await getThemes(params.locale)).map(({ id }) => ({ key: id }));
}

const findTheme = async (locale: string, key: string) => (await getThemes(locale)).find(({ id }) => id === key);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, key } = await params;
  const theme = await findTheme(locale, key);
  if (!theme) return {};
  const t = await getTranslations({ locale, namespace: "themes" });
  const trade = theme.niches[0]?.name;
  const styles = new Intl.ListFormat(locale).format(theme.facts.styles.map((style) => t(`styles.${style}`)));
  const siteName = t("meta.siteName");
  return themesMetadata({
    locale,
    path: `/themes/${key}`,
    siteName,
    title: themePageTitle({ name: theme.name, trade, siteName, t }),
    description: t("theme.metaDescription", { name: theme.name, styles }),
    theme,
  });
}

/** One theme: its demo on a stage first, then its name and price, pictures of it, what it has, and others like it. */
export default async function ThemePage({ params }: Props) {
  const { locale, key } = await params;
  const theme = await findTheme(locale, key);
  if (!theme) notFound();

  const t = await getTranslations("themes");
  const reviews = (await getThemeReviews()).filter((review) => review.themeKey === key);
  const stars = theme.rating ? <ThemeStars rating={theme.rating} label={t("list.rating", theme.rating)} /> : null;
  const similar = similarThemes(await getThemes(locale), theme, SIMILAR);
  const industry = { name: t(`industries.${theme.category}`), path: collectionPath(INDUSTRY_COLLECTIONS[theme.category]) };
  const price = theme.price === null ? t("theme.free") : t("theme.price", { amount: theme.price });
  return (
    <main id="main">
      <ThemeDemo
        name={theme.name}
        price={price}
        rating={stars}
        src={themeDemoSrc({ locale, key, edition: theme.edition })}
        useHref={themeUseHref(locale, theme)}
        shot={theme.shot}
        stage={stageColor(theme.palette)}
      >
        <Container className="pt-5 md:pt-8">
          <ThemesBreadcrumb items={[{ name: t("nav.all"), path: "/themes" }, industry, { name: theme.name, path: `/themes/${key}` }]} />
          <div className="mt-2 flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
            <div className="max-w-[640px]">
              <h1 className="text-[clamp(36px,5vw,56px)] leading-[1.3] font-bold text-ink-900 en:leading-[1.1] en:tracking-[-0.025em]">{theme.name}</h1>
              {theme.description ? <p className="mt-2 text-[17px] leading-[1.75] text-pretty text-ink-600">{theme.description}</p> : null}
            </div>
            <p className="text-[15px] leading-[1.7] text-ink-600 min-[641px]:text-end">
              <strong className="block text-[24px] leading-[1.4] font-bold text-ink-900">{price}</strong>
              {theme.price === null ? <span className="block">{t("theme.included")}</span> : null}
              <span className="block">{t("theme.by")}</span>
              {stars}
            </p>
          </div>
          <ThemePictures theme={theme} />
          <div className="mt-12 grid gap-x-12 gap-y-10 md:mt-16 min-[1081px]:grid-cols-[280px_minmax(0,1fr)] min-[1280px]:gap-x-16">
            <ThemeFactsList theme={theme} />
            <ThemeContents theme={theme} />
          </div>
          <ThemeReviews theme={theme} reviews={reviews} />

          <section className="mt-16 border-t border-line pt-12 pb-20 md:mt-24 md:pt-16 md:pb-28">
            <ThemeSectionHeading title={t("theme.similar")} href={industry.path} label={industry.name} />
            <ThemeCardRow themes={similar} />
          </section>
        </Container>
      </ThemeDemo>
    </main>
  );
}
