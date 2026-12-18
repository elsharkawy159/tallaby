import type { SQL } from "drizzle-orm";
import { notFound } from "next/navigation";
import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";
import { productInStore, storeHasProduct, taxonomyItemsInStore, type TaxonomyScope } from "@workspace/lib/stores/scope/server";
import { STAFF_PERMISSIONS, type StaffPermission } from "@workspace/lib/staff";
import type { AccessOptions } from "@/lib/auth/access.lib";
import {
  AccessError,
  isAccessError,
  requireSeller,
  requireStore,
  resolveStaffStore,
  type RequireSellerOptions,
  type SellerContext,
  type StoreActor,
  type StoreContext,
} from "@/lib/auth/require-seller.server";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";

/**
 * Store authorization for dashboard product reads and writes (ROADMAP.md F-87c
 * slices 1–2; docs/plans/stores-separation-f87c-slices.md; CLAUDE.md rule 5).
 *
 * Every product page and action takes an explicit `storeId`: the
 * `/stores/[storeId]/products/*` segment, or the argument a client sends. It
 * is checked here against the session's seller (`requireStore`: a foreign,
 * deleted or forged store is `not_found`), and every product id against that
 * store with the shared `productInStore` condition, scope `managed`:
 * - before the catalog split (switch off): the product is the store's
 *   seller's, exactly today's account rule;
 * - after it: `products.store_id` is the store.
 * The `tallaby_store` cookie only picks where links go; it is never read here.
 *
 * Archived and admin-suspended stores (slice 2 decision): writes need an
 * active store (`forWrite`) only once the split is on. Before it the products
 * are one account catalog that every store of the seller manages, so a store's
 * status never owned them: blocking writes there would lock a seller whose
 * primary store an admin suspended out of their whole catalog, which today
 * they are not. Reads never check the status (the pages show read-only data).
 *
 * Staff (F-09d): an entry point a staff member may also use passes `staff`
 * with its permission, a literal in the calling code. A store shared with the
 * session user then gives the OWNER's account in `seller` (`seller.sellerId`
 * for every query, `seller.userId` = the actor) and the member in `actor`;
 * any other store runs exactly the owner code. Without `staff` the helpers
 * stay owner-only (coupons, apps, settings call them too).
 */

/** The permissions a products entry point may ask for (F-09d). */
export type ProductPermission = Extract<StaffPermission, "products.view" | "products.manage" | "products.purge">;

export type ProductStoreContext = {
  /** Who acts: the owner (every permission) or a staff member of the store (F-09d). */
  actor: StoreActor;
  /** The store OWNER's account: `sellerId` filters every query, `userId` is the actor. */
  seller: SellerContext;
  store: StoreContext;
  catalogSplit: boolean;
  /** `productInStore(store.id, { catalogSplit, scope: 'managed' })`, for a WHERE on `products`. */
  inStore: SQL;
};

export type ProductStoreOptions = AccessOptions & {
  /** A read (page, list, export): never refused for the store's status. Default: a write. */
  read?: boolean;
  /** Also open to staff of a shared store with this permission (F-09d). Omitted: owner only. */
  staff?: ProductPermission;
};

const ownerActor = (userId: string): StoreActor => ({ userId, kind: "owner", role: null, permissions: STAFF_PERMISSIONS });

/** The store named by the request, owned by the session's seller, with the product condition for it. */
export async function requireProductStore(
  storeId: unknown,
  options: ProductStoreOptions = {},
): Promise<ProductStoreContext> {
  const { read = false, staff, ...access } = options;
  const catalogSplit = await isSwitchOn("stores_catalog_split");
  // After the split a product write is a write to that store: archived/suspended stores are read-only.
  const storeAccess: AccessOptions = !read && catalogSplit ? { ...access, forWrite: true } : access;
  // A store shared with the session user (F-09d); null runs the owner code unchanged.
  const shared = staff ? await resolveStaffStore(storeId, staff, storeAccess) : null;
  if (shared) {
    const { actor, seller, store } = shared;
    // Before the split the catalog is the owner's whole account: staff of one store get none of it (fail closed).
    if (!catalogSplit) throw new AccessError("not_found");
    return { actor, seller, store, catalogSplit, inStore: productInStore(store.id, { catalogSplit, scope: "managed", actor: "staff" }) };
  }
  const { seller, store } = await requireStore(typeof storeId === "string" ? storeId : "", storeAccess);
  return {
    actor: ownerActor(seller.userId),
    seller,
    store,
    catalogSplit,
    inStore: productInStore(store.id, { catalogSplit, scope: "managed" }),
  };
}

/**
 * For a products action that is per account, not per store (the file import's
 * AI status and column mapping, the URL import's photo copy): with the page's
 * `storeId`, a staff member of that shared store gets the OWNER's account
 * (F-09d); otherwise exactly `requireSeller(options)`.
 */
export async function requireProductSeller(
  storeId: unknown,
  permission: ProductPermission,
  options: RequireSellerOptions = {},
): Promise<SellerContext> {
  const shared =
    storeId === undefined || storeId === null || storeId === "" ? null : await resolveStaffStore(storeId, permission, options);
  return shared ? shared.seller : requireSeller(options);
}

/**
 * The seller taxonomy scope (F-87d) of a checked store: the session's seller,
 * the store `requireProductStore` / `loadProductStorePage` checked, and the
 * switch read with it. Never built from a client id.
 */
export function taxonomyScopeOf(ctx: Pick<ProductStoreContext, "seller" | "store" | "catalogSplit">): TaxonomyScope {
  return { sellerId: ctx.seller.sellerId, storeId: ctx.store.id, catalogSplit: ctx.catalogSplit };
}

/**
 * A product payload's own category and brand (`sellerCategoryId`,
 * `sellerBrandId`, when present and not empty) must be in the store's list
 * (F-87d, `taxonomyItemsInStore`): the seller's before the split, the store's
 * after it, so a store B product can never point at store A's category even
 * when a client sends the id straight to createProduct / updateProduct. Throws
 * `AccessError('not_found')`. Absent or empty values are left to the caller.
 */
export async function assertProductTaxonomyInStore(
  ctx: Pick<ProductStoreContext, "seller" | "store" | "catalogSplit">,
  data: { sellerCategoryId?: unknown; sellerBrandId?: unknown },
): Promise<void> {
  const pick = (value: unknown) => (value === undefined || value === null || value === "" ? null : value);
  const sellerCategoryId = pick(data.sellerCategoryId);
  const sellerBrandId = pick(data.sellerBrandId);
  if (sellerCategoryId === null && sellerBrandId === null) return;
  if ((sellerCategoryId !== null && typeof sellerCategoryId !== "string") || (sellerBrandId !== null && typeof sellerBrandId !== "string")) {
    throw new AccessError("not_found");
  }
  if (!(await taxonomyItemsInStore(taxonomyScopeOf(ctx), { sellerCategoryId, sellerBrandId }))) throw new AccessError("not_found");
}

/** `requireProductStore` plus one product: a product outside the store is `not_found` (never says which). */
export async function requireStoreProduct(
  storeId: unknown,
  productId: unknown,
  options: ProductStoreOptions = {},
): Promise<ProductStoreContext> {
  const ctx = await requireProductStore(storeId, options);
  const ok =
    typeof productId === "string" &&
    (await storeHasProduct(ctx.store.id, productId, { catalogSplit: ctx.catalogSplit, scope: "managed", actor: ctx.actor.kind }));
  if (!ok) throw new AccessError("not_found");
  return ctx;
}

/**
 * `requireProductStore` for a `/stores/[storeId]/products/*` page (a read). A
 * missing, deleted, foreign or forged store is a 404, as on every other store
 * page (`loadStorePage`); no session goes to login, no seller row to signup.
 * `staff`: the permission a staff member needs to open the page (F-09d).
 */
export async function loadProductStorePage(storeId: string, staff?: ProductPermission): Promise<ProductStoreContext> {
  try {
    return await requireProductStore(storeId, staff ? { read: true, staff } : { read: true });
  } catch (error) {
    if (isAccessError(error)) {
      if (error.code === "unauthorized") redirect({ href: "/login", locale: await getLocale() });
      if (error.code === "no_seller") redirect({ href: "/signup", locale: await getLocale() });
      notFound();
    }
    throw error;
  }
}
