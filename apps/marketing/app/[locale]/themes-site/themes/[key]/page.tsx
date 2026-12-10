import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Container } from "@/components/marketing/site/layout-primitives";
import { TemplateShotViewer } from "@/components/marketing/templates/template-shot-viewer.client";
import { ThemeCardRow, ThemeSectionHeading } from "@/components/themes/theme-cards";
import { ThemeActions, ThemeContents, ThemeFactsList } from "@/components/themes/theme-details";
import { ThemesBreadcrumb } from "@/components/themes/themes-breadcrumb";
import { collectionPath, similarThemes } from "@/lib/themes/theme-collections";
import { INDUSTRY_COLLECTIONS } from "@/lib/themes/theme-industries";
import { themesMetadata } from "@/lib/themes/themes-seo.lib";
import { getThemes } from "@/lib/themes/themes.server";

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
  return themesMetadata({
    locale,
    path: `/themes/${key}`,
    siteName: t("meta.siteName"),
    title: trade ? t("theme.metaTitleTrade", { name: theme.name, trade }) : t("theme.metaTitle", { name: theme.name }),
    description: t("theme.metaDescription", { name: theme.name, styles }),
    theme,
  });
}

/**
 * One theme. From 1081px its name, buttons and facts stay beside the
 * screenshot; on phones the buttons stay at the bottom of the screen.
 */
export default async function ThemePage({ params }: Props) {
  const { locale, key } = await params;
  const theme = await findTheme(locale, key);
  if (!theme) notFound();

  const t = await getTranslations("themes");
  const similar = similarThemes(await getThemes(locale), theme, SIMILAR);
  const industry = { name: t(`industries.${theme.category}`), path: collectionPath(INDUSTRY_COLLECTIONS[theme.category]) };
  return (
    <main id="main">
      <Container className="pt-5 md:pt-8">
        <ThemesBreadcrumb items={[{ name: t("nav.all"), path: "/themes" }, industry, { name: theme.name, path: `/themes/${key}` }]} />
        <div className="mt-2 grid gap-x-12 gap-y-7 min-[1081px]:mt-5 min-[1081px]:grid-cols-[300px_minmax(0,1fr)] min-[1280px]:gap-x-16">
          <div className="min-[1081px]:sticky min-[1081px]:top-[96px] min-[1081px]:self-start">
            <h1 className="text-[clamp(36px,5vw,52px)] leading-[1.3] font-bold text-ink-900 en:leading-[1.1] en:tracking-[-0.025em]">{theme.name}</h1>
            <p className="mt-1 flex gap-4 text-[16px] text-ink-600">
              {t("theme.by")}
              <strong className="font-bold text-ink-brand">{t("theme.free")}</strong>
            </p>
            <ThemeActions theme={theme} className="mt-6 hidden min-[641px]:flex min-[1081px]:flex-col" />
            <ThemeFactsList theme={theme} />
          </div>
          <div className="min-w-0">
            {theme.shot ? <TemplateShotViewer name={theme.name} shot={theme.shot} host="your-store.tallaby.com" /> : null}
            <ThemeContents theme={theme} />
          </div>
        </div>

        <section className="mt-16 border-t border-line pt-12 pb-20 md:mt-24 md:pt-16 md:pb-28">
          <ThemeSectionHeading title={t("theme.similar")} href={industry.path} label={industry.name} />
          <ThemeCardRow themes={similar} />
        </section>
      </Container>

      {/* Phones: at the bottom of the screen until the footer comes in. */}
      <div className="sticky bottom-0 z-40 border-t border-line bg-surface px-4 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))] min-[641px]:hidden">
        <ThemeActions theme={theme} className="flex" compact />
      </div>
    </main>
  );
}
