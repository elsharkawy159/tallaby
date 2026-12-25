/**
 * Writes the Souq listing snapshot (0218; docs/plans/redis.md §3): the ids of
 * the stores and products Souq lists, worked out by the same SQL the catalog
 * uses without it (`souqListedProductsCte`). The backend runs it every 5
 * minutes, and showing a product or store again runs it at once. Server only.
 */
import { db, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { souqRefreshListingSql } from "./souq-sql.server";

type Row = Record<string, unknown>;

/** `ready: false` before migration 0218. `changed`: a store or product joined or left the list. */
export type SouqListingRefresh = { ready: false } | { ready: true; changed: boolean };

export async function refreshSouqListing(): Promise<SouqListingRefresh> {
  return db.transaction(async (tx) => {
    const run = async (query: ReturnType<typeof sql>): Promise<Row | undefined> =>
      Array.from((await tx.execute(query)) as Iterable<Row>)[0];
    const tables = await run(sql`SELECT
      to_regclass('public.souq_listing_refresh') IS NOT NULL AS snapshot,
      to_regclass('public.souq_product_exclusions') IS NOT NULL AS products,
      to_regclass('public.souq_store_exclusions') IS NOT NULL AS stores`);
    if (tables?.snapshot !== true) return { ready: false };
    // One writer at a time. Taken in its own statement, so the next one sees what the last writer saved.
    await run(sql`SELECT pg_advisory_xact_lock(hashtext('souq_listing_refresh'))`);
    const row = await run(souqRefreshListingSql({ products: tables.products === true, stores: tables.stores === true }));
    return { ready: true, changed: Number(row?.changed ?? 0) > 0 };
  });
}

/** After a product or store is shown on Souq again. Never throws: the next 5-minute run adds it anyway. */
export async function refreshSouqListingAfterShow(): Promise<void> {
  try {
    await refreshSouqListing();
  } catch (error) {
    logServerError("integration", "souq listing refresh failed", { after: "show" }, error);
  }
}
