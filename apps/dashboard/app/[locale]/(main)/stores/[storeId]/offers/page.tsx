import { Suspense } from "react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronRight, Truck } from "lucide-react";
import { getApp, localize } from "@workspace/apps";
import { isStoreAppActive } from "@workspace/lib/billing/apps";
import { DOWNSELL_APP } from "@workspace/lib/downsell";
import { parseStoreSalesPopup } from "@workspace/lib/stores/sales-popup";
import { PageContainer, PageHeader, Row, Rows, SellerCard, Tag } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { FormCardSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { loadStorePageFor } from "@/lib/stores/store-page.server";
import { AppLogo } from "../apps/app-logo";
import { offerTools, type OfferTool } from "./offers.lib";

export const instant = true;

type StoreParams = Promise<{ storeId: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("offersPage");
  return { title: t("title") };
}

/**
 * Marketing › Offers (ROADMAP.md F-145f): cross-selling, downsell, quantity
 * offers, bundles, the sales pop-up and free shipping on one page, each
 * opening its own settings. The title is in the static shell; the list streams.
 */
export default function OffersPage({ params }: { params: StoreParams }) {
  const t = useTranslations("offersPage");
  return (
    <PageContainer>
      <PageHeader className="sui-rise" title={t("title")} description={t("description")} />
      <Suspense fallback={<FormCardSkeleton rows={6} />}>
        <OffersContent params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function OffersContent({ params }: { params: StoreParams }) {
  const { storeId } = await params;
  // The session seller's store, or a shared one for marketing.manage (F-09d), or a 404 (rule 5); every read below filters by its owner and id.
  const { store } = await loadStorePageFor(storeId, "marketing.manage");
  const [downsellOn, t, tNav, locale] = await Promise.all([
    // A read failure shows the switch as off instead of breaking the page.
    isStoreAppActive(store.sellerId, store.id, DOWNSELL_APP).catch(() => false),
    getTranslations("offersPage"),
    getTranslations("nav"),
    getLocale(),
  ]);
  const tools = offerTools(store.id, {
    crossSell: store.crossSellEnabled,
    downsell: downsellOn,
    salesPopup: parseStoreSalesPopup(store.settings).enabled,
  });

  return (
    <SellerCard className="px-6 py-2 max-[720px]:px-4">
      <Rows>
        {tools.map((tool) => {
          const app = tool.appId ? getApp(tool.appId) : null;
          return (
            <OfferRow
              key={tool.key}
              tool={tool}
              name={app ? localize(app.name, locale) : tNav("freeShippingMinOrder")}
              description={t(`items.${tool.key}`)}
              stateLabel={tool.on === null ? null : tool.on ? t("on") : t("off")}
              openLabel={t("open")}
            />
          );
        })}
      </Rows>
    </SellerCard>
  );
}

function OfferRow({
  tool,
  name,
  description,
  stateLabel,
  openLabel,
}: {
  tool: OfferTool;
  name: string;
  description: string;
  stateLabel: string | null;
  openLabel: string;
}) {
  return (
    <Link href={tool.href} className="block text-inherit no-underline" aria-label={`${openLabel}: ${name}`}>
      <Row
        start={
          tool.appId ? (
            <AppLogo app={tool.appId} connected={tool.on === true} className="size-10 rounded-xl" />
          ) : (
            <span className="grid size-10 place-items-center rounded-xl bg-(--s-fill) text-(--s-muted)">
              <Truck aria-hidden className="size-5" />
            </span>
          )
        }
        title={
          <>
            <bdi>{name}</bdi>
            {stateLabel && <Tag tone={tool.on ? "success" : "muted"}>{stateLabel}</Tag>}
          </>
        }
        description={description}
        end={<ChevronRight aria-hidden className="size-4 text-(--s-subtle) rtl:-scale-x-100" />}
      />
    </Link>
  );
}
