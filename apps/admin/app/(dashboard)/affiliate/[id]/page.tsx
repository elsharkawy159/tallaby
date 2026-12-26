import { Suspense } from "react";
import { isUuid, parseAdminListParams } from "@workspace/lib/admin";
import { PageSkeleton, UrlTabs, pickTab } from "@/components/admin-ui";
import { AFFILIATE_TABS, AffiliateProfile, AffiliateRows } from "./affiliate-detail.data";

export const metadata = { title: "Affiliate" };
export const instant = true;

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** One affiliate: numbers, code, wallet, then the orders and the commission ledger. */
export default function AffiliateDetailPage({ params, searchParams }: PageProps) {
  return (
    <div className="flex flex-col gap-5">
      <Suspense fallback={<PageSkeleton kind="detail" />}>
        <Profile params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <History params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Profile({ params }: Pick<PageProps, "params">) {
  return <AffiliateProfile affiliateId={(await params).id} />;
}

/** URL params: `tab` (ledger), `page`. */
async function History({ params, searchParams }: PageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!isUuid(id)) return null;
  const tab = pickTab(query.tab, AFFILIATE_TABS);
  const { page } = parseAdminListParams(query);
  return (
    <div className="mx-auto flex w-full max-w-[1480px] min-w-0 flex-col gap-5">
      <UrlTabs
        baseHref={`/affiliate/${id}`}
        active={tab}
        tabs={[
          { key: "orders", label: "Orders" },
          { key: "ledger", label: "Commission ledger" },
        ]}
      />
      <Suspense key={`${tab}-${page}`} fallback={<PageSkeleton />}>
        <AffiliateRows affiliateId={id} tab={tab} page={page} />
      </Suspense>
    </div>
  );
}
