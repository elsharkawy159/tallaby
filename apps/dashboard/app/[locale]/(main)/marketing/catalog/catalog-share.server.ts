"use server";

import { and, asc, db, desc, eq, inArray, isNull } from "@workspace/db";
import { products, stores } from "@workspace/db/schema";
import { CATALOG_SHARE_MAX_PRODUCTS, catalogShareUrls, normalizeCatalogTitle, signCatalogShare } from "@workspace/lib/catalog-share";
import { catalogShareKey } from "@workspace/lib/catalog-share/server";
import { storeCategoryGroups } from "@workspace/lib/store-sites/catalog-data";
import { categoryPathLabels } from "@/lib/stores/category-labels.lib";
import { productInStore } from "@workspace/lib/stores/scope/server";
import { storeUrl } from "@workspace/lib/storefront";
import { findActiveCustomDomainForSubdomain } from "@workspace/lib/storefront/server";
import { getLocale } from "next-intl/server";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireSellerOrStaff } from "@/lib/auth/store-or-staff.server";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import {
  catalogLinkInputSchema,
  type CatalogLinkResult,
  type CatalogShareCategory,
  type CatalogShareStore,
} from "./catalog-share.dto";

/**
 * Shareable catalog links (ROADMAP.md F-11c). The seller comes from the
 * session; every store and product is checked against it. A link is a signed
 * token (`@workspace/lib/catalog-share`), nothing is stored: no migration.
 *
 * Staff (F-09d): with a store shared with the session user whose role has
 * marketing.manage, the actions read and sign in the OWNER's account, for that
 * store only (requireSellerOrStaff); everyone else exactly as before.
 */

const ownActiveStore = (sellerId: string, storeId: string) =>
  and(eq(stores.id, storeId), eq(stores.sellerId, sellerId), isNull(stores.deletedAt), eq(stores.status, "active"));

/**
 * The seller's active stores, primary first. With the page's `storeId`, a
 * staff member of that shared store gets only that store (F-09d).
 */
export async function listCatalogShareStoresAction(storeId?: string): Promise<CatalogShareStore[]> {
  try {
    const { seller, shared } = await requireSellerOrStaff(storeId, "marketing.manage");
    const { sellerId } = seller;
    const rows = await db
      .select({ id: stores.id, name: stores.name, siteStatus: stores.siteStatus, catalogMode: stores.catalogMode })
      .from(stores)
      .where(
        shared
          ? ownActiveStore(sellerId, shared.store.id)
          : and(eq(stores.sellerId, sellerId), isNull(stores.deletedAt), eq(stores.status, "active")),
      )
      .orderBy(desc(stores.isPrimary), asc(stores.createdAt));
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      published: row.siteStatus === "published",
      selectedCatalog: row.catalogMode === "selected",
    }));
  } catch (error) {
    if (!isAccessError(error)) console.error("[catalog-share] stores failed:", (error as Error)?.message);
    return [];
  }
}

/** The store's categories as its website groups them (same keys as the store's catalog filter). */
export async function listCatalogShareCategoriesAction(storeId: string): Promise<CatalogShareCategory[]> {
  try {
    const { sellerId } = (await requireSellerOrStaff(storeId, "marketing.manage")).seller;
    const [store] = await db
      .select({ id: stores.id, catalogMode: stores.catalogMode })
      .from(stores)
      .where(ownActiveStore(sellerId, storeId))
      .limit(1);
    if (!store) return [];
    const locale = await getLocale();
    const groups = await storeCategoryGroups(sellerId, { storeId: store.id, catalogSplit: await isSwitchOn("stores_catalog_split") });
    // The full path, "Main › Sub › Sub" (0171, 0201).
    const labels = categoryPathLabels(groups.map((g) => ({ id: g.key, parentId: g.parentKey, name: g.name, nameAr: g.nameAr })), locale);
    return groups.map((group) => ({
      key: group.key,
      name: labels.get(group.key) || group.key,
      productCount: group.productCount,
    }));
  } catch (error) {
    if (!isAccessError(error)) console.error("[catalog-share] categories failed:", (error as Error)?.message);
    return [];
  }
}

/** Signs a catalog link for one of the seller's stores. */
export async function createCatalogLinkAction(input: unknown): Promise<CatalogLinkResult> {
  const parsed = catalogLinkInputSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid" };
  try {
    const { storeId, source } = parsed.data;
    const { sellerId } = (await requireSellerOrStaff(storeId, "marketing.manage")).seller;
    const [store] = await db
      .select({
        id: stores.id,
        subdomain: stores.subdomain,
        siteStatus: stores.siteStatus,
        catalogMode: stores.catalogMode,
        supportedLocales: stores.supportedLocales,
        defaultLocale: stores.defaultLocale,
      })
      .from(stores)
      .where(ownActiveStore(sellerId, storeId))
      .limit(1);
    if (!store) return { success: false, error: "store" };

    let count = 0;
    let skipped = 0;
    let signedSource = source;
    if (source.kind === "products") {
      // Only the seller's active, non-trashed products this store shows (the
      // shopper's rule: `productInStore`, scope `shown`, F-87c); the store page
      // checks again on every view.
      const requested = [...new Set(source.productIds.map((id) => id.toLowerCase()))];
      const catalogSplit = await isSwitchOn("stores_catalog_split");
      const rows = await db
        .select({ id: products.id })
        .from(products)
        .where(
          and(
            inArray(products.id, requested),
            eq(products.sellerId, sellerId),
            eq(products.status, "active"),
            isNull(products.deletedAt),
            productInStore(store.id, { catalogSplit, scope: "shown" }),
          ),
        );
      const ok = new Set(rows.map((row) => row.id.toLowerCase()));
      const kept = requested.filter((id) => ok.has(id)).slice(0, CATALOG_SHARE_MAX_PRODUCTS);
      if (!kept.length) return { success: false, error: "noProducts" };
      count = kept.length;
      skipped = requested.length - kept.length;
      signedSource = { kind: "products", productIds: kept };
    } else if (source.kind === "category") {
      const groups = await storeCategoryGroups(sellerId, { storeId: store.id, catalogSplit: await isSwitchOn("stores_catalog_split") });
      const group = groups.find((g) => g.key === source.categoryKey);
      if (!group) return { success: false, error: "noProducts" };
      count = Math.min(group.productCount, CATALOG_SHARE_MAX_PRODUCTS);
    }

    let key: Buffer;
    try {
      key = catalogShareKey();
    } catch {
      return { success: false, error: "config" };
    }
    const token = signCatalogShare({ storeId: store.id, title: normalizeCatalogTitle(parsed.data.title), source: signedSource }, sellerId, key);
    const customDomain = await findActiveCustomDomainForSubdomain(store.subdomain);
    const urls = catalogShareUrls(storeUrl(store.subdomain, customDomain), token, store.supportedLocales, store.defaultLocale);
    return {
      success: true,
      ...urls,
      count,
      skipped,
      max: CATALOG_SHARE_MAX_PRODUCTS,
      published: store.siteStatus === "published",
    };
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: "store" };
    console.error("[catalog-share] create failed:", (error as Error)?.message);
    return { success: false, error: "failed" };
  }
}
