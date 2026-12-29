import { and, db, eq, sellerCustomDomains } from "@workspace/db";
import { getLocale } from "next-intl/server";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { getSharedStores } from "@/lib/staff/memberships.server";
import { staffLandingPath } from "@/lib/staff/staff-access.lib";
import { STORE_INDUSTRIES } from "@/lib/stores/industries.lib";
import { nicheChoices } from "@/lib/stores/niche-choices.lib";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { builderEnabled } from "../ai-builder/builder-access.server";
import { StoresView } from "./stores.client";
import type { SharedStoreCardData, StoreCardData } from "./stores.dto";
import { SharedStoresOnlyView } from "./shared-stores-only.client";
import { DELETED_STORE_RESTORE_DAYS } from "@workspace/lib/stores";
import { listDeletedStores } from "@workspace/lib/stores/server";
import { customDomainPublicHostSql } from "@workspace/lib/storefront/server";

export async function StoresData({ openCreate }: { openCreate: boolean }) {
  // Stores shared with the user (F-09c): listed apart, never mixed with the seller's own.
  const sharedStores = await getSharedStores();
  const shared: SharedStoreCardData[] = sharedStores.map(({ id, name, subdomain, status, role, permissions }) => ({
    id,
    name,
    subdomain,
    status,
    role,
    href: staffLandingPath(id, permissions),
  }));
  // A user with no seller account and shared stores sees only those (the shell lets them in).
  try {
    await requireSeller();
  } catch (error) {
    if (isAccessError(error) && error.code === "no_seller" && shared.length > 0) return <SharedStoresOnlyView shared={shared} />;
    throw error;
  }
  const [seller, { stores, selected, maxStores, upgradeMaxStores }, locale] = await Promise.all([requireSeller(), getSellerStores(), getLocale()]);
  const deletedStores = await listDeletedStores(seller.sellerId);

  // Active custom domains (one per store) so cards link to the address customers use.
  const domains = await db
    .select({ storeId: sellerCustomDomains.storeId, domain: customDomainPublicHostSql() })
    .from(sellerCustomDomains)
    .where(and(eq(sellerCustomDomains.sellerId, seller.sellerId), eq(sellerCustomDomains.status, "active")));
  const domainByStore = new Map(domains.map((d) => [d.storeId, d.domain]));

  const cards: StoreCardData[] = stores.map((store) => ({
    id: store.id,
    name: store.name,
    subdomain: store.subdomain,
    customDomain: domainByStore.get(store.id) ?? null,
    isPrimary: store.isPrimary,
    status: store.status,
    siteStatus: store.siteStatus,
    logoUrl: store.logoUrl,
    createdAt: store.createdAt,
  }));

  return (
    <StoresView
      stores={cards}
      shared={shared}
      deleted={deletedStores.map(({ deletedAt, ...store }) => ({
        ...store,
        restoreUntil: new Date(new Date(deletedAt).getTime() + DELETED_STORE_RESTORE_DAYS * 86_400_000).toISOString(),
      }))}
      selectedId={selected?.id ?? null}
      maxStores={maxStores}
      upgradeMaxStores={upgradeMaxStores}
      aiBuilder={builderEnabled()}
      openCreate={openCreate && stores.length < maxStores}
      // The create dialog's industry → niche choice, in the page's language.
      industries={STORE_INDUSTRIES.map((industry) => ({ id: industry.id, name: locale === "en" ? industry.en : industry.ar }))}
      nicheOptions={nicheChoices(
        STORE_INDUSTRIES.map((industry) => industry.id),
        locale,
      )}
    />
  );
}
