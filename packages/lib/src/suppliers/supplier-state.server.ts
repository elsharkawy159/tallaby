import { and, db, eq, inArray, isNull, orderItems, orders, shipments, sql, storeIntegrations, supplierProducts } from "@workspace/db";
import { SUPPLIER_PROVIDERS, type SupplierProvider } from "../integrations/registry";
import { toPiastres } from "../orders/platform-fee.lib";
import { SELF_HANDLED_KEY, supplierStanding, type SupplierLink, type SupplierOrderLine, type SupplierStanding } from "./supplier-order.lib";

export type { SupplierStanding };

/**
 * Where orders stand with a supplier (ROADMAP.md F-99, `supplierStanding`).
 * Callers have already checked that the orders are theirs. The `supplier_apps`
 * switch plays no part: turning suppliers off never hands their orders to Bosta.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Pick<typeof db, "select" | "selectDistinct"> | Pick<Tx, "select" | "selectDistinct">;

const PROVIDERS = sql.join(SUPPLIER_PROVIDERS.map((provider) => sql`${provider}`), sql`, `);
/** The suppliers the order's store is connected to. */
const connectedProviders = sql<string[]>`ARRAY(SELECT si.provider::text FROM store_integrations si WHERE si.store_id = ${orders.storeId} AND si.provider IN (${PROVIDERS}))`;

/**
 * Many orders at once; orders that stand at `none` are left out. One query when
 * no store in the list has a supplier, two at most.
 */
export async function loadSupplierStandings(q: Queryable, orderIds: string[]): Promise<Map<string, SupplierStanding>> {
  const standings = new Map<string, SupplierStanding>();
  if (orderIds.length === 0) return standings;
  const rows = await q
    .select({
      id: orders.id,
      connected: connectedProviders,
      selfHandled: sql<boolean>`coalesce(${orders.metadata} ? ${SELF_HANDLED_KEY}, false)`,
      shipmentId: shipments.id,
      carrier: shipments.carrier,
      status: shipments.status,
      externalId: shipments.externalId,
      externalState: shipments.externalState,
      riderId: shipments.riderId,
    })
    .from(orders)
    .leftJoin(shipments, eq(shipments.orderId, orders.id))
    .where(and(inArray(orders.id, orderIds), sql`(cardinality(${connectedProviders}) > 0 OR ${shipments.carrier} IN (${PROVIDERS}))`));

  const standingOf = (row: (typeof rows)[number], hasSupplierLine: boolean) =>
    supplierStanding({
      shipment: row.shipmentId ? { ...row, status: row.status ?? "pending" } : null,
      connected: row.connected.includes(row.carrier ?? "") || hasSupplierLine,
      hasSupplierLine,
      selfHandled: row.selfHandled,
    });

  const open: typeof rows = [];
  for (const row of rows) {
    const standing = standingOf(row, false);
    if (standing !== "none") standings.set(row.id, standing);
    // Its lines decide only when they could: nothing has left, and the seller didn't take it.
    else if (standingOf(row, true) !== "none") open.push(row);
  }
  if (open.length === 0) return standings;

  // The same test as `isSupplierLine`, for suppliers the store is connected to now.
  const withSupplierLine = await q
    .selectDistinct({ id: orderItems.orderId })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(
      and(
        inArray(orderItems.orderId, open.map((row) => row.id)),
        sql`EXISTS (
          SELECT 1 FROM supplier_products sp
          JOIN store_integrations si ON si.store_id = sp.store_id AND si.provider = sp.provider
          WHERE sp.store_id = ${orders.storeId} AND sp.unlinked_at IS NULL
            AND ((sp.product_id = ${orderItems.productId} AND sp.variant_id IS NOT DISTINCT FROM ${orderItems.variantId})
              OR ${orderItems.bundleItems} @> jsonb_build_array(jsonb_build_object('productId', sp.product_id::text))))`,
      ),
    );
  for (const { id } of withSupplierLine) standings.set(id, "unsent");
  return standings;
}

/**
 * Whether the supplier has the order, or may have it. Inside a transaction that
 * already changed the order's row, a send can't start until it ends.
 */
export async function isAtSupplier(q: Queryable, orderId: string): Promise<boolean> {
  return (await loadSupplierStandings(q, [orderId])).get(orderId) === "held";
}

/** The active links of these lines, for suppliers the store is connected to. */
export async function loadOrderSupplierLinks(
  q: Queryable,
  storeId: string,
  lines: Pick<SupplierOrderLine, "productId" | "bundleProductIds">[],
): Promise<SupplierLink[]> {
  const productIds = [...new Set(lines.flatMap((line) => [line.productId, ...line.bundleProductIds]))];
  if (productIds.length === 0) return [];
  const rows = await q
    .select({
      supplierProductId: supplierProducts.supplierProductId,
      productId: supplierProducts.productId,
      variantId: supplierProducts.variantId,
      provider: supplierProducts.provider,
      minPrice: supplierProducts.minPrice,
      currency: supplierProducts.currency,
      available: supplierProducts.available,
    })
    .from(supplierProducts)
    .innerJoin(
      storeIntegrations,
      and(eq(storeIntegrations.storeId, supplierProducts.storeId), eq(storeIntegrations.provider, supplierProducts.provider)),
    )
    // As text: a bundle's snapshot is stored JSON, so an id in it may not be a uuid.
    .where(and(eq(supplierProducts.storeId, storeId), inArray(sql`${supplierProducts.productId}::text`, productIds), isNull(supplierProducts.unlinkedAt)));
  return rows.map(({ minPrice, provider, ...row }) => ({ ...row, provider: provider as SupplierProvider, minPricePiastres: toPiastres(minPrice) }));
}
