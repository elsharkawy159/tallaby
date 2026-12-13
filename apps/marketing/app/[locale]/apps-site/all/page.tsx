import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppList } from "@/components/apps-site/app-list.client";
import { AppLogo } from "@/components/apps-site/app-logo";
import { JsonLd } from "@/components/marketing/site/json-ld";
import { Container } from "@/components/marketing/site/layout-primitives";
import { appsMetadata } from "@/lib/apps-site/apps-seo.lib";
import { appsCollectionSchema } from "@/lib/apps-site/apps-structured-data.lib";
import { getApps } from "@/lib/apps-site/apps.server";

type Props = { params: Promise<{ locale: string }> };

// Static HTML; the build fails if this page would render per request.
export const ensureStatic = "navigation";

// The canonical has no query: a searched list is the same page.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "apps" });
  return appsMetadata({ locale, path: "/all", siteName: t("meta.siteName"), title: t("list.metaTitle"), description: t("list.metaDescription") });
}

/** Every app, with the search and the categories. */
export default async function AllAppsPage({ params }: Props) {
  const { locale } = await params;
  const [t, apps] = await Promise.all([getTranslations("apps.list"), getApps(locale)]);
  return (
    <main id="main">
      <JsonLd data={appsCollectionSchema({ locale, path: "/all", name: t("metaTitle"), description: t("metaDescription"), apps })} />
      <Container className="pt-8 pb-20 md:pt-12 md:pb-28">
        <h1 className="text-[clamp(30px,4.4vw,46px)] leading-[1.3] font-bold text-ink-900 en:leading-[1.15] en:tracking-[-0.02em]">{t("title")}</h1>
        <p className="mt-2 mb-7 text-[17px] text-pretty text-ink-600">{t("lead")}</p>
        <AppList apps={apps.map((app) => ({ ...app, logo: <AppLogo id={app.id} /> }))} />
      </Container>
    </main>
  );
}
