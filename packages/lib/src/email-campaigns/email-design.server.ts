/**
 * What an email design may show of a store (ROADMAP.md F-198). Server-only.
 * Ids and picture paths in a design come from a browser, so each is checked
 * against the seller and the store both when a draft is saved and again when
 * an email is made (CLAUDE.md rule 5).
 */
import { and, db, eq, inArray, isNull, products } from "@workspace/db";
import { checkMediaPath } from "../media/media.lib";
import { isSwitchOn } from "../stores/platform-switches.server";
import { productInStore } from "../stores/store-scope.server";
import { isUuid } from "./campaign-text.lib";
import { designLinkedProductIds, designProductIds, type EmailBlock, type EmailDesign, type EmailLink } from "./email-design.lib";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

/**
 * The ids that are this store's active, non-trashed products, in the given
 * order: `productInStore` with scope `managed`, so before the catalog split
 * it is every product of the seller (as before), after it the store's own.
 */
export async function filterOwnProducts(sellerId: string, storeId: string, ids: readonly string[], q: Queryable = db): Promise<string[]> {
  const wanted = ids.filter(isUuid);
  if (!wanted.length) return [];
  const catalogSplit = await isSwitchOn("stores_catalog_split", q);
  const rows = await q
    .select({ id: products.id })
    .from(products)
    .where(
      and(
        eq(products.sellerId, sellerId),
        inArray(products.id, wanted),
        eq(products.status, "active"),
        isNull(products.deletedAt),
        productInStore(storeId, { catalogSplit, scope: "managed" }),
      ),
    );
  const own = new Set(rows.map((row) => row.id));
  return wanted.filter((id) => own.has(id));
}

/** The design with only this store's products and pictures left in it. */
export async function scopeEmailDesign(sellerId: string, storeId: string, design: EmailDesign, q: Queryable = db): Promise<EmailDesign> {
  const own = new Set(await filterOwnProducts(sellerId, storeId, [...designProductIds(design), ...designLinkedProductIds(design)], q));
  const link = <L extends EmailLink | null>(value: L): L => (value?.to === "product" && value.productId && !own.has(value.productId) ? { ...value, productId: null } : value);
  const scope = (block: EmailBlock): EmailBlock => {
    if (block.type === "products") return { ...block, productIds: block.productIds.filter((id) => own.has(id)) };
    if (block.type === "button") return { ...block, link: link(block.link) };
    if (block.type === "image") return { ...block, path: block.path && !checkMediaPath(block.path, sellerId, storeId) ? block.path : null, link: link(block.link) };
    return block;
  };
  return { ...design, blocks: design.blocks.map(scope) };
}
