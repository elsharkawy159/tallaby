"use server";

import { applyInvalidation, invalidateCustomDomain } from "@workspace/cache";
import {
  advanceDomainOrder,
  getDomainOrder,
  searchDomains,
  startDomainPurchase,
  type DomainDeps,
  type DomainOrderView,
  type SearchDomainsResult,
  type StartDomainPurchaseResult,
} from "@workspace/lib/domains/server";
import { isOpenDomainOrderStatus } from "@workspace/lib/domains/orders";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { isAccessError, requireStore } from "@/lib/auth/require-seller.server";

/**
 * Buy a domain on Store settings › Domain (ROADMAP.md F-133f). Every action
 * takes an explicit storeId and re-checks it belongs to the session seller
 * (CLAUDE.md rule 5); the seller id never comes from the client, and the price
 * is re-quoted on the server. Primary store and approved sellers only, like
 * "Connect a domain" (one domain per seller until P3-03b).
 */

type Access =
  | { ok: true; sellerId: string; storeId: string; subdomain: string }
  | { ok: false; error: "unauthorized" | "primaryOnly" | "notApproved" };

async function access(storeId: string, forWrite: boolean): Promise<Access> {
  try {
    const { seller, store } = await requireStore(String(storeId), { forWrite });
    if (!store.isPrimary) return { ok: false, error: "primaryOnly" };
    if (seller.status !== "approved") return { ok: false, error: "notApproved" };
    return { ok: true, sellerId: seller.sellerId, storeId: store.id, subdomain: store.subdomain };
  } catch (error) {
    if (isAccessError(error)) return { ok: false, error: "unauthorized" };
    throw error;
  }
}

function deps(subdomain: string): DomainDeps {
  return {
    onDomainChanged: async ({ domain }) => {
      await applyInvalidation(invalidateCustomDomain(subdomain, domain), { from: "dashboard", mode: "action" });
      revalidateDashboardPath("/stores/[storeId]/settings/domain", "layout");
    },
  };
}

export async function searchDomainsAction(
  storeId: string,
  query: string,
): Promise<SearchDomainsResult | { ok: false; error: "unauthorized" | "primaryOnly" | "notApproved" }> {
  const a = await access(storeId, false);
  if (!a.ok) return a;
  return searchDomains(a.sellerId, String(query ?? "").slice(0, 100));
}

export async function buyDomainAction(
  storeId: string,
  input: { domain: string; contact: unknown; acceptedAgreement: boolean; expectedPricePiastres: number },
): Promise<StartDomainPurchaseResult | { ok: false; error: "unauthorized" | "primaryOnly" | "notApproved" }> {
  const a = await access(storeId, true);
  if (!a.ok) return a;
  const result = await startDomainPurchase(
    {
      sellerId: a.sellerId,
      storeId: a.storeId,
      domain: String(input?.domain ?? ""),
      contact: input?.contact,
      acceptedAgreement: input?.acceptedAgreement === true,
      expectedPricePiastres: Number(input?.expectedPricePiastres),
    },
    deps(a.subdomain),
  );
  revalidateDashboardPath("/stores/[storeId]/settings/domain", "layout");
  return result;
}

/**
 * The order's progress for the page's poll. While it is open and due, it also
 * moves it a step (the claim in advanceDomainOrder keeps this and the cron
 * from doing the same step twice).
 */
export async function getDomainOrderAction(storeId: string, orderId: string): Promise<DomainOrderView | null> {
  const a = await access(storeId, true);
  if (!a.ok) return null;
  const order = await getDomainOrder(a.sellerId, String(orderId));
  if (!order || !isOpenDomainOrderStatus(order.status)) return order;
  try {
    await advanceDomainOrder(order.id, deps(a.subdomain));
  } catch (error) {
    console.error("Domain order advance failed (the cron will retry):", error);
  }
  return getDomainOrder(a.sellerId, order.id);
}
