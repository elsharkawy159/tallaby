import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";
import { getApp, localize, type AppId, type AppManifest } from "@workspace/apps";
import { MULTI_PIXEL_PROVIDERS, type PixelProvider } from "@workspace/lib/integrations";
import { listStoreIntegrations } from "@workspace/lib/integrations/server";
import { parseStoreSeo } from "@workspace/lib/stores";
import { FormCardSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { PageContainer, PageHeader, Row, Rows, SectionCard, Tag } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { loadStorePageFor } from "@/lib/stores/store-page.server";
import { appHomeHref } from "../../apps/app-home.lib";
import { AppLogo } from "../../apps/app-logo";
import { PixelSettings } from "./pixels.client";

export const instant = true;

/** The tools under the pixels, in this order; each opens its own page (`tracking/<slug>`). */
const OTHER_TOOLS = ["meta_capi", "google_analytics", "google_tag_manager", "google_search_console", "product_feeds"] as const satisfies readonly AppId[];

type Params = Promise<{ storeId: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("trackingTools.page");
  return { title: t("title") };
}

/**
 * Marketing › Tracking & pixels (F-193; Store settings until then): the store's
 * pixel ids, several per platform, then the other tracking tools with whether
 * each is connected.
 */
export default function TrackingPage({ params }: { params: Params }) {
  const t = useTranslations("trackingTools.page");
  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense
        fallback={
          <>
            <FormCardSkeleton rows={3} />
            <FormCardSkeleton rows={4} />
          </>
        }
      >
        <TrackingContent params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function TrackingContent({ params }: { params: Params }) {
  // The session seller's store, or a shared one for integrations.manage (F-09d), or a 404 (rule 5).
  const { store } = await loadStorePageFor((await params).storeId, "integrations.manage");
  const integrations = await listStoreIntegrations(store.sellerId, store.id);
  if (!integrations) notFound();
  const [t, tApps, locale] = await Promise.all([getTranslations("trackingTools.page"), getTranslations("storeApps"), getLocale()]);

  /** Null when there is nothing to connect: the product feeds are always there. */
  const connected = (id: (typeof OTHER_TOOLS)[number]): boolean | null => {
    if (id === "product_feeds") return null;
    if (id === "google_search_console") return Boolean(parseStoreSeo(store.seo).googleSiteVerification);
    return integrations.some((item) => item.provider === id && item.status === "connected");
  };

  const pixels = Object.fromEntries(
    MULTI_PIXEL_PROVIDERS.map((provider) => [provider, integrations.find((item) => item.provider === provider)?.details.pixelIds ?? []]),
  ) as Record<PixelProvider, string[]>;

  return (
    <>
      <PixelSettings
        storeId={store.id}
        pixels={pixels}
        capiConnected={integrations.some((item) => item.provider === "meta_capi" && item.credentialsSaved)}
        metaSettingsHref={appHomeHref(store.id, getApp("meta_pixel")!)!}
        published={store.siteStatus === "published"}
        readOnly={store.status !== "active"}
      />

      <SectionCard title={t("otherTitle")} description={t("otherDescription")}>
        <Rows>
          {OTHER_TOOLS.map((id) => {
            const app = getApp(id)!;
            const on = connected(id);
            return (
              <ToolRow
                key={id}
                href={appHomeHref(store.id, app)!}
                app={app}
                locale={locale}
                connected={on === true}
                stateLabel={on === null ? null : on ? tApps("connected") : t("notConnected")}
              />
            );
          })}
        </Rows>
      </SectionCard>
    </>
  );
}

function ToolRow({
  href,
  app,
  locale,
  connected,
  stateLabel,
}: {
  href: string;
  app: AppManifest;
  locale: string;
  connected: boolean;
  stateLabel: string | null;
}) {
  return (
    <Link href={href} className="block text-inherit no-underline">
      <Row
        start={<AppLogo app={app.id} connected={connected} className="size-10 rounded-xl" />}
        title={
          <>
            <bdi>{localize(app.name, locale)}</bdi>
            {stateLabel && <Tag tone={connected ? "success" : "muted"}>{stateLabel}</Tag>}
          </>
        }
        description={localize(app.summary, locale)}
        end={<ChevronRight aria-hidden className="size-4 text-(--s-subtle) rtl:-scale-x-100" />}
      />
    </Link>
  );
}
