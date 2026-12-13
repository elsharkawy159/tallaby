import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { usedCategories } from "@workspace/apps";
import { AppRows } from "@/components/apps-site/app-rows";
import { AppsBreadcrumb } from "@/components/apps-site/apps-chrome";
import { JsonLd } from "@/components/marketing/site/json-ld";
import { Container } from "@/components/marketing/site/layout-primitives";
import { categoryDescription } from "@/lib/apps-site/apps-meta.server";
import { appsMetadata } from "@/lib/apps-site/apps-seo.lib";
import { appsCollectionSchema } from "@/lib/apps-site/apps-structured-data.lib";
import { appsPath, categoryPath } from "@/lib/apps-site/apps-urls.lib";
import { getApps } from "@/lib/apps-site/apps.server";

type Props = { params: Promise<{ locale: string; id: string }> };

// Static HTML; the build fails if this page would render per request.
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return usedCategories().map((id) => ({ id }));
}

const findCategory = (id: string) => usedCategories().find((category) => category === id);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const category = findCategory(id);
  if (!category) return {};
  const t = await getTranslations({ locale, namespace: "apps" });
  return appsMetadata({ locale, path: categoryPath(category), siteName: t("meta.siteName"), title: t(`categories.${category}.title`), description: await categoryDescription(category, locale) });
}

/** One category's apps, the ones that aren't open yet last. */
export default async function AppCategoryPage({ params }: Props) {
  const { locale, id } = await params;
  const category = findCategory(id);
  if (!category) notFound();

  const [t, all, description] = await Promise.all([getTranslations("apps"), getApps(locale), categoryDescription(category, locale)]);
  const apps = all.filter((app) => app.category === category);
  const title = t(`categories.${category}.title`);
  return (
    <main id="main">
      <JsonLd data={appsCollectionSchema({ locale, path: categoryPath(category), name: title, description, apps })} />
      <Container className="pt-5 pb-20 md:pt-8 md:pb-28">
        <AppsBreadcrumb
          items={[
            { name: t("nav.all"), path: "/all" },
            { name: title, path: categoryPath(category) },
          ]}
        />
        <h1 className="mt-2 text-[clamp(30px,4.4vw,46px)] leading-[1.3] font-bold text-balance text-ink-900 en:leading-[1.15] en:tracking-[-0.02em]">{title}</h1>
        <p className="mt-2 mb-8 max-w-[620px] text-[17px] leading-[1.75] text-pretty text-ink-600">{t(`categories.${category}.text`)}</p>
        <AppRows apps={apps} className="gap-x-10 min-[1081px]:grid-cols-3" />

        <nav aria-labelledby="more-categories" className="mt-20 border-t border-line pt-8">
          <h2 id="more-categories" className="text-xl font-bold text-ink-900">
            {t("home.categoriesTitle")}
          </h2>
          <ul className="mt-3 flex flex-wrap gap-x-7">
            {usedCategories()
              .filter((other) => other !== category)
              .map((other) => (
                <li key={other}>
                  <Link
                    href={appsPath(locale, categoryPath(other))}
                    prefetch={false}
                    className="inline-flex min-h-11 items-center text-[15px] text-ink-600 underline-offset-4 hover:text-ink-900 hover:underline"
                  >
                    {t(`categories.${other}.name`)}
                  </Link>
                </li>
              ))}
          </ul>
        </nav>
      </Container>
    </main>
  );
}
