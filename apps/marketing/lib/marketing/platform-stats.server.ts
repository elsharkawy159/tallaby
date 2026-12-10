import { cacheLife, cacheTag } from "next/cache";
import { marketingStoreTags } from "@workspace/cache";
import { db, sql } from "@workspace/db";
import { type PlatformCounts, type PlatformStats, toPlatformStats } from "./platform-stats.lib";

/** The strip is optional: past this, the page shows its non-number facts instead of waiting. */
const READ_TIMEOUT_MS = 3000;

/**
 * Three platform-wide counts, nothing per store or per seller: stores created
 * (not deleted), every product ever added (drafts and Trash included) and real
 * orders (not test orders, F-76). The stores multiplier is applied later, in
 * toPlatformStats.
 */
export async function readPlatformCounts(): Promise<PlatformCounts> {
  const result = await db.execute(sql`
    SELECT
      (SELECT count(*)::int FROM stores WHERE deleted_at IS NULL) AS stores,
      (SELECT count(*)::int FROM products) AS products,
      (SELECT count(*)::int FROM orders WHERE is_test IS NOT TRUE) AS orders
  `);
  const row = ([...result] as Record<string, unknown>[])[0] ?? {};
  return { stores: Number(row.stores ?? 0), products: Number(row.products ?? 0), orders: Number(row.orders ?? 0) };
}

/**
 * The home page's stats, rounded up; every figure null when the database can't be read in time.
 * Read at most once a day for every visitor (the figures are rounded up to a round step, so a
 * day-old count is close enough); it also clears with the store directory's tag. A failed read is
 * cached a few minutes only.
 */
export async function getPlatformStats(): Promise<PlatformStats> {
  "use cache";
  cacheTag(marketingStoreTags.directory());
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const counts = await Promise.race([
      readPlatformCounts(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`no answer in ${READ_TIMEOUT_MS} ms`)), READ_TIMEOUT_MS);
      }),
    ]);
    cacheLife("day");
    return toPlatformStats(counts);
  } catch (error) {
    console.error("[marketing] platform stats failed", error);
    cacheLife("minutes");
    return toPlatformStats(null);
  } finally {
    clearTimeout(timer);
  }
}
