import { Suspense } from "react";
import Link from "next/link";
import { logServerError } from "@workspace/db/log";
import { checkAdminPermission } from "@/lib/auth/admin-auth";
import { AdminPage, LoadError, NoAccess, PageSkeleton, UrlTabs, pickTab } from "@/components/admin-ui";
import type { RawSearchParams } from "../_components/data-table/search-params";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { getStoreTopUps } from "./store-top-ups.data";
import { StoreTopUpsList } from "./store-top-ups.client";

export const metadata = pageMetadata("/store-top-ups");
export const instant = true;

const VIEWS = ["pending", "reviewed"] as const;
type View = (typeof VIEWS)[number];

interface PageProps {
  searchParams: Promise<RawSearchParams>;
}

/** Manual store-wallet top-ups: review the receipt, then approve (credits the wallet) or reject. */
export default function StoreTopUpsPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/store-top-ups").title}
      description={
        <>
          InstaPay and Vodafone Cash transfers. Check the receipt, then approve to credit the wallet, or reject. Card payments are in{" "}
          <Link href="/wallets?tab=topups" className="font-medium text-primary-ink hover:underline">
            all top-ups
          </Link>
          .
        </>
      }
    >
      <Suspense fallback={<PageSkeleton />}>
        <StoreTopUpsContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function StoreTopUpsContent({ searchParams }: PageProps) {
  const view = pickTab((await searchParams).view, VIEWS);
  return (
    <>
      <UrlTabs
        baseHref="/store-top-ups"
        param="view"
        active={view}
        tabs={[
          { key: "pending", label: "Waiting for review" },
          { key: "reviewed", label: "Reviewed (latest 100)" },
        ]}
      />
      <Suspense key={view} fallback={<PageSkeleton />}>
        <StoreTopUpsData view={view} />
      </Suspense>
    </>
  );
}

async function StoreTopUpsData({ view }: { view: View }) {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  const rows = await getStoreTopUps(view).catch((error: unknown) => {
    logServerError("wallet", "admin top-up queue load failed", { view }, error);
    return null;
  });
  return rows ? <StoreTopUpsList rows={rows} view={view} /> : <LoadError message="The top-ups could not be loaded." />;
}
