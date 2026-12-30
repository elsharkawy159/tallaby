import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PencilRuler, ShoppingCart } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { isAdminWriteRole } from "@workspace/lib/admin";
import { getStoreForAdmin, getStoreTabCounts } from "@workspace/lib/admin/server";
import { planName } from "@workspace/lib/plans";
import { isSupportAccount } from "@workspace/lib/support/accounts";
import { AdminPage, PageSkeleton, Pill, StatusBadge, UrlTabs } from "@/components/admin-ui";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { ordersHref } from "../../_components/entity/entity-href.lib";
import { IdentityHeader } from "../../_components/entity/identity-header";
import { accountChips } from "../../_components/entity/relation-chips.lib";
import { getAccountRelations } from "../../_components/entity/relations.server";
import { OwnAccountPill } from "../../_components/entity/role-badges";
import { getSellerStanding } from "../../_components/entity/seller-standing.server";
import { StoreAddress } from "../../_components/entity/store-address";
import { StoreLivePill } from "../../_components/entity/store-live";
import { storeLive } from "../../_components/entity/store-live.lib";
import { RefreshStoreCacheButton } from "./refresh-cache-button.client";
import { StoreAuditTab } from "./store-audit";
import { StoreCatalogTab } from "./store-catalog";
import { StoreCommerceTab } from "./store-commerce";
import { StoreContentTab } from "./store-content";
import { StoreIntegrationsTab } from "./store-integrations";
import { StoreOverviewTab, type StoreTabProps } from "./store-overview";
import { StoreHashRedirect } from "./store-tab-links.client";
import { STORE_TABS, STORE_TAB_LABELS, storeTab, type StorePageTab } from "./store-tabs.lib";
import { StoreSettingsTab, StoreWebsiteTab } from "./store-website";

export const metadata = { title: "Store" };
export const instant = true;

interface PageProps {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * One store (docs/admin-saas.md §3.3). The header says whether shoppers can
 * open it and, when they can't, why. The rest is in tabs, and only the open
 * one loads.
 */
export default function StoreDetailPage({ params, searchParams }: PageProps) {
  return (
    <Suspense fallback={<PageSkeleton kind="detail" />}>
      <StoreDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function StoreDetailContent({ params, searchParams }: PageProps) {
  const [{ storeId }, raw] = await Promise.all([params, searchParams]);
  const admin = await getCurrentAdminUser();
  const [store, counts] = await Promise.all([getStoreForAdmin(storeId), getStoreTabCounts(storeId).catch(() => null)]);
  if (!store) notFound();
  const owner = await getAccountRelations(store.sellerId).catch(() => null);
  const standing = owner ? await getSellerStanding(owner) : null;
  const state = standing?.live.get(store.id) ?? storeLive({ status: store.status, siteStatus: store.siteStatus, trial: null });
  const canWrite = isAdminWriteRole(admin.role);
  const activeDomain = store.domains.find((domain) => domain.status === "active")?.domain ?? null;
  const { tab, anchor } = storeTab(raw.tab);
  const tabCounts: Partial<Record<StorePageTab, number>> = counts
    ? { website: counts.pages, integrations: counts.integrationErrors, content: counts.forms + counts.content }
    : {};

  return (
    <AdminPage
      header={
        <IdentityHeader
          back={{ href: "/stores", label: "Stores" }}
          title={store.name}
          avatar={{ kind: "store", name: store.name, src: store.logoUrl, seed: store.id }}
          badges={
            <span className="inline-flex flex-wrap items-center gap-1.5">
              <StoreLivePill state={state} />
              {store.isPrimary && <Pill>Primary</Pill>}
              <Pill>{planName(store.plan)} plan</Pill>
              {isSupportAccount(store.sellerEmail) && <OwnAccountPill />}
            </span>
          }
          subtitle={state.live ? state.detail : <b className="font-semibold text-foreground">{state.detail}</b>}
          contact={
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <StoreAddress subdomain={store.subdomain} domain={activeDomain} />
              {activeDomain && (
                <span className="inline-flex max-w-full min-w-0 items-center gap-1">
                  <span className="shrink-0 text-xs text-muted-foreground">Subdomain</span>
                  <StoreAddress subdomain={store.subdomain} />
                </span>
              )}
              {store.domains
                .filter((domain) => domain.status !== "active")
                .map((domain) => (
                  <span key={domain.id} className="inline-flex max-w-full min-w-0 items-center gap-1.5 text-muted-foreground">
                    <span className="truncate">{domain.domain}</span>
                    <StatusBadge kind="domain" status={domain.status} />
                  </span>
                ))}
            </div>
          }
          relations={
            owner
              ? accountChips(owner, { personRole: "Owner", excludeStoreId: store.id, omit: ["orders"], live: standing?.live }).concat({
                  href: ordersHref({ store: store.id }),
                  role: "Orders",
                  name: "Placed in this store",
                  icon: ShoppingCart,
                })
              : []
          }
          actions={
            canWrite && (
              <>
                <RefreshStoreCacheButton storeId={store.id} />
                <Button asChild size="sm">
                  <Link href={`/stores/${store.id}/editor`}>
                    <PencilRuler aria-hidden />
                    Open editor
                  </Link>
                </Button>
              </>
            )
          }
        />
      }
      tabs={
        <UrlTabs
          baseHref={`/stores/${store.id}`}
          active={tab}
          tabs={STORE_TABS.map((key) => ({ key, label: STORE_TAB_LABELS[key], count: tabCounts[key], alert: key === "integrations" }))}
        />
      }
    >
      <StoreHashRedirect storeId={store.id} open={tab} />
      <Suspense key={`${tab}-${anchor ?? ""}`} fallback={<PageSkeleton kind="overview" />}>
        <StoreTabContent tab={tab} anchor={anchor} store={store} canWrite={canWrite} owner={owner} live={standing?.live} />
      </Suspense>
    </AdminPage>
  );
}

function StoreTabContent({ tab, anchor, ...props }: StoreTabProps & { tab: StorePageTab; anchor: string | null }) {
  switch (tab) {
    case "overview":
      return <StoreOverviewTab {...props} />;
    case "website":
      return <StoreWebsiteTab {...props} />;
    case "settings":
      return <StoreSettingsTab {...props} />;
    case "catalog":
      return <StoreCatalogTab {...props} />;
    case "commerce":
      return <StoreCommerceTab {...props} />;
    case "integrations":
      return <StoreIntegrationsTab {...props} />;
    case "content":
      return <StoreContentTab {...props} anchor={anchor} />;
    case "audit":
      return <StoreAuditTab {...props} />;
  }
}
