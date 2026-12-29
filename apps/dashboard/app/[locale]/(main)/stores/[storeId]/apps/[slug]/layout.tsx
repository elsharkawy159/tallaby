import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronLeft } from "lucide-react";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { APP_DEVELOPERS, appPaths, getAppBySlug, localize } from "@workspace/apps";
import { getStoreApp } from "@workspace/lib/integrations";
import { PageContainer, PageTabs, Tag, TextAction } from "@/components/seller-ui";
import { AppLogo } from "../app-logo";
import { AppStateBadge } from "../app-center.client";
import { loadAppCenterPage } from "../app-center.data";
import { appState } from "../app-center.lib";
import { appSection } from "./app-section.lib";
import { staffMayUseApp } from "../app-staff.lib";

type AppParams = Promise<{ storeId: string; slug: string }>;

/**
 * Store › App Center › <app> (ROADMAP.md F-93): the app's header and its
 * Overview / Settings tabs. The layout awaits nothing: the header streams in
 * its own <Suspense> hole and the pages render beside it
 * (docs/plans/dashboard-performance.md B4). `slug` comes from the registry; an
 * unknown one is a 404. The store is the session seller's, or shared with a
 * manager (loadAppCenterPage, rule 5; owner-only and paid apps 404 for staff); both pages check slug and store themselves, so this is not their guard.
 */
export default function AppLayout({ params, children }: { params: AppParams; children: React.ReactNode }) {
  return (
    // The same frame as every page; an app's own content stays readable at 1024px.
    <PageContainer className="[&>*]:w-full [&>*]:max-w-[1024px]">
      <Suspense fallback={<AppHeaderSkeleton />}>
        <AppHeader params={params} />
      </Suspense>
      {children}
    </PageContainer>
  );
}

/** Sized like AppHeader's back link, logo and title lines (the tabs depend on the app, so they are left out). */
function AppHeaderSkeleton() {
  return (
    <div className="flex flex-col items-start gap-3">
      <Skeleton className="h-(--s-h-sm) w-24 rounded-full max-[600px]:h-10" />
      <div className="flex w-full items-center gap-4">
        <Skeleton className="size-16 shrink-0 rounded-(--s-r-row) max-[600px]:size-14 max-[600px]:rounded-[18px]" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Skeleton className="h-8 w-48 max-w-full" />
          <Skeleton className="h-4 w-64 max-w-full" />
        </div>
      </div>
    </div>
  );
}

async function AppHeader({ params }: { params: AppParams }) {
  const { storeId, slug } = await params;
  const manifest = getAppBySlug(slug);
  if (!manifest) notFound();
  const [{ store, state, staff }, locale, t, tNav, tSettings] = await Promise.all([
    loadAppCenterPage(storeId),
    getLocale(),
    getTranslations("appCenter"),
    getTranslations("nav"),
    getTranslations("storeSettingsMenu"),
  ]);
  if (staff && !staffMayUseApp(manifest)) notFound();
  const current = appState(getStoreApp(manifest.id)!, state);
  const developer = localize(APP_DEVELOPERS[manifest.developer].name, locale);
  // F-145f: the dashboard section the app lives in, e.g. Marketing › Offers.
  const section = appSection(manifest, store.id);
  const sectionLabel = section
    ? `${tNav(section.section)} › ${section.page === "offers" ? tNav("offers") : tSettings(section.page)}`
    : null;

  return (
    <>
      <header className="flex flex-col items-start gap-3">
        <TextAction asChild className="-ms-2.5 max-[600px]:min-h-10">
          <Link href={appPaths.center(store.id)}>
            <ChevronLeft className="rtl:rotate-180" aria-hidden />
            {t("detail.back")}
          </Link>
        </TextAction>
        <div className="flex w-full flex-wrap items-center gap-4">
          <AppLogo app={manifest.id} connected={current.connected && !current.failing} className="size-16 rounded-(--s-r-row) max-[600px]:size-14 max-[600px]:rounded-[18px]" />
          <div className="min-w-0 flex-1 basis-[220px]">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-(length:--s-fs-page) font-bold leading-[1.3] max-[600px]:text-[22px] text-(--s-ink)">{localize(manifest.name, locale)}</h1>
              <AppStateBadge badge={current.badge} />
              {manifest.status === "beta" && <Tag tone="info">{t("status.beta")}</Tag>}
            </div>
            <p className="mt-1 text-(length:--s-fs-md) text-(--s-muted)">
              <bdi>{localize(manifest.vendor, locale)}</bdi>
              <span aria-hidden> · </span>
              {t(`kind.${manifest.kind}`)}
              <span aria-hidden> · </span>
              {t("byDeveloper", { developer })}
            </p>
            {section && sectionLabel && (
              <p className="mt-1 text-[13px] text-(--s-muted)">
                {t("detail.partOf")}{" "}
                <Link href={section.href} className="font-semibold text-(--s-link) underline-offset-2 hover:underline">
                  {sectionLabel}
                </Link>
              </p>
            )}
          </div>
        </div>
      </header>

      {manifest.settingsRoute && (
        <PageTabs
          label={localize(manifest.name, locale)}
          className="self-start max-[720px]:self-stretch"
          tabs={[
            { key: "overview", label: t("detail.overview"), href: appPaths.detail(store.id, manifest) },
            { key: "settings", label: t("detail.settings"), href: appPaths.settings(store.id, manifest) },
          ]}
        />
      )}
    </>
  );
}
