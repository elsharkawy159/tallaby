import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Package } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { logServerError } from "@workspace/db/log";
import { isUuid } from "@workspace/lib/admin";
import { listAdRequestsForAdmin, listIntegrationsForAdmin } from "@workspace/lib/admin/server";
import { getBillingState } from "@workspace/lib/billing/server";
import { planName } from "@workspace/lib/plans";
import { isSupportAccount } from "@workspace/lib/support/accounts";
import { AdminPage, LoadError, Note, PageSkeleton, Panel, PanelBody, PanelHeader, Pill, StatusBadge, UrlTabs, number, pickTab } from "@/components/admin-ui";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { AccountContactRow } from "../../_components/entity/account-contact";
import { IdentityHeader } from "../../_components/entity/identity-header";
import { accountChips } from "../../_components/entity/relation-chips.lib";
import { getAccountRelations, type AccountRelations } from "../../_components/entity/relations.server";
import { OwnAccountPill, StaffRolePill } from "../../_components/entity/role-badges";
import { getSellerStanding, type SellerStanding } from "../../_components/entity/seller-standing.server";
import { trialFact } from "../../_components/entity/store-live.lib";
import { AdRequestsTable } from "../../ad-requests/ad-requests-table";
import { AiCostEstimateNote, AiFeaturesCard, AiRecentCallsCard, AiUsageKpis } from "../../ai-usage/ai-usage.chunks";
import { AI_USAGE_RANGES, AI_USAGE_RANGE_LABELS } from "../../ai-usage/ai-usage.lib";
import { getSellerAiUsage } from "../../ai-usage/ai-usage.server";
import { ScopedCouponsData } from "../../coupons/seller-coupons.data";
import { getSellerFulfillment } from "../../fulfillment/fulfillment.server";
import { IntegrationsTable } from "../../integrations/integrations-table";
import { buildSellerWelcomeMessage } from "../sellers.lib";
import { getSellerWhatsAppMessages } from "../seller-message.server";
import { SellerAccountPanel } from "./seller-account.client";
import { SellerAuditCard } from "./seller-admin.chunks";
import { getSellerAccountTab, getSellerAuditTab, getSellerStoresTab, getSellerWalletTab } from "./seller-admin.data";
import { SellerFulfillmentSummary } from "./seller-fulfillment.chunks";
import { SendSellerNotification } from "./seller-notify.client";
import { SellerOverview } from "./seller-overview.data";
import { SellerStoresPanel } from "./seller-stores.chunks";
import { SELLER_TABS, SELLER_TAB_LABELS, sellerCouponsPage, sellerTab, type SellerPageTab } from "./seller-tabs.lib";
import { SellerWalletPanel } from "./seller-wallet.chunks";

type RawParams = Record<string, string | string[] | undefined>;

interface SellerPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<RawParams>;
}

export const metadata = { title: "Seller" };
export const instant = true;

/**
 * One seller account (docs/admin-saas.md §3.4), opened when a seller calls: the
 * header says who they are and how to reach them, the Overview whether their
 * stores are live and why not. Only the open tab loads its data.
 */
export default function SellerDetailPage({ params, searchParams }: SellerPageProps) {
  return (
    <Suspense fallback={<PageSkeleton kind="detail" />}>
      <SellerDetailPageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function SellerDetailPageContent({ params, searchParams }: SellerPageProps) {
  const [{ id }, raw] = await Promise.all([params, searchParams]);
  if (!isUuid(id)) notFound();
  await getCurrentAdminUser();
  const account = await getAccountRelations(id);
  const seller = account?.seller;
  if (!account || !seller) notFound();
  const [standing, messages] = await Promise.all([getSellerStanding(account), getSellerWhatsAppMessages([id])]);
  const tab = sellerTab(raw.tab);
  const otherName = [seller.displayName, account.user.fullName].find((name) => name?.trim() && name.trim() !== seller.businessName);

  return (
    <AdminPage
      header={
        <IdentityHeader
          back={{ href: "/sellers", label: "Sellers" }}
          title={seller.businessName}
          avatar={{ kind: "store", name: seller.businessName, src: seller.logoUrl, seed: seller.id }}
          badges={
            <span className="inline-flex flex-wrap items-center gap-1.5">
              <StatusBadge kind="seller" status={seller.status ?? "pending"} />
              <Pill>{planName(seller.plan)} plan</Pill>
              {isSupportAccount(account.user.email) && <OwnAccountPill />}
              <StaffRolePill role={account.user.role} />
            </span>
          }
          subtitle={
            <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
              {otherName ? <bdi>{otherName}</bdi> : null}
              <span dir="ltr">/{seller.slug}</span>
              <span>
                {number(account.stores.length)} {account.stores.length === 1 ? "store" : "stores"}
              </span>
            </span>
          }
          contact={
            <AccountContactRow
              contact={{
                supportPhone: seller.supportPhone,
                supportEmail: seller.supportEmail,
                ownerPhone: account.user.phone,
                ownerEmail: account.user.email,
              }}
              whatsAppText={messages.get(id) ?? buildSellerWelcomeMessage(seller, account.user.fullName)}
            />
          }
          relations={accountChips(account, { personRole: "Owner", omit: ["seller"], ordersFilter: "seller", live: standing.live })}
          actions={
            <>
              <Button asChild variant="outline" size="sm">
                <Link href={`/products?seller=${encodeURIComponent(seller.slug)}`}>
                  <Package aria-hidden />
                  View products
                </Link>
              </Button>
              <SendSellerNotification sellerId={seller.id} sellerName={seller.businessName} />
            </>
          }
        />
      }
      tabs={<UrlTabs baseHref={`/sellers/${id}`} active={tab} tabs={SELLER_TABS.map((key) => ({ key, label: SELLER_TAB_LABELS[key] }))} />}
    >
      <Suspense key={tab} fallback={<PageSkeleton kind="overview" />}>
        <SellerTabContent sellerId={id} tab={tab} raw={raw} account={account} standing={standing} />
      </Suspense>
    </AdminPage>
  );
}

async function SellerTabContent({
  sellerId,
  tab,
  raw,
  account,
  standing,
}: {
  sellerId: string;
  tab: SellerPageTab;
  raw: RawParams;
  account: AccountRelations;
  standing: SellerStanding;
}) {
  await getCurrentAdminUser();
  switch (tab) {
    case "overview":
      return <SellerOverview account={account} standing={standing} />;
    case "plan": {
      const plan = await getSellerAccountTab(sellerId);
      return plan ? (
        <SellerAccountPanel sellerId={sellerId} account={plan} topUpTrial={trialFact(standing.trial)} />
      ) : (
        <Unavailable what="plan, trial and fee settings" />
      );
    }
    case "stores": {
      const stores = await getSellerStoresTab(sellerId);
      return stores ? <SellerStoresPanel sellerId={sellerId} stores={stores} live={standing.live} /> : <Unavailable what="stores" />;
    }
    case "integrations": {
      const data = await load("integrations", sellerId, () =>
        listIntegrationsForAdmin({ provider: null, status: null, q: null, sellerId, page: 1 }),
      );
      return data ? (
        <TablePanel title={`${number(data.total)} ${data.total === 1 ? "integration" : "integrations"}`}>
          <IntegrationsTable rows={data.rows} showStore />
          {data.total > data.rows.length && <Note>Showing the first {number(data.rows.length)}. The rest are in each store.</Note>}
        </TablePanel>
      ) : (
        <Unavailable what="integrations" />
      );
    }
    case "coupons":
      return (
        <div className="flex flex-col gap-5">
          <ScopedCouponsData scope="seller" q={null} state={null} sellerId={sellerId} page={sellerCouponsPage(raw.page)} />
        </div>
      );
    case "wallet": {
      const wallet = await getSellerWalletTab(sellerId);
      return wallet ? (
        <SellerWalletPanel
          sellerId={sellerId}
          sellerName={account.seller!.businessName}
          wallet={wallet.account.wallet}
          currency={wallet.account.walletCurrency}
          entries={wallet.entries}
          topUps={wallet.topUps}
          stores={wallet.stores.map((store) => ({ id: store.id, name: store.name }))}
        />
      ) : (
        <Unavailable what="store wallet" />
      );
    }
    case "fulfillment": {
      const fulfillment = await getSellerFulfillment(sellerId);
      return fulfillment ? <SellerFulfillmentSummary sellerId={sellerId} overview={fulfillment} /> : <Unavailable what="fulfillment setup" />;
    }
    case "ads": {
      const data = await load("ad requests", sellerId, () => listAdRequestsForAdmin({ status: null, sellerId, q: null, page: 1 }));
      return data ? (
        <TablePanel
          title={`${number(data.total)} ad ${data.total === 1 ? "request" : "requests"}`}
          action={
            data.total > data.rows.length ? (
              <Link href={`/ad-requests?seller=${sellerId}`} className="text-xs text-primary-ink hover:underline">
                See all {number(data.total)}
              </Link>
            ) : null
          }
        >
          <AdRequestsTable rows={data.rows} showSeller={false} />
        </TablePanel>
      ) : (
        <Unavailable what="ad requests" />
      );
    }
    case "ai": {
      const range = pickTab(raw.range, AI_USAGE_RANGES);
      const usage = await getSellerAiUsage(sellerId, range);
      // With no rate the AI costs show in USD only (Tallaby's own vendor cost), so a failed read never hides the tab.
      const marketRate = await getBillingState().then((state) => state.marketRate, () => null);
      return (
        <div className="flex flex-col gap-5">
          <UrlTabs
            baseHref={`/sellers/${sellerId}`}
            param="range"
            keep={{ tab: "ai" }}
            active={range}
            tabs={AI_USAGE_RANGES.map((key) => ({ key, label: AI_USAGE_RANGE_LABELS[key] }))}
          />
          {usage ? (
            <>
              <AiCostEstimateNote marketRate={marketRate} />
              <AiUsageKpis totals={usage.totals} products={usage.products} marketRate={marketRate} today={usage.okToday} />
              {usage.products.added + usage.products.edited > 0 && (
                <Link href={`/products?seller=${sellerId}&ai=ai`} className="w-fit text-[13px] text-primary-ink hover:underline">
                  See this seller&apos;s products made with AI
                </Link>
              )}
              <AiFeaturesCard features={usage.features} marketRate={marketRate} />
              <AiRecentCallsCard calls={usage.recent} marketRate={marketRate} />
            </>
          ) : (
            <Unavailable what="AI usage" />
          )}
        </div>
      );
    }
    case "audit": {
      const audit = await getSellerAuditTab(sellerId);
      return audit ? <SellerAuditCard audit={audit} /> : <Unavailable what="audit log" />;
    }
  }
}

/** Null when the read fails; the tab then says so instead of taking the page down. */
async function load<T>(what: string, sellerId: string, read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch (error) {
    logServerError("admin", `seller ${what} load failed`, { sellerId }, error);
    return null;
  }
}

function TablePanel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Panel>
      <PanelHeader title={title} action={action} />
      <PanelBody className="px-0 pt-2 pb-3 sm:px-2">{children}</PanelBody>
    </Panel>
  );
}

const Unavailable = ({ what }: { what: string }) => <LoadError message={`The ${what} could not be loaded.`} />;
