import { and, db, eq, inArray, sellerCustomDomains, storeProducts, stores as storesTable } from "@workspace/db";
import { storeUrl } from "@workspace/lib/storefront";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { requireSeller, resolveStaffStore } from "@/lib/auth/require-seller.server";
import { isStoreSiteLive, productPageUrl, type ProductViewTarget } from "@/lib/products/product-view-url.lib";
import { customDomainPublicHostSql } from "@workspace/lib/storefront/server";

/**
 * Address and liveness of the store a product form saves into, for the
 * saved toast's "View" link. `storeId` must already be checked against the
 * session (loadProductStorePage); the query is still filtered by the seller.
 * null when the store isn't the seller's.
 */
export async function loadProductViewTarget(sellerId: string, storeId: string): Promise<ProductViewTarget | null> {
  const [[store], [domain]] = await Promise.all([
    db
      .select({ subdomain: storesTable.subdomain, status: storesTable.status, siteStatus: storesTable.siteStatus })
      .from(storesTable)
      .where(and(eq(storesTable.id, storeId), eq(storesTable.sellerId, sellerId)))
      .limit(1),
    db
      .select({ domain: customDomainPublicHostSql() })
      .from(sellerCustomDomains)
      .where(
        and(
          eq(sellerCustomDomains.sellerId, sellerId),
          eq(sellerCustomDomains.storeId, storeId),
          eq(sellerCustomDomains.status, "active"),
        ),
      )
      .limit(1),
  ]);
  if (!store) return null;
  return { storeBaseUrl: storeUrl(store.subdomain, domain?.domain ?? null), siteLive: isStoreSiteLive(store) };
}

/** The stores a product can open on, best first, and how each shows products (`loadProductLinkStores`). */
export type ProductLinkStores = {
  candidates: { id: string; subdomain: string }[];
  domainByStore: Map<string | null, string | null>;
  /** Stores in "selected" catalog mode: they show only their picks. */
  selectedMode: Set<string>;
};

/**
 * The part of the "Open product" links that doesn't depend on the products, so
 * a list can load it beside its rows instead of after them. The page's store
 * (`preferStoreId`, the URL one, F-87c) comes first, else the selected store,
 * then the seller's other stores.
 *
 * A staff member (F-09d; `preferStoreId` is a store shared with them) gets
 * that store only: the owner's other stores aren't theirs to see.
 */
export async function loadProductLinkStores(preferStoreId: string | null = null): Promise<ProductLinkStores> {
  // Read beside the staff check. Staff may have no seller account: only the owner's path below looks at a failure.
  const ownStores = getSellerStores();
  ownStores.catch(() => {});

  type Candidate = { id: string; subdomain: string; status: string | null };
  const shared = preferStoreId ? await resolveStaffStore(preferStoreId, "products.lookup") : null;
  let sellerId: string;
  let candidates: Candidate[];
  if (shared) {
    sellerId = shared.seller.sellerId;
    candidates = shared.store.status !== "archived" ? [shared.store] : [];
  } else {
    const [seller, { stores, selected }] = await Promise.all([requireSeller(), ownStores]);
    sellerId = seller.sellerId;
    const first = stores.find((s) => s.id === preferStoreId) ?? selected;
    candidates = [first, ...stores.filter((s) => s.id !== first?.id)].filter(
      (s): s is NonNullable<typeof s> => Boolean(s) && s!.status !== "archived",
    );
  }
  if (!candidates.length) return { candidates, domainByStore: new Map(), selectedMode: new Set() };
  const ids = candidates.map((s) => s.id);

  const [modes, domains] = await Promise.all([
    db
      .select({ id: storesTable.id, catalogMode: storesTable.catalogMode })
      .from(storesTable)
      .where(and(eq(storesTable.sellerId, sellerId), inArray(storesTable.id, ids))),
    db
      .select({ storeId: sellerCustomDomains.storeId, domain: customDomainPublicHostSql() })
      .from(sellerCustomDomains)
      .where(
        and(
          eq(sellerCustomDomains.sellerId, sellerId),
          inArray(sellerCustomDomains.storeId, ids),
          eq(sellerCustomDomains.status, "active"),
        ),
      ),
  ]);
  return {
    candidates,
    domainByStore: new Map(domains.map((d) => [d.storeId, d.domain])),
    selectedMode: new Set(modes.filter((m) => m.catalogMode === "selected").map((m) => m.id)),
  };
}

/**
 * Where "Open product" goes for each product: the product page on the
 * seller's own store, at its active custom domain or else its subdomain. The
 * first store whose catalog shows the product wins (a store in "selected"
 * catalog mode only shows its picks). Products no store shows get no link.
 */
export async function productStoreLinks(
  products: { id: string; slug: string | null }[],
  { candidates, domainByStore, selectedMode }: ProductLinkStores,
): Promise<Map<string, string>> {
  const links = new Map<string, string>();
  if (!candidates.length || !products.some((p) => p.slug)) return links;

  const picks = selectedMode.size
    ? await db
        .select({ storeId: storeProducts.storeId, productId: storeProducts.productId })
        .from(storeProducts)
        .where(
          and(
            inArray(storeProducts.storeId, [...selectedMode]),
            inArray(storeProducts.productId, products.map((p) => p.id)),
          ),
        )
    : [];
  const picked = new Set(picks.map((p) => `${p.storeId}:${p.productId}`));

  for (const product of products) {
    if (!product.slug) continue;
    const store = candidates.find((s) => !selectedMode.has(s.id) || picked.has(`${s.id}:${product.id}`));
    if (!store) continue;
    const base = storeUrl(store.subdomain, domainByStore.get(store.id) ?? null);
    links.set(product.id, productPageUrl(base, product.slug));
  }
  return links;
}

/** Both steps, for a caller that already has its products (`productStoreLinks`, `loadProductLinkStores`). */
export async function loadProductStoreLinks(
  products: { id: string; slug: string | null }[],
  preferStoreId: string | null = null,
): Promise<Map<string, string>> {
  if (!products.some((p) => p.slug)) return new Map();
  return productStoreLinks(products, await loadProductLinkStores(preferStoreId));
}
