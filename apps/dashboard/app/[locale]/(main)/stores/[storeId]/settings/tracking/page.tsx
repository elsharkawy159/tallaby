import { Suspense } from "react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";
import { appPaths, getApp, type AppManifest } from "@workspace/apps";
import { MULTI_PIXEL_PROVIDERS, type PixelProvider } from "@workspace/lib/integrations";
import { listStoreIntegrations } from "@workspace/lib/integrations/server";
import { parseStoreSeo } from "@workspace/lib/stores";
import { Row, Rows, SectionCard, Tag } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { FormCardSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { loadStoreSettingsPage } from "@/lib/stores/store-page.server";
import { AppLogo } from "../../apps/app-logo";
import { PixelSettings } from "../../tracking/pixels/pixels.client";
import { SettingsPageIntro } from "../settings-page-intro";

export const instant = true;

/** The App Center apps this page links to, in this order (ROADMAP.md F-145c; D7: they live in the App Center). */
const TRACKING_APPS = [
  "meta_pixel",
  "tiktok_pixel",
  "snapchat_pixel",
  "meta_capi",
  "google_analytics",
  "google_tag_manager",
  "google_search_console",
] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("trackingTools.settings");
  return { title: t("title") };
}

/**
 * Store settings › Tracking & pixels (F-145c): a short list of the tracking
 * apps with whether each is connected, each opening its App Center settings,
 * then the store's pixel ids (several per platform; was Tracking tools › Pixel
 * settings, F-120, whose old URL redirects here).
 */
export default function StoreTrackingSettingsPage({ params }: { params: Promise<{ storeId: string }> }) {
  const t = useTranslations("trackingTools.settings");
  return (
    <>
      <SettingsPageIntro title={t("title")} description={t("description")} />
      <Suspense
        fallback={
          <>
            <FormCardSkeleton rows={4} />
            <FormCardSkeleton rows={3} />
          </>
        }
      >
        <StoreTrackingContent params={params} />
      </Suspense>
    </>
  );
}

async function StoreTrackingContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const { store } = await loadStoreSettingsPage(storeId, "integrations.manage");
  const integrations = await listStoreIntegrations(store.sellerId, store.id);
  if (!integrations) notFound();
  const [t, tApps, locale] = await Promise.all([getTranslations("trackingTools.settings"), getTranslations("storeApps"), getLocale()]);
  const lang = locale === "en" ? "en" : "ar";

  const connected = (id: (typeof TRACKING_APPS)[number]) =>
    id === "google_search_console"
      ? Boolean(parseStoreSeo(store.seo).googleSiteVerification)
      : integrations.some((item) => item.provider === id && item.status === "connected");
  const apps = TRACKING_APPS.flatMap((id) => {
    const app = getApp(id);
    return app ? [{ id, app, on: connected(id) }] : [];
  });

  const pixels = Object.fromEntries(
    MULTI_PIXEL_PROVIDERS.map((provider) => [provider, integrations.find((item) => item.provider === provider)?.details.pixelIds ?? []]),
  ) as Record<PixelProvider, string[]>;

  return (
    <>
      <SectionCard title={t("appsTitle")} description={t("appsDescription")}>
        <Rows>
          {apps.map(({ id, app, on }) => (
            <TrackingAppRow
              key={id}
              href={appPaths.settings(store.id, app)}
              app={app}
              lang={lang}
              connected={on}
              stateLabel={on ? tApps("connected") : t("notConnected")}
            />
          ))}
        </Rows>
      </SectionCard>

      <PixelSettings
        storeId={store.id}
        pixels={pixels}
        capiConnected={integrations.some((item) => item.provider === "meta_capi" && item.credentialsSaved)}
        metaSettingsHref={appPaths.settings(store.id, getApp("meta_pixel")!)}
        published={store.siteStatus === "published"}
        readOnly={store.status !== "active"}
      />
    </>
  );
}

function TrackingAppRow({
  href,
  app,
  lang,
  connected,
  stateLabel,
}: {
  href: string;
  app: AppManifest;
  lang: "ar" | "en";
  connected: boolean;
  stateLabel: string;
}) {
  return (
    <Link href={href} className="block text-inherit no-underline">
      <Row
        start={<AppLogo app={app.id} connected={connected} className="size-10 rounded-xl" />}
        title={
          <>
            <bdi>{app.name[lang]}</bdi>
            <Tag tone={connected ? "success" : "muted"}>{stateLabel}</Tag>
          </>
        }
        description={app.summary[lang]}
        end={<ChevronRight aria-hidden className="size-4 text-(--s-subtle) rtl:-scale-x-100" />}
      />
    </Link>
  );
}
