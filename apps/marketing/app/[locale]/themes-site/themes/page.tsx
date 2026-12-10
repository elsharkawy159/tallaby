import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Container } from "@/components/marketing/site/layout-primitives";
import { ThemeGallery } from "@/components/themes/theme-gallery.client";
import { themesMetadata } from "@/lib/themes/themes-seo.lib";
import { getThemes, themeListItem } from "@/lib/themes/themes.server";

type Props = { params: Promise<{ locale: string }> };

// Static HTML; the build fails if this page would render per request.
export const ensureStatic = "navigation";

// The canonical has no query: a filtered list is the same page.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "themes" });
  return themesMetadata({ locale, path: "/themes", siteName: t("meta.siteName"), title: t("list.metaTitle"), description: t("list.metaDescription") });
}

/** Every theme, with the search and the filters. */
export default async function ThemesListPage({ params }: Props) {
  const { locale } = await params;
  const [t, themes] = await Promise.all([getTranslations("themes.list"), getThemes(locale)]);
  return (
    <main id="main">
      <Container className="pt-8 pb-20 md:pt-12 md:pb-28">
        <h1 className="text-[clamp(30px,4.4vw,46px)] leading-[1.3] font-bold text-ink-900 en:leading-[1.15] en:tracking-[-0.02em]">{t("title")}</h1>
        <p className="mt-2 mb-7 text-[17px] text-pretty text-ink-600 md:mb-10">{t("lead")}</p>
        <ThemeGallery themes={themes.map(themeListItem)} />
      </Container>
    </main>
  );
}
