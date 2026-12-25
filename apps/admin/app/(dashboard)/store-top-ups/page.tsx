import { Suspense } from "react";
import Link from "next/link";
import { cn } from "@workspace/ui/lib/utils";
import { AdminPage } from "@/components/admin-ui";
import { getStoreTopUps } from "./store-top-ups.data";
import { StoreTopUpsList } from "./store-top-ups.client";
import { TableSkeleton } from "../_components/skeletons/page-skeletons";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/store-top-ups");
export const instant = true;

/** Manual store-wallet top-ups: review the receipt, then approve (credits the wallet) or reject. */
export default function StoreTopUpsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  return (
    <AdminPage title={menuPage("/store-top-ups").title} description="InstaPay and Vodafone Cash transfers. Check the receipt, then approve to credit the wallet, or reject.">
      <Suspense fallback={<TableSkeleton />}>
        <StoreTopUpsContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function StoreTopUpsContent({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const view = (await searchParams).view === "reviewed" ? "reviewed" : "pending";
  const rows = await getStoreTopUps(view);

  return (
    <div className="space-y-5">
      <nav className="flex gap-1.5" aria-label="Top-up views">
        {(["pending", "reviewed"] as const).map((v) => (
          <Link
            key={v}
            href={v === "pending" ? "/store-top-ups" : "/store-top-ups?view=reviewed"}
            aria-current={view === v ? "page" : undefined}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm",
              view === v ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {v === "pending" ? "Waiting for review" : "Reviewed (latest 100)"}
          </Link>
        ))}
      </nav>
      <StoreTopUpsList rows={rows} view={view} />
    </div>
  );
}
