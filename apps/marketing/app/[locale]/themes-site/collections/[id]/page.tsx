import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SlidersHorizontal } from "lucide-react";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { Container } from "@/components/marketing/site/layout-primitives";
import { ThemeCards } from "@/components/themes/theme-cards";
import { ThemesBreadcrumb } from "@/components/themes/themes-breadcrumb";
import { NEW_COLLECTION_SIZE, collectionListPath, collectionPath, collectionThemes, findCollection, themeCollections } from "@/lib/themes/theme-collections";
import { themesMetadata } from "@/lib/themes/themes-seo.lib";
import { themesPath } from "@/lib/themes/themes-urls.lib";
import { getThemes } from "@/lib/themes/themes.server";

type Props = { params: Promise<{ locale: string; id: string }> };

// Static HTML; the build fails if this page would render per request.
export const ensureStatic = "navigation";

export async function generateStaticParams({ params }: { params: { locale: string } }) {
  return themeCollections(await getThemes(params.locale)).map(({ id }) => ({ id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const themes = await getThemes(locale);
  const collection = findCollection(themes, id);
  if (!collection) return {};
  const t = await getTranslations({ locale, namespace: "themes" });
  return themesMetadata({
    locale,
    path: collectionPath(id),
    siteName: t("meta.siteName"),
    title: t(`collections.${id}.metaTitle`),
    description: t("collectionPage.description", { text: t(`collections.${id}.text`, { count: NEW_COLLECTION_SIZE }) }),
    theme: collectionThemes(themes, collection)[0],
  });
}

/** The latest themes, or those of one industry or one style. */
export default async function ThemeCollectionPage({ params }: Props) {
  const { locale, id } = await params;
  const themes = await getThemes(locale);
  const collection = findCollection(themes, id);
  if (!collection) notFound();

  const t = await getTranslations("themes");
  const own = collectionThemes(themes, collection);
  const others = themeCollections(themes).filter((other) => other.id !== id);
  const title = t(`collections.${id}.title`);
  return (
    <main id="main">
      <Container className="pt-5 pb-20 md:pt-8 md:pb-28">
        <ThemesBreadcrumb
          items={[
            { name: t("nav.all"), path: "/themes" },
            { name: title, path: collectionPath(id) },
          ]}
        />
        <div className="mt-2 mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-5 md:mb-12">
          <div className="max-w-[680px]">
            <h1 className="text-[clamp(30px,4.4vw,46px)] leading-[1.3] font-bold text-balance text-ink-900 en:leading-[1.15] en:tracking-[-0.02em]">{title}</h1>
            <p className="mt-2 text-[17px] leading-[1.75] text-pretty text-ink-600">{t(`collections.${id}.text`, { count: NEW_COLLECTION_SIZE })}</p>
          </div>
          <div className="flex items-center gap-4">
            <p className="text-sm font-semibold text-ink-600">{t("list.count", { count: own.length })}</p>
            <CtaButton asChild tone="outline" size="sm">
              <Link href={themesPath(locale, collectionListPath(collection))}>
                <SlidersHorizontal aria-hidden />
                {t("collectionPage.filter")}
              </Link>
            </CtaButton>
          </div>
        </div>

        <div className="grid gap-x-6 gap-y-10 min-[641px]:grid-cols-2 min-[900px]:grid-cols-3 min-[900px]:gap-y-12 min-[1280px]:grid-cols-4">
          <ThemeCards themes={own} eager={4} sizes="(min-width: 1280px) 312px, (min-width: 900px) 31vw, (min-width: 641px) 46vw, 100vw" />
        </div>

        <nav aria-labelledby="more-collections" className="mt-20 border-t border-line pt-8 md:mt-28">
          <h2 id="more-collections" className="text-xl font-bold text-ink-900">
            {t("collectionPage.more")}
          </h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-6 sm:grid-cols-3 min-[1081px]:grid-cols-6">
            {others.map((other) => (
              <li key={other.id}>
                <Link
                  href={themesPath(locale, collectionPath(other.id))}
                  prefetch={false}
                  className="inline-flex min-h-11 items-center text-[15px] leading-[1.5] text-ink-600 underline-offset-4 hover:text-ink-900 hover:underline"
                >
                  {other.kind === "new" ? t("nav.new") : other.kind === "industry" ? t(`industries.${other.value}`) : t(`styles.${other.value}`)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
    </main>
  );
}
