import { effectivePlanId } from "@workspace/lib/billing";
import type { PlanId } from "@workspace/lib/plans";
import type { SharedSwitcherStore, SwitcherStore } from "@/components/dashboard/store-switcher.client";
import { loadSeller } from "@/lib/auth/require-seller.server";
import type { SessionUser } from "@/lib/auth/session.lib";
import { getSelectedSharedStore, getSharedStores } from "@/lib/staff/memberships.server";
import { getSellerStores } from "@/lib/stores/current-store.server";

/** What the header's account menu shows. Presentation only: every page and action still checks access. */
export type AccountMenuData = {
  email: string | null;
  /** The seller account behind the session; null for a person who only helps in shared stores (F-09c). */
  seller: { name: string; logoUrl: string | null; plan: PlanId } | null;
  stores: SwitcherStore[];
  shared: SharedSwitcherStore[];
  /** The store picked last (cookie); a store page's own store wins over it in the menu. */
  selectedStoreId: string | null;
  maxStores: number;
};

/** The session user's own account and stores (per-request memos the sidebar reads too). */
export async function loadAccountMenu(user: SessionUser, { staffOnly }: { staffOnly: boolean }): Promise<AccountMenuData> {
  const [sharedStores, selectedShared, own, seller] = await Promise.all([
    getSharedStores(),
    getSelectedSharedStore(),
    staffOnly ? null : getSellerStores(),
    staffOnly ? null : loadSeller(user.id),
  ]);
  // Only what the menu needs of a shared store: never its owner's ids.
  const shared = sharedStores.map(({ id, name, subdomain, status, role, permissions }) => ({ id, name, subdomain, status, role, permissions }));
  return {
    email: user.email ?? null,
    seller: seller ? { name: seller.businessName ?? "", logoUrl: seller.logoUrl, plan: effectivePlanId(seller) } : null,
    stores: (own?.stores ?? []).map(({ id, name, subdomain, status, logoUrl, siteStatus }) => ({ id, name, subdomain, status, logoUrl, siteStatus })),
    shared,
    selectedStoreId: selectedShared?.id ?? own?.selected?.id ?? shared[0]?.id ?? null,
    maxStores: own?.maxStores ?? 0,
  };
}
