import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { loadBillingState } from "@/lib/billing/billing-state.server";

/** Until paid plans are on there is nothing to bill: Plan & usage says so. */
export async function redirectToPlanUntilLive(): Promise<void> {
  if (!(await loadBillingState()).billingLive) redirect({ href: "/settings/plan", locale: await getLocale() });
}
