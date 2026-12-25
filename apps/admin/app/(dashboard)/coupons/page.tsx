import { Suspense } from "react";
import { COUPON_STATES, firstParam, parseAdminListParams, pickEnum } from "@workspace/lib/admin";
import { AdminPage, PageSkeleton, StatGridSkeleton, UrlTabs, pickTab } from "@/components/admin-ui";
import { CreateCouponButton } from "./coupons.client";
import { PlatformCoupons } from "./coupons.data";
import type { CouponsPageProps } from "./coupons.types";
import { SELLER_COUPON_VIEWS, ScopedCouponsData } from "./seller-coupons.data";
import { pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/coupons");
export const instant = true;

const TABS = ["platform", "sellers", "affiliates"] as const;

/** Platform coupons (CRUD), every seller's coupons and affiliate coupons (docs/admin-saas.md §3.2). */
export default function CouponsPage({ searchParams }: CouponsPageProps) {
  return (
    <AdminPage
      title="Coupons"
      description="Platform coupons are made here. Sellers edit their own; you can switch those off or on."
      actions={
        <Suspense fallback={null}>
          <CouponsActions searchParams={searchParams} />
        </Suspense>
      }
    >
      <Suspense fallback={<ListFallback />}>
        <CouponsContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

function ListFallback() {
  return (
    <>
      <StatGridSkeleton />
      <PageSkeleton />
    </>
  );
}

async function CouponsActions({ searchParams }: CouponsPageProps) {
  return pickTab((await searchParams).tab, TABS) === "platform" ? <CreateCouponButton /> : null;
}

/** The tabs and the active tab's list: both read the query string. */
async function CouponsContent({ searchParams }: CouponsPageProps) {
  const params = await searchParams;
  const tab = pickTab(params.tab, TABS);

  return (
    <>
      <UrlTabs
        baseHref="/coupons"
        active={tab}
        tabs={[
          { key: "platform", label: "Platform" },
          { key: "sellers", label: "Sellers" },
          { key: "affiliates", label: "Affiliates" },
        ]}
      />
      {tab === "platform" ? (
        <Suspense fallback={<ListFallback />}>
          <PlatformCoupons params={params} />
        </Suspense>
      ) : (
        <ScopedCouponsData
          key={tab}
          scope={tab === "sellers" ? "seller" : "affiliate"}
          {...parseAdminListParams(params)}
          state={pickEnum(params.state, COUPON_STATES)}
          sellerId={firstParam(params.seller)}
          view={pickEnum(params.view, SELLER_COUPON_VIEWS)}
          filterBar
        />
      )}
    </>
  );
}
