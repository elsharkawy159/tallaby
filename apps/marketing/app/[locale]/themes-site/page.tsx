import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HomeHero } from "@/components/themes/home-hero";
import { HomeCta, HomeIndustries, HomeLatest, HomePoints, HomeStyles, HomeTop } from "@/components/themes/home-sections";
import { homeShowcase } from "@/lib/themes/theme-showcase.lib";
import { themesMetadata } from "@/lib/themes/themes-seo.lib";
import { getThemes } from "@/lib/themes/themes.server";

type Props = { params: Promise<{ locale: string }> };

// Static HTML; the build fails if this page would render per request.
export const ensureStatic = "navigation";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "themes.meta" });
  return themesMetadata({ locale, path: "/", siteName: t("siteName"), title: t("title"), description: t("description") });
}

/** The theme store's front window: what the themes look like, by trade, by our pick, by date and by style. */
export default async function ThemesHomePage({ params }: Props) {
  const { locale } = await params;
  const home = homeShowcase(await getThemes(locale));
  return (
    <main id="main">
      <HomeHero themes={home.hero} />
      <HomeIndustries industries={home.industries} />
      <HomeTop themes={home.top} />
      <HomeLatest themes={home.latest} />
      <HomeStyles styles={home.styles} />
      <HomePoints />
      <HomeCta />
    </main>
  );
}
