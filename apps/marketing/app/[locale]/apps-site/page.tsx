import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { usedCategories } from "@workspace/apps";
import { AppSearchForm } from "@/components/apps-site/app-search-form";
import { AppRows, AppsSectionHeading } from "@/components/apps-site/app-rows";
import { StoreScene } from "@/components/apps-site/store-scene";
import { CtaBand } from "@/components/marketing/site/cta-band";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { JsonLd } from "@/components/marketing/site/json-ld";
import { ForwardArrow } from "@/components/marketing/site/direction-icons";
import { Container } from "@/components/marketing/site/layout-primitives";
import { APP_GOALS, isOpen } from "@/lib/apps-site/apps-catalog";
import { appsMetadata } from "@/lib/apps-site/apps-seo.lib";
import { appsHomeSchema } from "@/lib/apps-site/apps-structured-data.lib";
import { appsPath, categoryPath, dashboardUrl } from "@/lib/apps-site/apps-urls.lib";
import { getApps } from "@/lib/apps-site/apps.server";

type Props = { params: Promise<{ locale: string }> };

const STEPS = ["press", "store", "settings"] as const;

// Static HTML; the build fails if this page would render per request.
export const ensureStatic = "navigation";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "apps.meta" });
  return appsMetadata({ locale, path: "/", siteName: t("siteName"), title: t("title"), description: t("description") });
}

/** The app store's front: a product page wearing five apps, then apps by what the seller wants to do, then by category. */
export default async function AppsHomePage({ params }: Props) {
  const { locale } = await params;
  const [t, tMeta, tGoals, tCategories, apps] = await Promise.all([
    getTranslations("apps.home"),
    getTranslations("apps.meta"),
    getTranslations("apps.goals"),
    getTranslations("apps.categories"),
    getApps(locale),
  ]);
  const openApps = new Map(apps.filter(isOpen).map((app) => [app.id, app]));

  return (
    <main id="main">
      <JsonLd data={appsHomeSchema({ locale, name: tMeta("siteName"), description: tMeta("description") })} />
      <section className="overflow-x-clip bg-tint [--page:var(--tint)]">
        <Container className="grid items-center gap-x-16 gap-y-14 pt-12 pb-16 min-[981px]:grid-cols-[minmax(0,1fr)_440px] min-[981px]:pt-16 min-[981px]:pb-20">
          <div>
            <h1 className="text-[clamp(36px,5.4vw,64px)] leading-[1.3] font-bold text-balance text-ink-900 en:leading-[1.08] en:tracking-[-0.03em]">{t("title")}</h1>
            <p className="mt-4 mb-8 max-w-[480px] text-[18px] leading-[1.8] text-pretty text-ink-600">{t("lead")}</p>
            <AppSearchForm />
          </div>
          <StoreScene />
        </Container>
      </section>

      <Container className="grid gap-x-16 gap-y-14 pt-16 md:gap-y-20 md:pt-24 min-[981px]:grid-cols-2">
        {APP_GOALS.map(({ id, category, apps: ids }) => (
          <section key={id}>
            <AppsSectionHeading title={tGoals(`${id}.title`)} body={tGoals(`${id}.body`)} />
            <AppRows apps={ids.flatMap((appId) => openApps.get(appId) ?? [])} className="min-[641px]:grid-cols-1" />
            <Link
              href={appsPath(locale, categoryPath(category))}
              prefetch={false}
              className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-ink-brand underline-offset-4 hover:underline"
            >
              {tCategories(`${category}.title`)}
              <ForwardArrow />
            </Link>
          </section>
        ))}
      </Container>

      <section className="mt-20 bg-tint py-14 [--page:var(--tint)] md:mt-28 md:py-20">
        <Container>
          <AppsSectionHeading title={t("categoriesTitle")} href="/all" label={t("all")} />
          <ul className="grid gap-x-10 min-[641px]:grid-cols-2 min-[1081px]:grid-cols-3">
            {usedCategories().map((category) => (
              <li key={category} className="border-t border-line-strong">
                <Link href={appsPath(locale, categoryPath(category))} prefetch={false} className="group block py-5 hover:no-underline">
                  <span className="block text-[18px] leading-[1.5] font-bold text-ink-900 underline-offset-4 group-hover:underline">{tCategories(`${category}.name`)}</span>
                  <span className="block text-[14.5px] leading-[1.7] text-pretty text-ink-600">{tCategories(`${category}.text`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <Container className="pt-16 pb-16 md:pt-24 md:pb-24">
        <AppsSectionHeading title={t("stepsTitle")} />
        <ol className="grid gap-x-12 gap-y-7 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step} className="flex gap-4">
              <span aria-hidden className="grid size-9 flex-none place-items-center rounded-full bg-teal-900 font-latin text-[15px] font-bold text-white">
                {index + 1}
              </span>
              <div>
                <h3 className="text-lg leading-[1.8] font-bold text-ink-900">{t(`steps.${step}.title`)}</h3>
                <p className="max-w-[340px] text-[16px] leading-[1.75] text-pretty text-ink-600">{t(`steps.${step}.body`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>

      <CtaBand
        title={t("ctaTitle")}
        body={t("ctaBody")}
        action={
          <CtaButton asChild size="lg">
            <a href={dashboardUrl(locale, "signup")}>{t("cta")}</a>
          </CtaButton>
        }
      />
    </main>
  );
}
