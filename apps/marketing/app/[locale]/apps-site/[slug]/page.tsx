import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BookOpen, Check } from "lucide-react";
import { isBuiltInApp, localize } from "@workspace/apps";
import { DOCS_LINKS, docsUrl } from "@workspace/lib/docs/docs-links";
import { cn } from "@workspace/ui/lib/utils";
import { AppLogo } from "@/components/apps-site/app-logo";
import { AppRows, AppsSectionHeading } from "@/components/apps-site/app-rows";
import { AppsBreadcrumb } from "@/components/apps-site/apps-chrome";
import { InstallLink } from "@/components/apps-site/install-link.client";
import { StoreScene, isSceneApp } from "@/components/apps-site/store-scene";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { JsonLd } from "@/components/marketing/site/json-ld";
import { Container } from "@/components/marketing/site/layout-primitives";
import { SITE_APPS, appLogoSrc, findSiteApp, relatedApps } from "@/lib/apps-site/apps-catalog";
import { appDescription } from "@/lib/apps-site/apps-meta.server";
import { appPageTitle, appShareImage, appsMetadata } from "@/lib/apps-site/apps-seo.lib";
import { appSchema } from "@/lib/apps-site/apps-structured-data.lib";
import { appPath, categoryPath, installHref } from "@/lib/apps-site/apps-urls.lib";
import { getApps } from "@/lib/apps-site/apps.server";

type Props = { params: Promise<{ locale: string; slug: string }> };

const RELATED = 6;

// Static HTML; the build fails if this page would render per request.
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return SITE_APPS.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const app = findSiteApp(slug);
  if (!app) return {};
  const t = await getTranslations({ locale, namespace: "apps" });
  const name = localize(app.name, locale);
  const siteName = t("meta.siteName");
  const image = appShareImage(slug, locale);
  return appsMetadata({
    locale,
    path: appPath(slug),
    siteName,
    title: appPageTitle({ full: t("app.metaTitle", { name }), name, siteName }),
    description: await appDescription(app, locale),
    image: image ? { url: image, alt: name } : null,
  });
}

const HEADING = "text-[22px] leading-[1.5] font-bold text-ink-900";

/** One app: what it does and one button, which stays at the bottom of the screen on phones. */
export default async function AppPage({ params }: Props) {
  const { locale, slug } = await params;
  const app = findSiteApp(slug);
  if (!app) notFound();

  const [t, apps, description] = await Promise.all([getTranslations("apps"), getApps(locale), appDescription(app, locale)]);
  const listed = apps.find(({ id }) => id === app.id)!;
  const name = localize(app.name, locale);
  const vendor = localize(app.vendor, locale);
  const category = { name: t(`categories.${app.category}.name`), path: categoryPath(app.category) };
  // The way in: a part of the dashboard comes with every store (F-193), an add-on goes in as its manifest
  // says; an app that isn't open has none, or can be asked for.
  const mode = listed.availability !== "open" ? listed.availability : isBuiltInApp(app) ? "builtin" : app.installMode;
  const guide = listed.availability === "open" ? DOCS_LINKS[`app:${app.id}`] : undefined;

  const action = (className?: string) =>
    mode === "soon" ? (
      <CtaButton disabled tone="outline" className={className}>
        {t("app.action.soon")}
      </CtaButton>
    ) : (
      <InstallLink href={installHref(locale, slug)} aria-label={t(`app.actionNamed.${mode}`, { name })} className={className}>
        {t(`app.action.${mode}`)}
      </InstallLink>
    );

  return (
    <main id="main">
      <JsonLd data={appSchema({ app, locale, description, categoryName: category.name, image: appShareImage(slug, locale) ?? appLogoSrc(app) })} />
      <Container className="pt-5 md:pt-8">
        <AppsBreadcrumb items={[{ name: t("nav.all"), path: "/all" }, category, { name, path: appPath(slug) }]} />

        <div className="mt-4 flex flex-wrap items-start gap-x-6 gap-y-5 md:mt-6">
          <AppLogo id={app.id} size={88} className="max-[640px]:size-[68px]!" />
          <div className="min-w-0 flex-1 basis-[260px]">
            <h1 className="text-[clamp(28px,4vw,44px)] leading-[1.3] font-bold text-balance text-ink-900 en:leading-[1.15] en:tracking-[-0.02em]">
              <bdi>{name}</bdi>
            </h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15.5px] text-ink-500">
              {app.kind === "integration" ? t("app.worksWith", { vendor }) : t("app.byTallaby")}
              {mode === "builtin" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-tint-strong px-2.5 text-[13px] leading-[1.9] font-semibold text-ink-700">
                  <Check aria-hidden className="size-3.5 text-teal-500 dark:text-ink-brand" />
                  {t("app.included")}
                </span>
              ) : null}
            </p>
          </div>
          <div className="w-full max-[640px]:hidden min-[861px]:w-[290px]">
            {action("min-[861px]:w-full")}
            <p className="mt-2.5 text-[13.5px] leading-[1.7] text-pretty text-ink-500">{t(`app.note.${mode}`, { name })}</p>
          </div>
        </div>
        <p className="mt-3 text-[13.5px] leading-[1.7] text-ink-500 min-[641px]:hidden">{t(`app.note.${mode}`, { name })}</p>

        <div className={cn("mt-10 grid gap-x-16 gap-y-12 border-t border-line pt-10", isSceneApp(app.id) && "min-[981px]:grid-cols-[minmax(0,1fr)_440px]")}>
          <div className="flex max-w-[720px] flex-col gap-11">
            <section>
              <h2 className={HEADING}>{t("app.about")}</h2>
              <p className="mt-2 text-[17.5px] leading-[1.9] text-pretty text-ink-700">{localize(app.description, locale)}</p>
              {guide ? (
                <a href={docsUrl(guide, locale)} className="mt-3 inline-flex min-h-11 items-center gap-2 text-[15.5px] font-semibold text-ink-brand underline-offset-4 hover:underline">
                  <BookOpen aria-hidden className="size-[18px]" />
                  {t("app.guide")}
                </a>
              ) : null}
            </section>

            {app.highlights.length ? (
              <section>
                <h2 className={HEADING}>{t("app.highlights")}</h2>
                <ul className="mt-3 grid gap-x-10 md:grid-cols-2">
                  {app.highlights.map((line) => (
                    <li key={line.en} className="flex items-start gap-2.5 py-1.5 text-[16px] leading-[1.6] text-ink-700">
                      <Check aria-hidden className="mt-1 size-[18px] flex-none text-teal-500 dark:text-ink-brand" />
                      {localize(line, locale)}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {app.paymentMethods.length ? (
              <section>
                <h2 className={HEADING}>{t("app.paymentMethods")}</h2>
                <ul className="mt-2 flex flex-wrap gap-x-6 text-[16px] leading-[1.9] text-ink-700">
                  {app.paymentMethods.map((method) => (
                    <li key={method}>{t(`paymentMethods.${method}`)}</li>
                  ))}
                </ul>
                {app.kind === "integration" ? <p className="mt-1 text-[14.5px] leading-[1.8] text-ink-500">{t("app.paymentMethodsNote", { vendor })}</p> : null}
              </section>
            ) : null}

            {app.surfaces.length ? (
              <section>
                <h2 className={HEADING}>{t("app.worksOn")}</h2>
                <ul className="mt-2 flex flex-wrap gap-x-6 text-[16px] leading-[1.9] text-ink-700">
                  {app.surfaces.map((surface) => (
                    <li key={surface}>{t(`surfaces.${surface.replaceAll(".", "_")}`)}</li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>

          {isSceneApp(app.id) ? (
            <section>
              <h2 className={HEADING}>{t("app.scene")}</h2>
              <p className="mt-1 mb-7 text-[14.5px] text-ink-500">{t("app.sceneNote")}</p>
              <StoreScene only={app.id} />
            </section>
          ) : null}
        </div>

        {app.screenshots.length ? (
          <section className="mt-14">
            <h2 className={HEADING}>{t("app.screenshots")}</h2>
            <div className="no-scrollbar mt-4 flex snap-x gap-4 overflow-x-auto pb-2">
              {app.screenshots.map((shot) => (
                <Image key={shot.src} src={shot.src} alt={localize(shot.alt, locale)} width={640} height={400} className="h-[300px] w-auto flex-none snap-start rounded-2xl border border-line" />
              ))}
            </div>
          </section>
        ) : null}

        <section className="mt-16 border-t border-line pt-12 pb-20 md:mt-24 md:pb-28">
          <AppsSectionHeading title={t("app.related")} href={category.path} label={category.name} />
          <AppRows apps={relatedApps(apps, app, RELATED)} className="gap-x-10 min-[1081px]:grid-cols-3" />
        </section>
      </Container>

      {/* Phones: at the bottom of the screen until the footer comes in. */}
      <div className="sticky bottom-0 z-40 border-t border-line bg-surface px-4 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))] min-[641px]:hidden">{action("w-full")}</div>
    </main>
  );
}
