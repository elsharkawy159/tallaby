import { Suspense } from "react";
import Link from "next/link";
import { logServerError } from "@workspace/db/log";
import { AD_REQUEST_STATUSES, firstParam, isUuid, pageCount, parseAdminListParams, pickEnum } from "@workspace/lib/admin";
import { listAdRequestsForAdmin, type AdminAdListInput } from "@workspace/lib/admin/server";
import {
  AdminPage,
  FilterBar,
  LoadError,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  UrlTabs,
  number,
  statusMeta,
} from "@/components/admin-ui";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { AdminPager, buildHref } from "../_components/admin-pager";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { AdRequestsTable } from "./ad-requests-table";

export const metadata = pageMetadata("/ad-requests");
export const instant = true;

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Sellers' paid product ads (docs/admin-saas.md §3.8). Pending requests come first, oldest on top. */
export default function AdRequestsPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/ad-requests").title}
      description="Product ads sellers bought from their dashboard. Check the payment, then approve, run and complete them. Rejecting a wallet-paid request refunds the store wallet."
    >
      <Suspense fallback={<PageSkeleton />}>
        <AdRequestsContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

/** URL params: `status`, `q`, `seller` (one seller's id), `page`. */
async function AdRequestsContent({ searchParams }: PageProps) {
  const params = await searchParams;
  const { q, page } = parseAdminListParams(params);
  const input: AdminAdListInput = {
    q,
    page,
    status: pickEnum(params.status, AD_REQUEST_STATUSES),
    sellerId: firstParam(params.seller),
  };
  return (
    <>
      <UrlTabs
        baseHref="/ad-requests"
        param="status"
        active={input.status ?? "all"}
        keep={{ q, seller: input.sellerId }}
        tabs={[{ key: "all", label: "All" }, ...AD_REQUEST_STATUSES.map((key) => ({ key, label: statusMeta("ad", key).label }))]}
      />
      <FilterBar search={{ param: "q", placeholder: "Seller, phone or transfer ref." }} alsoClear={["seller"]} />
      <Suspense key={JSON.stringify(input)} fallback={<PageSkeleton />}>
        <AdRequestsList input={input} />
      </Suspense>
    </>
  );
}

async function AdRequestsList({ input }: { input: AdminAdListInput }) {
  await getCurrentAdminUser();
  let data: Awaited<ReturnType<typeof listAdRequestsForAdmin>>;
  try {
    data = await listAdRequestsForAdmin(input);
  } catch (error) {
    logServerError("admin", "ad request list failed", {}, error);
    return <LoadError message="The ad requests could not be loaded." />;
  }
  const href = (next: { seller?: null; page?: number | null }) =>
    buildHref("/ad-requests", { q: input.q, status: input.status, seller: input.sellerId, ...next });
  return (
    <Panel>
      <PanelHeader
        title={`${number(data.total)} ${data.total === 1 ? "request" : "requests"}`}
        action={
          input.sellerId &&
          isUuid(input.sellerId) && (
            <p className="text-[13px] text-muted-foreground">
              One seller only.{" "}
              <Link href={href({ seller: null })} className="font-medium text-primary-ink hover:underline">
                Show every seller
              </Link>
            </p>
          )
        }
      />
      <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
        <AdRequestsTable rows={data.rows} />
        <AdminPager page={input.page} pages={pageCount(data.total)} href={(to) => href({ page: to > 1 ? to : null })} />
      </PanelBody>
    </Panel>
  );
}
