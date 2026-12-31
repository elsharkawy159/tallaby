import { Suspense } from "react";
import { PlanBadge } from "@/components/dashboard/plan-badge";
import { planBadgeFor } from "@/components/dashboard/plan-lock.lib";
import { loadSeller } from "@/lib/auth/require-seller.server";
import { loadStorePage } from "@/lib/stores/store-page.server";

/** The plan pill on the API keys tab (F-204), while the seller's plan has no API keys. Streams in, so the tabs never wait for it. */
export function ApiKeysPlanBadge({ storeId }: { storeId: string }) {
  return (
    <Suspense fallback={null}>
      <Badge storeId={storeId} />
    </Suspense>
  );
}

async function Badge({ storeId }: { storeId: string }) {
  const store = await loadStorePage(storeId);
  const plan = planBadgeFor(await loadSeller(store.sellerId), "developerApi");
  return plan && <PlanBadge plan={plan} className="max-[400px]:px-1.5 max-[400px]:text-[10px]" />;
}
