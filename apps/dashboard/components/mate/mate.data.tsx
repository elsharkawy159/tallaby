import { getAiCreditStatus } from "@workspace/lib/billing/credits";
import { loadShellAccess } from "@/components/layout/shell.server";
import { loadBillingState } from "@/lib/billing/billing-state.server";
import { readRenderSwitch } from "@/lib/stores/platform-switches.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { MateLauncher } from "./mate-launcher.client";

/**
 * Tallaby Mate's hole in the (main) layout (docs/plans/tallaby-mate.md §5.5,
 * dashboard-performance B2): nothing at all while the `mate_enabled` switch is
 * off or the user may not use the dashboard; else the launcher with the AI
 * credits left (null before the USD switch, when credits don't apply) and the
 * store selected in the sidebar. The API routes check the switch and the
 * store again on every call.
 */
export async function MateData() {
  const { user, access } = await loadShellAccess();
  if (!user || !access.allowed) return null;
  if (!(await readRenderSwitch("mate_enabled").catch(() => false))) return null;
  const [billing, { selected }] = await Promise.all([loadBillingState(), getSellerStores()]);
  // sellers.id = users.id.
  const credits = billing.billingLive ? await getAiCreditStatus(user.id).catch(() => null) : null;
  return <MateLauncher initialPoints={credits?.total ?? null} selectedStoreId={selected?.id ?? null} />;
}
